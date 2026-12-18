#!/usr/bin/env python3
"""Probe for an explicitly authorized Colab session, with only synthetic inputs."""
import argparse
import json
import importlib.util
import os
import re
import secrets
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("ia32_canonical_for_probe",ROOT/"cli"/"32ai.py")
cli=importlib.util.module_from_spec(spec)
spec.loader.exec_module(cli)

def ask_canonical(url, token, payload, timeout):
    response=cli.http_json("POST",url+"/v1/chat",{"messages":payload,"temperature":0,"max_tokens":48},headers=cli.bridge_headers(token),timeout=timeout)
    reply=response.get("reply")
    if type(reply) is not str or not reply.strip() or len(reply)>4096:
        raise cli.ApiError("Respuesta inesperada.")
    return reply

def release_id():
    try:
        root=Path(__file__).resolve().parents[1]
        r=subprocess.run(["git","rev-parse","HEAD"],cwd=root,capture_output=True,text=True,timeout=3)
        return r.stdout.strip() if r.returncode==0 and re.fullmatch(r"[0-9a-f]{40}",r.stdout.strip()) else None
    except (OSError,subprocess.TimeoutExpired):
        return None

def main(argv=None, env=None, ask=ask_canonical):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--real",action="store_true",required=True,help="Autoriza enviar dos mensajes sintéticos al Colab configurado.")
    p.add_argument("--timeout",type=int,choices=range(1,181),default=30,metavar="SEGUNDOS")
    a=p.parse_args(argv)
    env=os.environ if env is None else env
    code="IA32-"+secrets.token_hex(4).upper()
    first={"role":"user","content":f"Recuerda el código {code}. Responde únicamente LISTO."}
    second={"role":"user","content":"¿Qué código te pedí recordar? Devuelve únicamente el código."}
    result={"commit":release_id(),"ruta":"colab explícito","turnos":[],"contexto_verificado":False}
    try:
        url=cli.checked_url(env.get("SOSAYON_COLAB_URL",""),True)
        token=env.get("SOSAYON_AGENT_TOKEN","")
        cli.bridge_headers(token)
    except cli.ApiError:
        result["estado"]="sin endpoint o token configurado"
        print(json.dumps(result,ensure_ascii=False))
        return 2
    payload=[first]
    for turn in (1,2):
        before=time.monotonic()
        try:
            reply=ask(url,token,payload,a.timeout)
        except cli.ApiError:
            result["turnos"].append({"turno":turn,"respuesta_valida":False,"recepcion_servidor_confirmada":False,"ms":round((time.monotonic()-before)*1000)})
            result["estado"]="envío intentado; recepción no confirmada"
            print(json.dumps(result,ensure_ascii=False))
            return 1
        result["turnos"].append({"turno":turn,"respuesta_valida":True,"recepcion_servidor_confirmada":True,"ms":round((time.monotonic()-before)*1000)})
        if turn==1:
            payload=[first,{"role":"assistant","content":reply},second]
        else:
            result["contexto_verificado"]=reply.strip().strip("`").strip()==code
    result["estado"]="contexto confirmado" if result["contexto_verificado"] else "respondió, contexto no confirmado"
    print(json.dumps(result,ensure_ascii=False))
    return 0 if result["contexto_verificado"] else 1

if __name__=="__main__":raise SystemExit(main())
