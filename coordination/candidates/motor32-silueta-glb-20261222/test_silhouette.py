import json,math,struct,sys,tempfile,unittest,subprocess
from pathlib import Path
from silhouette import extrude,validate,glb
class Tests(unittest.TestCase):
 def test_single_voxel_closed(self):
  v,n,c,f,r=extrude(['1'])
  self.assertEqual((len(v),len(f),r['edges']),(8,12,18))
  self.assertTrue(r['closed_oriented'])
  self.assertTrue(all(math.isclose(math.hypot(*x),1) for x in n))
  self.assertEqual({x[1] for x in v},{0,.18})
  self.assertEqual({x[3] for x in c},{255})
 def test_cells_share_topology(self):
  v,n,c,f,r=extrude(['11'])
  self.assertEqual((len(v),len(f)),(12,20))
 def test_preserves_hole(self):
  v,n,c,f,r=extrude(['111','101','111'],pixel=1)
  self.assertFalse(any(all(-.5<=v[i][0]<=.5 and -.5<=v[i][2]<=.5 and v[i][1]==.18 for i in face) for face in f))
  self.assertTrue(r['closed_oriented'])
 def test_rejects_pinches_and_invalid_input(self):
  for rows in (['10','01'],['01','10'],['0'],['a'],['1','10'],['1'*97]):
   with self.subTest(rows=rows),self.assertRaises(ValueError):extrude(rows)
  with self.assertRaises(ValueError):extrude(['1'],height=float('nan'))
 def test_remove_face_breaks_validation(self):
  v,n,c,f,_=extrude(['1'])
  with self.assertRaisesRegex(ValueError,'manifold'):validate(v,f[:-1])
 def test_deterministic_glb_and_absolute_formats(self):
  a=glb(extrude(['11','10'],height=.3))
  self.assertEqual(a,glb(extrude(['11','10'],height=.3)))
  self.assertEqual(struct.unpack_from('<4sII',a),(b'glTF',2,len(a)))
  n,k=struct.unpack_from('<I4s',a,12);self.assertEqual(k,b'JSON')
  d=json.loads(a[20:20+n]);self.assertEqual(d['meshes'][0]['primitives'][0]['attributes'],dict(POSITION=0,NORMAL=1,COLOR_0=2))
  self.assertTrue(d['accessors'][2]['normalized']);self.assertEqual(d['accessors'][3]['componentType'],5123)
 def test_cli_preserves_existing_file(self):
  with tempfile.TemporaryDirectory() as td:
   p=Path(td)/'a.glb';p.write_bytes(b'keep')
   r=subprocess.run([sys.executable,'silhouette.py','ejemplo.json',str(p)],capture_output=True)
   self.assertEqual(r.returncode,1);self.assertEqual(p.read_bytes(),b'keep')
