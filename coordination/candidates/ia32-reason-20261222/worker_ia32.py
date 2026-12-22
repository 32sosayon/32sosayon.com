#!/usr/bin/env python3
"""Worker local durable: un registro y una operación QA explícita."""
import argparse, contextlib, hashlib, json, os, re, secrets, sqlite3, sys, time
from pathlib import Path

ROOT=Path(__file__).resolve().parent
TASK="mesh-qa"
PLANNER="9b746847a8de56300518d2c2cd46c156806bb12dd7759190dceaadb5c0874a14"
RUNNER="f5ee3665948d77cb24c257d9bb7f39953140233512e28b7b6e0dbcf96a9b56e4"
HEX=re.compile(r"[0-9a-f]{64}")
def digest(b): return hashlib.sha256(b).hexdigest()
def canon(x): return json.dumps(x,sort_keys=True,separators=(",",":"),ensure_ascii=False)
def revision(): return digest(canon([PLANNER,RUNNER,digest(Path(__file__).read_bytes())]).encode())
def identity(input_hash): return digest(canon([TASK,revision(),input_hash]).encode())
def goodhash(x): return isinstance(x,str) and HEX.fullmatch(x) is not None

@contextlib.contextmanager
def connect(path):
    fd=os.open(path,os.O_RDWR|os.O_CREAT|os.O_NOFOLLOW,0o600)
    try:
        if os.fstat(fd).st_mode & 0o077: raise ValueError("La base debe ser privada (0600).")
    finally: os.close(fd)
    with contextlib.closing(sqlite3.connect(path,timeout=8,isolation_level=None)) as c:
        c.row_factory=sqlite3.Row
        c.execute("""CREATE TABLE IF NOT EXISTS jobs (
           key TEXT PRIMARY KEY NOT NULL, operation TEXT NOT NULL, revision TEXT NOT NULL,
           input_hash TEXT NOT NULL, state TEXT NOT NULL, claimed REAL, fence TEXT, evidence TEXT)""")
        yield c

@contextlib.contextmanager
def atomic(c):
    c.execute("BEGIN IMMEDIATE")
    try: yield
    except BaseException:
        c.rollback(); raise
    else: c.commit()

def submit(c,input_hash):
    if not goodhash(input_hash): raise ValueError("SHA-256 de entrada inválido")
    key=identity(input_hash)
    with atomic(c):
        c.execute("INSERT OR IGNORE INTO jobs (key,operation,revision,input_hash,state) VALUES (?,?,?,?,?)",
                  (key,TASK,revision(),input_hash,"pendiente"))
    return key

def claim(c,key):
    fence=secrets.token_hex(16)
    with atomic(c):
        row=c.execute("SELECT * FROM jobs WHERE key=?",(key,)).fetchone()
        if row is None: raise ValueError("Trabajo inexistente")
        if row["state"]!="pendiente": return None
        if row["operation"]!=TASK or row["revision"]!=revision() or identity(row["input_hash"])!=key:
            raise ValueError("Trabajo de otra revisión o inconsistente")
        c.execute("UPDATE jobs SET state='reclamado',claimed=?,fence=? WHERE key=?",(time.time(),fence,key))
    return fence

def finish(c,key,fence,state,evidence):
    with atomic(c):
        return c.execute("UPDATE jobs SET state=?,evidence=? WHERE key=? AND state='reclamado' AND fence=?",
             (state,canon(evidence),key,fence)).rowcount==1

def recover(c,key,now=None):
    cutoff=(time.time() if now is None else now)-300
    with atomic(c):
        return c.execute("UPDATE jobs SET state='incierto',evidence=? WHERE key=? AND state='reclamado' AND claimed<=?",
                         (canon({"aprobado":False,"motivo":"Reclamo abandonado; no se reejecuta."}),key,cutoff)).rowcount==1

def approved(receipt,key,fence):
    if not isinstance(receipt,dict) or receipt.get("clave")!=key or receipt.get("reclamo")!=fence: return False
    prop=receipt.get("propuesta"); r=receipt.get("resultado_runner")
    if not isinstance(prop,dict) or set(prop)!={"task","reason"} or prop.get("task")!=TASK: return False
    if not isinstance(prop.get("reason"),str) or not prop["reason"].strip(): return False
    if receipt.get("aprobado") is not True or not goodhash(receipt.get("sha256_propuesta")) or not isinstance(r,dict): return False
    if r.get("tarea")!=TASK or type(r.get("codigo")) is not int or r["codigo"]!=0 or r.get("timeout") is not False or r.get("aprobado") is not True: return False
    streams=r.get("salidas")
    return isinstance(streams,dict) and set(streams)=={"stdout","stderr"} and all(
        isinstance(s,dict) and goodhash(s.get("sha256")) and s.get("captura_completa") is True
        and type(s.get("bytes")) is int and s["bytes"]>=0 for s in streams.values())

def pinned(path,pin):
    raw=path.read_bytes()
    if digest(raw)!=pin: raise ValueError("Módulo fuera de la revisión aprobada")
    return raw

def execute(key,fence,endpoint,model,timeout):
    path=ROOT/"planner_ia32.py"
    ns={"__name__":"planner_ia32","__file__":str(path)}
    exec(compile(pinned(path,PLANNER),str(path),"exec"),ns)
    pinned(ROOT/"runner_ia32.py",RUNNER)
    prop,ph=ns["request_proposal"](endpoint,model,timeout)
    log={"clave":key,"reclamo":fence,"propuesta":prop,"sha256_propuesta":ph,"aprobado":False}
    if prop.get("task")!=TASK or not goodhash(ph):
        return log | {"motivo":"Abstención o propuesta rechazada; no se invocó el runner."}
    r=ns["execute_trusted_task"](TASK)
    return log | {"resultado_runner":r,"aprobado":r.get("aprobado") is True}

def work(c,key,run):
    fence=claim(c,key)
    if not fence: return False
    try:
        evidence=run(key,fence)
        valid=approved(evidence,key,fence)
        if not isinstance(evidence,dict): evidence={}
        evidence=evidence | {"aprobado":valid}
        canon(evidence)
    except Exception:
        evidence={"aprobado":False,"motivo":"No se recibió evidencia válida del ejecutor."}
    return finish(c,key,fence,"aprobado" if evidence["aprobado"] else "bloqueado",evidence)

def status(c,key):
    row=c.execute("SELECT * FROM jobs WHERE key=?",(key,)).fetchone()
    if row is None: raise ValueError("Trabajo inexistente")
    out=dict(row); out.pop("fence")
    out["evidence"]=json.loads(out["evidence"]) if out["evidence"] else None
    if out["evidence"]: out["evidence"].pop("reclamo",None)
    return out

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--db",type=Path,default=Path.home()/".ia32-worker.sqlite3")
    ops=p.add_subparsers(dest="cmd",required=True)
    for name in ["submit","dry-run"]: ops.add_parser(name).add_argument("input_sha256")
    for name in ["status","recover","work-once"]:
        q=ops.add_parser(name); q.add_argument("key")
        if name=="work-once":
            q.add_argument("--endpoint",default="http://127.0.0.1:11437/api/chat")
            q.add_argument("--model",default="qwen2.5:0.5b")
            q.add_argument("--timeout",type=float,default=15)
    a=p.parse_args()
    os.umask(0o077)
    try:
        if a.cmd=="dry-run":
            if not goodhash(a.input_sha256): raise ValueError("SHA-256 inválido")
            print(canon({"clave":identity(a.input_sha256),"revision":revision(),"operacion":TASK,"ejecutado":False}))
            return 0
        with connect(a.db) as c:
            if a.cmd=="submit": print(submit(c,a.input_sha256)); return 0
            if not goodhash(a.key): raise ValueError("Clave inválida")
            if a.cmd=="work-once": work(c,a.key,lambda k,f:execute(k,f,a.endpoint,a.model,a.timeout))
            if a.cmd=="recover": recover(c,a.key)
            info=status(c,a.key); print(canon(info))
            return int(a.cmd=="work-once" and info["state"]!="aprobado")
    except (OSError,sqlite3.Error,ValueError) as e:
        print(f"IA32: {e}",file=sys.stderr); return 2
if __name__=="__main__": raise SystemExit(main())
