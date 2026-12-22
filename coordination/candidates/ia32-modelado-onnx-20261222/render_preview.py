"""CPU z-buffer preview of actual indexed GLB geometry (unlit), not image-to-image."""
import hashlib,json,math,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image
def need(ok,msg):
 if not ok:raise ValueError(msg)
def parse(path):
 b=path.read_bytes();need(len(b)<=64*1024**2 and struct.unpack_from('<4sII',b)==(b'glTF',2,len(b)),'GLB header')
 n,k=struct.unpack_from('<I4s',b,12);need(k==b'JSON' and n%4==0,'JSON chunk')
 j=json.loads(b[20:20+n]); z,k=struct.unpack_from('<I4s',b,20+n);need(k==b'BIN\0' and 28+n+z==len(b),'BIN chunk')
 raw=memoryview(b)[28+n:];p=j['meshes'][0]['primitives'][0];need(p.get('mode',4)==4,'triangles')
 def array(idx,comp,typ,cols,dtype):
  a=j['accessors'][idx];w=j['bufferViews'][a['bufferView']]
  need(a['componentType']==comp and a['type']==typ and w['buffer']==0 and 'sparse' not in a and 'byteStride' not in w,'unexpected accessor')
  off=w.get('byteOffset',0)+a.get('byteOffset',0);size=a['count']*cols*4
  need(off>=0 and size>=0 and off+size<=len(raw) and size<=w['byteLength'],'accessor bounds')
  return np.frombuffer(raw[off:off+size],dtype=dtype).reshape(-1,cols)
 v=array(p['attributes']['POSITION'],5126,'VEC3',3,'<f4')
 c=array(p['attributes']['COLOR_0'],5126,'VEC3',3,'<f4')
 f=array(p['indices'],5125,'SCALAR',1,'<u4').reshape(-1,3)
 need(len(v)==len(c) and 4<=len(v)<=500000 and 1<=len(f)<=150000 and np.isfinite(v).all() and np.isfinite(c).all() and f.max()<len(v),'mesh bounds')
 return v,f,c
def render(v,f,c,yaw=40,pitch=24,side=320):
 # Orthonormal camera basis. Larger camera-z is closer; depth buffer from actual transformed mesh.
 ya,pi=np.deg2rad([yaw,pitch]);x=np.array([math.cos(ya),0,-math.sin(ya)])
 y=np.array([-math.sin(ya)*math.sin(pi),math.cos(pi),-math.cos(ya)*math.sin(pi)])
 z=np.cross(x,y);p=(v-(v.min(0)+v.max(0))/2)@np.stack([x,y,z]).T
 scale=.82*side/max(np.ptp(p[:,0]),np.ptp(p[:,1]),1e-6)
 q=np.column_stack([p[:,0]*scale+side/2,-p[:,1]*scale+side/2,p[:,2]])
 depth=np.full((side,side),-np.inf);img=np.full((side,side,3),[.08,.1,.13],np.float32)
 for ids in f:
  a,b,d=q[ids];xmin=max(0,int(np.floor(min(a[0],b[0],d[0]))));xmax=min(side-1,int(np.ceil(max(a[0],b[0],d[0]))));ymin=max(0,int(np.floor(min(a[1],b[1],d[1]))));ymax=min(side-1,int(np.ceil(max(a[1],b[1],d[1]))))
  if xmin>xmax or ymin>ymax:continue
  den=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1])
  if abs(den)<1e-10:continue
  yy,xx=np.mgrid[ymin:ymax+1,xmin:xmax+1];xx=xx+.5;yy=yy+.5
  wa=((b[1]-d[1])*(xx-d[0])+(d[0]-b[0])*(yy-d[1]))/den
  wb=((d[1]-a[1])*(xx-d[0])+(a[0]-d[0])*(yy-d[1]))/den;wd=1-wa-wb
  dz=wa*a[2]+wb*b[2]+wd*d[2];buf=depth[ymin:ymax+1,xmin:xmax+1]
  mask=(wa>=0)&(wb>=0)&(wd>=0)&(dz>buf)
  if not mask.any():continue
  buf[mask]=dz[mask]
  tile=img[ymin:ymax+1,xmin:xmax+1]
  colors=wa[mask,None]*c[ids[0]]+wb[mask,None]*c[ids[1]]+wd[mask,None]*c[ids[2]];tile[mask]=colors
 need(np.isfinite(depth).sum()>100,'empty preview')
 img=np.clip(img,0,1);s=np.where(img<=.0031308,12.92*img,1.055*img**(1/2.4)-.055)
 return Image.fromarray(np.uint8(np.clip(s*255+.5,0,255)))
if __name__=='__main__':
 root=Path(sys.argv[1]);meta=json.loads((root/'result.json').read_text())
 need(meta['model_inference'] is True and meta['mode']=='real_onnx_candidate','refuse mock artifact')
 v,f,c=parse(root/'mesh.glb');need(meta['vertices']==len(v) and meta['triangles']==len(f),'counts mismatch')
 need(hashlib.sha256((root/'mesh.glb').read_bytes()).hexdigest()==meta['sha256_glb'],'mesh digest mismatch')
 canvas=Image.new('RGB',(640,640))
 for i,y in enumerate([35,125,215,305]):canvas.paste(render(v,f,c,yaw=y),(320*(i%2),320*(i//2)))
 canvas.save(root/'preview-4views.png')
 meta['preview']={'kind':'actual GLB software raster, unlit vertex colors, four camera views; not Unity/PBR','sha256':hashlib.sha256((root/'preview-4views.png').read_bytes()).hexdigest()}
 (root/'result.json').write_text(json.dumps(meta,indent=2))
