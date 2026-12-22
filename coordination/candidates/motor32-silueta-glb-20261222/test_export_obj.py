import hashlib,json,math,struct,tempfile,unittest
from pathlib import Path
from silhouette import extrude,glb,validate
from export_obj import obj_mtl,write_pair

def parse_obj(data):
 v=[];n=[];faces=[];groups=[];group=None
 for line in data.decode('ascii').splitlines():
  a=line.split()
  if not a:continue
  if a[0]=='v':v.append(tuple(map(float,a[1:])))
  if a[0]=='vn':n.append(tuple(map(float,a[1:])))
  if a[0]=='usemtl':group=a[1]
  if a[0]=='f':
   f=[]
   for q in a[1:]:
    x,y=map(int,q.split('//'));assert x==y;f.append(x-1)
   faces.append(tuple(f));groups.append(group)
 return v,n,faces,groups

class Obj(unittest.TestCase):
 def setUp(self):
  self.mesh=extrude(json.loads(Path('patio-32.json').read_bytes()),.7,.4)
  self.obj,self.mtl=obj_mtl(self.mesh,'patio-32.mtl')
 def test_topology_and_normals_roundtrip_exact(self):
  v,n,f,groups=parse_obj(self.obj)
  self.assertEqual((v,n,f),tuple(self.mesh[i] for i in (0,1,3)))
  self.assertEqual(validate(v,f),self.mesh[-1]);self.assertEqual(set(groups),{'superior','inferior','lateral'})
  self.assertTrue(all(math.isclose(math.hypot(*x),1) for x in n))
  self.assertNotIn(b'\nvt ',self.obj)
 def test_glb_obj_primitive_invariants(self):
  gl=glb(self.mesh);n=struct.unpack_from('<I',gl,12)[0];start=28+n
  doc=json.loads(gl[20:20+n]);v,ns,f,_=parse_obj(self.obj)
  for which,expected in ((0,v),(1,ns)):
   view=doc['bufferViews'][which];offset=start+view['byteOffset']
   floats=list(struct.iter_unpack('<3f',gl[offset:offset+view['byteLength']]))
   self.assertEqual(len(floats),len(expected))
   self.assertTrue(all(math.dist(x,y)<1e-6 for x,y in zip(floats,expected)))
  view=doc['bufferViews'][3];offset=start+view['byteOffset']
  ix=list(struct.iter_unpack('<3H',gl[offset:offset+view['byteLength']]))
  self.assertEqual(ix,f)
 def test_flat_color_contract(self):
  mats={};k=None
  for l in self.mtl.decode().splitlines():
   if l.startswith('newmtl '):k=l.split()[1]
   if l.startswith('Kd '):mats[k]=tuple(map(float,l.split()[1:]))
  top=(93,188,161);bottom=tuple(round(c*.65) for c in top)
  self.assertEqual(mats['superior'],tuple(x/255 for x in top))
  self.assertEqual(mats['inferior'],tuple(x/255 for x in bottom))
  self.assertEqual(mats['lateral'],tuple((x+y)/510 for x,y in zip(top,bottom)))
  self.assertIn(b'mtllib patio-32.mtl',self.obj);self.assertNotIn(b'map_',self.mtl)
 def test_outputs_match_pinned_artifacts(self):
  pins={'patio-32.glb':('672131758047df2dbc29f63b09f4d15d8cc6107189714628d5312a151be7e5e6',glb(self.mesh)),
        'patio-32.obj':('e7ac59ba831545f21fe49acba003d4f34633289b6d346d36cf828fb73aee5018',self.obj),
        'patio-32.mtl':('70e1219a8b9942a3e356edb47a3d2095dad0a17fbbd149cbe93985a611b7e1d0',self.mtl)}
  for path,(digest,generated) in pins.items():
   self.assertEqual(hashlib.sha256(generated).hexdigest(),digest)
   self.assertEqual(Path(path).read_bytes(),generated)
 def test_no_overwrite_and_bad_material_name(self):
  with self.assertRaises(ValueError):obj_mtl(self.mesh,'../other.mtl')
  with tempfile.TemporaryDirectory() as td:
   a=Path(td)/'a.obj';b=a.with_suffix('.mtl');a.write_bytes(b'keep me')
   with self.assertRaises(FileExistsError):write_pair(a,b,self.obj,self.mtl)
   self.assertEqual(a.read_bytes(),b'keep me');self.assertFalse(b.exists())
