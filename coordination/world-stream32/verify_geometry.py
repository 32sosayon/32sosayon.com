"""Offline verification of exact authored binary descriptors, local bounds and index validity.
Input directory uses <edition>-mundo.json/bin. No download or renderer, no new geometry.
"""
import array,sys,json,hashlib,math,argparse
from pathlib import Path
def blob(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def vals(b,fmt,offset,n):
 a=array.array(fmt);assert offset>=0 and offset+a.itemsize*n<=len(b);a.frombytes(b[offset:offset+a.itemsize*n])
 if sys.byteorder!='little':a.byteswap()
 return a
def extent(a):return [min(a[i::3]) for i in range(3)]+[max(a[i::3]) for i in range(3)]
def merge(x,y):return [min(x[i],y[i]) for i in range(3)]+[max(x[i],y[i]) for i in range(3,6)] if x else y
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dir',type=Path);args=p.parse_args()
r=json.loads(Path(__file__).with_name('manifest-authored.json').read_text())
for id,e in r['editions'].items():
 g=e['sectors'][0]['geometry'];jb=(args.dir/(id+'-mundo.json')).read_bytes();b=(args.dir/(id+'-mundo.bin')).read_bytes();assert (blob(jb),blob(b))==(g['descriptorBlob'],g['binaryBlob']);j=json.loads(jb);xyz=None;floor=None;vtx=0;idx=0
 for m in j['mallas']:
  a=vals(b,'f',m['p'],m['n']*3);i=vals(b,'I',m['i'],m['t']);assert all(math.isfinite(x) for x in a);assert m['t']%3==0 and min(i)>=0 and max(i)<m['n'];box=extent(a);xyz=merge(xyz,box)
  if m['suelo']:floor=merge(floor,box)
  vtx+=m['n'];idx+=m['t']
 assert len(b)==g['bytes'] and len(j['mallas'])==g['meshes'] and vtx==g['vertices'] and idx//3==g['triangles'] and xyz==g['bounds3'] and floor==g['groundBounds3']
 for a in e['anchors']:assert xyz[0]-1<=a['x']<=xyz[3]+1 and xyz[2]-1<=a['z']<=xyz[5]+1
 print(id,'exact bytes, meshes, positions, indices, bounds',g['triangles'],'triangles PASS')
