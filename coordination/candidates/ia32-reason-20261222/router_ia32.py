#!/usr/bin/env python3
"""IA32: decisión pura sobre un snapshot del adaptador, nunca ejecución.

El adaptador es dueño del registro de intentos, límites, permisos y recibos.
La CLI es exclusivamente dry-run: ni siquiera puede certificar recibido confiable.
"""
import argparse
import hmac
import json
import re
import sys

VERSION = 1
MAX_INPUT = 32768
MAX_BUDGET = 10**9
MAX_REQUEST = 8192
SHA = re.compile(r"[0-9a-f]{64}\Z")
JOB = re.compile(r"[A-Za-z0-9_-]{1,80}\Z")
RUNNERS = frozenset({"mesh-qa"})
RETRY_DIAGNOSES = frozenset({"format", "timeout", "missing-context"})
PHASES = frozenset({
    "ready", "local_running", "local_failed", "external_running",
    "proposed", "verifying", "done", "failed",
})


class BadSnapshot(ValueError):
    pass


def bad(reason):
    raise BadSnapshot(reason)


def obj(o, *fields):
    if type(o) is not dict or o.keys() != set(fields):
        bad("schema_fields")


def boolean(v):
    if type(v) is not bool:
        bad("invalid_bool")


def integer(v, a, b):
    if type(v) is not int or not a <= v <= b:
        bad("invalid_int")


def choice(v, opts):
    if type(v) is not str or v not in opts:
        bad("invalid_enum")


def match(v, pattern):
    if type(v) is not str or not pattern.fullmatch(v):
        bad("invalid_identifier_or_hash")


def validate(s):
    obj(s, "version", "job_id", "phase", "scope", "requested_tokens",
        "local_available", "local_attempts", "external_attempts", "external",
        "diagnosis", "proposal", "evidence", "seen_hashes")
    integer(s["version"], VERSION, VERSION)
    match(s["job_id"], JOB)
    phase, scope = s["phase"], s["scope"]
    choice(phase, PHASES)
    choice(scope, {"public", "private"})
    boolean(s["local_available"])
    integer(s["requested_tokens"], 1, MAX_REQUEST)
    n, e, ext = s["local_attempts"], s["external_attempts"], s["external"]
    integer(n, 0, 2)
    integer(e, 0, 1)
    obj(ext, "available", "authorized", "free", "remaining_tokens")
    for key in ("available", "authorized", "free"):
        boolean(ext[key])
    if ext["remaining_tokens"] is not None:
        integer(ext["remaining_tokens"], 0, MAX_BUDGET)
    if scope == "private" and e:
        bad("private_external_history")
    if phase == "ready" and (n or e):
        bad("phase_counters")
    if phase in {"local_running", "local_failed"} and (not n or e):
        bad("phase_counters")
    if phase == "external_running" and e != 1:
        bad("phase_counters")

    diagnosis = s["diagnosis"]
    if diagnosis is not None:
        # Límite: es una categoría del adaptador, no texto del modelo.
        if phase != "local_failed" or n != 1:
            bad("diagnosis_phase")
        choice(diagnosis, RETRY_DIAGNOSES | {"not-retryable"})
    seen = s["seen_hashes"]
    if type(seen) is not list or len(seen) > 128:
        bad("invalid_seen_hashes")
    for h in seen:
        match(h, SHA)
    if len(set(seen)) != len(seen):
        bad("invalid_seen_hashes")

    p, ev = s["proposal"], s["evidence"]
    if phase not in {"proposed", "verifying", "done"}:
        if p is not None or ev is not None:
            bad("proposal_phase")
        return
    obj(p, "source", "sha256", "runner")
    choice(p["source"], {"local", "external"})
    match(p["sha256"], SHA)
    choice(p["runner"], RUNNERS)
    if p["source"] == "local" and (not n or e) or p["source"] == "external" and e != 1:
        bad("proposal_counters")
    if ev is None:
        if phase == "done":
            bad("done_without_evidence")
        return
    if phase == "proposed":
        bad("evidence_before_verification")
    obj(ev, "job_id", "proposal_sha256", "runner", "exit_code", "timed_out", "report_sha256")
    match(ev["job_id"], JOB)
    match(ev["proposal_sha256"], SHA)
    choice(ev["runner"], RUNNERS)
    integer(ev["exit_code"], -255, 255)
    boolean(ev["timed_out"])
    match(ev["report_sha256"], SHA)


def decision(action, reason, provider=None, token_cap=0):
    return dict(action=action, provider=provider, token_cap=token_cap, reason=reason)


def external(s):
    if s["scope"] != "public":
        return decision("blocked", "private_local_only")
    if s["external_attempts"]:
        return decision("blocked", "external_attempt_exhausted")
    ext = s["external"]
    for key in ("authorized", "free", "available"):
        if not ext[key]:
            return decision("blocked", "external_not_" + key)
    q = ext["remaining_tokens"]
    if q is None:
        return decision("blocked", "external_quota_unknown")
    if not q:
        return decision("blocked", "external_quota_exhausted")
    tier = 128 if q < 512 else 512 if q < 2048 else 1024
    return decision("run_external", "external_free_allowed", "external-free",
                    min(s["requested_tokens"], q, tier))


def route(snapshot, *, trusted_adapter=False):
    """Evalúa un único evento/snapshot; no muta entradas, no persiste ni ejecuta.

    trusted_adapter=True es una capacidad fuera del JSON. Solo el código que
    recibió directamente el resultado del runner aprobado puede fijarla tras
    conservar la asociación job→proposal→ejecución e inspeccionar el exit/digest.
    Nunca se deriva de texto/JSON de un modelo o de un archivo autodeclarado.
    """
    try:
        boolean(trusted_adapter)
        validate(snapshot)
    except BadSnapshot as exc:
        return decision("reject", str(exc))

    phase, n = snapshot["phase"], snapshot["local_attempts"]
    avail, req = snapshot["local_available"], snapshot["requested_tokens"]
    if phase == "ready":
        if avail:
            return decision("run_local", "local_first", "local", min(req, 512))
        return external(snapshot)
    if phase in {"local_running", "external_running"}:
        return decision("wait", "attempt_in_flight")
    if phase == "local_failed":
        if n == 1 and avail:
            diagnosis = snapshot["diagnosis"]
            if diagnosis is None:
                return decision("diagnose", "local_diagnosis_required", "local")
            if diagnosis in RETRY_DIAGNOSES:
                return decision("retry_local", "local_retry_diagnosed", "local", min(req, 512))
        return external(snapshot)
    if phase == "failed":
        return decision("fail", "terminal_failure")
    p, ev = snapshot["proposal"], snapshot["evidence"]
    if phase == "proposed":
        # seen_hashes observa propuestas registradas, no recibos de verificación.
        return decision("verify", "verify_bound_proposal", p["runner"])
    if ev is None:
        return decision("wait", "verification_in_flight")
    if not trusted_adapter:
        return decision("reject", "evidence_transport_untrusted")
    if (ev["job_id"] != snapshot["job_id"] or ev["runner"] != p["runner"] or
            not hmac.compare_digest(ev["proposal_sha256"], p["sha256"])):
        return decision("reject", "evidence_binding_mismatch")
    if ev["timed_out"] or ev["exit_code"] != 0:
        return decision("fail", "verification_failed")
    return decision("done", "verified_by_trusted_runner")


def read_json(data):
    def pairs(xs):
        result = {}
        for k, v in xs:
            if k in result:
                bad("invalid_json")
            result[k] = v
        return result

    if len(data) > MAX_INPUT:
        bad("input_too_large")
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=pairs,
                          parse_constant=lambda _value: bad("invalid_json"))
    except (UnicodeError, ValueError, RecursionError):
        bad("invalid_json")


def main():
    parser = argparse.ArgumentParser(description="IA32 router puro: JSON por stdin, dry-run")
    parser.add_argument("--dry-run", action="store_true", help="modo único, activo por defecto")
    parser.parse_args()
    try:
        out = route(read_json(sys.stdin.buffer.read(MAX_INPUT + 1)))
    except BadSnapshot as exc:
        out = decision("reject", str(exc))
    print(json.dumps(out, separators=(",", ":")))
    return 2 if out["action"] == "reject" else 0


if __name__ == "__main__":
    raise SystemExit(main())
