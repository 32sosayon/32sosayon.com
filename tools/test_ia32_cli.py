import argparse
import contextlib
import io
import json
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
import ia32_cli as cli

class Network(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.server.request=(self.path,data)
        self.send_response(self.server.response[0])
        if self.server.response[0]==307:self.send_header('Location','http://127.0.0.1:1/no')
        self.end_headers()
        self.wfile.write(self.server.response[1])

class CliTests(unittest.TestCase):
    def args(self,permit=False,backend='auto'):
        return argparse.Namespace(backend=backend,permitir_colab=permit,model='qwen',contexto=2048,respuesta=256,local_timeout=4,timeout=9)
    def server(self,status,body):
        s=HTTPServer(('127.0.0.1',0),Network);s.response=(status,body)
        threading.Thread(target=s.serve_forever,daemon=True).start()
        self.addCleanup(s.server_close);self.addCleanup(s.shutdown)
        return f'http://127.0.0.1:{s.server_port}'
    def test_local_actual_http(self):
        url=self.server(200,b'{"message":{"content":"funciona"}}')
        msg=[{'role':'user','content':'hola'}]
        self.assertEqual(cli.ask(self.args(),msg,{'OLLAMA_URL':url}),('local','funciona'))
    def test_does_not_follow_redirect(self):
        url=self.server(307,b'{}')
        with self.assertRaisesRegex(cli.Failure,'redirigir'):
            cli.request_json(url+'/',{},3)
    def test_local_rejects_remote_addresses(self):
        for url in ('http://example.test','http://127.0.0.1@evil.test','http://127.0.0.1/path'):
            with self.subTest(url=url),self.assertRaises(cli.Failure):cli.endpoint(url,False)
    def test_auto_default_never_sends_to_colab(self):
        calls=[]
        def request(*args):
            calls.append(args)
            raise cli.Failure("no disponible",True)
        with self.assertRaises(cli.Failure):cli.ask(self.args(),[{'role':'user','content':'privado'}],{},request)
        self.assertEqual(len(calls),1)
    def test_auto_authorized_only_sends_latest_prompt(self):
        calls=[]
        log=io.StringIO()
        def request(*args):
            calls.append(args)
            if len(calls)==1:raise cli.Failure("no disponible",True)
            return "colab"
        msgs=[{'role':'user','content':'historial privado'},{'role':'user','content':'nuevo'}]
        with contextlib.redirect_stderr(log):
            self.assertEqual(cli.ask(self.args(True),msgs,{'COLAB_INFERENCE_URL':'https://colab.example.test','COLAB_INFERENCE_TOKEN':'prueba'},request),('colab','colab'))
        self.assertEqual(calls[1][1]['messages'],msgs[-1:])
        self.assertEqual(calls[1][3]['Authorization'],'Bearer prueba')
        self.assertNotIn('Bearer prueba',log.getvalue())
    def test_no_cloud_fallback_for_bad_local_answer(self):
        calls=[]
        def request(*args):
            calls.append(args)
            raise cli.Failure("modelo no instalado",False)
        with self.assertRaises(cli.Failure):cli.ask(self.args(True),[],{},request)
        self.assertEqual(len(calls),1)
    def test_explicit_colab_receives_full_history(self):
        calls=[]
        def request(*args):
            calls.append(args)
            return "luna"
        msgs=[
            {'role':'user','content':'Clave de prueba: luna'},
            {'role':'assistant','content':'Entendido'},
            {'role':'user','content':'¿Cuál era la clave?'},
        ]
        result=cli.ask(self.args(backend='colab'),msgs,{'COLAB_INFERENCE_URL':'https://colab.example.test','COLAB_INFERENCE_TOKEN':'prueba'},request)
        self.assertEqual(result,('colab','luna'))
        self.assertEqual(calls[0][1]['messages'],msgs)
        self.assertEqual(calls[0][3]['Authorization'],'Bearer prueba')
    def test_colab_needs_https_and_token(self):
        for url, token in [('http://colab.test','a'),('https://admin@colab.test','a'),('https://colab.test',''),('https://colab.test','a\nx')]:
            with self.subTest(url=url),self.assertRaises(cli.Failure):
                cli.ask(self.args(backend='colab'),[],{'COLAB_INFERENCE_URL':url,'COLAB_INFERENCE_TOKEN':token},lambda *a:self.fail("Conectó sin configuración válida."))
    def test_error_returns_nonzero_for_automation(self):
        url=self.server(404,b'{}')
        p=subprocess.run([sys.executable,cli.__file__,'--prompt','hola'],env={'OLLAMA_URL':url},capture_output=True,text=True)
        self.assertEqual(p.returncode,1)
        self.assertIn("HTTP 404",p.stderr)

if __name__=='__main__':unittest.main()
