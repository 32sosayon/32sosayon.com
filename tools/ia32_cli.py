#!/usr/bin/env python3
"""IA32 CLI: Ollama por loopback, o Colab HTTPS elegido explícitamente."""
import argparse
import ipaddress
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

MAX_PROMPT = 2000
MAX_REPLY = 8000
MAX_RESPONSE = 65536
MAX_MESSAGES = 8

class Failure(Exception):
    def __init__(self,message,retryable=False):
        super().__init__(message)
        self.retryable=retryable

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())

def endpoint(raw,remote):
    try:
        data=urllib.parse.urlsplit(raw)
        valid=raw==raw.strip() and not any(c.isspace() or c=="\\" for c in raw)
        valid=valid and bool(data.hostname) and not data.username and not data.password and "@" not in data.netloc and not data.query and not data.fragment
        valid=valid and (data.port is None or data.port>0)
        if remote:
            valid=valid and data.scheme=="https"
        else:
            host=data.hostname or ""
            is_loopback=host=="localhost" or ipaddress.ip_address(host).is_loopback
            valid=valid and data.scheme=="http" and is_loopback and not data.path.strip("/")
        if valid:return raw.rstrip("/")
    except ValueError:
        pass
    raise Failure("Colab: define una URL HTTPS sin credenciales ni parámetros." if remote else "Ollama: usa una dirección HTTP de este equipo (127.0.0.1 o localhost).")

def request_json(url,payload,timeout,headers=None):
    req=urllib.request.Request(url,data=json.dumps(payload,ensure_ascii=False).encode(),headers={"Content-Type":"application/json",**(headers or {})},method="POST")
    try:
        with DIRECT.open(req,timeout=timeout) as response:
            raw=response.read(MAX_RESPONSE+1)
    except urllib.error.HTTPError as err:
        code=err.code
        err.close()
        if 300<=code<400:raise Failure("El servidor intentó redirigir la petición. Revisa el endpoint oficial.") from None
        raise Failure(f"El servidor devolvió HTTP {code}.",code in (502,503,504)) from None
    except (urllib.error.URLError,TimeoutError,OSError):
        raise Failure("No hubo respuesta del servidor dentro de la conexión configurada.", True) from None
    if len(raw)>MAX_RESPONSE:raise Failure("Respuesta demasiado grande.")
    try:
        answer=json.loads(raw)["message"]["content"]
    except (KeyError,TypeError,UnicodeError,ValueError):
        raise Failure("Respuesta inválida: se esperaba message.content.") from None
    if not isinstance(answer,str) or not answer.strip() or len(answer)>MAX_REPLY:
        raise Failure("Respuesta vacía o fuera del límite permitido.")
    return answer

def ask(opts,messages,env,request=request_json):
    """nunca reintenta en Colab por errores de modelo ni sin consentimiento."""
    def local():
        url=endpoint(env.get("OLLAMA_URL","http://127.0.0.1:11434"),False)
        return request(url+"/api/chat",{"model":opts.model,"messages":messages,"stream":False,"options":{"num_ctx":opts.contexto,"num_predict":opts.respuesta}},opts.local_timeout if opts.backend=="auto" else opts.timeout)
    def colab(remote_messages):
        url=endpoint(env.get("COLAB_INFERENCE_URL",""),True)
        token=env.get("COLAB_INFERENCE_TOKEN","")
        if not token or len(token)>4096 or not token.isascii() or not all(33<=ord(c)<=126 for c in token):
            raise Failure("Colab: define COLAB_INFERENCE_TOKEN en tu entorno, no en el repositorio.")
        return request(url+"/chat",{"model":opts.model,"messages":remote_messages},opts.timeout,{"Authorization":"Bearer "+token})
    if opts.backend=="colab":return "colab",colab(messages)
    try:
        return "local",local()
    except Failure as err:
        if opts.backend!="auto" or not opts.permitir_colab or not err.retryable:raise
        print("Ollama no respondió; paso a Colab autorizado (solo este pedido, sin historial).",file=sys.stderr)
    return "colab",colab(messages[-1:])

def bounded(low,high):
    def convert(s):
        v=int(s)
        if not low<=v<=high:raise argparse.ArgumentTypeError(f"usa un entero de {low} a {high}")
        return v
    return convert

def main(argv=None,env=None):
    env=os.environ if env is None else env
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend",choices=("local","colab","auto"),default="local")
    parser.add_argument("--permitir-colab",action="store_true",help="En auto, autoriza reenviar el pedido a tu Colab si Ollama no responde.")
    parser.add_argument("--model",default=env.get("OLLAMA_MODEL","qwen2.5-coder:3b"))
    parser.add_argument("--prompt",help="Un solo pedido. Sin este argumento abre chat interactivo.")
    parser.add_argument("--timeout",type=bounded(1,180),default=90)
    parser.add_argument("--local-timeout",type=bounded(1,180),default=30)
    parser.add_argument("--contexto",type=bounded(512,8192),default=2048)
    parser.add_argument("--respuesta",type=bounded(32,1024),default=256)
    a=parser.parse_args(argv)
    if not re.fullmatch(r"[A-Za-z0-9_.:/-]{1,100}",a.model): parser.error("Nombre de modelo inválido.")
    history=[]
    while True:
        try:
            prompt=a.prompt if a.prompt is not None else input("tú> ")
        except (EOFError,KeyboardInterrupt):
            return 0
        prompt=prompt.strip()
        if a.prompt is None and prompt.casefold() in ("/salir","/exit"):return 0
        if a.prompt is None and prompt.casefold()=="/limpiar":
            history.clear()
            continue
        try:
            if not prompt or len(prompt)>MAX_PROMPT:raise Failure(f"Usa entre 1 y {MAX_PROMPT} caracteres.")
            # Only completed turns go into the history. Do not copy prior local
            # chat to Colab on a fallback: remote receives only this request.
            messages=(history+[{"role":"user","content":prompt}])[-MAX_MESSAGES:]
            start=time.monotonic()
            used,answer=ask(a,messages,env)
            token=env.get("COLAB_INFERENCE_TOKEN","")
            if token: answer=answer.replace(token,"[credencial omitida]")
            safe="".join(c for c in answer if c in "\n\t" or 32<=ord(c)<127 or ord(c)>=160)
            print(f"ia> {safe}")
            print(f"Motor: {used} · {round((time.monotonic()-start)*1000)} ms",file=sys.stderr)
            history=(messages+[{"role":"assistant","content":answer}])[-MAX_MESSAGES:]
            if a.prompt is not None:return 0
        except Failure as err:
            print("IA32: "+str(err),file=sys.stderr)
            if a.prompt is not None:return 1

if __name__=="__main__":raise SystemExit(main())
