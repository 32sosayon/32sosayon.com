#!/usr/bin/env python3
import hashlib
import http.server
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import time
import unittest

PATH=Path(__file__).resolve().with_name("planner_ia32.py")
VALID='{"task":"mesh-qa","reason":"Verificar candidato."}'
ABSTAIN='{"task":"abstain","reason":"Sin evidencia."}'

class LocalServer:
    def __init__(self, *, text=VALID, status=200, delay=0, raw=None):
        self.calls=[]
        self.text,self.status,self.delay,self.raw=text,status,delay,raw
    def __enter__(self):
        owner=self
        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self,*args): pass
            def do_POST(self):
                body=self.rfile.read(int(self.headers["Content-Length"]))
                owner.calls.append((self.path,json.loads(body)))
                if owner.delay: time.sleep(owner.delay)
                data=owner.raw if owner.raw is not None else json.dumps({
                    "done":True,"message":{"role":"assistant","content":owner.text}
                }).encode()
                try:
                    self.send_response(owner.status)
                    if owner.status==302:
                        self.send_header("Location",owner.url)
                    self.send_header("Content-Length",str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                except (BrokenPipeError,ConnectionResetError): pass
        self.s=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
        self.url=f"http://127.0.0.1:{self.s.server_port}/api/chat"
        self.thread=threading.Thread(target=self.s.serve_forever,daemon=True)
        self.thread.start()
        return self
    def __exit__(self,*args):
        self.s.shutdown()
        self.s.server_close()
        self.thread.join()

def call(*args):
    # El fallback permite probar el mismo código por stdin en un entorno
    # de trabajo de solo lectura. Normalmente invoca el archivo directamente.
    source=os.getenv("PLANNER_SOURCE")
    if source is None:
        cmd=[sys.executable,"-B",str(PATH)]
    else:
        cmd=[sys.executable,"-B","-c",
             "__file__="+repr(str(PATH))+"\n"+source]
    env=dict(os.environ,HTTP_PROXY="http://127.0.0.1:1",
             http_proxy="http://127.0.0.1:1")
    p=subprocess.run(cmd+list(args),capture_output=True,text=True,timeout=40,env=env)
    data=json.loads(p.stdout) if p.stdout else None
    return p.returncode,data

class PlannerTests(unittest.TestCase):
    def test_default_dry_run(self):
        code,d=call()
        self.assertEqual(code,0)
        self.assertEqual(d["fuente"],"simulación sin modelo")
        self.assertEqual(d["propuesta"]["task"],"abstain")
        self.assertIsNone(d["resultado_runner"])
        self.assertFalse(d["aprobado"])
    def test_plan_chooses_without_connection_or_execution(self):
        code,d=call("--plan","--mock",VALID,"--endpoint","http://192.0.2.1:123/api/chat")
        self.assertEqual(code,0)
        self.assertEqual(d["estado"],"solo_plan")
        self.assertIsNone(d["resultado_runner"])
        self.assertEqual(d["sha256_propuesta"],hashlib.sha256(VALID.encode()).hexdigest())
    def test_reject_invalid_mock(self):
        for s in ("", "null", "[]", '{"task":"run","reason":"rm -rf /"}',
                  '{"task":"mesh-qa","reason":"ok","command":"touch /tmp/x"}',
                  '{"task":"abstain","task":"mesh-qa","reason":"ok"}',
                  '{"task":"mesh-qa","reason":"ok","reason":"duplicate"}',
                  '{"task":"mesh-qa","reason":NaN}', '{"task":"mesh-qa","reason":false}',
                  '{"task":"mesh-qa","reason":" "}', '{"task":"mesh-qa","reason":"\\n"}',
                  ' ```json'+VALID+'```', VALID+"\nextra",
                  json.dumps({"task":"mesh-qa","reason":"x"*300})):
            with self.subTest(s=s):
                code,d=call("--mock",s)
                self.assertEqual(code,1)
                self.assertIsNone(d["resultado_runner"])
    def test_run_mock_forbidden(self):
        code,d=call("--run","--mock",VALID)
        self.assertNotEqual(code,0)
        self.assertIsNone(d)
    def test_abstention_http(self):
        with LocalServer(text=ABSTAIN) as s:
            code,d=call("--run","--endpoint",s.url)
            self.assertEqual(code,0)
            self.assertEqual(d["estado"],"abstencion")
            self.assertIsNone(d["resultado_runner"])
            self.assertFalse(d["aprobado"])
            self.assertEqual(len(s.calls),1)
            path,body=s.calls[0]
            self.assertEqual(path,"/api/chat")
            self.assertFalse(body["stream"])
            self.assertEqual(body["format"],"json")
            self.assertLessEqual(body["options"]["num_predict"],96)
    def test_live_http_mock_runs_real_runner(self):
        with LocalServer() as s:
            code,d=call("--run","--endpoint",s.url)
            self.assertEqual(code,0,d)
            self.assertTrue(d["aprobado"])
            result=d["resultado_runner"]
            self.assertEqual(result["tarea"],"mesh-qa")
            self.assertIn("Ran 35 tests",result["salidas"]["stderr"]["prefijo"])
            self.assertEqual(len(s.calls),1)
    def test_invalid_http_response(self):
        for raw in (b'bad',b'{"done":true,"done":false}',b'{"done":false}',
                    b'{"done":true,"message":{"role":"user","content":"x"}}',
                    b'x'*16385):
            with LocalServer(raw=raw) as s:
                code,d=call("--run","--endpoint",s.url)
                self.assertEqual(code,1)
                self.assertIsNone(d["resultado_runner"])
    def test_http_injection(self):
        with LocalServer(text='{"task":"mesh-qa","reason":"ok","shell":"touch x"}') as s:
            code,d=call("--run","--endpoint",s.url)
            self.assertEqual(code,1)
            self.assertIsNone(d["resultado_runner"])
    def test_no_redirect(self):
        with LocalServer(status=302) as s:
            code,d=call("--run","--endpoint",s.url)
            self.assertEqual(code,1)
            self.assertIsNone(d["resultado_runner"])
            self.assertEqual(len(s.calls),1)
    def test_total_timeout(self):
        with LocalServer(delay=0.8) as s:
            code,d=call("--run","--endpoint",s.url,"--timeout","0.15")
            self.assertEqual(code,1)
            self.assertIsNone(d["resultado_runner"])
    def test_endpoint_restriction(self):
        for address in ("http://localhost:11437/api/chat","https://127.0.0.1:11437/api/chat",
                        "http://127.0.0.1@192.0.2.1:11437/api/chat",
                        "http://127.0.0.1:11437/api/chat?x=1",
                        "http://127.0.0.1:11437/other","http://192.0.2.1:11437/api/chat"):
            code,d=call("--run","--endpoint",address)
            self.assertEqual(code,1)
            self.assertIsNone(d["resultado_runner"])
    def test_model_allowlist(self):
        code,d=call("--run","--model","anything;touch x")
        self.assertNotEqual(code,0)
        self.assertIsNone(d)

if __name__=="__main__":
    unittest.main()
