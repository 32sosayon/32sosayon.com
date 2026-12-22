"""Original local Modelado ABI adapter candidate. Mock mode NEVER runs ONNX.
Real mode gated by independently reviewed immutable manifest; no fetch/installation."""
import argparse,gc,hashlib,json,math,os,re,struct,time
from pathlib import Path
import numpy as np
from PIL import Image
RADIUS=np.float32(.87); THRESHOLD=np.float32(25); CHUNK=4096
TP=(1,3,40,64,64); IMAGE=(1,3,512,512)
LO=16;HI=96
def need(ok,msg):
    if not ok:raise ValueError(msg)
def make_input(path):
    # Already cut-out RGBA only. Opaque RGB input deliberately unsupported (no background estimator).
    need(path.stat().st_size<=2*1024**2,'input too large')
    with Image.open(path) as im:
        need(im.format=='PNG' and im.mode=='RGBA' and max(im.size)<=1024,'RGBA PNG required')
        a=np.asarray(im)
    y,x=np.nonzero(a[:,:,3]>0)
    need(len(x)>=16,'foreground missing')
    crop=a[y.min():y.max()+1,x.min():x.max()+1]
    h,w=crop.shape[:2]; side=max(h,w); side=max(side,math.ceil(side/.85))
    canvas=np.zeros((side,side,4),np.uint8)
    canvas[(side-h)//2:(side-h)//2+h,(side-w)//2:(side-w)//2+w]=crop
    v=canvas.astype(np.float32)/255; rgb=v[:,:,:3]*v[:,:,3:4]+.5*(1-v[:,:,3:4])
    # Pillow resize channelwise in f32, bilinear. Candidate, not guaranteed bit-identical to torch antialias.
    img=np.stack([np.asarray(Image.fromarray(rgb[:,:,i]).resize((512,512),Image.Resampling.BILINEAR)) for i in range(3)])
    return np.ascontiguousarray(img[None,...],dtype=np.float32)
def checked_array(a,shape,name):
    need(isinstance(a,np.ndarray) and a.dtype==np.float32 and a.shape==shape and np.isfinite(a).all(),name+' bad dtype/shape/value')
    return a
def decode(dec,tri,p):
    p=checked_array(p,(len(p),3),'points')
    d,c=dec.run(['density','color'],{'triplane':tri,'points':p})
    d=checked_array(d,(len(p),),'density'); c=checked_array(c,(len(p),3),'color')
    need(np.min(d)>=0 and np.max(d)<=1e20 and np.min(c)>=0 and np.max(c)<=1,'decoder range')
    return d,c
def sample_field(dec,tri,n):
    checked_array(tri,TP,'triplane')
    need(isinstance(n,int) and LO<=n<=HI,'resolution range')
    axis=np.linspace(-RADIUS,RADIUS,n,dtype=np.float32); out=np.empty(n**3,np.float32)
    for low in range(0,len(out),CHUNK):
        i=np.arange(low,min(low+CHUNK,len(out)))
        p=np.stack((axis[i//(n*n)],axis[(i//n)%n],axis[i%n]),axis=1)
        out[low:low+len(p)]=decode(dec,tri,p)[0]
    return out.reshape(n,n,n)
def real_surface(field,n):
    from skimage.measure import marching_cubes
    # Require closed fixture boundary; do not synthesize caps for an object cut by bounding box.
    b=np.concatenate([field[0].ravel(),field[-1].ravel(),field[:,0].ravel(),field[:,-1].ravel(),field[:,:,0].ravel(),field[:,:,-1].ravel()])
    need(field.min()<THRESHOLD<field.max() and np.max(b)<THRESHOLD,'missing interior closed isosurface')
    step=float(2*RADIUS)/(n-1)
    v,f,_,_=marching_cubes(field,level=THRESHOLD,spacing=(step,)*3,gradient_direction='descent',allow_degenerate=False)
    return (v-RADIUS).astype(np.float32),f.astype(np.uint32)
def vertex_colors(dec,tri,v):
    return np.concatenate([decode(dec,tri,v[i:i+CHUNK])[1] for i in range(0,len(v),CHUNK)])
def validate_mesh(v,f,c):
    need(v.ndim==2 and v.shape[1]==3 and 4<=len(v)<=500000 and np.isfinite(v).all(),'vertices')
    need(f.ndim==2 and f.shape[1]==3 and f.dtype.kind in 'iu' and len(f)>0 and len(f)<=1000000,'faces')
    need(f.min()>=0 and f.max()<len(v),'index bounds')
    need(c.shape==v.shape and np.isfinite(c).all() and c.min()>=0 and c.max()<=1,'color values')
    a,b,d=(v[f[:,i]] for i in range(3))
    need(np.all(np.linalg.norm(np.cross(b-a,d-a),axis=1)>1e-10),'degenerate triangles')
    return v.astype('<f4'),f.astype('<u4'),c.astype('<f4')
def write_output(out,v,f,c,kind):
    v,f,c=validate_mesh(v,f,c)
    # Our own minimal glTF 2.0 meshes. Color convention explicit: decoder output not known measured linear reflectance.
    # Store radiance-like RGB as sRGB->linear attribute; test alternate if reference demands.
    lin=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype('<f4')
    vb=v.tobytes();cb=lin.tobytes();ib=f.tobytes()
    raw=vb+cb+ib
    j={'asset':{'version':'2.0','generator':'IA32 Modelado ABI candidate','extras':{'mode':kind,'vertex_colour':'decoded RGB, assumed sRGB then linear'}} ,
       'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'COLOR_0':1},'indices':2,'mode':4,'material':0}]}],
       'extensionsUsed':['KHR_materials_unlit'],'materials':[{'extensions':{'KHR_materials_unlit':{}},'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':1},'doubleSided':True}],
       'buffers':[{'byteLength':len(raw)}],
       'bufferViews':[{'buffer':0,'byteOffset':0,'byteLength':len(vb),'target':34962},{'buffer':0,'byteOffset':len(vb),'byteLength':len(cb),'target':34962},{'buffer':0,'byteOffset':len(vb)+len(cb),'byteLength':len(ib),'target':34963}],
       'accessors':[{'bufferView':0,'componentType':5126,'count':len(v),'type':'VEC3','min':v.min(0).tolist(),'max':v.max(0).tolist()},{'bufferView':1,'componentType':5126,'count':len(c),'type':'VEC3'},{'bufferView':2,'componentType':5125,'count':f.size,'type':'SCALAR','min':[int(f.min())],'max':[int(f.max())]}]}
    b=json.dumps(j,separators=(',',':')).encode();b+=b' '*(-len(b)%4)
    glb=struct.pack('<4sII',b'glTF',2,28+len(b)+len(raw))+struct.pack('<I4s',len(b),b'JSON')+b+struct.pack('<I4s',len(raw),b'BIN\0')+raw
    need(len(glb)<=64*1024**2,'GLB exceeds cap')
    out.mkdir(exist_ok=False)
    with (out/'mesh.glb').open('xb') as file:file.write(glb)
    with (out/'mesh.obj').open('x') as file:
        file.write('# IA32 '+kind+'; vertex RGB extension not guaranteed by OBJ readers\n')
        for x,rgb in zip(v,c):file.write('v '+' '.join(format(float(a),'.8g') for a in [*x,*rgb])+'\n')
        for t in f:file.write('f '+' '.join(str(int(i)+1) for i in t)+'\n')
    meta={'mode':kind,'model_inference':kind=='real_onnx_candidate','vertices':len(v),'triangles':len(f),'sha256_glb':hashlib.sha256(glb).hexdigest(),'bytes_glb':len(glb),'sha256_obj':hashlib.sha256((out/'mesh.obj').read_bytes()).hexdigest()}
    (out/'result.json').write_text(json.dumps(meta,indent=2));return meta
def sha(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def verify_lock(lock,models):
    manifest=json.loads(lock.read_text())
    need(manifest.get('source')=='alegauss/modelado-models' and manifest.get('upstream')=='stabilityai/TripoSR' and manifest.get('reviewed') is True,'review manifest first')
    need(bool(re.fullmatch('[0-9a-f]{40}',str(manifest.get('revision','')))),'pinned revision required')
    files=manifest.get('files',{});need(set(files)=={'encoder_int8','decoder_fp32'},'two reviewed weight records required')
    paths=[]
    for k,name,low,high in [('encoder_int8','encoder-int8.onnx',400_000_000,500_000_000),('decoder_fp32','decoder-fp32.onnx',100_000,1_000_000)]:
        r=files[k]; p=models/name
        need(not p.is_symlink() and p.is_file(),'local model missing')
        need(low<=p.stat().st_size<=high and type(r.get('bytes')) is int and p.stat().st_size==r['bytes'],'size mismatch')
        need(bool(re.fullmatch('[0-9a-f]{64}',str(r.get('sha256','')))) and sha(p)==r['sha256'],'hash mismatch')
        paths.append(p)
    return paths
def verify_session(s,inp,out):
    need({x.name for x in s.get_inputs()}==set(inp) and {x.name for x in s.get_outputs()}==set(out),'ABI names changed')
    need(all(x.type=='tensor(float)' for x in s.get_inputs()+s.get_outputs()),'ABI dtype changed')
    for vals, expected in [(s.get_inputs(),inp),(s.get_outputs(),out)]:
        for x in vals:
            want=expected[x.name];need(len(x.shape)==len(want) and all(w is None or w==g for w,g in zip(want,x.shape)),'ABI shape changed')
def main():
    p=argparse.ArgumentParser();p.add_argument('--run',action='store_true');p.add_argument('--offline-container-confirmed',action='store_true');p.add_argument('--lock',type=Path);p.add_argument('--models',type=Path);p.add_argument('--input',type=Path);p.add_argument('--output',type=Path);p.add_argument('--resolution',type=int,default=64);a=p.parse_args()
    if not a.run: print('CLOSED: create reviewed manifest and isolated CPU environment; no downloads');return
    need(a.offline_container_confirmed and all((a.lock,a.models,a.input,a.output)),'offline host confirmation required')
    need(LO<=a.resolution<=HI,'resolution')
    ram=int(next(x.split()[1] for x in Path('/proc/meminfo').read_text().splitlines() if x.startswith('MemAvailable:')))*1024
    try:
        m=Path('/sys/fs/cgroup/memory.max').read_text().strip()
        if m!='max':ram=min(ram,int(m)-int(Path('/sys/fs/cgroup/memory.current').read_text()))
    except (OSError,ValueError):pass
    need(ram>=4.5*1024**3,'not enough available RAM for candidate')
    ep,dp=verify_lock(a.lock,a.models)
    import onnxruntime as ort
    op=ort.SessionOptions();op.intra_op_num_threads=2;op.inter_op_num_threads=1
    enc=ort.InferenceSession(str(ep),sess_options=op,providers=['CPUExecutionProvider'])
    verify_session(enc,{'image':IMAGE},{'triplane':TP})
    tri=checked_array(enc.run(['triplane'],{'image':make_input(a.input)})[0],TP,'triplane')
    del enc;gc.collect()
    dec=ort.InferenceSession(str(dp),sess_options=op,providers=['CPUExecutionProvider'])
    verify_session(dec,{'triplane':TP,'points':(None,3)},{'density':(None,),'color':(None,3)})
    f=sample_field(dec,tri,a.resolution);v,t=real_surface(f,a.resolution);c=vertex_colors(dec,tri,v)
    print(json.dumps(write_output(a.output,v,t,c,'real_onnx_candidate'),indent=2))
if __name__=='__main__':main()
