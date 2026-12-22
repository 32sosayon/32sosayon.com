"""IA32 CPU policy only. No sudo, kill, network, installation or automatic starts."""
from dataclasses import dataclass
from pathlib import Path
import math, os, re, shutil, subprocess, time

UNIT = "32sosayon-chat-web.service"  # source-reviewed, fixed allowlist
GIB = 1024**3
MAX_TTL = 300
INTERVAL = 5
@dataclass(frozen=True)
class Sample:
    cpu: float       # busy delta, fraction, 0..1
    load: float      # load1 divided by CPU count
    mem: int         # MemAvailable bytes
    total: int
    disk: int
    unity: bool | None # unknown => fail closed
    ts: float         # monotonic time
    def valid(self, now):
        return (all(math.isfinite(x) for x in (self.cpu,self.load,self.ts,now))
            and 0<=self.cpu<=1 and self.load>=0 and 0<=self.mem<=self.total
            and self.total>0 and self.disk>=0 and type(self.unity) is bool
            and 0<=now-self.ts<=2*INTERVAL)
    def pressure(self, now):
        return (not self.valid(now) or self.unity or self.cpu>=.80 or self.load>=1.0
                or self.mem<1.5*GIB or self.mem<.20*self.total or self.disk<GIB)
    def clear(self, now):
        return (self.valid(now) and not self.unity and self.cpu<.60 and self.load<.75
                and self.mem>=2*GIB and self.mem>=.30*self.total and self.disk>=2*GIB)
    def turbo_margin(self,now):
        return self.clear(now) and self.cpu<=.45 and self.load<=.50 and self.mem>=2.5*GIB

class Governor:
    def __init__(self):
        self.low=True; self.streak=0; self.until=None; self.quota=25
        self.last_ts=None;self.last_sample=None
    def request_normal(self):
        self.until=None
    def request_turbo(self, now, seconds, sample):
        # Invalid/repeated requests do not lengthen a lease.
        if type(seconds) is not int or not 1<=seconds<=MAX_TTL or self.until is not None:
            return False
        if self.low or self.streak<3 or self.last_sample!=sample or not sample.turbo_margin(now):
            return False
        self.until=now+seconds;return True
    def tick(self,s,now):
        if not s.valid(now) or s.pressure(now):
            self.low=True; self.streak=0;self.until=None
        elif self.last_ts is not None and s.ts<=self.last_ts:
            # No recovery or new lease from repeated/stale samples.
            self.low=True; self.streak=0;self.until=None
        elif s.clear(now):
            self.streak=min(3,self.streak+1)
            if self.streak>=3:self.low=False
        else:
            self.streak=0
        if s.valid(now):self.last_ts=s.ts;self.last_sample=s
        if self.until is not None and (now>=self.until or not s.turbo_margin(now)):
            self.until=None
        self.quota=25 if self.low else 80 if self.until is not None else 40
        return {"quota":self.quota,"mode":"protegido" if self.low else "turbo" if self.until is not None else "normal",
                "ttl_s":max(0,int(self.until-now)) if self.until is not None else 0,
                "reason":"presión/Unity/métricas incompletas o recuperación" if self.low else "margen disponible"}

def parse_stat(raw):
    fields=raw.splitlines()[0].split()
    if fields[0]!="cpu" or len(fields)<9:raise ValueError("CPU stat")
    # guest/guest_nice already counted within user/nice; do not double count.
    values=list(map(int,fields[1:9]))
    if any(n<0 for n in values):raise ValueError("CPU stat")
    return sum(values),values[3]+values[4]

def cpu_delta(a,b):
    dt=b[0]-a[0];di=b[1]-a[1]
    if dt<=0 or not 0<=di<=dt:raise ValueError("nonmonotonic CPU counters")
    return (dt-di)/dt

def unity_present(proc=Path("/proc")):
    unknown=False
    for p in proc.iterdir():
        if not p.name.isdecimal():continue
        try:
            name=(p/"comm").read_text().strip().casefold()
            if name.startswith("unity"):return True
        except (FileNotFoundError,ProcessLookupError):
            continue
        except OSError:
            unknown=True
    return None if unknown else False

class Probe:
    def __init__(self, host_confirmed=False):
        self.host_confirmed=host_confirmed; self.prev=None
    def read(self):
        now=time.monotonic()
        bad=Sample(-1,-1,0,0,0,None,now)
        try:
            new=parse_stat(Path("/proc/stat").read_text())
            old=self.prev;self.prev=new
            if old is None:return bad
            cpu=cpu_delta(old,new)
            m={}
            for line in Path("/proc/meminfo").read_text().splitlines():
                k,_,v=line.partition(":")
                if k in ("MemAvailable","MemTotal"):m[k]=int(v.split()[0])*1024
            count=min(os.cpu_count() or 1,len(os.sched_getaffinity(0)))
            load=os.getloadavg()[0]/count
            unity=unity_present() if self.host_confirmed else None
            return Sample(cpu,load,m["MemAvailable"],m["MemTotal"],shutil.disk_usage(Path.home()).free,unity,now)
        except (OSError,ValueError,IndexError,KeyError,ZeroDivisionError,AttributeError):
            self.prev=None
            return bad

def parse_quota(value):
    match=re.fullmatch(r"(\d+(?:\.\d+)?)(us|ms|s)",value.strip())
    if not match:raise ValueError("quota readback unknown")
    n=float(match[1])*{"us":1e-6,"ms":1e-3,"s":1}[match[2]]
    return n*100       # systemd: % of ONE CPU, not % whole machine

def enforce(quota, *, enabled=False, host_confirmed=False, run=subprocess.run):
    # No service name / PID / command supplied by web. Only fixed service.
    if type(quota) is not int or quota not in (25,40,80):raise ValueError("invalid quota")
    if not enabled:return {"applied":False,"reason":"dry-run"}
    if not host_confirmed:raise RuntimeError("host /proc visibility not confirmed")
    # Runtime cgroup cap outlives controller. Do not apply 80% until an independent
    # systemd timer/watchdog is installed and verified to roll back even on crash.
    if quota==80:raise RuntimeError("turbo actuation needs verified independent expiry watchdog")
    base=["systemctl","--user"]
    def invoke(args):
        return run(base+args,check=True,text=True,capture_output=True,timeout=5).stdout.strip()
    props=invoke(["show",UNIT,"--property=Id,LoadState,ActiveState,ControlGroup"])
    p=dict(line.split("=",1) for line in props.splitlines() if "=" in line)
    if (p.get("Id")!=UNIT or p.get("LoadState")!="loaded" or p.get("ActiveState")!="active"
        or not p.get("ControlGroup","").endswith("/"+UNIT)):
        raise RuntimeError("own active service not verified; no change")
    def set_verify(q):
        invoke(["set-property","--runtime",UNIT,f"CPUQuota={q}%"])
        got=parse_quota(invoke(["show",UNIT,"--property=CPUQuotaPerSecUSec","--value"]))
        if abs(got-q)>.05:raise RuntimeError("quota not verified")
    try:
        set_verify(quota)
        return {"applied":True,"quota":quota}
    except (OSError,subprocess.SubprocessError,ValueError,RuntimeError):
        # If readback/update fails, best-effort conservative cap; never increase.
        try:set_verify(25)
        except (OSError,subprocess.SubprocessError,ValueError,RuntimeError):pass
        raise
