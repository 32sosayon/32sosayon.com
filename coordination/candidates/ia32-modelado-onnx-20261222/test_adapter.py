import json,struct,tempfile,unittest
from pathlib import Path
from adapter import *
class DummyDecoder:
 def run(self,names,feeds):
  assert names==['density','color'] and feeds['triplane'].shape==TP
  p=feeds['points']; return [(50*np.exp(-3*np.sum(p*p,1))).astype(np.float32),np.clip(p+.5,0,1).astype(np.float32)]
class Tests(unittest.TestCase):
 def test_preprocess(self):
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'own.png';a=np.zeros((48,64,4),np.uint8);a[10:38,20:42,:]=[255,64,32,255]
   Image.fromarray(a).save(p);r=make_input(p)
   self.assertEqual(r.shape,IMAGE);self.assertEqual(r.dtype,np.float32)
   self.assertAlmostEqual(r[0,0,0,0],.5,places=4)
   self.assertGreater(r[0,0,256,256],.99)
 def test_shape(self):
  f=sample_field(DummyDecoder(),np.zeros(TP,np.float32),17)
  self.assertGreater(f[8,8,8],25);self.assertLess(f[0,0,0],25)
  self.assertEqual(f.shape,(17,17,17))
 def test_bad_decode(self):
  class Bad(DummyDecoder):
   def run(self,n,f):return [np.array([np.nan],np.float32),np.zeros((1,3),np.float32)]
  with self.assertRaises(ValueError):sample_field(Bad(),np.zeros(TP,np.float32),17)
 def test_limit(self):
  with self.assertRaises(ValueError):sample_field(DummyDecoder(),np.zeros(TP,np.float32),1000)
 def test_lock_closed(self):
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'lock.json';p.write_text('{}')
   with self.assertRaises(ValueError):verify_lock(p,Path(t))
 def test_mesh_export_mock(self):
  v=np.array([[.2,0,0],[0,.3,0],[0,0,.4],[-.2,-.2,-.2]],np.float32)
  f=np.array([[0,1,2],[0,3,1],[1,3,2],[2,3,0]],np.uint32)
  c=vertex_colors(DummyDecoder(),np.zeros(TP,np.float32),v)
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'mock';r=write_output(p,v,f,c,'synthetic_mock')
   self.assertFalse(r['model_inference']);self.assertEqual(r['triangles'],4)
   b=(p/'mesh.glb').read_bytes();m,ver,n,l,k=struct.unpack_from('<4sIII4s',b)
   self.assertEqual((m,ver,n,k),(b'glTF',2,len(b),b'JSON'))
   j=json.loads(b[20:20+l]);self.assertEqual(j['accessors'][0]['count'],4)
   self.assertEqual(j['accessors'][2]['count'],12);self.assertIn('COLOR_0',j['meshes'][0]['primitives'][0]['attributes'])
   self.assertEqual(sum(x.startswith('f ') for x in (p/'mesh.obj').read_text().splitlines()),4)
 def test_degenerate_rejected(self):
  with self.assertRaises(ValueError):validate_mesh(np.zeros((4,3),np.float32),np.array([[0,0,1]],np.uint32),np.zeros((4,3),np.float32))
if __name__=='__main__':unittest.main()
