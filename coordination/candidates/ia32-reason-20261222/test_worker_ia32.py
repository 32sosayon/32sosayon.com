import concurrent.futures
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
import worker_ia32 as w

def receipt(k,f):
    s={"sha256":"a"*64,"captura_completa":True,"bytes":0}
    return dict(clave=k,reclamo=f,propuesta={"task":"mesh-qa","reason":"QA"},sha256_propuesta="b"*64,aprobado=True,
                resultado_runner=dict(tarea="mesh-qa",codigo=0,timeout=False,aprobado=True,salidas={"stdout":s,"stderr":s}))

class Worker(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.path=Path(self.folder.name)/"data"
        with w.connect(self.path) as c:self.key=w.submit(c,"1"*64)
    def attempt(self,fn,expected):
        with w.connect(self.path) as c:
            self.assertTrue(w.work(c,self.key,fn))
            self.assertEqual(w.status(c,self.key)["state"],expected)
    def test_success(self):self.attempt(receipt,"aprobado")
    def test_crash(self):self.attempt(lambda *_: 1/0,"bloqueado")
    def test_missing(self):self.attempt(lambda *_: {"aprobado":True},"bloqueado")
    def test_malformed(self):self.attempt(lambda *_: ["fake"],"bloqueado")
    def test_abstain(self):self.attempt(lambda k,f:receipt(k,f)|{"propuesta":{"task":"abstain","reason":"no"}},"bloqueado")
    def test_hash(self):self.attempt(lambda k,f:receipt(k,f)|{"sha256_propuesta":"x"},"bloqueado")
    def test_mismatch_task(self):self.runner_field("tarea","otro")
    def test_timeout(self):self.runner_field("timeout",True)
    def test_exit_zero_not_enough(self):self.runner_field("aprobado",False)
    def test_bool_exit(self):self.runner_field("codigo",False)
    def test_mismatch_key(self):self.attempt(lambda k,f:receipt("otro",f),"bloqueado")
    def runner_field(self,key,val):
        def run(k,f):
            r=receipt(k,f);r["resultado_runner"][key]=val;return r
        self.attempt(run,"bloqueado")
    def test_duplicate_after_reopen(self):
        self.attempt(receipt,"aprobado")
        with w.connect(self.path) as c:
            self.assertEqual(w.submit(c,"1"*64),self.key)
            self.assertFalse(w.work(c,self.key,lambda *_:self.fail("duplicado")))
    def test_power_loss_fence(self):
        with w.connect(self.path) as c:f=w.claim(c,self.key)
        with w.connect(self.path) as c:
            self.assertFalse(w.work(c,self.key,lambda *_:self.fail("duplicado")))
            self.assertTrue(w.recover(c,self.key,now=10**11))
            self.assertFalse(w.finish(c,self.key,f,"aprobado",receipt(self.key,f)))
            self.assertEqual(w.status(c,self.key)["state"],"incierto")
    def test_concurrency(self):
        def race(_):
            with w.connect(self.path) as c:return w.claim(c,self.key)
        with concurrent.futures.ThreadPoolExecutor(8) as pool: results=list(pool.map(race,range(16)))
        self.assertEqual(sum(x is not None for x in results),1)
    def test_cli_dry(self):
        db=self.path.with_name("nonexistent")
        p=subprocess.run([sys.executable,w.__file__,"--db",str(db),"dry-run","1"*64],capture_output=True,text=True)
        self.assertEqual(p.returncode,0);self.assertIn(self.key,p.stdout);self.assertFalse(db.exists())
    def test_cli_restart(self):
        cmd=[sys.executable,w.__file__,"--db",str(self.path)]
        self.assertEqual(subprocess.check_output(cmd+["submit","1"*64],text=True).strip(),self.key)
        p=subprocess.run(cmd+["work-once",self.key,"--endpoint","https://example.com/api/chat"],capture_output=True,text=True)
        self.assertEqual(p.returncode,1); self.assertIn('"state":"bloqueado"',p.stdout)

if __name__=="__main__": unittest.main()
