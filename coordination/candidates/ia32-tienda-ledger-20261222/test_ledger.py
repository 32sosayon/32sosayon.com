import dataclasses
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from ledger import Conflict, Ledger, SyntheticPayment

A="order_001"
B="order_002"
PA="ORDTST0001"
PB="ORDTST0002"

class Tests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
  self.path=Path(self.tmp.name)/"local.sqlite";self.l=Ledger(self.path,3);self.addCleanup(self.l.close)
 def reserve(self,k=A,n=3):
  return self.l.reserve(k,n,250,100,1,purchase_id=k)
 def seed(self):
  self.reserve();self.l.bind(A,"mercado_pago",PA,2)
  return SyntheticPayment("mercado_pago",PA,A,750,"CLP","approved_synthetic")
 def test_default_capacity(self):
  with tempfile.TemporaryDirectory() as d:
   l=Ledger(Path(d)/"default.sqlite")
   try:
    self.assertEqual(l.available(0),0)
    with self.assertRaisesRegex(Conflict,"insufficient_capacity"):l.reserve(A,1,10,100,1,purchase_id=A)
   finally:l.close()
 def test_reserve_and_idempotent(self):
  self.assertEqual(self.reserve(),self.reserve())
  self.assertEqual(self.l.available(2),0)
  with self.assertRaisesRegex(Conflict,"idempotency"):self.reserve(n=2)
  with self.assertRaisesRegex(Conflict,"insufficient"):self.reserve(k=B)
 def test_switch_provider_denied(self):
  self.seed()
  self.l.bind(A,"mercado_pago",PA,3)
  with self.assertRaisesRegex(Conflict,"already_bound"):self.l.bind(A,"otro_simulado",PB,3)
 def test_provider_id_no_reuse(self):
  self.reserve(A,1);self.reserve(B,1)
  self.l.bind(A,"mercado_pago",PA,2)
  with self.assertRaisesRegex(Conflict,"already_bound"):self.l.bind(B,"mercado_pago",PA,3)
 def test_raw_payload_and_missing_order_or_binding(self):
  data=SyntheticPayment("mercado_pago",PA,A,750,"CLP","approved_synthetic")
  with self.assertRaisesRegex(ValueError,"synthetic"):self.l.reconcile(A,dataclasses.asdict(data),3)
  with self.assertRaisesRegex(Conflict,"no_reservation"):self.l.reconcile(A,data,3)
  self.reserve()
  with self.assertRaisesRegex(Conflict,"binding_mismatch"):self.l.reconcile(A,data,3)
 def test_mismatches_and_refund(self):
  e=self.seed()
  for bad in ({'amount_clp':751},{'status':'pending'},{'status':'refunded'},{'refunded_clp':1},{'currency':'USD'},{'reference':B},{'provider':'otro_simulado'},{'provider_id':PB}):
   with self.subTest(bad=bad),self.assertRaises(Conflict):self.l.reconcile(A,dataclasses.replace(e,**bad),3)
  self.assertEqual(self.l.db.execute("SELECT count(*) FROM receipts").fetchone()[0],0)
 def test_simulated_completion_releases_only_once(self):
  e=self.seed()
  with self.assertRaisesRegex(Conflict,"transition"):self.l.finish_simulation(A,3)
  row=self.l.reconcile(A,e,4)
  self.assertEqual((row['synthetic'],row['execute'],row['duplicate']),(True,False,False))
  self.assertEqual(self.l.available(4),0)
  self.assertEqual(self.l.reconcile(A,e,5)['receipt_id'],row['receipt_id'])
  self.assertTrue(self.l.reconcile(A,e,6)['duplicate'])
  self.assertEqual(self.l.finish_simulation(A,7)['state'],'fulfilled_synthetic')
  self.assertEqual(self.l.finish_simulation(A,8)['state'],'fulfilled_synthetic')
  self.assertEqual(self.l.available(8),3)
 def test_cancel_and_expire(self):
  e=self.seed()
  with self.assertRaisesRegex(Conflict,'terminal'):self.l.cancel(A,3)
  with self.assertRaisesRegex(Conflict,'terminal'):self.l.cancel(A,3,e)
  terminal=dataclasses.replace(e,status='canceled_terminal_synthetic',amount_clp=0)
  self.assertEqual(self.l.cancel(A,4,terminal)['state'],'canceled')
  self.assertEqual(self.l.cancel(A,5)['state'],'canceled')
  with self.assertRaisesRegex(Conflict,"unavailable"):self.l.reconcile(A,e,6)
  self.l.reserve(B,3,250,100,6,purchase_id=B)
  self.assertEqual(self.l.available(105),0)
  self.assertEqual(self.l.status(B,106)['state'],'expired')
  self.assertEqual(self.l.available(107),3)
 def test_approved_expires_and_receipt_does_not_approve_late_job(self):
  e=self.seed();self.l.reconcile(A,e,4)
  self.assertEqual(self.l.status(A,101)['state'],'expired')
  self.assertEqual(self.l.available(101),3)
  with self.assertRaisesRegex(Conflict,"unavailable"):self.l.reconcile(A,e,102)
 def test_same_purchase_blocks_new_attempt_despite_provider_ttl_expiry(self):
  self.seed()
  self.assertEqual(self.l.available(101),3)
  with self.assertRaisesRegex(Conflict,'purchase_has'):
   self.l.reserve(B,3,250,100,102,purchase_id=A)
  self.assertEqual(self.l.reserve(B,3,250,100,102,purchase_id=B)['state'],'reserved')
 def test_terminal_cancellation_allows_new_attempt_for_same_purchase(self):
  e=self.seed()
  terminal=dataclasses.replace(e,status='canceled_terminal_synthetic',amount_clp=0)
  self.l.cancel(A,4,terminal)
  self.assertEqual(self.l.reserve(B,3,250,100,5,purchase_id=A)['state'],'reserved')
 def test_attempt_cannot_change_its_logical_purchase_id(self):
  self.reserve()
  with self.assertRaisesRegex(Conflict,'purchase_identity_mismatch'):
   self.l.reserve(A,3,250,100,2,purchase_id=B)
 def test_persistence(self):
  e=self.seed();first=self.l.reconcile(A,e,3)
  second=Ledger(self.path,capacity=0)
  try:
   self.assertEqual(second.available(4),0)
   self.assertEqual(second.reconcile(A,e,4)['receipt_id'],first['receipt_id'])
   self.assertTrue(second.reconcile(A,e,5)['duplicate'])
   self.assertEqual(second.finish_simulation(A,6)['state'],'fulfilled_synthetic')
  finally:second.close()
  self.assertEqual(self.l.available(7),3)
 def test_concurrent_connections_cannot_overbook(self):
  start=threading.Barrier(2,timeout=5)
  def reserve(id):
   conn=Ledger(self.path)
   try:
    start.wait()
    try:conn.reserve(id,3,250,100,1,purchase_id=id);return 'reserved'
    except Conflict as exc:return str(exc)
   finally:conn.close()
  with ThreadPoolExecutor(2) as pool:
   self.assertCountEqual(list(pool.map(reserve,(A,B))),('reserved','insufficient_capacity'))
 def test_concurrent_connections_one_receipt(self):
  e=self.seed();start=threading.Barrier(2,timeout=5)
  def pay(_):
   conn=Ledger(self.path)
   try:
    start.wait();return conn.reconcile(A,e,3)['duplicate']
   finally:conn.close()
  with ThreadPoolExecutor(2) as pool:
   self.assertCountEqual(list(pool.map(pay,range(2))),(False,True))
  self.assertEqual(self.l.db.execute("SELECT count(*) FROM receipts").fetchone()[0],1)

if __name__=='__main__':unittest.main()
