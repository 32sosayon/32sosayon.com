import hashlib,json,struct
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parent
SRC=ROOT.parent/'modelado-real-resultado'/'mesh.glb'

def load(p):
 raw=p.read_bytes();size=struct.unpack_from('<I',raw,12)[0]
 doc=json.loads(raw[20:20+size]);start=28+size
 assert len(doc['meshes'])==1 and len(doc['nodes'])==1 and set(doc['nodes'][0])<={'name','mesh'}
 def read(idx):
  a=doc['accessors'][idx];w=doc['bufferViews'][a['bufferView']]
  typ={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
  n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
  stride=w.get('byteStride',np.dtype(typ).itemsize*n)
  return np.ndarray((a['count'],n),dtype=typ,buffer=raw,offset=start+w.get('byteOffset',0)+a.get('byteOffset',0),strides=(stride,np.dtype(typ).itemsize)).copy()
 t=doc['meshes'][0]['primitives'][0]
 return read(t['attributes']['POSITION']),read(t['indices']).reshape(-1,3),read(t['attributes']['COLOR_0'])

def compact(v,f,c,target):
 # Unlit original has no authored normal channel. Preserve exact QEM vertex
 # positions+colors, weld only bit-identical pairs and use uint16 indices.
 both=np.ascontiguousarray(np.column_stack((v,c)),dtype='<f4')
 _,unique,inverse=np.unique(both.view(np.dtype((np.void,both.shape[1]*4))).ravel(),return_index=True,return_inverse=True)
 v=np.ascontiguousarray(v[unique],dtype='<f4')
 c=np.ascontiguousarray(c[unique],dtype='<f4')
 f=np.ascontiguousarray(inverse[f],dtype='<u2')
 raw=bytearray();views=[];acc=[]
 def add(a,component,kind):
  raw.extend(b'\0'*(-len(raw)%4));size=a.nbytes
  views.append(dict(buffer=0,byteOffset=len(raw),byteLength=size));raw.extend(a.tobytes())
  acc.append(dict(bufferView=len(views)-1,componentType=component,count=a.size if kind=='SCALAR' else len(a),type=kind))
 add(v,5126,'VEC3');acc[0].update(min=v.min(0).tolist(),max=v.max(0).tolist())
 add(c,5126,'VEC'+str(c.shape[1]));add(f,5123,'SCALAR')
 g=dict(asset=dict(version='2.0',generator='Motor32 QEM compact'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],
  meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,COLOR_0=1),indices=2,mode=4,material=0)])],
  materials=[dict(doubleSided=True,extensions={'KHR_materials_unlit':{}},pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=1))],
  extensionsUsed=['KHR_materials_unlit'],buffers=[dict(byteLength=len(raw))],bufferViews=views,accessors=acc)
 j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);raw+=b'\0'*(-len(raw)%4)
 payload=struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(raw),b'BIN\0')+raw
 fp=ROOT/f'lod-{target}-compact.glb';fp.write_bytes(struct.pack('<4sII',b'glTF',2,len(payload)+12)+payload)
 cv,cf,cc=load(fp)
 assert np.array_equal(cv[cf],v[f])
 assert np.array_equal(cc[cf],c[f])
 return fp

def project(v,yaw,pitch,center):
 x,y,z=(v-center).T;t=np.radians(yaw);u=np.radians(pitch)
 a=x*np.cos(t)-z*np.sin(t);b=x*np.sin(t)+z*np.cos(t)
 return np.column_stack([a,y*np.cos(u)-b*np.sin(u)])
N=240
def mask(v,f,yaw,pitch,center,scale):
 q=project(v,yaw,pitch,center)*scale;q[:,1]*=-1;q+=N/2
 im=Image.new('1',(N,N));d=ImageDraw.Draw(im)
 for face in f:d.polygon([tuple(q[i]) for i in face],fill=1)
 return np.asarray(im,dtype=bool)
def summary(p,v,f,c):
 return dict(file=p.name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),bytes=p.stat().st_size,
   triangles=len(f),vertices=len(v),color_channels=c.shape[1],bbox=[v.min(0).tolist(),v.max(0).tolist()])
def run():
 v,f,c=load(SRC);report={'source':summary(SRC,v,f,c),'lods':[]}
 center=(v.min(0)+v.max(0))/2
 views=[('Frente',0,0),('Perfil',90,0),('Tres cuartos',38,15),('Contrapicado',-42,-20)]
 originals=[];scales=[]
 for name,y,p in views:
  scale=(N*.81)/(2*np.abs(project(v,y,p,center)).max())
  scales.append(scale);originals.append(mask(v,f,y,p,center,scale))
 board=Image.new('RGB',(4*N+50,4*(N+28)+70),'#151a21');draw=ImageDraw.Draw(board)
 draw.text((20,14),'Motor32 | Siluetas ortograficas alineadas - mismo encuadre',fill='#ffffff')
 draw.text((20,32),'Gris: original | verde: coincide | rojo: perdido | azul: agregado | sin texturas',fill='#bed1dc')
 for x,(name,_,_) in enumerate(views):
  draw.text((25+x*N,51),name,fill='#c7d8e9')
  px=np.zeros((N,N,3),dtype='u1');px[:]=[21,26,33];px[originals[x]]=[195,207,220]
  board.paste(Image.fromarray(px),(25+x*N,68))
 for row,target in enumerate((1200,400,120),1):
  raw=ROOT/f'lod-{target}.glb';rv,rf,rc=load(raw)
  compact_path=compact(rv,rf,rc,target);lv,lf,lc=load(compact_path)
  assert np.array_equal(rv[rf],lv[lf]) and np.array_equal(rc[rf],lc[lf])
  item=summary(compact_path,lv,lf,lc);item['target']=target;item['blender_intermediate_bytes']=raw.stat().st_size
  item['views']=[]
  original_extent=v.max(0)-v.min(0);lod_extent=lv.max(0)-lv.min(0)
  item['bbox_extent_relative_error']=np.abs(lod_extent-original_extent)/np.maximum(original_extent,1e-10)
  item['bbox_extent_relative_error']=item['bbox_extent_relative_error'].tolist()
  for x,(name,y,p) in enumerate(views):
   orig=originals[x];cand=mask(lv,lf,y,p,center,scales[x])
   i=int((orig&cand).sum());u=int((orig|cand).sum());total=int(orig.sum())
   q=dict(view=name,iou=i/u,coverage=i/total,area_ratio=int(cand.sum())/total)
   item['views'].append(q)
   px=np.zeros((N,N,3),dtype='u1');px[:]=[21,26,33];px[orig&cand]=[109,223,187];px[orig&~cand]=[249,104,107];px[~orig&cand]=[85,154,249]
   yy=68+row*(N+28);board.paste(Image.fromarray(px),(25+x*N,yy))
   draw.text((25+x*N,yy-18),f'{len(lf)} tris | IoU {q["iou"]:.1%}',fill='#ffffff')
  item['accepted_silhouette']=min(q['iou'] for q in item['views'])>=.90 and min(q['coverage'] for q in item['views'])>=.90 and max(item['bbox_extent_relative_error'])<=.08
  item['recommended']=item['accepted_silhouette'] and item['bytes']<report['source']['bytes']
  report['lods'].append(item)
 board.save(ROOT/'comparacion-siluetas.png')
 (ROOT/'qa-silueta.json').write_text(json.dumps(report,indent=2))
 print(json.dumps([{k:v for k,v in x.items() if k!='bbox'} for x in report['lods']],indent=2))
if __name__=='__main__':run()
