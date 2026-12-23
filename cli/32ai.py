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
import ipaddress
import os
import sys
import time
import urllib.error
import urllib.request
import urllib.parse
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILE = ROOT / "coordination" / "runtime.json"
DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
DEFAULT_MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5-coder:3b")
DEFAULT_TIMEOUT = float(os.environ.get("SOSAYON_TIMEOUT", "180"))
USER_AGENT = "32AI-CLI/1.0"
MAX_REPLY_BYTES = 131072
LLAMA_LOCAL_URL = 'http://127.0.0.1:11437'
LLAMA_LOCAL_MODEL = 'qwen2.5-0.5b-instruct-q4_0.gguf'

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

DIRECT_HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())


class ApiError(RuntimeError):
    def __init__(self, message: str, retryable: bool = False):
        super().__init__(message)
        self.retryable = retryable


def checked_url(raw: str, remote: bool) -> str:
    try:
        u = urllib.parse.urlsplit(raw)
        clean = (u.hostname and not any(c.isspace() or c == chr(92) for c in raw)
                 and "@" not in u.netloc and not u.query and not u.fragment
                 and (u.port is None or u.port > 0))
        if remote and clean and u.scheme == "https":
            return raw.rstrip("/")
        if not remote and clean and u.scheme == "http" and not u.path.strip("/"):
            if u.hostname == "localhost" or ipaddress.ip_address(u.hostname).is_loopback:
                return raw.rstrip("/")
    except ValueError:
        pass
    raise ApiError("Configura una URL HTTPS sin credenciales ni parámetros." if remote
                   else "Ollama debe usar HTTP en localhost o una IP loopback.")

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
        with DIRECT_HTTP.open(request, timeout=timeout) as response:
            raw = response.read(MAX_REPLY_BYTES + 1)
    except urllib.error.HTTPError as exc:
        code = exc.code
        exc.close()
        if 300 <= code < 400:
            raise ApiError("Redirección rechazada. Revisa la URL del puente.") from None
        raise ApiError(f"HTTP {code}", retryable=code in {502, 503, 504}) from None
    except (urllib.error.URLError, OSError, TimeoutError):
        raise ApiError("No se pudo contactar al motor dentro del plazo.", retryable=True) from None

    if len(raw) > MAX_REPLY_BYTES:
        raise ApiError("Respuesta demasiado grande.")
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except (ValueError, UnicodeError):
        raise ApiError("Respuesta no JSON.") from None

    if not isinstance(data, dict):
        raise ApiError("La API devolvió una respuesta JSON no compatible")
    return data


def local_health(base_url: str) -> bool:
    try:
        base_url = checked_url(base_url, False)
        data = http_json("GET", f"{base_url}/api/tags", timeout=2.0)
        return isinstance(data.get("models"), list)
    except Exception:
        return False


def llama_local_health() -> bool:
    """Existing fixed local llama.cpp engine; never starts a service or opens a tunnel."""
    try:
        if http_json('GET', LLAMA_LOCAL_URL+'/health', timeout=2).get('status') != 'ok':
            return False
        data=http_json('GET', LLAMA_LOCAL_URL+'/v1/models', timeout=2).get('data',[])
        return isinstance(data,list) and any(isinstance(m,dict) and m.get('id')==LLAMA_LOCAL_MODEL for m in data)
    except ApiError:
        return False


def llama_local_margin() -> bool:
    try: return os.getloadavg()[0] < max(1, os.cpu_count() or 1)
    except (OSError,AttributeError): return False


def llama_local_chat(messages: list[dict[str,str]]) -> str:
    if not llama_local_margin():
        raise ApiError('El Acer está ocupado. Qwen local espera margen de CPU; no se envió a Colab.')
    mm=messages[-6:]
    if not mm or mm[-1].get('role')!='user' or any(not isinstance(m.get('content'),str) for m in mm):
        raise ApiError('Mensajes locales inválidos.')
    if len(mm[-1]['content'])>3000:raise ApiError('Reduce el mensaje a 3000 caracteres para Qwen local.')
    while len(mm)>1 and sum(len(m['content']) for m in mm)>4000: mm=mm[1:]
    q=http_json('POST',LLAMA_LOCAL_URL+'/v1/chat/completions',{'model':LLAMA_LOCAL_MODEL,'messages':mm,'stream':False,'max_tokens':96,'temperature':.3},timeout=30)
    try: text=q['choices'][0]['message']['content']
    except (KeyError,IndexError,TypeError): raise ApiError('Respuesta de llama.cpp no compatible.') from None
    if not isinstance(text,str) or not text.strip():raise ApiError('Qwen local no devolvió texto.')
    return text.strip()


def bridge_health(base_url: str) -> dict[str, Any]:
    return http_json("GET", f"{checked_url(base_url, True)}/health", timeout=8.0)


def bridge_headers(token: str | None) -> dict[str, str]:
    if not token or len(token) > 4096 or not token.isascii() or any(ord(x) < 33 or ord(x) > 126 for x in token):
        raise ApiError("Define SOSAYON_AGENT_TOKEN de sesión en tu entorno.")
    return {"X-32AI-Token": token}


def resolve_colab_url(explicit: str | None) -> str | None:
    # The tracked runtime document is informational, not an authorized destination.
    value = explicit or os.environ.get("SOSAYON_COLAB_URL", "")
    return checked_url(value, True) if value else None


def resolve_token(explicit: str | None) -> str | None:
    return explicit or os.environ.get("SOSAYON_AGENT_TOKEN") or None


def choose_backend(args) -> tuple[str, str]:
    backend = args.backend

    if backend == "local":
        if local_health(args.ollama_url):return "local", args.ollama_url
        if llama_local_health():return 'llama-local',LLAMA_LOCAL_URL
        raise ApiError('No responde Ollama ni el Qwen local existente. No se consultó Colab.')

    if backend in {"colab", "bridge"}:
        url = resolve_colab_url(args.url)
        if not url:
            raise ApiError(
                "No hay URL de Colab. Usa --url, SOSAYON_COLAB_URL "
                "con la URL de tu sesión. No se usa la URL de Git automáticamente."
            )
        bridge_health(url)
        return "bridge", url

    if local_health(args.ollama_url):
        return "local", args.ollama_url
    if llama_local_health():
        return 'llama-local',LLAMA_LOCAL_URL

    if not args.permitir_colab:
        raise ApiError("Ollama no responde. No se envió el pedido a Colab. Para autorizarlo usa --permitir-colab.")
    url = resolve_colab_url(args.url)
    if url:
        bridge_health(url)
        return "bridge", url

    raise ApiError(
        "No hay backend disponible. Ollama local no responde y no hay "
        "puente Colab activo."
    )


def local_chat(base_url: str, model: str, messages: list[dict[str, str]], timeout: float = DEFAULT_TIMEOUT) -> str:
    data = http_json(
        "POST",
        f"{base_url.rstrip('/')}/api/chat",
        {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {"temperature": 0.3, "num_predict": 1200},
        },
        timeout=timeout,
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
    if backend == 'llama-local':
        return llama_local_chat(messages), f'local-llama:{LLAMA_LOCAL_MODEL}'
    if backend == "local":
        try:
            reply = local_chat(url, args.model, messages, args.plazo_local if args.backend == "auto" else DEFAULT_TIMEOUT)
            if not reply:
                raise ApiError("Ollama devolvió una respuesta vacía.")
            return reply, f"local:{args.model}"
        except ApiError as exc:
            if args.backend != "auto" or not args.permitir_colab or not exc.retryable:
                raise
            url = resolve_colab_url(args.url)
            if not url:
                raise ApiError("Ollama no respondió y falta tu URL explícita de Colab.") from None
            bridge_health(url)

    token = resolve_token(None)
    # Never forward previous local turns when routing automatically.
    payload = messages[-1:] if args.backend == "auto" else messages
    reply = bridge_chat(url, token, payload)
    if token:
        reply = reply.replace(token, "[credencial omitida]")
    if not reply:
        raise ApiError("El puente devolvió una respuesta vacía.")
    return reply, "colab"


def remote_opt_in(args) -> bool:
    return args.backend in ('colab', 'bridge') or (args.backend == 'auto' and args.permitir_colab)


def command_health(args) -> int:
    runtime = read_runtime()
    local_ok = local_health(args.ollama_url)
    llama_ok = llama_local_health()
    colab_url = None
    colab = None
    colab_error = None
    if remote_opt_in(args):
        try:
            colab_url = resolve_colab_url(args.url)
            if colab_url:
                colab = bridge_health(colab_url)
        except ApiError as exc:
            colab_error = str(exc)

    result = {
        "local": {
            "ok": local_ok or llama_ok,
            "ollama": local_ok,
            "llama_cpp": llama_ok,
            "llama_modelo": LLAMA_LOCAL_MODEL if llama_ok else None,
            "llama_cpu_disponible": llama_local_margin() if llama_ok else False,
            "url": args.ollama_url if local_ok or not llama_ok else LLAMA_LOCAL_URL,
            "model": args.model if local_ok or not llama_ok else LLAMA_LOCAL_MODEL,
            "ollama_url": args.ollama_url,
            "llama_url": LLAMA_LOCAL_URL,
        },
        "colab": {
            "consultado": remote_opt_in(args),
            "configurado": bool(colab_url),
            "health": bool(colab),
            "error": colab_error,
        },
        "runtime_file": str(RUNTIME_FILE),
        "runtime_indica_colab": isinstance(runtime.get("colab_url"),str) and bool(runtime["colab_url"]),
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0 if local_ok or llama_ok or colab else 2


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
        print(f"[route={route}]", file=sys.stderr)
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
        except ApiError as exc:
            history.pop()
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
    if not remote_opt_in(args):
        raise ApiError("El desarrollo remoto está desactivado. Elige explícitamente --backend colab o bridge si lo necesitas.")
    url = resolve_colab_url(args.url)
    if not url:
        raise ApiError(
            "El borrador dev necesita el puente Colab/bridge activo. "
            "Ejecuta el notebook o usa --url."
        )

    token = resolve_token(None)
    if not token:
        raise ApiError(
            "El comando dev requiere SOSAYON_AGENT_TOKEN. "
            "No guardes ese token dentro del repositorio."
        )

    result = http_json(
        "POST",
        f"{url}/v1/dev/task",
        {
            "instruction": args.instruction,
            "source": "cli",
            "priority": args.priority,
            "commit": False,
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
        default="auto",
    )
    parser.add_argument("--url", help="URL HTTPS del puente Colab elegido por el usuario")
    parser.add_argument("--permitir-colab", action="store_true", help="En auto, permite enviar solo el pedido actual al puente Colab.")
    parser.add_argument("--plazo-local", type=int, choices=range(1, 181), default=30, metavar="SEGUNDOS", help="Tiempo máximo de Ollama en auto.")
    parser.add_argument("--ollama-url", default=DEFAULT_OLLAMA_URL)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("-v", "--verbose", action="store_true")

    sub = parser.add_subparsers(dest="command", required=True)

    from deskdive_local import add_parser as add_desktop_parser
    add_desktop_parser(sub)

    health = sub.add_parser("health", help="Comprueba IA local y puente Colab")
    health.set_defaults(func=command_health)

    chat = sub.add_parser("chat", help="Chat interactivo o de una sola pregunta")
    chat.add_argument("prompt", nargs="?")
    chat.set_defaults(func=command_chat)

    run = sub.add_parser("run", help="Ejecuta una instrucción rápida con backend automático")
    run.add_argument("instruction")
    run.set_defaults(func=command_run)

    dev = sub.add_parser("dev", help="Prepara una tarea de desarrollo en el puente, sin commit automático")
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
