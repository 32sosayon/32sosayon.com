import json,struct,math
from pathlib import Path
p=Path('modelado-normal-bake-local/lod-1200-baked-normal.glb')
b=p.read_bytes()
magic,ver,total=struct.unpack_from('<4sII',b)
assert magic==b'glTF' and ver==2 and total==len(b)
n,kind=struct.unpack_from('<I4s',b,12)
assert kind==b'JSON'; j=json.loads(b[20:20+n])
s,k=struct.unpack_from('<I4s',b,20+n);assert k==b'BIN\x00' and 28+n+s==len(b)
bin=b[28+n:]
fmt={5126:('f',4),5123:('H',2),5125:('I',4),5121:('B',1)}
arity={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def read(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];typ,size=fmt[a['componentType']];k=arity[a['type']];base=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',size*k)
 assert st>=size*k and base+(a['count']-1)*st+size*k<=len(bin)
 d=[struct.unpack_from('<'+typ*k,bin,base+q*st) for q in range(a['count'])]
 assert all(math.isfinite(x) for r in d for x in r)
 return d
prim=j['meshes'][0]['primitives'][0];attrs=prim['attributes'];v=read(attrs['POSITION']);uv=read(attrs['TEXCOORD_0']);normal=read(attrs['NORMAL']);tan=read(attrs['TANGENT']);color=read(attrs['COLOR_0']);idx=read(prim['indices'])
assert len(v)==len(uv)==len(normal)==len(tan)==len(color)
assert len(idx)==3600 and max(i[0] for i in idx)<len(v)
assert all(-.0001<=q<=1.0001 for pair in uv for q in pair)
assert all(.9<=math.sqrt(sum(c*c for c in r))<=1.1 for r in normal)
assert all(.9<=math.sqrt(sum(c*c for c in r[:3]))<=1.1 and abs(abs(r[3])-1)<.01 for r in tan)
assert all(len(set(idx[i:i+3]))==3 for i in range(0,len(idx),3))
m=j['materials'][prim['material']]; tex=j['textures'][m['normalTexture']['index']]
img=j['images'][tex['source']];iv=j['bufferViews'][img['bufferView']];png=bin[iv.get('byteOffset',0):iv.get('byteOffset',0)+iv['byteLength']]
assert png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16)==(256,256)
print(json.dumps({'valid':True,'vertices_including_UV_seams':len(v),'triangles':len(idx)//3,'uv_in_bounds':True,'finite_attributes':True,'normal_and_tangent_unitlike':True,'embedded_png_256':True,'embedded_png_bytes':len(png)},indent=2))
