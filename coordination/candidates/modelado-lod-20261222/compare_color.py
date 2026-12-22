"""Common-frame adaptation of ia32-modelado-onnx/render_preview.py; CPU only."""
import math,json,hashlib
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw
from measure import ROOT,SRC,load

def need(ok,msg):
 if not ok:raise ValueError(msg)

def render(v,f,c,yaw=40,pitch=24,side=320,reference=None):
 # Orthonormal camera basis. Larger camera-z is closer; depth buffer from actual transformed mesh.
 ya,pi=np.deg2rad([yaw,pitch]);x=np.array([math.cos(ya),0,-math.sin(ya)])
 y=np.array([-math.sin(ya)*math.sin(pi),math.cos(pi),-math.cos(ya)*math.sin(pi)])
 z=np.cross(x,y);basis=np.stack([x,y,z]).T
 ref=v if reference is None else reference
 midpoint=(ref.min(0)+ref.max(0))/2
 p=(v-midpoint)@basis; frame=(ref-midpoint)@basis
 scale=.82*side/max(np.ptp(frame[:,0]),np.ptp(frame[:,1]),1e-6)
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

def surface(v,f,seed,count=180000):
    t=v[f].astype(np.float64)
    cross=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    a=np.linalg.norm(cross,axis=1)/2
    if not np.isfinite(a).all() or a.sum()<=0:raise ValueError("empty surface")
    rng=np.random.default_rng(seed)
    i=rng.choice(len(t),size=count,p=a/a.sum())
    u=np.sqrt(rng.random(count));w=rng.random(count)
    q=np.array([1-u,u*(1-w),u*w]).T
    pts=(t[i]*q[:,:,None]).sum(axis=1)
    edges=np.concatenate(((t[:,0]+t[:,1])*.5,(t[:,1]+t[:,2])*.5,(t[:,2]+t[:,0])*.5))
    return np.vstack((pts,v,edges,t.mean(axis=1)))

def directed(a,b):
    d=cKDTree(b).query(a,k=1,workers=2)[0]
    return dict(samples=len(d),mean_m=float(d.mean()),p95_m=float(np.quantile(d,.95)),
                p99_m=float(np.quantile(d,.99)),max_m=float(d.max()))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()

def run():
    paths=[SRC,ROOT/'lod-1200-compact.glb',ROOT/'lod-400-compact.glb']
    parsed=[load(p) for p in paths]
    yaw,pitch,side=40,24,400
    sample_sets=[surface(v,f,444+i) for i,(v,f,c) in enumerate(parsed)]
    board=Image.new('RGB',(3*side,side+47),'#151a21');draw=ImageDraw.Draw(board)
    refs=parsed[0][0]
    report={'units':'GLB metres (not physical scale calibrated)','camera':{'type':'orthographic','yaw_deg':yaw,'pitch_deg':pitch,'viewport_px':side},
      'method':'Bidirectional nearest sampled surface points; deterministic area-weighted 180000 draws plus all vertices, edge midpoints and face centroids in each mesh. Not exact Hausdorff or rigorous bound.',
      'original_sha256':digest(SRC),'results':[]}
    for i,(path,(v,f,c)) in enumerate(zip(paths,parsed)):
        board.paste(render(v,f,c,yaw,pitch,side,reference=refs),(i*side,47))
        draw.text((12+i*side,12),('Original' if i==0 else 'LOD '+str(len(f)))+' | '+str(len(f))+' triangulos',fill='#ffffff')
        draw.text((12+i*side,28),'CPU / color de vertice / sin iluminacion',fill='#b9d7e6')
        if i:
            ab=directed(sample_sets[0],sample_sets[i]);ba=directed(sample_sets[i],sample_sets[0])
            report['results'].append(dict(file=path.name,sha256=digest(path),original_to_lod=ab,lod_to_original=ba,
              bidirectional_sample_max_m=max(ab['max_m'],ba['max_m']),bidirectional_sample_p95_m=max(ab['p95_m'],ba['p95_m'])))
    png=ROOT/'comparacion-color.png';board.save(png);report['image_sha256']=digest(png)
    j=ROOT/'qa-superficie.json';j.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(j.read_text())
if __name__=='__main__':run()
