#!/usr/bin/env python3
"""
Agente de desarrollo restringido para 32AI.

Recibe una instrucción, entrega contexto acotado al modelo, acepta reemplazos de
archivos de texto, valida los cambios y crea commit únicamente en la rama de
coordinación. Nunca toca main directamente.
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Awaitable, Callable, Any

MAX_FILES = 6
MAX_FILE_BYTES = 220_000
MAX_CONTEXT_PER_FILE = 18_000
MAX_TOTAL_CONTEXT = 70_000

SAFE_PREFIXES = (
    "src/",
    "assets/",
    "ai/",
    "cli/",
    "coordination/",
    "colab/",
)
SAFE_ROOT_FILES = {
    "index.html",
    "styles.css",
    "README.md",
}
DENY_PARTS = {
    ".git",
    ".github",
    ".env",
    "secrets",
    "secret",
    "token",
    "credentials",
    "node_modules",
    "__pycache__",
}

Generator = Callable[[list[dict[str, str]], float, int], Awaitable[str]]


class DevAgentError(RuntimeError):
    pass


def run(root: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        [*args],
        cwd=str(root),
        text=True,
        capture_output=True,
        check=check,
    )


def git(root: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
    return run(root, "git", *args, check=check)


def current_branch(root: Path) -> str:
    return git(root, "branch", "--show-current").stdout.strip()


def path_allowed(relative: str) -> bool:
    normalized = relative.replace("\\", "/").lstrip("/")
    parts = {part.lower() for part in normalized.split("/")}
    if parts & DENY_PARTS:
        return False
    if normalized in SAFE_ROOT_FILES:
        return True
    return any(normalized.startswith(prefix) for prefix in SAFE_PREFIXES)


def file_context(root: Path) -> str:
    preferred = [
        "README.md",
        "index.html",
        "styles.css",
        "src/main.js",
        "src/adaptive.js",
        "src/coordination.js",
        "src/ai-console.js",
        "coordination/status.json",
        "ai/bridge_server.py",
        "cli/32ai.py",
    ]

    chunks: list[str] = []
    used = 0

    for relative in preferred:
        path = root / relative
        if not path.is_file():
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except Exception:
            continue

        text = text[:MAX_CONTEXT_PER_FILE]
        chunk = f"\n===== FILE {relative} =====\n{text}\n"
        if used + len(chunk) > MAX_TOTAL_CONTEXT:
            break
        chunks.append(chunk)
        used += len(chunk)

    return "".join(chunks)


def parse_response(raw: str) -> dict[str, Any]:
    text = raw.strip()
    fence = chr(96) * 3
    if text.startswith(fence):
        text = text[len(fence):].lstrip()
        if text.lower().startswith("json"):
            text = text[4:].lstrip()
        if text.endswith(fence):
            text = text[:-len(fence)].rstrip()

    try:
        data = json.loads(text)
    except Exception:
        start = text.find("{")
        end = text.rfind("}")
        if start < 0 or end <= start:
            raise DevAgentError("El modelo no devolvió JSON de cambios")
        try:
            data = json.loads(text[start:end + 1])
        except Exception as exc:
            raise DevAgentError("JSON de cambios inválido") from exc

    if not isinstance(data, dict):
        raise DevAgentError("Respuesta de cambios no es un objeto")
    return data


def normalize_plan(data: dict[str, Any]) -> tuple[str, list[dict[str, str]]]:
    summary = str(data.get("summary", "cambio generado por 32AI")).strip()[:120]
    files = data.get("files")

    if not isinstance(files, list) or not files:
        raise DevAgentError("El modelo no propuso archivos")
    if len(files) > MAX_FILES:
        raise DevAgentError(f"El modelo propuso más de {MAX_FILES} archivos")

    normalized: list[dict[str, str]] = []
    seen: set[str] = set()

    for item in files:
        if not isinstance(item, dict):
            raise DevAgentError("Entrada de archivo inválida")

        relative = str(item.get("path", "")).replace("\\", "/").lstrip("/")
        content = item.get("content")

        if not relative or relative in seen:
            raise DevAgentError("Ruta vacía o duplicada")
        if not path_allowed(relative):
            raise DevAgentError(f"Ruta no permitida: {relative}")
        if not isinstance(content, str):
            raise DevAgentError(f"Contenido inválido para {relative}")
        if len(content.encode("utf-8")) > MAX_FILE_BYTES:
            raise DevAgentError(f"Archivo demasiado grande: {relative}")

        seen.add(relative)
        normalized.append({"path": relative, "content": content})

    return summary, normalized


def validate_changed_files(root: Path, files: list[dict[str, str]]) -> dict[str, Any]:
    report: dict[str, Any] = {"python": [], "javascript": [], "json": [], "diff_check": None}

    py_files = [item["path"] for item in files if item["path"].endswith(".py")]
    js_files = [item["path"] for item in files if item["path"].endswith(".js")]
    json_files = [
        item["path"]
        for item in files
        if item["path"].endswith(".json") or item["path"].endswith(".ipynb")
    ]

    for relative in py_files:
        result = run(root, "python3", "-m", "py_compile", relative, check=False)
        report["python"].append({"path": relative, "ok": result.returncode == 0})
        if result.returncode != 0:
            raise DevAgentError(f"Python inválido en {relative}: {result.stderr[-1200:]}")

    node = shutil.which("node")
    if node:
        for relative in js_files:
            result = run(root, node, "--check", relative, check=False)
            report["javascript"].append({"path": relative, "ok": result.returncode == 0})
            if result.returncode != 0:
                raise DevAgentError(f"JavaScript inválido en {relative}: {result.stderr[-1200:]}")

    for relative in json_files:
        try:
            json.loads((root / relative).read_text(encoding="utf-8"))
            report["json"].append({"path": relative, "ok": True})
        except Exception as exc:
            raise DevAgentError(f"JSON inválido en {relative}: {exc}") from exc

    diff_check = git(root, "diff", "--check", check=False)
    report["diff_check"] = diff_check.returncode == 0
    if diff_check.returncode != 0:
        raise DevAgentError("git diff --check falló: " + diff_check.stdout[-1200:])

    return report


def restore(root: Path, touched: list[str], originally_tracked: set[str]) -> None:
    tracked = [path for path in touched if path in originally_tracked]
    untracked = [path for path in touched if path not in originally_tracked]

    if tracked:
        git(root, "restore", "--worktree", "--staged", "--", *tracked, check=False)

    for relative in untracked:
        path = root / relative
        try:
            if path.exists():
                path.unlink()
        except Exception:
            pass


async def execute(
    root: Path,
    branch: str,
    instruction: str,
    generator: Generator,
    auto_push: bool = False,
) -> dict[str, Any]:
    root = root.resolve()

    if current_branch(root) != branch:
        raise DevAgentError(
            f"Agente detenido: repo no está en la rama de coordinación {branch}"
        )

    dirty = git(root, "status", "--porcelain").stdout.strip()
    if dirty:
        raise DevAgentError(
            "Agente detenido: el repositorio tiene cambios sin commit. "
            "Se requiere un árbol limpio antes de generar código."
        )

    context = await asyncio.to_thread(file_context, root)

    system = """
Eres un agente de programación restringido trabajando en 32sosayon.com.
Tu objetivo es implementar la instrucción del usuario con el cambio mínimo y coherente.
Nunca incluyas secretos, tokens, credenciales ni cambios de workflow.
No cambies la rama ni ejecutes comandos.
Devuelve SOLO JSON válido:
{
  "summary": "resumen corto del cambio",
  "files": [
    {"path": "ruta/archivo.ext", "content": "contenido COMPLETO final del archivo"}
  ]
}
Puedes crear archivos nuevos dentro de rutas permitidas.
No devuelvas diffs parciales: content debe contener el archivo final completo.
"""
    user = (
        "INSTRUCCION:\n"
        + instruction
        + "\n\nCONTEXTO DEL REPOSITORIO:\n"
        + context
    )

    raw = await generator(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        0.10,
        3500,
    )

    data = parse_response(raw)
    summary, files = normalize_plan(data)

    tracked_result = git(root, "ls-files")
    originally_tracked = set(tracked_result.stdout.splitlines())
    touched = [item["path"] for item in files]

    try:
        for item in files:
            relative = item["path"]
            path = root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(item["content"], encoding="utf-8")

        report = await asyncio.to_thread(validate_changed_files, root, files)

        git(root, "add", "--", *touched)
        staged = git(root, "diff", "--cached", "--quiet", check=False)
        if staged.returncode == 0:
            raise DevAgentError("El modelo no produjo diferencias reales")

        commit_message = "feat(ai-agent): " + summary
        git(root, "commit", "-m", commit_message)
        commit_sha = git(root, "rev-parse", "HEAD").stdout.strip()

        if auto_push:
            git(root, "push", "origin", branch)

        return {
            "ok": True,
            "summary": summary,
            "files": touched,
            "commit_sha": commit_sha,
            "validation": report,
            "pushed": bool(auto_push),
        }

    except Exception:
        await asyncio.to_thread(restore, root, touched, originally_tracked)
        raise
