#!/usr/bin/env python3
"""32SOSAYON CLI: Ollama local + optional Colab HTTP inference endpoint.
No tokens are committed. Colab endpoint must be started manually and reachable via HTTPS.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

def request_json(url, payload=None, timeout=90, headers=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type":"application/json", **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.load(response)

def main():
    parser = argparse.ArgumentParser(description="CLI IA local / Colab 32SOSAYON")
    parser.add_argument("--backend", choices=("local", "colab"), default="local")
    parser.add_argument("--model", default=os.getenv("OLLAMA_MODEL", "qwen2.5-coder:3b"))
    parser.add_argument("--prompt", help="One-shot prompt; omit for interactive chat")
    parser.add_argument("--timeout", type=int, default=90)
    args = parser.parse_args()
    local_url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
    colab_url = os.getenv("COLAB_INFERENCE_URL", "").rstrip("/")
    token = os.getenv("COLAB_INFERENCE_TOKEN", "")
    if args.backend == "colab" and not colab_url:
        parser.error("Define COLAB_INFERENCE_URL pointing to your running HTTPS Colab inference server.")
    if args.backend == "colab" and not colab_url.startswith("https://"):
        parser.error("COLAB_INFERENCE_URL must use HTTPS.")
    messages = []
    print("32SOSAYON CLI — backend:", args.backend, file=sys.stderr)
    while True:
        try:
            prompt = args.prompt if args.prompt is not None else input("tú> ")
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if prompt.strip().lower() in ("/salir", "/exit"):
            break
        if not prompt.strip():
            continue
        messages.append({"role":"user","content":prompt})
        try:
            if args.backend == "local":
                result = request_json(local_url + "/api/chat", {"model":args.model,"messages":messages,"stream":False}, args.timeout)
                answer = result["message"]["content"]
            else:
                headers = {"Authorization":"Bearer " + token} if token else {}
                result = request_json(colab_url + "/chat", {"model":args.model,"messages":messages}, args.timeout, headers)
                answer = result["message"]["content"]
            print("ia>", answer)
            messages.append({"role":"assistant","content":answer})
        except (urllib.error.URLError, TimeoutError, KeyError, ValueError) as exc:
            messages.pop()
            print("Error de conexión o formato:", exc, file=sys.stderr)
            if args.backend == "local":
                print("Verifica: ollama serve ; ollama pull " + args.model, file=sys.stderr)
            else:
                print("Verifica que Colab siga activo y que /chat responda JSON {'message':{'content':'...'}}.", file=sys.stderr)
        if args.prompt is not None:
            break

if __name__ == "__main__":
    main()
