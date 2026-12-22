import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import api_adapters32 as ad
import api_free_router32 as rt
import api_integracion32 as it

NOW = 1000
KEY = "synthetic-test-only-key"
ENV = {v[2]: KEY for v in ad.CONFIG.values()}


def req(**kw):
    return dict(dict(scope="public_synthetic", template="sumar", a=20, b=22,
                     requested_tokens=64, external_budget=256), **kw)


def proof(provider, **kw):
    _, _, _, control, models = ad.CONFIG[provider]
    return dict(dict(provider=provider, model=models[0], control=control,
                authority="operator_verified_account", verified_at=990, expires_at=1100,
                authorized=True, billing_disabled=True,
                credential_sha256=hashlib.sha256(KEY.encode()).hexdigest(),
                remaining_output_tokens=256, minute_remaining=5, day_remaining=20), **kw)


def doc(*providers):
    return {"version":1, "accounts":[proof(p) for p in providers]}


def reply(p, m, text="42", cost=None, zero=False, usage=None):
    return dict(provider=p, model=m, returned_model=m, text=text, proposal=text,
                usage={"completion_tokens": 3} if usage is None else usage,
                cost_usd=cost, zero_price_confirmed=zero)


class Mock:
    def __init__(self, responses):
        self.calls = []
        self.proofs = None
        self.responses = responses
    def create(self, *, proofs, env, now):
        self.proofs = proofs
        return self
    def invoke(self, provider, model, prompt, cap):
        self.calls.append((provider,model,prompt,cap))
        response = self.responses.get(provider, {})
        if isinstance(response, Exception):
            raise response
        return reply(provider, model, **response)


def integrate(request, document, factory, **extra):
    return it.integrate(request, document, **dict(dict(live=True, env=ENV, clock=lambda: NOW,
        adapter_factory=factory, admission=lambda *_: True), **extra))


class IntegrationQA(unittest.TestCase):
    def test_default_offline_never_constructs_adapter(self):
        factory = Mock({})
        out = it.integrate(req(), doc("gemini"), adapter_factory=factory.create)
        self.assertEqual(out["status"], "dry_run")
        self.assertIsNone(factory.proofs)

    def test_no_auth_snapshot_or_env_refuses_live(self):
        for d, e in ((None, ENV), (doc("gemini"), {}), (doc("gemini"), {"GEMINI_API_KEY": "different-secret-key"})):
            factory = Mock({})
            out = integrate(req(), d, factory.create, env=e)
            self.assertEqual(out, dict(status="account_proof_or_quota_required", evidence=[], network_attempts=0))
            self.assertIsNone(factory.proofs)

    def test_bad_expiry_no_invoke(self):
        for dates in ({"expires_at": NOW}, {"verified_at": NOW+1}, {"expires_at": NOW+3600},
                      {"verified_at": True}):
            factory = Mock({})
            d = {"version":1,"accounts":[proof("gemini", **dates)]}
            self.assertEqual(integrate(req(), d, factory.create)["network_attempts"], 0)
            self.assertIsNone(factory.proofs)

    def test_local_accepts_only_independent_proof_then_stops(self):
        mock = Mock({})
        out = integrate(req(), doc("gemini"), mock.create, local=lambda *_: rt.Reply("42"))
        self.assertEqual(out["status"], "verified")
        self.assertEqual(out["network_attempts"], 0)
        self.assertEqual(out["evidence"][0]["provider"], "local")
        self.assertEqual(mock.calls, [])

    def test_sequential_adapter_binding_validated_after_wrong_local_and_gemini(self):
        mock = Mock({"gemini": dict(text="43"), "openrouter": dict(cost=0, zero=True)})
        out = integrate(req(), doc("gemini","openrouter"), mock.create,
                        local=lambda *_: rt.Reply("37"))
        self.assertEqual(out["proposal"], "42")
        self.assertEqual([p[0] for p in mock.calls], ["gemini","openrouter"])
        self.assertEqual(out["network_attempts"], 2)
        self.assertTrue(all(type(p) is ad.Proof for p in mock.proofs))
        self.assertEqual([e["cost_observed"] for e in out["evidence"]],
                         ["not_applicable", "unknown_free_protected", "zero_reported"])
        self.assertNotIn(KEY, json.dumps(out))

    def test_actual_adapter_parser_via_injected_transport_no_network(self):
        seen = []
        def fake_https(host,path,headers,payload):
            seen.append((host,path,json.loads(payload)))
            self.assertIn("x-goog-api-key", headers)
            return b'{"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"42"}]}}],"usageMetadata":{"candidatesTokenCount":2}}'
        def create(**kwargs):
            return ad.Adapter(**kwargs, transport=fake_https)
        out = integrate(req(), doc("gemini"), create)
        self.assertEqual(out["status"], "verified")
        self.assertEqual(len(seen), 1)
        self.assertEqual(seen[0][0], "generativelanguage.googleapis.com")
        self.assertEqual(out["evidence"][-1]["cost_observed"], "unknown_free_protected")
        self.assertNotIn(KEY, json.dumps(out))

    def test_openrouter_requires_receipt_numeric_zero_and_halts(self):
        for cost, zero in ((None,False),(0,False),(True,True),(0.01,True)):
            m = Mock({"openrouter": dict(cost=cost,zero=zero)})
            out = integrate(req(), doc("openrouter","gemini"), m.create)
            self.assertEqual(out["status"], "guardrail_halt")
            self.assertEqual([x[0] for x in m.calls], ["openrouter"])

    def test_openrouter_adapter_sends_zero_cap_contract_when_mocked(self):
        def ht(_host,_path,headers,payload):
            body=json.loads(payload)
            self.assertEqual(body["provider"]["max_price"],
                             {"prompt":0,"completion":0,"request":0,"image":0})
            self.assertFalse(body["provider"]["allow_fallbacks"])
            return b'{"choices":[{"finish_reason":"stop","message":{"content":"42"}}],"usage":{"completion_tokens":2,"cost":0}}'
        out=integrate(req(),doc("openrouter"),lambda **kw:ad.Adapter(**kw,transport=ht))
        self.assertEqual(out["status"], "verified")
        self.assertEqual(out["evidence"][-1]["cost_observed"],"zero_reported")

    def test_qwen_disabled_then_free_protected(self):
        m = Mock({})
        self.assertEqual(integrate(req(), doc("qwen"), m.create)["network_attempts"],0)
        out = integrate(req(), doc("qwen"), m.create, enable_qwen=True)
        self.assertEqual(out["status"], "verified")
        self.assertEqual(out["evidence"][-1]["cost_observed"], "unknown_free_protected")

    def test_quota_admission_is_pre_transport(self):
        m = Mock({})
        out = integrate(req(), doc("gemini"), m.create, admission=lambda *_:False)
        self.assertEqual(out["network_attempts"],0)
        self.assertEqual(m.calls, [])
        self.assertEqual(out["evidence"][-1]["cost_observed"], "not_called_quota_or_expiry")

    def test_sqlite_rpm_rpd_snapshot_and_token_counts(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/"quota"
            c = proof("gemini", remaining_output_tokens=10)
            self.assertTrue(it.reserve(path,c,NOW,5))
            self.assertTrue(it.reserve(path,c,NOW,5))
            self.assertFalse(it.reserve(path,c,NOW,1))
            other = Path(d)/"other"
            r = proof("gemini", verified_at=0, expires_at=3500, remaining_output_tokens=1000)
            for minute in range(4):
                now = NOW+minute*61
                self.assertTrue(all(it.reserve(other,r,now,1) for _ in range(5)))
                self.assertFalse(it.reserve(other,r,now,1))
            self.assertFalse(it.reserve(other,r,NOW+4*61,1))
            s = proof("openrouter", minute_remaining=1, day_remaining=2)
            self.assertTrue(it.reserve(other,s,NOW,1))
            self.assertFalse(it.reserve(other,s,NOW,1))
            self.assertTrue(it.reserve(other,s,NOW+61,1))
            self.assertFalse(it.reserve(other,s,NOW+62,1))

    def test_account_cannot_exceed_gemini_caps_or_enable_billing(self):
        for changes in ({"minute_remaining":6},{"day_remaining":21}, {"billing_disabled":False},
                        {"authorized":1}, {"control":"ignore"}, {"authority":"model"}):
            with self.assertRaises(it.NoProof):
                it.account_config({"version":1,"accounts":[proof("gemini", **changes)]}, ENV, NOW)

    def test_429_advances_once(self):
        m = Mock({"gemini":ad.AdapterError("Proveedor devolvió HTTP 429; sin reintento."),
                  "openrouter":dict(cost=0,zero=True)})
        out = integrate(req(), doc("gemini","openrouter"), m.create)
        self.assertEqual(out["status"],"verified")
        self.assertEqual(out["evidence"][1]["status"],"rate_limited")
        self.assertEqual(len(m.calls),2)

    def test_private_inputs_and_free_form_payload_cannot_invoke(self):
        m = Mock({})
        for r in (req(scope="private"),req(a="private"),req(prompt="data")):
            self.assertEqual(integrate(r,doc("gemini"),m.create)["network_attempts"],0)
        self.assertEqual(m.calls,[])

    def test_profile_reads_only_owner_private_regular_file(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"proof.json"
            p.write_text(json.dumps(doc("gemini")))
            os.chmod(p,0o644)
            with self.assertRaises(it.NoProof):
                it.read_private(p)
            os.chmod(p,0o600)
            self.assertTrue(it.read_private(p)["accounts"])
            q=Path(d)/"link";q.symlink_to(p)
            with self.assertRaises(OSError):
                it.read_private(q)

    def test_cli_dry_run_and_live_without_snapshot(self):
        script=str(Path(it.__file__))
        raw=json.dumps(req()).encode()
        commands=[([],0,"dry_run"),(["--live"],2,"account_proof_or_quota_required")]
        for args, rc, status in commands:
            p=subprocess.run([sys.executable,"-B",script,*args],input=raw,capture_output=True)
            self.assertEqual(p.returncode,rc)
            self.assertEqual(json.loads(p.stdout)["status"],status)
            self.assertEqual(json.loads(p.stdout)["network_attempts"],0)

    def test_no_proposal_eval_text_arithmetic_malla(self):
        r=req(template="malla",a=3,b=5)
        m=Mock({"gemini":dict(text="16")})
        self.assertEqual(integrate(r,doc("gemini"),m.create)["proposal"], "16")
        for t in ("3+5","16; other()", "La respuesta es 16", "016"):
            self.assertFalse(it.independent_proof(r)(t,"ignored"))

if __name__ == "__main__":
    unittest.main()
