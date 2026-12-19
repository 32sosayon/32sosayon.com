#!/usr/bin/env python3
"""Smoke test sintético: mide llegada de cada POST aunque falle la respuesta."""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
CLIENT=ROOT/"cli"/"32ai.py"
spec=importlib.util.spec_from_file_location("canonical_ia32",CLIENT)
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
SENTINEL="orbit-faro-21"

def run_case(fail_second):
    events=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_POST(self):
            if self.path!="/v1/chat":
                self.send_error(404)
                return
            turn=len(events)+1
            messages=json.loads(self.rfile.read(int(self.headers["Content-Length"])))["messages"]
            knows=any(SENTINEL in m.get("content","") for m in messages[:-1])
            status=503 if fail_second and turn==2 else 200
            events.append({"turno":turn,"post_recibido":True,"mensajes":len(messages),"contiene_dato_del_turno_anterior":knows,"http_respuesta":status})
            body=json.dumps({"reply":"Registrado" if turn==1 else SENTINEL if knows else "No recuerdo."}).encode()
            self.send_response(status);self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body)
    server=HTTPServer(("127.0.0.1",0),Handler)
    th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
    try:
        url="http://127.0.0.1:"+str(server.server_port)
        args=mod.build_parser().parse_args(["--backend","colab","chat"])
        answers=io.StringIO()
        errors=io.StringIO()
        with patch.object(mod,"resolve_colab_url",return_value=url),patch.object(mod,"bridge_health",return_value={"ok":True}),patch.dict(os.environ,{"SOSAYON_AGENT_TOKEN":"smoke-placeholder"},clear=True),patch("builtins.input",side_effect=["Dato sintético: "+SENTINEL,"¿Cuál es el dato sintético?","/exit"]),contextlib.redirect_stdout(answers),contextlib.redirect_stderr(errors):
            mod.command_chat(args)
        assert len(events)==2 and events[1]["contiene_dato_del_turno_anterior"]
        assert [e["mensajes"] for e in events]==[2,4]
        if fail_second:assert "HTTP 503" in errors.getvalue() and SENTINEL not in answers.getvalue()
        else:assert SENTINEL in answers.getvalue()
        assert "smoke-placeholder" not in answers.getvalue()+errors.getvalue()
        return {"caso":"falla HTTP en segundo turno" if fail_second else "dos respuestas correctas","recepciones_endpoint":events,"cliente_informo_http_503":"HTTP 503" in errors.getvalue(),"cliente_recupero_dato":SENTINEL in answers.getvalue()}
    finally:
        server.shutdown();server.server_close();th.join()

if __name__=="__main__":
    # El modo de prueba corre contra un endpoint local, nunca contra Colab real.
    result=subprocess.run(["git","rev-parse","HEAD"],cwd=ROOT,capture_output=True,text=True)
    print(json.dumps({"entorno":"doble HTTP local; no es Colab real","commit_git":result.stdout.strip() if result.returncode==0 else None,
        "sha256_cliente":hashlib.sha256(CLIENT.read_bytes()).hexdigest(),"casos":[run_case(False),run_case(True)]},indent=2,ensure_ascii=False))
