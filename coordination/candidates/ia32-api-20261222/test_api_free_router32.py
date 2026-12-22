import json
from pathlib import Path
import subprocess
import sys
import unittest

import api_free_router32 as r

NOW = 1000


def req(**updates):
    return dict(dict(scope="public_synthetic", template="sumar", a=21, b=21,
                     requested_tokens=256, external_budget=700), **updates)


def config(provider="gemini", **updates):
    models = {"gemini": "gemini-synthetic-fixture", "openrouter": "org/test:free",
              "qwen": "qwen-fixture"}
    return dict(dict(provider=provider, model=models.get(provider, "foo"),
                     enabled=True, authorized=True, available=True, billing_disabled=True,
                     cost_class=r.CLASSES.get(provider, "paid"), verified_until=NOW + 10,
                     remaining_output_tokens=500), **updates)


class Transport:
    def __init__(self, replies=None):
        self.calls = []
        self.replies = replies or {}
    def __call__(self, provider, model, prompt, max_tokens):
        self.calls.append((provider, model, prompt, max_tokens))
        reply = self.replies.get(provider, r.Reply("43", 2))
        if isinstance(reply, Exception):
            raise reply
        return reply


def proof(proposal, prompt):
    return type(proposal) is str and proposal.strip() == "42" and "21 + 21" in prompt


def test_run(request, configs, invoke, validator=proof, **kw):
    return r.run(request, configs, invoke, validator, **dict(
        dict(now=NOW, trusted_config=True), **kw))


class TestFreeRouter(unittest.TestCase):
    def test_local_first_stops_on_success(self):
        t = Transport({"local": r.Reply("42")})
        out = test_run(req(), [config()], t)
        self.assertEqual(out["status"], "verified")
        self.assertEqual([c[0] for c in t.calls], ["local"])

    def test_sequential_stop_on_first_independent_validation(self):
        t = Transport({"openrouter": r.Reply("42", 2)})
        out = test_run(req(), [config(), config("openrouter"), config("qwen")], t,
                       enable_qwen=True)
        self.assertEqual([c[0] for c in t.calls], ["local", "gemini", "openrouter"])
        self.assertEqual(out["proposal"], "42")

    def test_does_not_use_majority_as_proof(self):
        t = Transport()
        out = test_run(req(external_budget=1400), [config(), config("openrouter"),
                       config("qwen")], t, enable_qwen=True)
        self.assertEqual(len(t.calls), 4)
        self.assertEqual(out["status"], "not_verified")
        self.assertIsNone(out["proposal"])

    def test_private_and_unknown_scopes_never_send_any_prompt(self):
        for scope in ("private", "PUBLIC", [], True):
            t = Transport()
            self.assertEqual(test_run(req(scope=scope), [config()], t)["status"],
                             "scope_not_public")
            self.assertEqual(t.calls, [])

    def test_arbitrary_prompt_or_secret_fails_closed(self):
        for request in (req(prompt="secret"), req(a="secret"), req(template="inject")):
            t = Transport()
            self.assertNotEqual(test_run(request, [config()], t)["status"], "verified")
            self.assertFalse(t.calls)

    def test_trust_is_out_of_band_and_disabled_default(self):
        t = Transport()
        r.run(req(), [config()], t, proof, now=NOW)
        self.assertEqual([c[0] for c in t.calls], ["local"])
        result = r.run(req(trusted_config=True), [config()], t, proof)
        self.assertEqual(result["status"], "invalid_request")

    def test_disabled_direct_providers(self):
        t = Transport()
        test_run(req(), [config(p) for p in sorted(r.DISABLED)], t)
        self.assertEqual([c[0] for c in t.calls], ["local"])

    def test_qwen_disabled_by_default_even_if_locally_configured(self):
        t = Transport({"qwen": r.Reply("42")})
        self.assertEqual(test_run(req(), [config("qwen")], t)["status"], "not_verified")
        self.assertEqual(test_run(req(), [config("qwen")], t, enable_qwen=True)["status"],
                         "verified")

    def test_each_policy_flag_checked(self):
        for kwargs in ({"enabled": False}, {"authorized": False},
                       {"available": False}, {"billing_disabled": False},
                       {"authorized": 1}, {"cost_class": "self-declared"},
                       {"remaining_output_tokens": None}):
            t = Transport()
            test_run(req(), [config(**kwargs)], t)
            self.assertEqual([c[0] for c in t.calls], ["local"])

    def test_openrouter_only_free_model(self):
        for model, allowed in [("openrouter/free", True), ("org/m:free", True),
                               ("org/m", False), ("org/m:free?x=1", False),
                               ("org/m:extended", False), ("https://x/y:free", False)]:
            t = Transport()
            test_run(req(), [config("openrouter", model=model)], t)
            self.assertEqual(len(t.calls), 1 + int(allowed))

    def test_quota_request_per_call_and_total_caps(self):
        t = Transport()
        out = test_run(req(requested_tokens=999, external_budget=550),
                       [config(remaining_output_tokens=7), config("openrouter", remaining_output_tokens=532),
                        config("qwen", remaining_output_tokens=500)], t, enable_qwen=True)
        self.assertEqual([x[-1] for x in t.calls], [512, 7, 512, 31])
        self.assertEqual(out["external_requested_tokens"], 550)

    def test_expiry_rechecked_and_zero_quota_blocks(self):
        for kwargs in ({"verified_until": NOW}, {"verified_until": NOW - 1},
                       {"verified_until": True}, {"remaining_output_tokens": 0}):
            t = Transport()
            test_run(req(), [config(**kwargs)], t)
            self.assertEqual(len(t.calls), 1)

    def test_timeout_and_rate_limit_continue_without_duplicate(self):
        t = Transport({"gemini": TimeoutError("do-not-log"),
                       "openrouter": r.RateLimited("do-not-log"),
                       "qwen": r.Reply("42")})
        out = test_run(req(external_budget=768), [config(), config(),
            config("openrouter"), config("openrouter"), config("qwen")], t, enable_qwen=True)
        self.assertEqual([c[0] for c in t.calls], ["local", "gemini", "openrouter", "qwen"])
        self.assertEqual([v["status"] for v in out["evidence"]],
                         ["validation_failed", "timeout", "rate_limited", "verified"])
        self.assertNotIn("do-not-log", json.dumps(out))

    def test_budget_consumed_even_if_transport_timed_out(self):
        t = Transport({"gemini": TimeoutError()})
        result = test_run(req(external_budget=256), [config(), config("openrouter")], t)
        self.assertEqual([c[0] for c in t.calls], ["local", "gemini"])
        self.assertEqual(result["external_requested_tokens"], 256)

    def test_no_fallback_on_cost_guard_or_overbudget_reply(self):
        for reply in (r.Reply("", status="cost_halt"), r.Reply("42", 9999)):
            t = Transport({"gemini": reply})
            out = test_run(req(), [config(), config("openrouter")], t)
            self.assertEqual([c[0] for c in t.calls], ["local", "gemini"])
            self.assertEqual(out["status"], "guardrail_halt")

    def test_hashes_and_cost_evidence_no_prompt_or_response(self):
        t = Transport({"gemini": r.Reply("42")})
        out = test_run(req(), [config()], t)
        ev = out["evidence"][1]
        self.assertEqual(len(ev["proposal_sha256"]), 64)
        self.assertEqual(ev["cost_class"], r.CLASSES["gemini"])
        self.assertEqual(ev["cost_verified_until"], NOW+10)
        self.assertNotIn("prompt", ev)
        self.assertNotIn("text", ev)

    def test_validation_requires_literal_true_sanitizes_exceptions(self):
        for validator in (lambda *_: 1, lambda *_: (_ for _ in ()).throw(ValueError("secret"))):
            t = Transport({"gemini": r.Reply("42")})
            out = test_run(req(), [config()], t, validator)
            self.assertEqual(out["status"], "not_verified")
            self.assertNotIn("secret", json.dumps(out))

    def test_provider_list_masks_invalid_model_string(self):
        out = r.provider_list([config("openrouter", model="sensitive string"),
                               config(), config(), config("qwen")], now=NOW)
        self.assertEqual([p["provider"] for p in out], ["openrouter", "gemini", "qwen"])
        self.assertIsNone(out[0]["model"])
        self.assertNotIn("sensitive string", json.dumps(out))
        self.assertFalse(out[-1]["eligible"])

    def test_cli_dry_list_never_executes(self):
        path = str(Path(r.__file__))
        allowed = subprocess.run([sys.executable, "-B", path], capture_output=True, check=True)
        self.assertFalse(json.loads(allowed.stdout)["executed"])
        cfg = [config(verified_until=8_000_000_000)]
        dry = subprocess.run([sys.executable, "-B", path, "--list"], capture_output=True,
                             input=json.dumps(cfg).encode(), check=True)
        self.assertEqual(json.loads(dry.stdout)["mode"], "simulation_only")
        for data in (b'[{"x":NaN}]', b'[{"x":1,"x":2}]', b'x' * (r.MAX_BYTES + 1)):
            invalid = subprocess.run([sys.executable, "-B", path, "--list"],
                                     capture_output=True, input=data, check=False)
            self.assertEqual(invalid.returncode, 2)

if __name__ == "__main__":
    unittest.main()
