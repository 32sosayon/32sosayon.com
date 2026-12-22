import http.client, json, os, tempfile, threading, unittest
from pathlib import Path
from unittest.mock import patch
from cloud_ia32 import Queue, read_key, server

class Tests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path=str(Path(self.temp.name)/"queue.sqlite")
        self.now=1000
        self.keys={x:x[0]*40 for x in ("client","acer")}
        self.keys["cloud"]="z"*40
        self.q=Queue(self.path,lambda:self.now)
        self.s=server(self.q,self.keys,0)
        self.t=threading.Thread(target=self.s.serve_forever,kwargs={"poll_interval":.01})
        self.t.start()
        def stop():
            self.s.shutdown()
            self.s.server_close()
            self.t.join()
        self.addCleanup(stop)
    def call(self,path,role="client",body=None,headers=None):
        h={} if role is None else {"Authorization":"Bearer "+self.keys[role]}
        h.update(headers or {})
        if body is not None:
            h["Content-Type"]="application/json"
            body=json.dumps(body)
        c=http.client.HTTPConnection("127.0.0.1",self.s.server_port,timeout=2)
        try:
            c.request("GET" if body is None else "POST",path,body,h)
            r=c.getresponse()
            return r.status,json.loads(r.read())
        finally:
            c.close()
    def submit(self,mode="inteligente",idem="once",role="client"):
        return self.call("/submit",role,{"task":"mesh-qa","mode":mode,"idempotency_key":idem})
    def beat(self,role):
        self.assertEqual(self.call("/heartbeat",role,{})[0],200)
    def claim(self,role):
        return self.call("/claim",role,{})[1]
    def test_health_anonymous(self):
        self.assertEqual(self.call("/health",None),(200,{"status":"ok"}))
    def test_status_requires_auth(self):
        self.assertEqual(self.call("/status",None)[0],401)
    def test_origin_rejected(self):
        self.assertEqual(self.call("/status",headers={"Origin":"https://other.invalid"})[0],403)
    def test_worker_cannot_submit(self):
        self.assertEqual(self.submit(role="acer")[0],403)
    def test_client_cannot_claim(self):
        self.assertEqual(self.call("/claim","client",{})[0],403)
    def test_non_allowlist(self):
        self.assertEqual(self.call("/submit","client",{"task":"other","mode":"nube","idempotency_key":"one"})[0],400)
    def test_extra_arg(self):
        self.assertEqual(self.call("/submit","client",{"task":"mesh-qa","mode":"nube","idempotency_key":"one","arg":"x"})[0],400)
    def test_idempotent_and_conflict(self):
        a=self.submit()[1]
        self.assertEqual(self.submit()[1],a)
        self.assertEqual(self.submit(mode="local")[0],409)
        self.assertEqual(len(self.call("/jobs")[1]["jobs"]),1)
    def test_offline_restart(self):
        a=self.submit()[1]
        self.assertIsNone(self.claim("cloud")["job"])
        self.s.queue=Queue(self.path,lambda:self.now)
        self.beat("cloud")
        self.assertEqual(self.claim("cloud")["job"]["id"],a["id"])
        self.s.queue=Queue(self.path,lambda:self.now)
        self.assertIsNone(self.claim("cloud")["job"])
    def test_acer_fresh_then_stale(self):
        self.beat("acer")
        self.beat("cloud")
        a=self.submit()[1]
        self.assertIsNone(self.claim("cloud")["job"])
        self.now+=91
        self.beat("cloud")
        self.assertEqual(self.call("/status")[1]["executors"],{"acer":False,"cloud":True})
        self.assertEqual(self.claim("cloud")["job"]["id"],a["id"])
    def test_local_never_claimed_by_cloud(self):
        self.submit(mode="local")
        self.beat("cloud")
        self.assertIsNone(self.claim("cloud")["job"])
    def test_only_owner_completes(self):
        a=self.submit(mode="nube")[1]
        self.beat("cloud")
        j=self.claim("cloud")
        d={"id":a["id"],"claim":j["claim"],"result":"ok","evidence":"a"*64}
        self.assertEqual(self.call("/complete","acer",d)[0],409)
        self.assertEqual(self.call("/complete","cloud",d)[0],200)
        self.assertEqual(self.call("/complete","cloud",d)[0],200)
        self.assertNotIn("claim",self.call("/jobs")[1]["jobs"][0])
    def test_running_stale_never_reassigned(self):
        self.submit()
        self.beat("acer")
        self.assertIsNotNone(self.claim("acer")["job"])
        self.now+=100
        self.beat("cloud")
        self.assertIsNone(self.claim("cloud")["job"])
    def test_private_token_file(self):
        f=Path(self.temp.name)/"token"
        f.write_text("x"*40)
        with patch.dict(os.environ,{"IA32_CLIENT_TOKEN_FILE":str(f)},clear=True):
            f.chmod(0o644)
            with self.assertRaises(ValueError): read_key("client")
            f.chmod(0o600)
            self.assertEqual(read_key("client"),"x"*40)
