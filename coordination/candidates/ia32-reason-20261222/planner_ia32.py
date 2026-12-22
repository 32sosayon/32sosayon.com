#!/usr/bin/env python3
"""Planificador local IA32. No interpreta instrucciones ejecutables del modelo."""
import argparse
import hashlib
import http.client
import json
import os
from pathlib import Path
import signal
import time
from urllib.parse import urlsplit

DEFAULT_ENDPOINT = "http://127.0.0.1:11437/api/chat"
MODELS = ("qwen2.5:0.5b", "qwen2.5:1.5b", "qwen2.5-coder:0.5b",
          "qwen2.5-coder:1.5b", "qwen3:0.6b", "gemma3:1b", "llama3.2:1b")
RUNNER_SHA256 = "f5ee3665948d77cb24c257d9bb7f39953140233512e28b7b6e0dbcf96a9b56e4"
MAX_HTTP = 16384
MAX_PROPOSAL = 512
PROMPT = ("Eres IA32. Elige una única tarea local permitida: mesh-qa "
          "(verificar las mallas candidatas con pruebas aprobadas) o abstain "
          "(no actuar si no hay evidencia). Devuelve exclusivamente JSON, "
          "sin markdown ni claves adicionales: "
          '{"task":"mesh-qa","reason":"motivo breve en español"}'
          ' o {"task":"abstain","reason":"motivo breve en español"}. '
          "No propongas comandos, rutas ni otros trabajos. "
          "Contexto: existe un candidato de malla pendiente de verificación.")

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("JSON con claves duplicadas")
        result[key] = value
    return result

def strict_json(raw):
    def reject_constant(value):
        raise ValueError("JSON no finito")
    return json.loads(raw, object_pairs_hook=unique_object,
                      parse_constant=reject_constant)

def proposal(text):
    if not isinstance(text, str):
        raise ValueError("Propuesta no textual")
    raw = text.encode("utf-8", errors="strict")
    if len(raw) > MAX_PROPOSAL:
        raise ValueError("Propuesta demasiado larga")
    obj = strict_json(raw.decode("utf-8"))
    if not isinstance(obj, dict) or set(obj) != {"task", "reason"}:
        raise ValueError("Esquema de propuesta inválido")
    task, reason = obj["task"], obj["reason"]
    if task not in ("mesh-qa", "abstain"):
        raise ValueError("Tarea fuera del registro")
    if (not isinstance(reason, str) or not reason.strip() or len(reason) > 240
            or not all(c.isprintable() for c in reason)):
        raise ValueError("Motivo inválido")
    return obj, hashlib.sha256(raw).hexdigest()

def endpoint_parts(endpoint):
    if not isinstance(endpoint,str) or any(c.isspace() for c in endpoint):
        raise ValueError("Endpoint inválido")
    u = urlsplit(endpoint)
    if (u.scheme != "http" or u.hostname not in ("127.0.0.1", "::1")
            or u.username is not None or u.password is not None
            or u.path != "/api/chat" or u.query or u.fragment
            or u.port is None):
        raise ValueError("Solo Ollama HTTP loopback con puerto explícito")
    return u.hostname, u.port

def request_proposal(endpoint, model, timeout):
    if model not in MODELS or not 0.1 <= timeout <= 30:
        raise ValueError("Modelo o tiempo fuera de los límites")
    host, port = endpoint_parts(endpoint)
    body = json.dumps({
        "model": model, "stream": False, "format": "json",
        "messages": [{"role":"user", "content":PROMPT}],
        "options": {"temperature":0, "num_predict":96, "num_ctx":1024}
    }, ensure_ascii=False).encode("utf-8")
    conn = http.client.HTTPConnection(host, port, timeout=timeout)
    # El timeout de socket limita cada operación; la alarma POSIX limita
    # además el total (incluida una respuesta que entrega bytes lentamente).
    def alarm(_sig, _frame):
        raise TimeoutError("Tiempo total agotado")
    old = signal.signal(signal.SIGALRM, alarm)
    try:
        if any(signal.getitimer(signal.ITIMER_REAL)):
            raise RuntimeError("Temporizador ocupado")
        signal.setitimer(signal.ITIMER_REAL, timeout)
        try:
            conn.request("POST", "/api/chat", body=body,
                         headers={"Content-Type":"application/json","Connection":"close"})
            with conn.getresponse() as response:
                if response.status != 200:
                    raise ValueError("HTTP no válido; no se siguen redirecciones")
                raw = response.read(MAX_HTTP + 1)
                if len(raw) > MAX_HTTP:
                    raise ValueError("Respuesta HTTP demasiado grande")
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)
    finally:
        conn.close()
        signal.signal(signal.SIGALRM, old)
    obj = strict_json(raw.decode("utf-8","strict"))
    if not isinstance(obj, dict) or obj.get("done") is not True:
        raise ValueError("Respuesta de Ollama incompleta")
    msg = obj.get("message")
    if not isinstance(msg, dict) or msg.get("role") != "assistant":
        raise ValueError("Mensaje de Ollama inválido")
    return proposal(msg.get("content"))

def execute_trusted_task(task):
    if task != "mesh-qa":
        raise ValueError("Tarea no ejecutable")
    path = Path(__file__).resolve().with_name("runner_ia32.py")
    if path.is_symlink() or not path.is_file():
        raise ValueError("Runner no confiable")
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != RUNNER_SHA256:
        raise ValueError("Runner distinto del candidato aprobado")
    # Ejecutar exactamente los bytes comprobados, sin importar módulos
    # arbitrarios ni confiar en pycache. El directorio debe ser del operador.
    ns = {"__file__":str(path), "__name__":"runner_ia32"}
    exec(compile(raw, str(path), "exec"), ns)
    return ns["run"](task)

def save_evidence(data):
    path = Path(__file__).resolve().parent / ("evidencia-planner-"+str(time.time_ns())+".json")
    fd = os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    with os.fdopen(fd,"w",encoding="utf-8") as f:
        f.write(json.dumps(data,ensure_ascii=False)+"\n")

def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    group = p.add_mutually_exclusive_group()
    group.add_argument("--plan",action="store_true",help="solo propuesta simulada (predeterminado)")
    group.add_argument("--run",action="store_true",help="consultar Ollama loopback y ejecutar tarea permitida")
    p.add_argument("--mock",help="JSON simulado; solo plan sin ejecución")
    p.add_argument("--endpoint",default=DEFAULT_ENDPOINT)
    p.add_argument("--model",choices=MODELS,default=MODELS[0])
    p.add_argument("--timeout",type=float,default=20)
    p.add_argument("--evidencia",action="store_true",help="guardar JSON privado con nombre exclusivo")
    a = p.parse_args(argv)
    if a.run and a.mock is not None:
        p.error("--mock no permite ejecutar ni consultar Ollama")
    evidence = {"modo":"run" if a.run else "plan",
                "fuente":"respuesta HTTP de Ollama loopback" if a.run else "simulación sin modelo",
                "modelo":a.model if a.run else None, "propuesta":None,
                "sha256_propuesta":None, "resultado_runner":None, "aprobado":False}
    code = 1
    try:
        if a.run:
            data,digest=request_proposal(a.endpoint,a.model,a.timeout)
        else:
            data,digest=proposal(a.mock if a.mock is not None else
                                 '{"task":"abstain","reason":"No se consultó un modelo local."}')
        evidence.update(propuesta=data,sha256_propuesta=digest)
        if a.run and data["task"] == "mesh-qa":
            result=execute_trusted_task(data["task"])
            evidence["resultado_runner"]=result
            evidence["aprobado"]=result.get("aprobado") is True
            code=0 if evidence["aprobado"] else 1
        else:
            evidence["estado"]="abstencion" if data["task"]=="abstain" else "solo_plan"
            code=0
    except (ValueError, OSError, RuntimeError, http.client.HTTPException, RecursionError):
        evidence["error"]="Propuesta, conexión o runner rechazado."
    if a.evidencia:
        try:
            save_evidence(evidence)
        except OSError:
            evidence["error_evidencia"]="No se guardó evidencia exclusiva."
            code=1
    print(json.dumps(evidence,ensure_ascii=False))
    return code

if __name__ == "__main__":
    raise SystemExit(main())
