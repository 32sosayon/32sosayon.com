import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import unittest

import router_ia32 as r

def digest(data):
    return hashlib.sha256(data).hexdigest()

H = digest(b"approved proposal sample")
REPORT = digest(b"synthetic fixture, not a real runner receipt")

def snap(**updates):
    return dict(dict(version=1, job_id="fixture-1", phase="ready", scope="public",
                     requested_tokens=900, local_available=True, local_attempts=0,
                     external_attempts=0,
                     external={"available": True, "authorized": True, "free": True,
                               "remaining_tokens": 2600},
                     diagnosis=None, proposal=None, evidence=None, seen_hashes=[]),
                **updates)

def ext(**updates):
    s = snap(local_available=False)
    s["external"].update(updates)
    return s

def after(source="external", phase="proposed", evidence=None):
    return snap(phase=phase, local_attempts=1,
                external_attempts=int(source == "external"), evidence=evidence,
                proposal={"source": source, "sha256": H, "runner": "mesh-qa"},
                seen_hashes=[H])

def receipt(**updates):
    return dict(dict(job_id="fixture-1", proposal_sha256=H, runner="mesh-qa",
                     exit_code=0, timed_out=False, report_sha256=REPORT), **updates)

class RouteQA(unittest.TestCase):
    def act(self, s, expected, **kwargs):
        result = r.route(s, **kwargs)
        self.assertEqual(result["action"], expected, result)
        self.assertEqual(set(result), {"action", "provider", "token_cap", "reason"})
        return result

    def test_local_first_ignores_external_options(self):
        self.assertEqual(self.act(snap(), "run_local")["token_cap"], 512)

    def test_local_token_limit_is_requested(self):
        self.assertEqual(self.act(snap(requested_tokens=21), "run_local")["token_cap"], 21)

    def test_snapshot_remains_unmodified(self):
        s = after()
        self.act(s, "verify")
        self.assertEqual(s, copy.deepcopy(after()))

    def test_private_without_local_blocks_even_with_external(self):
        s = snap(scope="private", local_available=False)
        self.assertEqual(self.act(s, "blocked")["reason"], "private_local_only")

    def test_private_external_history_rejected(self):
        self.act(after() | {"scope": "private"}, "reject")

    def test_local_running_does_not_dispatch(self):
        for n in (1, 2):
            self.act(snap(phase="local_running", local_attempts=n), "wait")

    def test_local_failure_needs_diagnosis(self):
        self.act(snap(phase="local_failed", local_attempts=1), "diagnose")

    def test_one_local_retry_after_allowlisted_diagnosis(self):
        for d in ("format", "timeout", "missing-context"):
            self.act(snap(phase="local_failed", local_attempts=1, diagnosis=d), "retry_local")

    def test_no_model_diagnosis_string(self):
        self.act(snap(phase="local_failed", local_attempts=1, diagnosis="arbitrary output"),
                 "reject")

    def test_no_third_local(self):
        self.act(snap(phase="local_failed", local_attempts=2), "run_external")

    def test_not_retryable_can_fall_back(self):
        self.act(snap(phase="local_failed", local_attempts=1, diagnosis="not-retryable"),
                 "run_external")

    def test_unavailable_local_does_not_diagnose_or_retry(self):
        self.act(snap(phase="local_failed", local_attempts=1, local_available=False),
                 "run_external")

    def test_explicit_external_permissions(self):
        for key in ("available", "authorized", "free"):
            with self.subTest(key=key):
                self.assertEqual(self.act(ext(**{key: False}), "blocked")["reason"],
                                 f"external_not_{key}")

    def test_unknown_or_zero_external_quota(self):
        for q, reason in [(None, "unknown"), (0, "exhausted")]:
            self.assertEqual(self.act(ext(remaining_tokens=q), "blocked")["reason"],
                             f"external_quota_{reason}")

    def test_external_token_cap_tier_quota_and_request(self):
        for q, request,cap in [(7, 600, 7), (300, 900, 128), (500, 17, 17),
                               (512, 900, 512), (2000, 900, 512), (2048, 1900, 1024)]:
            with self.subTest(q=q, request=request):
                s = ext(remaining_tokens=q) | {"requested_tokens": request}
                self.assertEqual(self.act(s, "run_external")["token_cap"], cap)

    def test_disallow_second_external_dispatch(self):
        self.act(snap(phase="external_running", external_attempts=1), "wait")
        self.act(ext() | {"external_attempts": 1}, "reject")
        self.act(after() | {"external_attempts": 2}, "reject")

    def test_external_proposal_verifies_after_only_attempt_even_if_budget_revoked(self):
        s = after()
        s["external"] = dict(available=False, authorized=False, free=False,
                             remaining_tokens=0)
        self.assertEqual(self.act(s, "verify")["provider"], "mesh-qa")

    def test_seen_only_observes_proposal_and_does_not_block_verify(self):
        self.act(after("local"), "verify")

    def test_invalid_whitelist_job_sha_and_counter_rejected(self):
        mutations = [
            {"runner": "python"}, {"sha256": "t" * 64}, {"sha256": H.upper()},
            {"source": "local"},
        ]
        for update in mutations:
            s = after()
            s["proposal"].update(update)
            self.act(s, "reject")
        self.act(after("local") | {"local_attempts": 0}, "reject")

    def test_no_done_without_verification(self):
        self.act(after(phase="proposed", evidence=receipt()), "reject")
        self.act(after(phase="verifying"), "wait")
        self.act(after(phase="done"), "reject")

    def test_json_assertions_cannot_establish_trusted_transport(self):
        s = after(phase="verifying", evidence=receipt())
        self.assertEqual(self.act(s, "reject")["reason"], "evidence_transport_untrusted")
        s["evidence"]["trusted_adapter"] = True
        self.act(s, "reject")

    def test_real_adapter_capability_delegated_fixtures_not_authenticity_proof(self):
        for phase in ("verifying", "done"):
            self.act(after(phase=phase, evidence=receipt()), "done", trusted_adapter=True)
        self.act(after(phase="done", evidence=receipt()), "reject", trusted_adapter=1)

    def test_bad_evidence_binding_rejected_even_via_trusted_transport(self):
        for change in ({"job_id": "other"}, {"proposal_sha256": "b" * 64},
                       {"report_sha256": "garbage"}, {"runner": "shell"}):
            s = after(phase="verifying", evidence=receipt(**change))
            self.act(s, "reject", trusted_adapter=True)

    def test_failed_verification_never_returns_done(self):
        for ev in (receipt(exit_code=1), receipt(timed_out=True), receipt(exit_code=-9)):
            self.act(after(phase="verifying", evidence=ev), "fail", trusted_adapter=True)
            self.act(after(phase="done", evidence=ev), "fail", trusted_adapter=True)

    def test_bool_not_an_int_and_int_not_bool(self):
        for bad in ({"version": True}, {"local_attempts": False}, {"local_available": 1},
                    {"requested_tokens": 3.0}, {"requested_tokens": -1}, {"phase": []}):
            self.act(snap(**bad), "reject")
        self.act(ext(available="true"), "reject")
        self.act(ext(remaining_tokens=True), "reject")
        self.act(after(phase="verifying", evidence=receipt(exit_code=False)),
                 "reject", trusted_adapter=True)

    def test_schema_ignores_no_extra_fields(self):
        self.act(snap(command="arbitrary"), "reject")
        self.act(snap(external={"available": True}), "reject")
        self.act(snap(seen_hashes=[H, H]), "reject")
        self.act(snap() | {"seen_hashes": [""]}, "reject")

    def cli(self, x):
        p = subprocess.run([sys.executable, "-B", str(Path(r.__file__)), "--dry-run"],
                           input=x, capture_output=True, check=False)
        return p.returncode, json.loads(p.stdout)

    def test_cli_reports_decision_without_side_effects(self):
        rc, out = self.cli(json.dumps(ext(remaining_tokens=90)).encode())
        self.assertEqual((rc, out["action"], out["token_cap"]), (0, "run_external", 90))
        rc, out = self.cli(json.dumps(after(phase="done", evidence=receipt())).encode())
        self.assertEqual((rc, out["action"]), (2, "reject"))

    def test_cli_rejects_duplicate_nonfinite_invalid_and_large_input(self):
        for data in (b'{"phase": 1,"phase": 2}', b'{"x":NaN}', b'\xff', b'x' * 32769):
            rc, out = self.cli(data)
            self.assertEqual((rc, out["action"]), (2, "reject"))

if __name__ == '__main__':
    unittest.main()
