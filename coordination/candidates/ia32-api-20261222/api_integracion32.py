#!/usr/bin/env python3
"""Integra política y adaptadores IA32; CLI offline salvo permiso explícito."""
import argparse
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sqlite3
import stat
import sys
import time

import api_adapters32 as adapterlib
import api_free_router32 as router

ACCT_FIELDS = ("provider", "model", "control", "authority", "verified_at", "expires_at",
               "authorized", "billing_disabled", "credential_sha256",
               "remaining_output_tokens", "minute_remaining", "day_remaining")
# Límites conservadores propios, no cotización ni verificación remota.
RPM, RPD = 5, 20
KEY = re.compile(r"[A-Za-z0-9._~-]{8,512}\Z")
HASH = re.compile(r"[0-9a-f]{64}\Z")


class NoProof(ValueError):
    pass


def require(ok):
    if not ok:
        raise NoProof("account_proof_absent_or_invalid")


def account_config(document, env, now):
    """Documento local de operador, enviado fuera del flujo de prompts."""
    require(router.finite(now) and router.keys(document, ("version", "accounts")))
    require(router.integer(document["version"], 1, 1))
    accounts = document["accounts"]
    require(type(accounts) is list and 1 <= len(accounts) <= 3)
    configs, proofs, book = [], [], {}
    for c in accounts:
        require(router.keys(c, ACCT_FIELDS))
        p = c["provider"]
        require(type(p) is str and p in adapterlib.CONFIG and p not in book)
        _, _, variable, control, models = adapterlib.CONFIG[p]
        require(type(c["model"]) is str and c["model"] in models and c["control"] == control)
        require(c["authority"] == "operator_verified_account")
        require(c["authorized"] is True and c["billing_disabled"] is True)
        v, exp = c["verified_at"], c["expires_at"]
        require(router.finite(v) and router.finite(exp) and v <= now < exp <= v + 3600)
        require(router.integer(c["remaining_output_tokens"], 1, 10**9))
        require(router.integer(c["minute_remaining"], 1, RPM))
        require(router.integer(c["day_remaining"], 1, RPD))
        d, secret = c["credential_sha256"], env.get(variable)
        require(type(d) is str and HASH.fullmatch(d))
        require(type(secret) is str and KEY.fullmatch(secret) and
                hmac.compare_digest(d, hashlib.sha256(secret.encode("ascii")).hexdigest()))
        configs.append(dict(provider=p, model=c["model"], enabled=True, available=True,
                            authorized=True, billing_disabled=True, cost_class=router.CLASSES[p],
                            verified_until=exp, remaining_output_tokens=c["remaining_output_tokens"]))
        proofs.append(adapterlib.Proof(p, c["model"], control, exp))
        book[p] = dict(c)
    return configs, proofs, book


def read_private(path):
    # Rechaza enlaces, owner distinto, archivos especiales y acceso de grupo/otros.
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        st = os.fstat(f.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_uid == os.getuid() and not st.st_mode & 0o077)
        return router.parse(f.read(router.MAX_BYTES + 1))


def prepare_ledger():
    folder = Path.home() / ".local" / "state" / "ia32-api32"
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    st = folder.lstat()
    require(stat.S_ISDIR(st.st_mode) and st.st_uid == os.getuid() and not st.st_mode & 0o077)
    p = folder / "quota.sqlite"
    fd = os.open(p, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    try:
        z = os.fstat(fd)
        require(stat.S_ISREG(z.st_mode) and z.st_uid == os.getuid() and not z.st_mode & 0o077)
    finally:
        os.close(fd)
    return p


def reserve(path, account, now, token_cap):
    """Reserva atómica antes de enviar: un timeout tampoco devuelve presupuesto."""
    if not now < account["expires_at"]:
        return False
    p = account["provider"]
    with sqlite3.connect(str(path), timeout=2) as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS calls(provider TEXT, t REAL, tokens INTEGER)")
        db.execute("DELETE FROM calls WHERE t < ?", (now - 86400,))
        counts = db.execute("""SELECT
            count(CASE WHEN t > ? THEN 1 END), count(*),
            count(CASE WHEN t >= ? AND t > ? THEN 1 END),
            count(CASE WHEN t >= ? THEN 1 END),
            coalesce(sum(CASE WHEN t >= ? THEN tokens END),0)
            FROM calls WHERE provider = ?""",
            (now - 60, account["verified_at"], now - 60, account["verified_at"],
             account["verified_at"], p)).fetchone()
        if (counts[0] >= RPM or counts[1] >= RPD or
                counts[2] >= account["minute_remaining"] or counts[3] >= account["day_remaining"] or
                counts[4] + token_cap > account["remaining_output_tokens"]):
            return False
        db.execute("INSERT INTO calls VALUES (?,?,?)", (p, now, token_cap))
    return True


def convert_receipt(provider, model, raw, cap):
    """Retorna Reply y estado de costo. Nunca imprime contenido o identificadores de cuenta."""
    expected = ("provider", "model", "returned_model", "text", "proposal", "usage",
                "cost_usd", "zero_price_confirmed")
    if not router.keys(raw, expected) or (raw["provider"], raw["model"]) != (provider, model):
        return (router.Reply("", status="cost_halt"), "zero_not_confirmed") if provider == "openrouter" else (router.Reply("", status="unavailable"), "unknown")
    t, usage = raw["text"], raw["usage"]
    if (type(t) is not str or t != raw["proposal"] or type(usage) is not dict
            or usage.keys() - {"prompt_tokens", "completion_tokens", "total_tokens"}
            or any(not router.integer(v, 0, 10**9) for v in usage.values())):
        return router.Reply("", status="unavailable"), "unknown"
    cost, zero = raw["cost_usd"], raw["zero_price_confirmed"]
    if provider == "openrouter" and not (type(cost) in (int, float) and cost == 0 and zero is True):
        return router.Reply("", status="cost_halt"), "zero_not_confirmed"
    if provider != "openrouter" and not (cost is None and zero is False):
        return router.Reply("", status="cost_halt"), "unexpected_cost_metadata"
    if usage.get("completion_tokens", 0) > cap:
        return router.Reply(t, usage["completion_tokens"]), "zero_reported" if provider == "openrouter" else "unknown_free_protected"
    return (router.Reply(t, usage.get("completion_tokens")),
            "zero_reported" if provider == "openrouter" else "unknown_free_protected")


def independent_proof(request):
    name, a, b = request["template"], request["a"], request["b"]
    expected = a + b if name == "sumar" else 2 * (a - 1) * (b - 1)
    def check(text, _prompt):
        if type(text) is not str:
            return False
        text = text.strip()
        return bool(re.fullmatch(r"-?(?:0|[1-9][0-9]{0,14})", text)) and int(text) == expected
    return check


def integrate(request, document=None, *, live=False, enable_qwen=False, env=None,
              clock=time.time, adapter_factory=adapterlib.Adapter, admission=None, local=None):
    """Mocks only by injection. Without a live account snapshot, no adapter is created."""
    env = os.environ if env is None else env
    reason, _ = router.normalize(request)
    if reason:
        return dict(status=reason, evidence=[], network_attempts=0)
    if live is not True:
        return dict(status="dry_run", evidence=[], network_attempts=0, local_available=callable(local))
    try:
        now = clock()
        configs, proofs, book = account_config(document, env, now)
        require(callable(admission))
    except (NoProof, OSError, ValueError):
        return dict(status="account_proof_or_quota_required", evidence=[], network_attempts=0)
    a = adapter_factory(proofs=proofs, env=env, now=clock)
    state, count = {}, 0

    def invoke(p, m, prompt, cap):
        nonlocal count
        if p == "local":
            return local(prompt, cap) if callable(local) else router.Reply("", status="unavailable")
        c = book[p]
        try:
            allowed = admission(c, clock(), cap) is True
        except (OSError, sqlite3.Error, ValueError):
            allowed = False
        if not allowed:
            state[p] = (False, "not_called_quota_or_expiry")
            return router.Reply("", status="unavailable")
        count += 1
        state[p] = (True, "unknown_free_protected" if p != "openrouter" else "unknown")
        try:
            raw = a.invoke(p, m, prompt, cap)
        except adapterlib.AdapterError as exc:
            if str(exc) == "Proveedor devolvió HTTP 429; sin reintento.":
                return router.Reply("", status="rate_limited")
            if str(exc) == "El recibo no confirma costo cero; no se reintenta.":
                state[p] = (True, "zero_not_confirmed")
                return router.Reply("", status="cost_halt")
            raise
        reply, cost = convert_receipt(p, m, raw, cap)
        state[p] = (True, cost)
        return reply

    result = router.run(request, configs, invoke, independent_proof(request),
                        now=now, enable_qwen=enable_qwen, trusted_config=True)
    for row in result["evidence"]:
        attempted, cost = state.get(row["provider"], (False, "not_applicable"))
        row["transport_attempted"], row["cost_observed"] = attempted, cost
    result["network_attempts"] = count
    return result


def main():
    cli = argparse.ArgumentParser(description="IA32: integración offline por defecto")
    cli.add_argument("--live", action="store_true")
    cli.add_argument("--config", type=Path, help="config local privada del operador; solo --live")
    cli.add_argument("--enable-qwen", action="store_true", help="opt-in adicional en --live")
    args = cli.parse_args()
    try:
        request = router.parse(sys.stdin.buffer.read(router.MAX_BYTES + 1))
        if args.live and router.normalize(request)[0] is None:
            require(args.config is not None)
            document = read_private(args.config)
            # Ningún archivo de cuotas se crea sin probar primero el contexto autorizado.
            account_config(document, os.environ, time.time())
            ledger = prepare_ledger()
            result = integrate(request, document, live=True, enable_qwen=args.enable_qwen,
                               admission=lambda c, n, cap: reserve(ledger, c, n, cap))
        else:
            result = integrate(request)
    except NoProof:
        result = dict(status="account_proof_or_quota_required", evidence=[], network_attempts=0)
    except (OSError, ValueError, UnicodeError, RecursionError):
        result = dict(status="invalid_input_or_private_config_unavailable", evidence=[], network_attempts=0)
    print(json.dumps(result, ensure_ascii=True, separators=(",", ":")))
    return 0 if result["status"] in ("dry_run", "verified") else 2


if __name__ == "__main__":
    raise SystemExit(main())
