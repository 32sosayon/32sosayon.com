#!/usr/bin/env python3
"""
32AI Bridge Server.
Unifica Ollama local, Transformers en Colab, la web y la cola Git de desarrollo.
No guarda secretos en el repositorio.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Literal

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from dev_agent import DevAgentError, execute as execute_dev_agent

ROOT = Path(os.environ.get("SOSAYON_REPO", Path(__file__).resolve().parents[1])).resolve()
BRANCH = os.environ.get("SOSAYON_BRANCH", "coordination/live-dev")
MODEL_MODE = os.environ.get("SOSAYON_MODEL_MODE", "auto").strip().lower()
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5-coder:3b")
HF_MODEL = os.environ.get("HF_MODEL", "Qwen/Qwen2.5-Coder-1.5B-Instruct")
AGENT_TOKEN = os.environ.get("SOSAYON_AGENT_TOKEN", "").strip()
ALLOW_ANON_CHAT = os.environ.get("SOSAYON_ALLOW_ANON_CHAT", "0") == "1"
MAX_CONTEXT_CHARS = int(os.environ.get("SOSAYON_MAX_CONTEXT_CHARS", "16000"))

DEFAULT_ORIGINS = [
    "https://32sosayon.com",
    "https://www.32sosayon.com",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
]
ALLOWED_ORIGINS = [
    x.strip()
    for x in os.environ.get("SOSAYON_ALLOWED_ORIGINS", ",".join(DEFAULT_ORIGINS)).split(",")
    if x.strip()
]

app = FastAPI(title="32AI Bridge", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-32AI-Token"],
)


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=24000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    temperature: float = Field(default=0.3, ge=0.0, le=1.5)
    max_tokens: int = Field(default=900, ge=64, le=4096)


class IntentRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    page_state: dict[str, Any] = Field(default_factory=dict)


class DevTaskRequest(BaseModel):
    instruction: str = Field(min_length=3, max_length=12000)
    source: str = Field(default="web", max_length=64)
    priority: Literal["low", "normal", "high"] = "normal"
    commit: bool = True
    autorun: bool = False


class Provider:
    name = "unavailable"

    async def generate(
        self,
        messages: list[dict[str, str]],
        temperature: float,
        max_tokens: int,
    ) -> str:
        raise NotImplementedError


class OllamaProvider(Provider):
    name = "ollama"

    def __init__(self, base_url: str, model: str):
        self.base_url = base_url
        self.model = model

    async def available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=2.0) as client:
                response = await client.get(f"{self.base_url}/api/tags")
                return response.is_success
        except Exception:
            return False

    async def generate(self, messages, temperature, max_tokens):
        payload = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "options": {"temperature": temperature, "num_predict": max_tokens},
        }
        async with httpx.AsyncClient(timeout=180.0) as client:
            response = await client.post(f"{self.base_url}/api/chat", json=payload)
            if not response.is_success:
                raise HTTPException(502, f"Ollama respondió HTTP {response.status_code}")
            data = response.json()
        return str(data.get("message", {}).get("content", "")).strip()


class TransformersProvider(Provider):
    name = "transformers"

    def __init__(self, model_name: str):
        self.model_name = model_name
        self._pipeline = None
        self._lock = asyncio.Lock()

    def _load(self):
        if self._pipeline is not None:
            return self._pipeline
        try:
            import torch
            from transformers import pipeline
        except Exception as exc:
            raise RuntimeError(
                "Falta transformers/torch. Instala transformers accelerate torch"
            ) from exc

        device_map = "auto" if torch.cuda.is_available() else None
        dtype = torch.float16 if torch.cuda.is_available() else torch.float32
        self._pipeline = pipeline(
            "text-generation",
            model=self.model_name,
            device_map=device_map,
            torch_dtype=dtype,
        )
        return self._pipeline

    def _run(self, messages, temperature, max_tokens):
        pipe = self._load()
        output = pipe(
            messages,
            max_new_tokens=max_tokens,
            do_sample=temperature > 0.0,
            temperature=max(temperature, 0.01),
            return_full_text=False,
        )
        if isinstance(output, list) and output:
            generated = output[0].get("generated_text", "")
            if isinstance(generated, list) and generated:
                return str(generated[-1].get("content", "")).strip()
            return str(generated).strip()
        return ""

    async def generate(self, messages, temperature, max_tokens):
        async with self._lock:
            return await asyncio.to_thread(
                self._run, messages, temperature, max_tokens
            )


_provider: Provider | None = None
_provider_lock = asyncio.Lock()


async def get_provider() -> Provider:
    global _provider
    if _provider is not None:
        return _provider

    async with _provider_lock:
        if _provider is not None:
            return _provider

        ollama = OllamaProvider(OLLAMA_URL, OLLAMA_MODEL)
        if MODEL_MODE in ("auto", "ollama") and await ollama.available():
            _provider = ollama
            return _provider

        if MODEL_MODE in ("auto", "transformers", "hf"):
            _provider = TransformersProvider(HF_MODEL)
            return _provider

        raise HTTPException(503, "No hay backend de IA disponible")


def token_ok(received: str | None) -> bool:
    if not AGENT_TOKEN:
        return ALLOW_ANON_CHAT
    if not received:
        return False
    left = hashlib.sha256(received.encode()).digest()
    right = hashlib.sha256(AGENT_TOKEN.encode()).digest()
    return left == right


def extract_token(
    authorization: str | None = Header(default=None),
    x_32ai_token: str | None = Header(default=None),
) -> str | None:
    if x_32ai_token:
        return x_32ai_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def require_chat_token(token: str | None = Depends(extract_token)) -> None:
    if ALLOW_ANON_CHAT and not AGENT_TOKEN:
        return
    if not token_ok(token):
        raise HTTPException(401, "Token de sesión inválido o ausente")


def require_write_token(token: str | None = Depends(extract_token)) -> None:
    if not AGENT_TOKEN:
        raise HTTPException(
            503,
            "SOSAYON_AGENT_TOKEN no está configurado; escritura deshabilitada",
        )
    if not token_ok(token):
        raise HTTPException(401, "Token de agente inválido")


def git(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["git", "-C", str(ROOT), *args],
        text=True,
        capture_output=True,
        check=check,
    )


def current_branch() -> str:
    try:
        return git("branch", "--show-current").stdout.strip()
    except Exception:
        return ""


def safe_page_context(state: dict[str, Any]) -> str:
    allowed = {
        "preset",
        "intensity",
        "quality",
        "fps",
        "phase",
        "galaxy",
        "hudVisible",
        "autopilot",
    }
    clean = {key: state[key] for key in allowed if key in state}
    return json.dumps(clean, ensure_ascii=False)[:3000]


ACTION_SCHEMA = """
Devuelve SOLO JSON válido con esta forma:
{
  "reply": "respuesta breve en español",
  "actions": [
    {"type":"set_preset","value":"photoreal|cinematic|cosmic"},
    {"type":"set_intensity","value":0},
    {"type":"set_quality","value":"auto|0.5|0.7|0.9|1.0"},
    {"type":"toggle_hud","value":true},
    {"type":"set_autopilot","value":true},
    {"type":"queue_dev_task","instruction":"cambio de código solicitado"}
  ]
}
Usa solo acciones necesarias. queue_dev_task es para cambios estructurales.
"""


def parse_json_object(text: str) -> dict[str, Any]:
    raw = text.strip()
    fence = chr(96) * 3
    if raw.startswith(fence):
        raw = raw[len(fence):].lstrip()
        if raw.lower().startswith("json"):
            raw = raw[4:].lstrip()
        if raw.endswith(fence):
            raw = raw[:-len(fence)].rstrip()
    try:
        obj = json.loads(raw)
        return obj if isinstance(obj, dict) else {}
    except Exception:
        match = re.search(r"\{.*\}", raw, flags=re.S)
        if not match:
            return {}
        try:
            obj = json.loads(match.group(0))
            return obj if isinstance(obj, dict) else {}
        except Exception:
            return {}


def normalize_actions(actions: Any) -> list[dict[str, Any]]:
    if not isinstance(actions, list):
        return []
    output: list[dict[str, Any]] = []

    for action in actions[:8]:
        if not isinstance(action, dict):
            continue

        kind = action.get("type")
        value = action.get("value")

        if kind == "set_preset" and value in {"photoreal", "cinematic", "cosmic"}:
            output.append({"type": kind, "value": value})
        elif kind == "set_intensity":
            try:
                output.append({"type": kind, "value": max(0, min(100, int(value)))})
            except Exception:
                pass
        elif kind == "set_quality" and str(value) in {"auto", "0.5", "0.7", "0.9", "1.0"}:
            output.append({"type": kind, "value": str(value)})
        elif kind in {"toggle_hud", "set_autopilot"} and isinstance(value, bool):
            output.append({"type": kind, "value": value})
        elif kind == "queue_dev_task":
            instruction = str(action.get("instruction", "")).strip()
            if instruction:
                output.append({"type": kind, "instruction": instruction[:4000]})

    return output


def write_dev_task(req: DevTaskRequest) -> dict[str, Any]:
    if req.commit and current_branch() != BRANCH:
        raise HTTPException(
            409,
            "Repositorio debe estar en la rama de coordinación antes de escribir",
        )

    now = time.time()
    stamp = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime(now))
    digest = hashlib.sha1(
        f"{stamp}:{req.source}:{req.instruction}".encode("utf-8")
    ).hexdigest()[:10]
    task_id = f"{stamp}-{digest}"

    task_dir = ROOT / "coordination" / "tasks"
    task_dir.mkdir(parents=True, exist_ok=True)
    relative = Path("coordination") / "tasks" / f"{task_id}.json"
    path = ROOT / relative

    payload = {
        "id": task_id,
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now)),
        "source": req.source,
        "priority": req.priority,
        "state": "queued",
        "instruction": req.instruction,
        "branch": BRANCH,
    }
    path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    commit_sha = None
    if req.commit:
        git("add", str(relative))
        diff = git("diff", "--cached", "--quiet", check=False)
        if diff.returncode != 0:
            git("commit", "-m", f"coord: queue AI dev task {task_id}")
            commit_sha = git("rev-parse", "HEAD").stdout.strip()
            if os.environ.get("SOSAYON_AUTO_PUSH", "0") == "1":
                git("push", "origin", BRANCH)

    return {"task": payload, "commit_sha": commit_sha}


@app.get("/health")
async def health():
    provider_name = "not_loaded"
    try:
        provider_name = (await get_provider()).name
    except Exception:
        provider_name = "unavailable"

    return {
        "ok": True,
        "service": "32AI Bridge",
        "provider": provider_name,
        "branch": current_branch(),
        "write_enabled": bool(AGENT_TOKEN),
        "repo": str(ROOT),
    }


@app.post("/v1/chat", dependencies=[Depends(require_chat_token)])
async def chat(req: ChatRequest):
    provider = await get_provider()
    messages = [message.model_dump() for message in req.messages]
    answer = await provider.generate(messages, req.temperature, req.max_tokens)
    return {"reply": answer, "provider": provider.name}


@app.post("/v1/intent", dependencies=[Depends(require_chat_token)])
async def intent(req: IntentRequest):
    provider = await get_provider()
    system = (
        "Eres la IA de control de 32sosayon.com. Interpreta la intención del usuario "
        "y el estado actual de la experiencia. No inventes que modificaste archivos. "
        "Usa queue_dev_task solo cuando la petición exige cambios estructurales.\n"
        + ACTION_SCHEMA
    )
    user = (
        f"ESTADO_PAGINA={safe_page_context(req.page_state)}\n"
        f"PETICION_USUARIO={req.message}"
    )
    raw = await provider.generate(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        0.15,
        900,
    )
    data = parse_json_object(raw)
    reply = str(data.get("reply") or "Entendido.").strip()[:4000]
    actions = normalize_actions(data.get("actions"))
    return {"reply": reply, "actions": actions, "provider": provider.name}


@app.post("/v1/dev/task", dependencies=[Depends(require_write_token)])
async def dev_task(req: DevTaskRequest):
    if req.autorun and not req.commit:
        raise HTTPException(400, "autorun requiere commit=true")

    queued = write_dev_task(req)
    if not req.autorun:
        return {**queued, "autorun": False}

    task_id = queued["task"]["id"]
    task_path = ROOT / "coordination" / "tasks" / f"{task_id}.json"
    provider = await get_provider()

    try:
        result = await execute_dev_agent(
            ROOT,
            BRANCH,
            req.instruction,
            provider.generate,
            auto_push=False,
        )
        task = queued["task"]
        task["state"] = "done"
        task["result"] = {
            "summary": result["summary"],
            "files": result["files"],
            "commit_sha": result["commit_sha"],
            "validation": result["validation"],
        }
        task_path.write_text(
            json.dumps(task, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        git("add", str(task_path.relative_to(ROOT)))
        git("commit", "-m", f"coord: complete AI dev task {task_id}")

        if os.environ.get("SOSAYON_AUTO_PUSH", "0") == "1":
            git("push", "origin", BRANCH)
            result["pushed"] = True

        return {
            "task": task,
            "queue_commit_sha": queued.get("commit_sha"),
            "autorun": True,
            "development": result,
        }

    except Exception as exc:
        task = queued["task"]
        task["state"] = "failed"
        task["error"] = str(exc)[:2000]
        task_path.write_text(
            json.dumps(task, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        git("add", str(task_path.relative_to(ROOT)))
        git("commit", "-m", f"coord: record failed AI dev task {task_id}", check=False)

        if os.environ.get("SOSAYON_AUTO_PUSH", "0") == "1":
            git("push", "origin", BRANCH, check=False)

        status_code = 422 if isinstance(exc, DevAgentError) else 500
        raise HTTPException(status_code, f"Agente de desarrollo falló: {exc}") from exc


@app.get("/v1/dev/status", dependencies=[Depends(require_write_token)])
async def dev_status():
    status = git("status", "--short", "--branch", check=False)
    return {
        "branch": current_branch(),
        "git_status": status.stdout[-MAX_CONTEXT_CHARS:],
        "target_branch": BRANCH,
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8765"))
    host = os.environ.get("HOST", "127.0.0.1")
    uvicorn.run(app, host=host, port=port)
