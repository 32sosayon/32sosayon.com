"""Local fan-out across authorized, read-only synthetic QA. No network/shell/models."""
from dataclasses import asdict
from hashlib import sha256
from pathlib import Path
import json, os, secrets, signal, sqlite3, sys, time
ROOT=Path(__file__).resolve().parent.parent
COLMENA=ROOT/'ia32-colmena-20261222'
REASON=ROOT/'ia32-reason-20261222'
for file in (COLMENA/'colmena100.py',REASON/'planner_ia32.py',REASON/'worker_ia32.py'):
    if not file.is_file() or file.is_symlink():raise ImportError('expected trusted coordination sibling: '+str(file))
sys.path[:0]=[str(COLMENA),str(REASON)]
from colmena100 import Task, schedule, YES, NO
from planner_ia32 import proposal
from worker_ia32 import atomic, canon

NAMES=('mesh-orientation','mesh-discontinuity','mesh-hole')
PROFILE=('propiedades','fixtures','integridad')
SPEC=dict(zip(NAMES,PROFILE))
REV=sha256(Path(__file__).read_bytes()).hexdigest()
LEASE=10
TIMEOUT=1
MAX_PARALLEL=2
MAX_ATTEMPTS=2
FIXTURE=((0,0,0),(1,0,0),(0,1,0),(1,1,20))

def execute(name):
    if name=='mesh-orientation':
        a,b,c=FIXTURE[:3]
        z=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        return {'exit_status':int(z<=0),'check':'orientation','cross_z':z}
    if name=='mesh-discontinuity':
        diffs=[abs(FIXTURE[i][2]-FIXTURE[j][2]) for i,j in ((0,1),(1,3),(2,3))]
        return {'exit_status':int(diffs!=[0,20,20]),'check':'discontinuity','depth_steps':diffs}
    if name=='mesh-hole':
        mask=(True,False,True,True)
        allowed=[f for f in ((0,1,2),(0,2,3)) if all(mask[i] for i in f)]
        return {'exit_status':int(allowed!=[(0,2,3)]),'check':'hole','faces':allowed}
    raise ValueError('operation_not_allowed')

class Fanout:
    def __init__(self,path):
        flags=os.O_RDWR|os.O_CREAT|os.O_NOFOLLOW
        fd=os.open(path,flags,0o600)
        try:
            if os.fstat(fd).st_mode&0o077: raise ValueError('private_db_required')
        finally:os.close(fd)
        self.c=sqlite3.connect(path,timeout=8,isolation_level=None);self.c.row_factory=sqlite3.Row
        self.c.executescript("""
         CREATE TABLE IF NOT EXISTS fo_objectives(id TEXT PRIMARY KEY, plan_hash TEXT NOT NULL, stopped INTEGER NOT NULL DEFAULT 0);
         CREATE TABLE IF NOT EXISTS fo_work (
          k TEXT PRIMARY KEY, objective TEXT NOT NULL, name TEXT NOT NULL, resource TEXT NOT NULL,
          state TEXT NOT NULL DEFAULT 'queued', fence TEXT, until_sec REAL, attempts INTEGER NOT NULL DEFAULT 0,
          result TEXT, UNIQUE(objective,name)
         );
         CREATE UNIQUE INDEX IF NOT EXISTS fo_resource_lease ON fo_work(resource) WHERE state='leased';
        """)
    def close(self):self.c.close()
    def submit(self,objective,reviewed_proposal,approved=False):
        if not approved or not isinstance(objective,str) or not (1<=len(objective)<=40) or not objective.isascii() or not objective.isalnum():
            raise ValueError('explicit_approval_required')
        p,h=proposal(reviewed_proposal)
        if p['task']=='abstain':return []
        if p['task']!='mesh-qa':raise ValueError('unsupported_planner_task')
        inp=sha256(canon([objective,FIXTURE]).encode()).hexdigest()
        specs=[]
        for name,profile in SPEC.items():
            resource='mesh-a' if name!='mesh-hole' else 'mesh-b'
            t=Task(name,REV,inp,'qa',profile,target='propio',permission=YES,evidence=YES,resource=resource,free=YES)
            # Existing scheduler is policy gate; durable dispatcher acquires constrained batch later.
            if len(schedule([t],local=YES,high_load=NO)['reservas'])!=1:raise ValueError('scheduler_declined')
            specs.append((t.key,objective,name,resource))
        with atomic(self.c):
            old=self.c.execute('SELECT plan_hash FROM fo_objectives WHERE id=?',(objective,)).fetchone()
            if old and old[0]!=h:raise ValueError('plan_conflict')
            if not old and self.c.execute('SELECT count(*) FROM fo_objectives').fetchone()[0]>=100:raise ValueError('queue_full')
            self.c.execute('INSERT OR IGNORE INTO fo_objectives(id,plan_hash) VALUES (?,?)',(objective,h))
            self.c.executemany('INSERT OR IGNORE INTO fo_work(k,objective,name,resource) VALUES (?,?,?,?)',specs)
        return [x[0] for x in specs]
    def claim(self,now):
        with atomic(self.c):
            self.c.execute("""UPDATE fo_work SET state=CASE
             WHEN (SELECT stopped FROM fo_objectives WHERE id=objective)=1 THEN 'stopped'
             WHEN attempts>=? THEN 'failed' ELSE 'queued' END,fence=NULL,until_sec=NULL
             WHERE state='leased' AND until_sec<=?""",(MAX_ATTEMPTS,now))
            if self.c.execute("SELECT count(*) FROM fo_work WHERE state='leased'").fetchone()[0]>=MAX_PARALLEL:return None
            row=self.c.execute("""SELECT w.* FROM fo_work w JOIN fo_objectives o ON o.id=w.objective
              WHERE w.state='queued' AND o.stopped=0 AND NOT EXISTS (
                SELECT 1 FROM fo_work r WHERE r.state='leased' AND r.resource=w.resource
              ) ORDER BY w.objective,w.name LIMIT 1""").fetchone()
            if row is None:return None
            f=secrets.token_hex(16)
            self.c.execute("UPDATE fo_work SET state='leased',fence=?,until_sec=?,attempts=attempts+1 WHERE k=?",(f,now+LEASE,row['k']))
            return {**dict(row),'fence':f}
    def finish(self,claim,result,now):
        if not isinstance(claim,dict) or not isinstance(result,dict):raise ValueError('worker_result_invalid')
        expected=claim.get('name')
        if expected not in SPEC or type(result.get('exit_status')) is not int:raise ValueError('worker_result_invalid')
        status=result['exit_status']
        if status in (1,124) and 'error' in result:
            valid=result=={'exit_status':status,'check':expected,'error':'timeout' if status==124 else 'rejected'}
        else:
            generated=json.loads(canon(execute(expected)))
            valid=json.loads(canon(result))==generated and status==generated['exit_status']
        if not valid:raise ValueError('worker_result_invalid')
        receipt={'evidence':result,'sha256':sha256(canon(result).encode()).hexdigest()}
        state='passed' if result['exit_status']==0 else 'failed'
        with atomic(self.c):
            changed=self.c.execute("""UPDATE fo_work
                SET state=CASE WHEN (SELECT stopped FROM fo_objectives WHERE id=objective)=1 THEN 'stopped' ELSE ? END,
                    result=?,fence=NULL,until_sec=NULL WHERE k=? AND name=? AND fence=? AND state='leased' AND until_sec>?""",
                (state,canon(receipt),claim['k'],expected,claim['fence'],now)).rowcount
        return changed==1
    def stop(self,objective):
        with atomic(self.c):
            self.c.execute('UPDATE fo_objectives SET stopped=1 WHERE id=?',(objective,))
            self.c.execute("UPDATE fo_work SET state='stopped' WHERE objective=? AND state='queued'",(objective,))
    def run_once(self):
        if not hasattr(signal,'SIGALRM') or any(signal.getitimer(signal.ITIMER_REAL)):raise ValueError('bounded_main_thread_required')
        def alarm(*_):raise TimeoutError
        previous=signal.signal(signal.SIGALRM,alarm)
        try:
            c=self.claim(time.time())
            if c is None:return False
            signal.setitimer(signal.ITIMER_REAL,TIMEOUT)
            try:result=execute(c['name'])
            except TimeoutError:result={'exit_status':124,'check':c['name'],'error':'timeout'}
            except (ValueError,ArithmeticError):result={'exit_status':1,'check':c['name'],'error':'rejected'}
            finally:signal.setitimer(signal.ITIMER_REAL,0)
            return self.finish(c,result,time.time())
        finally:signal.signal(signal.SIGALRM,previous)
    def report(self,objective):
        rows=self.c.execute('SELECT name,state,attempts,result FROM fo_work WHERE objective=? ORDER BY name',(objective,)).fetchall()
        return {'mode':'synthetic_local_checks_no_model','passed':bool(rows) and all(r['state']=='passed' for r in rows),
            'jobs':[{**dict(r),'result':json.loads(r['result']) if r['result'] else None} for r in rows]}
