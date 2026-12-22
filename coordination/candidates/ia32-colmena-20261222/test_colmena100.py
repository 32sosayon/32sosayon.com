from dataclasses import replace
import json, subprocess, sys, unittest
from colmena100 import *

B=Task('primero','a'*64,'b'*64,'qa','humo',permission=YES,evidence=YES,free=YES,resource='acer')
C=replace(B,id='nube',tier='cloud',resource='uno',provider='prov-uno')
def run(*jobs,**opts):
    return schedule(jobs,**({'local':YES,'cloud':YES,'high_load':NO}|opts))
def count(*jobs,**opts):return len(run(*jobs,**opts)['reservas'])

class Tests(unittest.TestCase):
 def test_profiles(self): self.assertEqual(len(PROFILES),100)
 def test_roles_global(self): self.assertEqual(len({role for _,role in PROFILES.values()}),100)
 def test_first(self): self.assertEqual(count(B),1)
 def test_offline(self): self.assertEqual(count(B,local=NO),0)
 def test_cloud_offline(self): self.assertEqual(count(C,cloud=NO),0)
 def test_high_load(self): self.assertEqual(count(B,C,high_load=YES),0)
 def test_load_unknown(self): self.assertEqual(count(B,C,high_load=UNKNOWN),0)
 def test_permissions(self): self.assertEqual(count(replace(B,permission=NO)),0)
 def test_no_cost(self): self.assertEqual(count(replace(C,free=UNKNOWN)),0)
 def test_evidence(self): self.assertEqual(count(replace(B,evidence=UNKNOWN)),0)
 def test_one_local(self): self.assertEqual(count(B,replace(B,resource='dos',input_hash='c'*64)),1)
 def tests_resources(self): self.assertEqual(count(B,replace(C,resource='acer',input_hash='c'*64)),1)
 def test_provider_conflict(self): self.assertEqual(count(C,replace(C,resource='dos',input_hash='c'*64)),1)
 def test_provider_unknown(self): self.assertEqual(count(replace(C,provider='')),0)
 def test_two_cloud(self):
    jobs=[replace(C,resource=f'c-{i}',id=f'c-{i}',provider=f'p-{i}',input_hash=str(i)*64) for i in range(3)]
    self.assertEqual(count(*jobs),2)
 def test_prefer_artist(self):
    own=replace(B,id='aaa',target='propio')
    self.assertEqual(run(own,B)['reservas'][0]['id'],B.id)
 def test_duplicated(self): self.assertEqual(count(B,replace(C,id='otro')),1)
 def test_pending_dep(self): self.assertEqual(count(replace(B,dependency=('c'*64,))),0)
 def test_weak_dep(self):
    self.assertEqual(count(replace(B,dependency=('c'*64,)),completed={'c'*64:{'aprobado':True}}),0)
 def test_good_dep(self):
    ev={'c'*64:{'aprobado':True,'evidencia_sha256':'1'*64}}
    r=run(replace(B,dependency=('c'*64,)),completed=ev)
    self.assertEqual(len(r['reservas']),1);self.assertEqual(r['evidencia_previa'],ev)
 def test_in_flight(self): self.assertEqual(count(B,running=(B,)),0)
 def test_bad_profile(self): self.assertEqual(count(replace(B,capability='arbitraria')),0)
 def test_cli(self):
    data=json.loads(subprocess.check_output([sys.executable,'-B','colmena100.py','demo']))
    self.assertTrue(data['simulacion']);self.assertEqual(len(data['reservas']),3)
 def test_order(self):
    C2=replace(C,input_hash='c'*64,resource='segundo',provider='dos')
    self.assertEqual(run(C2,B,C),run(B,C,C2))

if __name__=='__main__':unittest.main()
