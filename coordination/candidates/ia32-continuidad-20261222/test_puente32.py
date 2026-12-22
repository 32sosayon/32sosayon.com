"""Pruebas de las cinco situaciones propuestas y fencing, usando API pública."""
import hashlib
import sqlite3
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from puente32 import Bridge, preflight

class QA(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name)/"fake.sqlite3"
        self.now = 100
        self.b = Bridge(self.path,lambda: self.now)
    def tearDown(self):
        self.tmp.cleanup()
    def submit(self, tag="one", content=b"synthetic", **kw):
        return self.b.submit("render","qa:"+tag,"qa:ref",content,**kw)
    def offline(self, tid):
        c = self.b.claim(tid,"local")
        return self.b.local_down(tid,"local",c["fence"],1)
    def external(self, tid, **overrides):
        p = dict(authorized=True,available=True,quota=75,tier="fuerte_bajo")
        p.update(overrides)
        return self.b.claim(tid,"remote",external=True,**p)
    def finish(self, tid, claim, data=b"verified"):
        return self.b.complete(tid,claim["owner"],claim["fence"],data,
                               hashlib.sha256(data).hexdigest(),0,"run:qa")
    def test_01_qwen_offline(self):
        tid=self.submit()["task_id"]
        r=self.offline(tid)
        self.assertEqual((r["state"],r["error"],r["local_claims"]),("PENDING","QWEN_DOWN",1))
        self.assertEqual(r["evidence"]["exit_code"],1)
        self.assertIsNone(self.b.claim(tid,"local2"))
        for opts in (dict(authorized=False),dict(available=False),dict(quota=20)):
            self.assertIsNone(self.external(tid,**opts))
        self.assertEqual(self.b.status(tid),r)
        claim=self.external(tid)
        self.assertEqual((claim["attempt"],claim["state"]),(1,"ESCALATED"))
        done = self.finish(tid,claim)
        self.assertEqual(done["state"],"DONE")
        self.assertEqual(done["evidence"]["local_inicial"]["estado"],"QWEN_DOWN")
        self.assertEqual(done["evidence"]["local_inicial"]["exit_code"],1)
        self.assertEqual(done["evidence"]["exit_code"],0)
    def test_02_unknown_quota_and_gpu(self):
        tid=self.submit()["task_id"]
        before=self.offline(tid)
        self.assertEqual(preflight(True,True,None,"fuerte_bajo")["techo"],"ligero")
        self.assertFalse(preflight(True,True,None,"ligero")["permitido"])
        self.assertIsNone(self.external(tid,quota=None))
        self.assertEqual(self.b.status(tid),before)
        self.assertEqual(preflight(True,True,90,gpu=True)["recurso"],"cpu")
        self.assertEqual(preflight(True,True,90,gpu=True,gpu_authorized=True)["recurso"],"cpu")
        self.assertEqual(preflight(True,True,90,gpu=True,gpu_authorized=True,measured_gain=20)["recurso"],"gpu")
        self.assertFalse(preflight(True,True,90)["consumido"])
    def test_03_dupe_concurrent(self):
        barrier=threading.Barrier(8)
        def worker(i):
            barrier.wait(timeout=5)
            r=self.submit()
            return r["task_id"],self.b.claim(r["task_id"],"w"+str(i))
        with ThreadPoolExecutor(max_workers=8) as pool: results=list(pool.map(worker,range(8)))
        self.assertEqual(len({i for i,c in results}),1)
        self.assertEqual(self.b.count(),1)
        winners=[(i,c) for i,c in results if c is not None]
        self.assertEqual(len(winners),1)
        tid,c=winners[0];done=self.finish(tid,c)
        self.assertEqual(self.finish(tid,c),done)
        self.assertEqual(done["evidence"]["sha256"],hashlib.sha256(b"verified").hexdigest())
        with self.assertRaises(ValueError):self.submit(content=b"changed",key=done["idempotency_key"])
        with self.assertRaises(ValueError):self.submit(content=b"changed",task_id=tid)
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM tasks WHERE artifact=?", (b"verified",)).fetchone()[0],1)
    def test_04_http500_timeout(self):
        for code,state in ((500,"FAILED"),("TIMEOUT","ESCALATED")):
            with self.subTest(code=code):
                tid=self.submit(str(code))["task_id"];self.offline(tid)
                c=self.external(tid);self.assertEqual(c["attempt"],1)
                r=self.b.external_error(tid,"remote",c["fence"],code)
                self.assertEqual((r["state"],r["attempt"]),(state,1))
                self.assertIn(r["error"],("HTTP_500","VERIFICACION_PENDIENTE_TIMEOUT"))
                self.assertEqual(r["evidence"]["local_inicial"]["estado"],"QWEN_DOWN")
                self.assertEqual(r["evidence"]["local_inicial"]["exit_code"],1)
                self.assertEqual(r["evidence"]["http_status"],500 if code == 500 else None)
                self.assertEqual(r["evidence"]["estado"],r["error"])
                self.assertIsNone(self.external(tid))
                self.assertIsNone(self.b.claim(tid,"local2"))
                with self.assertRaises(ValueError):self.finish(tid,c)
    def test_05_mobile_lost_response(self):
        original=self.submit();tid=original["task_id"]
        c=self.b.claim(tid,"local")
        with self.assertRaises(ValueError):
            self.b.complete(tid,"local",c["fence"],b"verified","wrong",0,"run:qa")
        self.assertEqual(self.b.status(tid)["state"],"LOCAL_RUN")
        done=self.finish(tid,c)
        # Simulate losing POST response: recreate process/connection and repeat POST.
        other=Bridge(self.path,lambda:self.now)
        retry=other.submit("render","qa:one","qa:ref",b"synthetic",key=original["idempotency_key"])
        self.assertEqual(retry,done)
        self.assertEqual(other.status(tid),done)
        self.assertIsNone(other.claim(tid,"new"))
        self.assertEqual(other.count(),1)
    def test_06_expiration_and_fence(self):
        tid=self.submit()["task_id"]
        first=self.b.claim(tid,"same",ttl=2)
        self.now=102
        second=self.b.claim(tid,"same",ttl=5)
        self.assertGreater(second["fence"],first["fence"])
        with self.assertRaises(ValueError):self.finish(tid,first)
        with self.assertRaises(ValueError):self.b.complete(tid,"other",second["fence"],b"verified",hashlib.sha256(b"verified").hexdigest(),0,"run:qa")
        self.assertEqual(self.finish(tid,second)["state"],"DONE")
        # Remote expiration cannot dispatch a second request, even after restart.
        tid=self.submit("external-expiry")["task_id"];self.offline(tid)
        c=self.external(tid);self.now+=11
        other=Bridge(self.path,lambda:self.now)
        self.assertIsNone(other.claim(tid,"remote2",external=True,authorized=True,available=True,quota=99))
        self.assertEqual(other.status(tid)["attempt"],1)
        with self.assertRaises(ValueError):self.finish(tid,c)
    def test_07_concurrent_external(self):
        tid=self.submit()["task_id"];self.offline(tid)
        barrier=threading.Barrier(8)
        def worker(i):
            barrier.wait(timeout=5)
            return self.b.claim(tid,"r"+str(i),external=True,authorized=True,available=True,quota=75)
        with ThreadPoolExecutor(max_workers=8) as pool: results=list(pool.map(worker,range(8)))
        self.assertEqual(len([x for x in results if x]),1)
        self.assertEqual(self.b.status(tid)["attempt"],1)

if __name__ == "__main__":
    unittest.main(verbosity=2)
