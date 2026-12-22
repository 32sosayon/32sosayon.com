import concurrent.futures,signal,tempfile,threading,time,unittest
from pathlib import Path
from unittest.mock import patch
from fanout import Fanout,LEASE,execute
P='{"task":"mesh-qa","reason":"Pruebas autorizadas"}'
class Check(unittest.TestCase):
 def setUp(self):
  tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup);self.p=Path(tmp.name)/'jobs.db';self.f=Fanout(self.p);self.addCleanup(self.f.close)
 def start(self):return self.f.submit('a1',P,True)
 def test_gates(self):
  with self.assertRaises(ValueError):self.f.submit('a1',P)
  with self.assertRaises(ValueError):self.f.submit('a1','{"task":"shell","reason":"no"}',True)
  self.assertEqual(self.f.submit('a1','{"task":"abstain","reason":"no"}',True),[])
  self.assertIsNone(self.f.claim(1))
 def test_parser_future_allowlist_does_not_imply_mesh_permission(self):
  with patch('fanout.proposal',return_value=({'task':'future-safe-task','reason':'otro QA'},'a'*64)):
   with self.assertRaisesRegex(ValueError,'unsupported_planner_task'):self.f.submit('a1',P,True)
  self.assertEqual(self.f.report('a1')['jobs'],[])
 def test_result_must_match_fixed_internal_contract(self):
  self.start();c=self.f.claim(1)
  for result in ({'exit_status':0},{'exit_status':True},{'exit_status':0,'check':'hole','faces':[]},{'exit_status':124,'check':'external','error':'timeout'}):
   with self.assertRaisesRegex(ValueError,'worker_result_invalid'):self.f.finish(c,result,2)
  self.assertTrue(self.f.finish(c,execute(c['name']),2))
 def test_dedup_and_conflict(self):
  a=self.start();self.assertEqual(a,self.start());self.assertEqual(len(set(a)),3)
  with self.assertRaises(ValueError):self.f.submit('a1',P.replace('autorizadas','distintas'),True)
 def test_entrypoint_runs_real_fixture_checks(self):
  self.start()
  self.assertTrue(all(self.f.run_once() for _ in range(3)));self.assertFalse(self.f.run_once())
  result=self.f.report('a1');self.assertTrue(result['passed'])
  self.assertEqual({j['result']['evidence']['check'] for j in result['jobs']},{'orientation','discontinuity','hole'})
  for j in result['jobs']:
   self.assertEqual(j['result']['evidence']['exit_status'],0);self.assertEqual(len(j['result']['sha256']),64)
 def test_concurrent_distinct_resources_and_global_cap(self):
  self.start();barrier=threading.Barrier(2,timeout=4)
  def claim(_):
   f=Fanout(self.p)
   try:barrier.wait();return f.claim(1)
   finally:f.close()
  with concurrent.futures.ThreadPoolExecutor(2) as ex:a,b=ex.map(claim,range(2))
  self.assertNotEqual(a['resource'],b['resource']);self.assertIsNone(self.f.claim(1))
  self.assertTrue(self.f.finish(a,execute(a['name']),2));self.assertTrue(self.f.finish(b,execute(b['name']),2))
  self.assertIsNotNone(self.f.claim(3))
 def test_stale_fence_and_attempt_cap(self):
  self.start();old=self.f.claim(1);new=self.f.claim(1+LEASE)
  self.assertEqual(old['k'],new['k']);self.assertNotEqual(old['fence'],new['fence'])
  self.assertFalse(self.f.finish(old,execute(old['name']),2+LEASE))
  self.f.claim(1+2*LEASE)
  found=[x for x in self.f.report('a1')['jobs'] if x['name']==old['name']][0]
  self.assertEqual((found['state'],found['attempts']),('failed',2))
 def test_stop_discards_approval_and_no_new_lease(self):
  self.start();c=self.f.claim(1);self.f.stop('a1')
  self.assertIsNone(self.f.claim(2));self.f.finish(c,execute(c['name']),2)
  self.assertEqual({j['state'] for j in self.f.report('a1')['jobs']},{'stopped'})
 def test_timeout_never_approves(self):
  self.start()
  with patch('fanout.TIMEOUT',0.02),patch('fanout.execute',side_effect=lambda _:time.sleep(1)):
   self.assertTrue(self.f.run_once())
  self.assertEqual([j['result']['evidence']['exit_status'] for j in self.f.report('a1')['jobs'] if j['result']],[124])
  self.assertFalse(self.f.report('a1')['passed'])
 def test_restart_cannot_duplicate_completed(self):
  self.start();[self.f.run_once() for _ in range(3)];g=Fanout(self.p)
  try:g.submit('a1',P,True);self.assertIsNone(g.claim(time.time()))
  finally:g.close()
if __name__=='__main__':unittest.main()
