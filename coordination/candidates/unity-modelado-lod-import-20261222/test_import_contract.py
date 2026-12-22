"""Independent exact-artifact/coordinate contract check; not C# or Unity execution."""
import hashlib,json,struct,unittest,re
from pathlib import Path
import numpy as np
HERE=Path(__file__).resolve().parent
PINS=[
 ("modelado-real-resultado/mesh.glb","8f58fbd0f295d595422382b222f3bf13dfac816717bdd5a2bbb42a393c019c0c",5408),
 ("modelado-lod-real-local/lod-1200-compact.glb","b11379046940af7514ec4bf85e4a240afde46905bce8819df4f5d4656f61d253",1200),
 ("modelado-lod-real-local/lod-400-compact.glb","da855f702271bcd47d85b72f6352cc464f560f8a2ed2d261a907862eceaca277",400)]
def parse(raw,sha,triangles):
 if hashlib.sha256(raw).hexdigest()!=sha:raise ValueError("pin")
 assert (b'glTF',2,len(raw))==struct.unpack_from('<4sII',raw)
 l=struct.unpack_from('<I',raw,12)[0];d=json.loads(raw[20:20+l])
 b=28+l;size,tag=struct.unpack_from('<I4s',raw,20+l)
 assert b+size==len(raw) and tag==b'BIN\0' and d['nodes'][0]['mesh']==0
 assert len(d['accessors'])==len(d['bufferViews'])==3
 assert 0<=size-d['buffers'][0]['byteLength']<=3
 p=d['meshes'][0]['primitives'][0]
 assert p['attributes']=={'POSITION':0,'COLOR_0':1} and p['indices']==2 and p.get('mode',4)==4
 def read(i,kind,n,dtype):
  a=d['accessors'][i];view=d['bufferViews'][a['bufferView']]
  width=n*np.dtype(dtype).itemsize;o=view.get('byteOffset',0)+a.get('byteOffset',0)
  assert a['type']==kind and 'sparse' not in a and 'byteStride' not in view
  assert a['count']*width+a.get('byteOffset',0)<=view['byteLength'] and 0<=o<=size-a['count']*width
  return np.frombuffer(raw,dtype=dtype,count=a['count']*n,offset=b+o).reshape(-1,n)
 v=read(0,'VEC3',3,'<f4');c=read(1,'VEC3',3,'<f4')
 dt={5123:'<u2',5125:'<u4'}[d['accessors'][2]['componentType']]
 faces=read(2,'SCALAR',1,dt).reshape(-1,3)
 assert len(faces)==triangles and faces.max()<len(v) and np.isfinite(v).all()
 assert np.isfinite(c).all() and (c>=0).all() and (c<=1).all() and len(c)==len(v)
 assert (faces[:,0]!=faces[:,1]).all() and (faces[:,0]!=faces[:,2]).all() and (faces[:,1]!=faces[:,2]).all()
 return v,c,faces
class Tests(unittest.TestCase):
 def test_artifacts_pins_and_phase_counts(self):
  cs=(HERE/'Motor32GlbLodImporter.cs').read_text()
  for p,d,t in PINS:
   v,c,f=parse((HERE.parent/p).read_bytes(),d,t)
   self.assertIn(d,cs);self.assertEqual(len(f),t);self.assertGreater(len(v),60)
 def test_changed_byte_rejected(self):
  p,d,t=PINS[0];raw=(HERE.parent/p).read_bytes()
  with self.assertRaisesRegex(ValueError,'pin'):parse(raw[:-1]+bytes([raw[-1]^1]),d,t)
 def test_reflection_with_winding_preserves_oriented_geometry(self):
  for p,d,t in PINS:
   v,c,f=parse((HERE.parent/p).read_bytes(),d,t)
   source=v[f];n=np.cross(source[:,1]-source[:,0],source[:,2]-source[:,0])
   flip=np.array([1,1,-1],np.float32);converted=(v*flip)[f[:,[0,2,1]]]
   actual=np.cross(converted[:,1]-converted[:,0],converted[:,2]-converted[:,0])
   np.testing.assert_allclose(actual,n*flip,atol=1e-7)
   np.testing.assert_allclose(np.ptp(source.reshape(-1,3),axis=0),np.ptp(converted.reshape(-1,3),axis=0))
 def test_shader_imports_authored_rgb_and_does_not_request_texture_uv(self):
  s=(HERE/'Motor32VertexColorUnlit.shader').read_text()
  self.assertIn('color:COLOR',s);self.assertIn('o.color=v.color',s)
  self.assertNotIn('sampler2D',s)
