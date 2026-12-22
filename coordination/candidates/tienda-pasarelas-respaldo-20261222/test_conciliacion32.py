import unittest
from dataclasses import replace
from conciliacion32 import Ledger,Evidence

class TestLedger(unittest.TestCase):
    def setUp(self):
        self.ledger=Ledger()
        self.addCleanup(self.ledger.db.close)
    def reserve(self,p="flow",ref="orden-1",payment="p1",expires=110,now=90):
        return self.ledger.reserve(ref=ref,amount=4990,expires=expires,provider=p,
                                   merchant="comercio-1",payment=payment,now=now)
    def evidence(self,p="flow",s=2,code=None):
        return Evidence(p,"p1","comercio-1","orden-1",4990,"CLP",s,code,
                        khipu_detail=("normal" if s=="done" else "pending") if p=="khipu" else None)
    def check(self,e,now=100,observed_at=99,verify=lambda *_:True):
        return self.ledger.inspect(e,now=now,observed_at=observed_at,verify=verify)
    def count(self):
        return self.ledger.db.execute("SELECT count(*) FROM simulated_grant").fetchone()[0]
    def test_flow_paid_idempotent(self):
        self.assertEqual(self.reserve(),"reserved")
        self.assertEqual(self.check(self.evidence()),"simulated_grant_recorded")
        self.assertEqual(self.check(self.evidence()),"already_granted")
        self.assertEqual(self.count(),1)
    def test_cannot_change_pending_provider_even_after_expiry(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(s=1)),"pending")
        self.assertEqual(self.reserve("khipu",expires=200,now=120),"locked")
    def test_duplicate_payment_other_order(self):
        self.reserve()
        self.assertEqual(self.reserve(ref="orden-2"),"duplicate_payment")
    def test_khipu_pending_and_verifying(self):
        self.reserve("khipu")
        for s in ("pending","verifying"):
            self.assertEqual(self.check(self.evidence("khipu",s)),"pending")
        self.assertEqual(self.count(),0)
        self.assertEqual(self.check(self.evidence("khipu","done")),"simulated_grant_recorded")
    def test_khipu_done_missing_detail_no_grant(self):
        self.reserve("khipu")
        self.assertEqual(self.check(replace(self.evidence("khipu","done"),khipu_detail=None)),"pending_unclassified")
    def test_khipu_done_refund_or_manual_mark_or_late_never_grants(self):
        for detail,late in (("fully-refunded",False),("reversed",False),
                            ("marked-paid-by-receiver",False),("normal",True)):
            with self.subTest(detail=detail,late=late):
                fresh=Ledger()
                old,self.ledger=self.ledger,fresh
                try:
                    self.reserve("khipu")
                    self.assertEqual(self.check(replace(self.evidence("khipu","done"),
                        khipu_detail=detail,late_provider_settlement=late)),"manual_review")
                    self.assertEqual(self.count(),0)
                finally:
                    fresh.db.close()
                    self.ledger=old
    def test_webpay_auth_both_fields(self):
        self.reserve("transbank")
        self.assertEqual(self.check(self.evidence("transbank","AUTHORIZED",0)),"simulated_grant_recorded")
    def test_webpay_bad_response_code(self):
        self.reserve("transbank")
        self.assertEqual(self.check(self.evidence("transbank","AUTHORIZED",True)),"manual_review")
        self.assertEqual(self.count(),0)
    def test_amount_and_currency_mismatch(self):
        self.reserve()
        for v in ({"amount_clp":4989},{"currency":"USD"}):
            self.assertEqual(self.check(replace(self.evidence(),**v)),"amount_or_currency_mismatch")
        self.assertEqual(self.check(self.evidence()),"manual_review")
        self.assertEqual(self.count(),0)
    def test_mismatch_payment_and_merchant(self):
        self.reserve()
        for v in ({"payment_ref":"p2"},{"merchant_ref":"otro"},{"provider":"khipu"}):
            self.assertEqual(self.check(replace(self.evidence(),**v)),"identity_mismatch")
        self.assertEqual(self.count(),0)
    def test_refund_remains_manual_and_no_duplicate(self):
        self.reserve("transbank")
        e=self.evidence("transbank","AUTHORIZED",0)
        self.check(e)
        self.assertEqual(self.check(replace(e,raw_status="PARTIALLY_NULLIFIED")),"manual_review")
        self.assertEqual(self.check(e),"manual_review")
        self.assertEqual(self.count(),1)
    def test_late_payment_manual(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(),now=110),"manual_review")
    def test_untrusted_and_live_blocked(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(),verify=None),"unverified")
        self.assertEqual(self.check(self.evidence(),verify=lambda *_:1),"unverified")
        self.assertEqual(self.check(replace(self.evidence(),environment="production")),"unverified")
    def test_stale_and_future(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(s=1)),"pending")
        self.assertEqual(self.check(self.evidence(),observed_at=98),"stale")
        self.assertEqual(self.check(self.evidence(),observed_at=101),"unverified")
    def test_reversal_and_explicit_adjustment_manual(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(s=4)),"manual_review")
        self.assertEqual(self.check(replace(self.evidence(),adjustment_reported=True)),"manual_review")
    def test_unknown_status_never_grants(self):
        self.reserve()
        for s in (True, "2", "done", 0):
            self.assertEqual(self.check(self.evidence(s=s)),"pending_unclassified")
        self.assertEqual(self.count(),0)
    def test_rejected_never_automatically_reopened(self):
        self.reserve()
        self.assertEqual(self.check(self.evidence(s=3)),"rejected")
        self.assertEqual(self.reserve("khipu"),"manual_review")
        self.assertEqual(self.check(self.evidence()),"manual_review")
if __name__=="__main__":
    unittest.main()
