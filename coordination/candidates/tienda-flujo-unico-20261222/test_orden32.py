import tempfile,unittest
from pathlib import Path
from dataclasses import replace
from orden32 import Store,Evidence,Conflict
ORDER="ORDER_TEST01"
PURCHASE="PURCHASE_TEST01"
MP="ORDTST12345678"
HANDLE="PAYMENT_TEST01"
class StoreTest(unittest.TestCase):
    def setUp(self):
        self.s=Store(capacity=2)
        self.addCleanup(self.s.ledger.close)
    def reserve(self):
        return self.s.reserve(ORDER,PURCHASE,2,50,100)
    def mp(self):
        return dict(id=MP,external_reference=ORDER,status="processed",status_detail="accredited",
                    total_amount="500",total_paid_amount="500",currency="CLP")
    def evidence(self,p="flow",status=2):
        return Evidence(p,HANDLE,"TEST_MERCHANT",ORDER,500,"CLP",status)
    def test_quote_to_receipt_mp_is_deterministic_and_never_executes(self):
        self.assertEqual(self.reserve()["total_clp"],500)
        self.s.choose(ORDER,"mercado_pago",MP,101)
        r=self.s.reconcile_fixture(ORDER,"mercado_pago",MP,self.mp(),102)
        self.assertEqual(r["receipt"]["receipt_id"],"test:"+ORDER)
        self.assertEqual(r["charged_clp"],0)
        self.assertFalse(r["receipt"]["execute"])
        duplicate=self.s.reconcile_fixture(ORDER,"mercado_pago",MP,self.mp(),103)
        self.assertTrue(duplicate["receipt"]["duplicate"])
    def test_pending_then_paid_flow(self):
        self.reserve()
        self.s.choose(ORDER,"flow",HANDLE,101)
        self.assertEqual(self.s.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(status=1),102)["disposition"],"pending")
        self.assertEqual(self.s.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(),103)["disposition"],"simulated_receipt")
    def test_no_switch_or_new_attempt_after_expired_bound_order(self):
        self.reserve(); self.s.choose(ORDER,"flow",HANDLE,101)
        with self.assertRaises(Conflict): self.s.choose(ORDER,"khipu",HANDLE,102)
        with self.assertRaises(Conflict): self.s.reserve("ORDER_TEST02",PURCHASE,1,50,160)
        with self.assertRaises(Conflict): self.s.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(),150)
    def test_no_approval_wrong_amount_or_no_binding(self):
        self.reserve()
        with self.assertRaises(Conflict): self.s.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(),102)
        self.s.choose(ORDER,"flow",HANDLE,101)
        with self.assertRaises(Conflict): self.s.reconcile_fixture(ORDER,"flow",HANDLE,replace(self.evidence(),amount_clp=499),102)
    def test_khipu_reversal_never_receipt(self):
        self.reserve(); self.s.choose(ORDER,"khipu",HANDLE,101)
        e=replace(self.evidence("khipu","done"),khipu_detail="fully-refunded")
        self.assertEqual(self.s.reconcile_fixture(ORDER,"khipu",HANDLE,e,102)["disposition"],"manual_review")
    def test_transbank_both_authorization_signals(self):
        self.reserve(); self.s.choose(ORDER,"transbank",HANDLE,101)
        e=self.evidence("transbank","AUTHORIZED")
        self.assertEqual(self.s.reconcile_fixture(ORDER,"transbank",HANDLE,replace(e,response_code=0),103)["disposition"],"simulated_receipt")
    def test_persistent_reversal_hold_blocks_new_grant_after_restart(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"store.sqlite"
            a=Store(path,capacity=2)
            a.reserve(ORDER,PURCHASE,2,50,100);a.choose(ORDER,"khipu",HANDLE,101)
            e=replace(self.evidence("khipu","done"),khipu_detail="normal")
            self.assertEqual(a.reconcile_fixture(ORDER,"khipu",HANDLE,replace(e,khipu_detail="reversed"),102)["disposition"],"manual_review")
            a.ledger.close()
            a=Store(path)
            try:
                self.assertTrue(a.view(ORDER,103)["review_required"])
                self.assertFalse("receipt" in a.reconcile_fixture(ORDER,"khipu",HANDLE,e,104))
                self.assertEqual(a.ledger.db.execute("SELECT count(*) FROM receipts").fetchone()[0],0)
            finally:a.ledger.close()
    def test_refund_after_receipt_preserves_record_but_blocks_replay(self):
        self.reserve(); self.s.choose(ORDER,"flow",HANDLE,101)
        e=self.evidence()
        self.s.reconcile_fixture(ORDER,"flow",HANDLE,e,102)
        self.assertTrue(self.s.reconcile_fixture(ORDER,"flow",HANDLE,replace(e,adjustment_reported=True),103)["review_required"])
        self.assertNotIn("receipt",self.s.reconcile_fixture(ORDER,"flow",HANDLE,e,104))
        self.assertEqual(self.s.ledger.db.execute("SELECT count(*) FROM receipts").fetchone()[0],1)
    def test_default_inventory_zero(self):
        s=Store(); self.addCleanup(s.ledger.close)
        with self.assertRaises(Conflict): s.reserve(ORDER,PURCHASE,1,50,100)
    def test_reopen_preserves_receipt(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"store.sqlite"
            a=Store(path,capacity=2)
            a.reserve(ORDER,PURCHASE,2,50,100);a.choose(ORDER,"flow",HANDLE,101)
            a.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(),102)
            a.ledger.close()
            a=Store(path)
            try:self.assertTrue(a.reconcile_fixture(ORDER,"flow",HANDLE,self.evidence(),103)["receipt"]["duplicate"])
            finally:a.ledger.close()
if __name__=="__main__":unittest.main()
