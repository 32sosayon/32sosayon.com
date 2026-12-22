#!/usr/bin/env python3
"""Sequential, offline-policy IA32 router; transports and validators are injected."""
import argparse
from dataclasses import dataclass
import hashlib
import json
import math
import re
import sys
import time

ALLOWED = ("gemini", "openrouter", "qwen")
DISABLED = frozenset({"openai", "anthropic", "mistral", "deepseek", "kimi"})
CLASSES = {"gemini": "free_project_no_billing",
           "openrouter": "hard_zero_cost",
           "qwen": "free_quota_only"}
PATTERNS = {
    "gemini": r"gemini-[a-z0-9][a-z0-9.-]{0,95}",
    "openrouter": r"(?:openrouter/free|[a-z0-9][a-z0-9_.-]{0,62}/[a-z0-9][a-z0-9_.-]{0,95}:free)",
    "qwen": r"qwen(?:[0-9][a-z0-9.-]{0,90}|-[a-z0-9][a-z0-9.-]{0,89})",
}
PROMPTS = {
    "sumar": "Calcula la suma de dos enteros sintéticos: {a} + {b}. Responde solo con el entero.",
    "malla": "En una cuadrícula sintética de {a} por {b} vértices válidos, calcula el máximo de triángulos con dos por celda. Responde solo con el entero.",
}
MAX_BYTES = 16384
MAX_ANSWER_BYTES = 8192
OUTPUT_CAP = 512
MAX_PROVIDERS = 3


@dataclass(frozen=True)
class Reply:
    """Contract from transport; never let a model populate status/usage fields."""
    text: str
    output_tokens: int | None = None
    status: str = "ok"


class RateLimited(Exception):
    pass


def integer(v, low, high):
    return type(v) is int and low <= v <= high


def finite(v):
    return type(v) in (int, float) and -10**12 <= v <= 10**12 and math.isfinite(v)


def keys(v, schema):
    return type(v) is dict and v.keys() == set(schema)


def normalize(request):
    if not keys(request, ("scope", "template", "a", "b", "requested_tokens", "external_budget")):
        return "invalid_request", None
    if type(request["scope"]) is not str or request["scope"] not in ("public_synthetic", "public_generic"):
        return "scope_not_public", None
    name = request["template"]
    if type(name) is not str or name not in PROMPTS:
        return "unknown_template", None
    a, b = request["a"], request["b"]
    low = 2 if name == "malla" else -10**6
    if not integer(a, low, 10**6) or not integer(b, low, 10**6):
        return "unsafe_template_values", None
    if not integer(request["requested_tokens"], 1, 8192):
        return "invalid_requested_tokens", None
    if not integer(request["external_budget"], 0, MAX_PROVIDERS * OUTPUT_CAP):
        return "invalid_budget", None
    return None, PROMPTS[name].format(a=a, b=b)


def eligibility(c, now, enable_qwen=False):
    schema = ("provider", "model", "enabled", "available", "authorized", "billing_disabled",
              "cost_class", "verified_until", "remaining_output_tokens")
    if not keys(c, schema):
        return "invalid_config"
    p = c["provider"]
    if type(p) is not str or p not in ALLOWED:
        return "provider_disabled_or_unknown"
    if p == "qwen" and enable_qwen is not True:
        return "qwen_disabled_default"
    for k in ("enabled", "available", "authorized", "billing_disabled"):
        if type(c[k]) is not bool:
            return "invalid_permission"
        if not c[k]:
            return "policy_not_" + k
    model = c["model"]
    if type(model) is not str or not re.fullmatch(PATTERNS[p], model):
        return "model_not_free_allowlisted"
    if type(c["cost_class"]) is not str or c["cost_class"] != CLASSES[p]:
        return "cost_unverified"
    if not finite(c["verified_until"]) or not finite(now) or not now < c["verified_until"]:
        return "verification_expired_or_invalid"
    if not integer(c["remaining_output_tokens"], 1, 10**9):
        return "quota_unknown_or_empty"
    return None


def provider_list(configs, *, now, enable_qwen=False):
    """Return provider/model availability only; never echo malformed raw fields."""
    if type(configs) is not list or len(configs) > 12:
        return []
    out, seen = [], set()
    for c in configs:
        p = c.get("provider") if type(c) is dict else None
        if type(p) is not str or p not in ALLOWED or p in seen:
            continue
        seen.add(p)
        reason = eligibility(c, now, enable_qwen)
        out.append({"provider": p, "eligible": reason is None,
                    "reason": reason, "model": c["model"] if reason is None else None})
    return out


def order(configs):
    """Use trusted configured order, first configuration per allowlisted provider."""
    if type(configs) is list and len(configs) <= 12:
        used = set()
        for c in configs:
            p = c.get("provider") if type(c) is dict else None
            if type(p) is str and p in ALLOWED and p not in used:
                used.add(p)
                yield c


def evidence_row(provider, model, token_cap, cost_class, valid_until=None, remaining=None):
    return dict(provider=provider, model=model, token_cap=token_cap, cost_class=cost_class,
                cost_verified_until=valid_until, remaining_output_tokens=remaining,
                proposal_sha256=None, status=None)


def run(request, configs, invoke, validate, *, now=None, enable_qwen=False,
        trusted_config=False, deadline_seconds=35):
    """Invoke local then at most 3 unique external providers.

    Only trusted_config=True permits external calls. This out-of-band flag
    MUST come from a trusted local policy loader, never model output. Remaining-output quotas already account for prompt and
    reserved usage. The adapter must enforce its own connect/read timeouts,
    model/endpoint constraints, no redirects and hard no-billing. The
    between-call deadline is not a transport hard timeout. The validator alone
    approves a proposal; it must verify independently without running it.
    """
    reason, prompt = normalize(request)
    rows = []
    def result(status, answer=None):
        return {"status": status, "proposal": answer, "evidence": rows,
                "external_requested_tokens": reserved}
    reserved = 0
    if reason:
        return result(reason)
    if type(configs) is not list or len(configs) > 12:
        return result("invalid_configs")
    if not callable(invoke) or not callable(validate):
        return result("invalid_contract")
    if not finite(deadline_seconds) or not 0 < deadline_seconds <= 60:
        return result("invalid_deadline")
    start = time.monotonic()
    if now is not None and not finite(now):
        return result("invalid_time")
    def wall():
        return time.time() if now is None else now + (time.monotonic() - start)
    def attempt(row):
        rows.append(row)
        try:
            reply = invoke(row["provider"], row["model"], prompt, row["token_cap"])
        except TimeoutError:
            row["status"] = "timeout"
            return None
        except RateLimited:
            row["status"] = "rate_limited"
            return None
        except Exception:
            row["status"] = "transport_error"
            return None
        if type(reply) is not Reply or type(reply.status) is not str:
            row["status"] = "invalid_reply"
            return None
        if reply.status != "ok":
            row["status"] = (reply.status if reply.status in (
                "timeout", "rate_limited", "unavailable", "cost_halt") else "transport_error")
            return None
        if type(reply.text) is not str or not 1 <= len(reply.text) <= MAX_ANSWER_BYTES:
            row["status"] = "invalid_reply"
            return None
        try:
            data = reply.text.encode("utf-8")
        except UnicodeError:
            row["status"] = "invalid_reply"
            return None
        if len(data) > MAX_ANSWER_BYTES:
            row["status"] = "invalid_reply"
            return None
        if reply.output_tokens is not None and not integer(reply.output_tokens, 0, row["token_cap"]):
            row["status"] = "invalid_usage"
            return None
        row["proposal_sha256"] = hashlib.sha256(data).hexdigest()
        try:
            verified = validate(reply.text, prompt) is True
        except Exception:
            verified = False
        row["status"] = "verified" if verified else "validation_failed"
        return reply.text if verified else None

    verified = attempt(evidence_row("local", "local", min(OUTPUT_CAP, request["requested_tokens"]), "local"))
    if verified is not None:
        return result("verified", verified)
    if rows[-1]["status"] in ("cost_halt", "invalid_usage"):
        return result("guardrail_halt")
    remaining = request["external_budget"]
    if trusted_config is not True:
        return result("not_verified")
    for c in order(configs):
        if not remaining:
            break
        if time.monotonic() - start >= deadline_seconds:
            return result("deadline")
        if eligibility(c, wall(), enable_qwen):
            continue
        cap = min(OUTPUT_CAP, request["requested_tokens"],
                  remaining, c["remaining_output_tokens"])
        remaining -= cap
        reserved += cap  # Conservative: timeout/error does not refund usage.
        row = evidence_row(c["provider"], c["model"], cap, c["cost_class"],
                           c["verified_until"], c["remaining_output_tokens"])
        verified = attempt(row)
        if verified is not None:
            return result("verified", verified)
        if row["status"] in ("cost_halt", "invalid_usage"):
            return result("guardrail_halt")
    return result("not_verified")


def parse(raw):
    if len(raw) > MAX_BYTES:
        raise ValueError("input_too_large")
    def pairs(xs):
        o = {}
        for k, v in xs:
            if k in o:
                raise ValueError("invalid_json")
            o[k] = v
        return o
    def nonfinite(_):
        raise ValueError("invalid_json")
    return json.loads(raw.decode("utf-8"), object_pairs_hook=pairs, parse_constant=nonfinite)


def main():
    cli = argparse.ArgumentParser(description="IA32 proveedores: inspección local; nunca invoca APIs")
    cli.add_argument("--list", action="store_true", help="lista simulada con JSON por stdin")
    args = cli.parse_args()
    if not args.list:
        print(json.dumps({"allowed": ALLOWED, "disabled": sorted(DISABLED), "qwen_default": False,
                          "mode": "offline_policy", "executed": False}))
        return 0
    try:
        configs = parse(sys.stdin.buffer.read(MAX_BYTES + 1))
        if type(configs) is not list or len(configs) > 12:
            raise ValueError("invalid_configs")
        result = {"providers": provider_list(configs, now=time.time()),
                  "mode": "simulation_only", "executed": False}
    except (ValueError, UnicodeError, RecursionError):
        print('{"status":"invalid_input","executed":false}')
        return 2
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
