import json,struct,tempfile,unittest,subprocess,sys
from pathlib import Path
from glb_gate import audit,blender_to_gltf
def fixture():
 return dict(asset={'version':'2.0'},buffers=[{'byteLength':42}],bufferViews=[{'buffer':0,'byteLength':36},{'buffer':0,'byteOffset':36,'byteLength':6}],
 accessors=[{'bufferView':0,'componentType':5126,'type':'VEC3','count':3},{'bufferView':1,'componentType':5123,'type':'SCALAR','count':3}],
 scenes=[{'nodes':[0]}],scene=0,nodes=[{'children':[1],'scale':[2,2,2]},{'mesh':0,'translation':[0,2,-1]}],
 materials=[{'pbrMetallicRoughness':{'roughnessFactor':.4,'baseColorFactor':[.1,.2,.3,1]}}],
 meshes=[{'primitives':[{'attributes':{'POSITION':0},'indices':1,'material':0}]}])
def glb(doc,ind=(0,1,2)):
 raw=json.dumps(doc).encode();raw+=b' '*(-len(raw)%4)
 binary=struct.pack('<9f3H',0,0,0,1,0,0,0,1,0,*ind)+b'\0\0'
 body=struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(binary),b'BIN\0')+binary
 return struct.pack('<4sII',b'glTF',2,12+len(body))+body
class Tests(unittest.TestCase):
 def test_valid_hierarchy_and_pbr(self):
  r=audit(glb(fixture()));self.assertEqual((r['roots'],r['nodes'],r['materials'],r['units']),([0],2,1,'meters'));self.assertFalse(r['normalized'])
 def test_axes_from_raw_blender(self):
  self.assertEqual(blender_to_gltf(1,2,3,.25),(.25,.75,-.5))
  with self.assertRaises(ValueError):blender_to_gltf(1,2,3,0)
 def test_no_uri(self):
  for path in ('../scene.bin','https://example.invalid/x','data:x,1'):
   d=fixture();d['buffers'][0]['uri']=path
   with self.assertRaisesRegex(ValueError,'URI'):audit(glb(d))
 def test_truncated_and_wrong_header(self):
  b=glb(fixture())
  for broken in (b[:-1],b'NOPE'+b[4:],b[:8]+b'\0\0\0\0'+b[12:]):
   with self.assertRaises(ValueError):audit(broken)
 def test_hierarchy_cycle(self):
  d=fixture();d['nodes'][1]['children']=[0]
  with self.assertRaisesRegex(ValueError,'cycle'):audit(glb(d))
 def test_outside_bin_or_vertex_count(self):
  d=fixture();d['bufferViews'][1]['byteLength']=7
  with self.assertRaisesRegex(ValueError,'bufferView'):audit(glb(d))
  with self.assertRaisesRegex(ValueError,'index outside'):audit(glb(fixture(),(0,1,3)))
 def test_matrix_trs_and_nonfinite(self):
  d=fixture();d['nodes'][0]['matrix']=[1]*16
  with self.assertRaisesRegex(ValueError,'matrix'):audit(glb(d))
  d=fixture();d['nodes'][0]['scale'][0]=float('nan')
  with self.assertRaisesRegex(ValueError,'nonfinite'):audit(glb(d))
 def test_nonfinite_binary_position(self):
  b=glb(fixture()); bad=b[:-44]+struct.pack('<f',float('nan'))+b[-40:]
  with self.assertRaisesRegex(ValueError,'position contains'):audit(bad)
 def test_pbr_outside_range(self):
  d=fixture();d['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=2
  with self.assertRaisesRegex(ValueError,'roughness'):audit(glb(d))
 def test_cli_exit(self):
  with tempfile.TemporaryDirectory() as root:
   p=Path(root)/'scene.glb';p.write_bytes(glb(fixture()))
   r=subprocess.run([sys.executable,'glb_gate.py',str(p)],capture_output=True);self.assertEqual(r.returncode,0);self.assertEqual(json.loads(r.stdout)['up'],'+Y')
   p.write_bytes(b'bad')
   r=subprocess.run([sys.executable,'glb_gate.py',str(p)],capture_output=True);self.assertEqual(r.returncode,1)
