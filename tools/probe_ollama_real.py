#!/usr/bin/env python3
"""Prueba Ollama real en loopback. Sin descargas, credenciales ni cambios de servicio."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import time

ROOT=Path(__file__).resolve().parents[1]
SPEC=importlib.util.spec_from_file_location("coord_cli",ROOT/"cli"/"32ai.py")
cli=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(cli)

def commit_id():
    try:
        x=subprocess.run(["git","rev-parse","HEAD"],cwd=ROOT,capture_output=True,text=True,timeout=3)
        h=x.stdout.strip()
        return h if x.returncode==0 and re.fullmatch(r"[0-9a-f]{40}",h) else None
    except (OSError,subprocess.TimeoutExpired):return None

def probe(url, model, timeout, request=cli.http_json):
    result={"configuracion":{"backend":"ollama-loopback","modelo":model,"timeout_s":timeout,"commit":commit_id()},
            "ejecucion":{"daemon_responde":False,"modelo_listado":False,"turnos":[]},
            "resultado":"pendiente"}
    log=result["ejecucion"]
    try:
        url=cli.checked_url(url,False)
    except cli.ApiError:
        result["resultado"]="URL local no permitida"
        return 2,result
    try:
        listing=request("GET",url+"/api/tags",timeout=3)
    except cli.ApiError:
        result["resultado"]="Ollama no respondió; no se ejecutó inferencia"
        return 2,result
    models=listing.get("models")
    if not isinstance(models,list):
        result["resultado"]="Respuesta incompatible; no se ejecutó inferencia"
        return 2,result
    log["daemon_responde"]=True
    variants={model,model+":latest"} if ":" not in model else {model}
    log["modelo_listado"]=any(type(m)is dict and (m.get("name") in variants or m.get("model") in variants) for m in models)
    if not log["modelo_listado"]:
        result["resultado"]="El modelo no está instalado; no se descargó nada"
        return 2,result
    for i in range(2):
        start=time.monotonic()
        payload={"model":model,"stream":False,
                 "messages":[{"role":"user","content":"Responde solo la palabra LISTO."}],
                 "options":{"num_predict":12,"num_ctx":512,"num_thread":2,"temperature":0}}
        try:
            r=request("POST",url+"/api/chat",payload=payload,timeout=timeout)
            message=r.get("message")
            if type(message) is not dict or type(message.get("content")) is not str:
                raise cli.ApiError("Formato incompatible.")
            answer=message["content"].strip().strip(" .!`*").upper()
            log["turnos"].append({"turno":i+1,"ms":round((time.monotonic()-start)*1000),
                                   "respuesta_no_vacia":bool(answer),"coincide_con_ensayo":answer=="LISTO"})
        except cli.ApiError:
            log["turnos"].append({"turno":i+1,"ms":round((time.monotonic()-start)*1000),"respuesta_no_vacia":False})
            result["resultado"]="Inferencia intentada; no se recibió una respuesta válida"
            return 1,result
    success=all(x["coincide_con_ensayo"] for x in log["turnos"])
    result["resultado"]="Inferencia local confirmada para este ensayo" if success else "El modelo respondió; no siguió exactamente el ensayo"
    return (0 if success else 1),result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--real",action="store_true",required=True,help="Autoriza las dos peticiones locales sintéticas.")
    p.add_argument("--ollama-url",default=os.getenv("OLLAMA_URL","http://127.0.0.1:11434"))
    p.add_argument("--modelo",default=os.getenv("OLLAMA_MODEL","qwen2.5:0.5b"))
    p.add_argument("--timeout",type=int,choices=range(1,181),default=45,metavar="SEGUNDOS")
    a=p.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9_.:/-]{1,100}",a.modelo):p.error("Modelo inválido.")
    rc,r=probe(a.ollama_url,a.modelo,a.timeout)
    print(json.dumps(r,ensure_ascii=False,indent=2))
    return rc
if __name__=="__main__":raise SystemExit(main())
