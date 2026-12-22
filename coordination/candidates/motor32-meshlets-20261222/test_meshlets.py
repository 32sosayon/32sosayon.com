import unittest,numpy as np
from meshlets import FILES,ROOT,build,verify_source,encode,decode,check,example,cull,frustum
class Tests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.meshes={k:verify_source(p,n,h)for k,p,n,h in FILES}
 def test_encoded_rebuild_and_exact_source_indices_colors(self):
  for k,(v,f,c) in self.meshes.items():
   data=encode(build(v,f),len(v),len(f))
   self.assertEqual(data,(ROOT/(k+'.mls')).read_bytes())
   n,t,g=decode(data);self.assertEqual((n,t),(len(v),len(f)));self.assertTrue(check(v,f,c,g))
   self.assertEqual(len({tuple(sorted(face)) for face in f}),len(f))
 def test_limits_and_aabb_sphere(self):
  for k,(v,f,c) in self.meshes.items():
   for x in decode((ROOT/(k+'.mls')).read_bytes())[2]:
    self.assertLessEqual(len(x['remap']),64);self.assertLessEqual(len(x['local']),126)
    points=v[list(x['remap'])].astype(float)
    self.assertTrue(np.all(points>=x['lo']) and np.all(points<=x['hi']))
    self.assertTrue(np.linalg.norm(points-x['center'],axis=-1).max()<=x['radius'])
 def test_conservative_frustums(self):
  for k,(v,f,c) in self.meshes.items():
   r=example(v,f,decode((ROOT/(k+'.mls')).read_bytes())[2])
   self.assertEqual(r[0]['culled_triangles'],0);self.assertEqual(r[-1]['culled_triangles'],len(f))
   for x in r:self.assertEqual(x['culled_triangles']+x['kept_triangles'],len(f))
 def test_disconnected_faces_are_not_duplicated(self):
  v=np.array([[0,0,0],[1,0,0],[0,1,0],[5,0,0],[6,0,0],[5,1,0]],dtype=np.float32)
  f=np.array([[0,1,2],[3,4,5]]);c=v.copy()
  g=build(v,f);self.assertEqual(len(g),2);self.assertTrue(check(v,f,c,g))
 def test_bad_local_index_rejected(self):
  v,f,_=self.meshes['lod400'];raw=bytearray(encode(build(v,f),len(v),len(f)))
  n=raw[16];raw[16+42+2*n]=255
  with self.assertRaises(ValueError):decode(raw)
 def test_frustum_crossing_box_is_retained(self):
  planes=frustum((0,0,2),(0,0,0),near=.1,far=10,fov=30,aspect=1)
  self.assertFalse(cull({'lo':[-3,-1,-1],'hi':[3,1,0]},planes))
