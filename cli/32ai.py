#!/usr/bin/env python3
"""
32AI CLI
Cliente único para IA local (Ollama), Colab y tareas de desarrollo Git.

Ejemplos:
  python cli/32ai.py health
  python cli/32ai.py chat
  python cli/32ai.py chat "optimiza la experiencia"
  python cli/32ai.py --backend local chat "hola"
  python cli/32ai.py --backend colab --url https://... chat "hola"
  python cli/32ai.py dev "agrega telemetría FPS al panel"
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILE = ROOT / "coordination" / "runtime.json"
DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
DEFAULT_MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5-coder:3b")
DEFAULT_TIMEOUT = float(os.environ.get("SOSAYON_TIMEOUT", "180"))
USER_AGENT = "32AI-CLI/1.0"


class ApiError(RuntimeError):
    pass


def read_runtime() -> dict[str, Any]:
    if not RUNTIME_FILE.exists():
        return {}
    try:
        data = json.loads(RUNTIME_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def http_json(
    method: str,
    url: str,
    payload: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    timeout: float = DEFAULT_TIMEOUT,
) -> dict[str, Any]:
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    req_headers = {
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
    }
    if body is not None:
        req_headers["Content-Type"] = "application/json"
    if headers:
        req_headers.update(headers)

    request = urllib.request.Request(
        url,
        data=body,
        method=method.upper(),
        headers=req_headers,
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise ApiError(f"HTTP {exc.code}: {detail[:500]}") from exc
    except urllib.error.URLError as exc:
        raise ApiError(str(exc.reason)) from exc

    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ApiError(f"Respuesta no JSON: {raw[:300]}") from exc

    if not isinstance(data, dict):
        raise ApiError("La API devolvió una respuesta JSON no compatible")
    return data


def local_health(base_url: str) -> bool:
    try:
        data = http_json("GET", f"{base_url}/api/tags", timeout=2.0)
        return isinstance(data.get("models"), list)
    except Exception:
        return False


def bridge_health(base_url: str) -> dict[str, Any]:
    return http_json("GET", f"{base_url.rstrip('/')}/health", timeout=8.0)


def bridge_headers(token: str | None) -> dict[str, str]:
    if not token:
        return {}
    return {"X-32AI-Token": token}


def resolve_colab_url(explicit: str | None) -> str | None:
    if explicit:
        return explicit.rstrip("/")

    env_url = os.environ.get("SOSAYON_COLAB_URL", "").strip()
    if env_url:
        return env_url.rstrip("/")

    runtime = read_runtime()
    url = str(runtime.get("colab_url", "")).strip()
    if url:
        return url.rstrip("/")

    return None


def resolve_token(explicit: str | None) -> str | None:
    if explicit:
        return explicit
    value = os.environ.get("SOSAYON_AGENT_TOKEN", "").strip()
    return value or None


def choose_backend(args) -> tuple[str, str]:
    backend = args.backend

    if backend == "local":
        if not local_health(args.ollama_url):
            raise ApiError(
                f"Ollama no responde en {args.ollama_url}. "
                "Inicia ollama serve o usa --backend colab."
            )
        return "local", args.ollama_url

    if backend in {"colab", "bridge"}:
        url = resolve_colab_url(args.url)
        if not url:
            raise ApiError(
                "No hay URL de Colab. Usa --url, SOSAYON_COLAB_URL "
                "o ejecuta el notebook para publicar coordination/runtime.json."
            )
        bridge_health(url)
        return "bridge", url

    if local_health(args.ollama_url):
        return "local", args.ollama_url

    url = resolve_colab_url(args.url)
    if url:
        try:
            bridge_health(url)
            return "bridge", url
        except Exception:
            pass

    raise ApiError(
        "No hay backend disponible. Ollama local no responde y no hay "
        "puente Colab activo."
    )


def local_chat(base_url: str, model: str, messages: list[dict[str, str]]) -> str:
    data = http_json(
        "POST",
        f"{base_url.rstrip('/')}/api/chat",
        {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {"temperature": 0.3, "num_predict": 1200},
        },
    )
    return str(data.get("message", {}).get("content", "")).strip()


def bridge_chat(
    base_url: str,
    token: str | None,
    messages: list[dict[str, str]],
) -> str:
    data = http_json(
        "POST",
        f"{base_url.rstrip('/')}/v1/chat",
        {
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": 1200,
        },
        headers=bridge_headers(token),
    )
    return str(data.get("reply", "")).strip()


def chat_once(args, messages: list[dict[str, str]]) -> tuple[str, str]:
    backend, url = choose_backend(args)
    if backend == "local":
        reply = local_chat(url, args.model, messages)
        return reply, f"local:{args.model}"

    token = resolve_token(args.token)
    reply = bridge_chat(url, token, messages)
    return reply, f"bridge:{url}"


def command_health(args) -> int:
    runtime = read_runtime()
    local_ok = local_health(args.ollama_url)
    colab_url = resolve_colab_url(args.url)
    colab = None
    colab_error = None

    if colab_url:
        try:
            colab = bridge_health(colab_url)
        except Exception as exc:
            colab_error = str(exc)

    result = {
        "local": {
            "ok": local_ok,
            "url": args.ollama_url,
            "model": args.model,
        },
        "colab": {
            "url": colab_url,
            "health": colab,
            "error": colab_error,
        },
        "runtime_file": str(RUNTIME_FILE),
        "runtime": runtime,
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0 if local_ok or colab else 2


def command_chat(args) -> int:
    history: list[dict[str, str]] = [
        {
            "role": "system",
            "content": (
                "Eres 32AI, asistente técnico del proyecto 32sosayon.com. "
                "Sé preciso. No afirmes que modificaste Git si no se ejecutó una acción."
            ),
        }
    ]

    if args.prompt:
        history.append({"role": "user", "content": args.prompt})
        reply, route = chat_once(args, history)
        print(reply)
        if args.verbose:
            print(f"\n[route={route}]", file=sys.stderr)
        return 0

    print("32AI CLI. Escribe /exit para salir, /health para comprobar rutas.")
    while True:
        try:
            prompt = input("32ai> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return 0

        if not prompt:
            continue
        if prompt in {"/exit", "/quit", "exit", "quit"}:
            return 0
        if prompt == "/health":
            command_health(args)
            continue

        history.append({"role": "user", "content": prompt})
        try:
            started = time.perf_counter()
            reply, route = chat_once(args, history)
            elapsed = time.perf_counter() - started
        except Exception as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            continue

        history.append({"role": "assistant", "content": reply})
        print(reply)
        if args.verbose:
            print(f"[route={route} latency={elapsed:.2f}s]", file=sys.stderr)

        if len(history) > 20:
            history = [history[0], *history[-18:]]

    return 0


def command_dev(args) -> int:
    url = resolve_colab_url(args.url)
    if not url:
        raise ApiError(
            "El comando dev necesita el puente Colab/bridge activo. "
            "Ejecuta el notebook o usa --url."
        )

    token = resolve_token(args.token)
    if not token:
        raise ApiError(
            "El comando dev requiere SOSAYON_AGENT_TOKEN o --token. "
            "No guardes ese token dentro del repositorio."
        )

    result = http_json(
        "POST",
        f"{url}/v1/dev/task",
        {
            "instruction": args.instruction,
            "source": "cli",
            "priority": args.priority,
            "commit": not args.no_commit,
        },
        headers=bridge_headers(token),
    )
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


def command_run(args) -> int:
    """
    Alias rápido pensado como 'run' del flujo 32AI:
    detecta backend y ejecuta una sola instrucción.
    """
    args.prompt = args.instruction
    return command_chat(args)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="32ai",
        description="CLI unificado para IA local, Colab y desarrollo 32SOSAYON.",
    )
    parser.add_argument(
        "--backend",
        choices=["auto", "local", "colab", "bridge"],
        default=os.environ.get("SOSAYON_BACKEND", "auto"),
    )
    parser.add_argument("--url", help="URL HTTPS del puente Colab")
    parser.add_argument("--token", help="Token de sesión; mejor usar SOSAYON_AGENT_TOKEN")
    parser.add_argument("--ollama-url", default=DEFAULT_OLLAMA_URL)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("-v", "--verbose", action="store_true")

    sub = parser.add_subparsers(dest="command", required=True)

    health = sub.add_parser("health", help="Comprueba IA local y puente Colab")
    health.set_defaults(func=command_health)

    chat = sub.add_parser("chat", help="Chat interactivo o de una sola pregunta")
    chat.add_argument("prompt", nargs="?")
    chat.set_defaults(func=command_chat)

    run = sub.add_parser("run", help="Ejecuta una instrucción rápida con backend automático")
    run.add_argument("instruction")
    run.set_defaults(func=command_run)

    dev = sub.add_parser("dev", help="Encola una tarea de desarrollo en la rama Git")
    dev.add_argument("instruction")
    dev.add_argument("--priority", choices=["low", "normal", "high"], default="normal")
    dev.add_argument("--no-commit", action="store_true")
    dev.set_defaults(func=command_dev)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    try:
        return int(args.func(args))
    except ApiError as exc:
        print(f"32AI ERROR: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
