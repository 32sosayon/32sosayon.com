import math, numpy as np
from dataclasses import dataclass
import json, io, time, resource, hashlib

@dataclass
class View:
    z: np.ndarray
    rgb: np.ndarray
    K: np.ndarray
    R: np.ndarray
    t: np.ndarray
    valid: np.ndarray = None

def validate(v):
    if v.z.ndim!=2 or v.z.dtype.kind!='f' or v.rgb.shape!=v.z.shape+(3,) or v.rgb.dtype!=np.uint8: raise ValueError("float Z HxW and uint8 RGB HxWx3 required")
    if not all(0<n<=16384 for n in v.z.shape): raise ValueError("invalid dimensions")
    if v.valid is not None and (v.valid.shape!=v.z.shape or v.valid.dtype!=np.bool_): raise ValueError("boolean mask required")
    k,r,t=[np.asarray(x,dtype=np.float64) for x in (v.K,v.R,v.t)]
    if k.shape!=(3,3) or r.shape!=(3,3) or t.shape not in ((3,),(3,1)) or not all(np.isfinite(x).all() for x in (k,r,t)): raise ValueError("invalid calibration")
    if not np.allclose(k[2],[0,0,1],atol=1e-9,rtol=0) or k[0,0]<=0 or k[1,1]<=0 or abs(k[1,0])>1e-9 or not np.allclose(r.T@r,np.eye(3),atol=1e-7,rtol=0) or abs(np.linalg.det(r)-1)>1e-7: raise ValueError("pinhole K, proper rotation required")
    return np.linalg.inv(k),r,t.reshape(3)

def stride_for(h,w,quota):
    s=max(1,math.ceil(math.sqrt(h*w/quota)))
    while math.ceil(h/s)*math.ceil(w/s)>quota: s+=1
    return s

def backproject(v,quota=200000,tile_rows=64,zmin=.01,zmax=1000):
    if not 1<=quota<=400000 or not 1<=tile_rows<=256 or not 0<zmin<zmax<=10000: raise ValueError("invalid limits")
    Ki,R,t=validate(v); h,w=v.z.shape; s=stride_for(h,w,quota)
    xs=np.arange(0,w,s,dtype=np.int32); ys=np.arange(0,h,s,dtype=np.int32)
    points=[]; colors=[]; stats={'stride':s,'sampled':len(xs)*len(ys),'valid':0}
    for lo in range(0,len(ys),tile_rows):
        y=ys[lo:lo+tile_rows]; dep=v.z[np.ix_(y,xs)]
        ok=np.isfinite(dep)&(dep>=zmin)&(dep<=zmax)
        if v.valid is not None: ok &= v.valid[np.ix_(y,xs)]
        a,b=np.nonzero(ok)
        if not len(a): continue
        ij=np.column_stack((xs[b],y[a],np.ones(len(a))))
        camera=(ij@Ki.T)*dep[a,b,None]
        world=(camera-t)@R
        safe=np.isfinite(world).all(axis=1)&(np.max(abs(world),axis=1)<=100000)
        points.append(world[safe]); colors.append(v.rgb[y[a[safe]],xs[b[safe]]])
    p=np.concatenate(points) if points else np.empty((0,3),np.float64)
    c=np.concatenate(colors) if colors else np.empty((0,3),np.uint8)
    stats['valid']=len(p)
    return p,c,stats

def voxel_reduce(p,c,size,limit):
    if not len(p): return p,c
    keys=np.floor(p/size).astype(np.int64)
    _,first=np.unique(keys,axis=0,return_index=True)
    if len(first)>limit:
        # A stable coordinate hash spatially subsamples instead of cropping along one sorted axis.
        u=keys[first].astype(np.uint64)
        hashes=u[:,0]*np.uint64(0x9E3779B185EBCA87)^u[:,1]*np.uint64(0xC2B2AE3D27D4EB4F)^u[:,2]*np.uint64(0x165667B19E3779F9)
        first=first[np.argsort(hashes,kind='stable')[:limit]]
    # Prefer earliest measured observation in voxel; exact observed RGB, no synthesized blending.
    first=np.sort(first)
    return p[first],c[first]

def fuse(views,voxel=.02,sample_budget=400000):
    if not 1<=len(views)<=32 or not 1<=sample_budget<=400000 or sample_budget<len(views) or not np.isfinite(voxel) or not 1e-5<=voxel<=100: raise ValueError("invalid fusion budget")
    pp=[]; cc=[]; info=[]
    for v in views:
        p,c,s=backproject(v,sample_budget//len(views)); pp.append(p);cc.append(c);info.append(s)
    p=np.concatenate(pp); c=np.concatenate(cc)
    out=[]
    for factor,cap in ((1,100000),(2,25000),(4,6000)):
        p,c=voxel_reduce(p,c,voxel*factor,cap)
        out.append((p,c))
    return out,info

def encode(p,c):
    # Standard binary PLY uses float32 XYZ + uint8 RGB. Companion format stores uint16 XYZ + unchanged RGB.
    p=np.asarray(p,dtype=np.float64);c=np.asarray(c)
    if p.ndim!=2 or p.shape[1]!=3 or c.shape!=p.shape or c.dtype!=np.uint8 or not np.isfinite(p).all(): raise ValueError("invalid cloud")
    n=len(p)
    header=("ply\nformat binary_little_endian 1.0\ncomment coordinates in source world metres\nelement vertex %d\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n"%n).encode('ascii')
    rec=np.empty(n,dtype=[('xyz','<f4',(3,)),('rgb','u1',(3,))]);rec['xyz']=p;rec['rgb']=c
    ply=header+rec.tobytes()
    origin=p.min(axis=0) if n else np.zeros(3)
    delta=(p.max(axis=0)-origin)/65535 if n else np.zeros(3)
    safe=np.where(delta>0,delta,1)
    q=np.rint((p-origin)/safe).clip(0,65535).astype('<u2')
    pack=np.empty(n,dtype=[('qxyz','<u2',(3,)),('rgb','u1',(3,))]);pack['qxyz']=q;pack['rgb']=c
    data=pack.tobytes()
    err=float(np.max(abs(origin+q.astype(np.float64)*delta-p))) if n else 0.
    floaterr=float(np.max(abs(rec['xyz'].astype(np.float64)-p))) if n else 0.
    sidecar={'ply_max_axis_error_m':floaterr,'schema':'motor32.qxyzrgb.v1','count':n,'frame':'source-world','units':'metres','origin':origin.tolist(),'step':delta.tolist(),'layout':'uint16le xyz, uint8 rgb, 9 bytes/point','measured_max_axis_error_m':err,'sha256':hashlib.sha256(data).hexdigest()}
    return ply,data,sidecar

def fixture(h,w,z=5):
    # Synthetic only. Inputs have HxWx3 uint8 RGB, not a full float XYZ field.
    d=np.full((h,w),z,dtype=np.float32)
    rgb=np.empty((h,w,3),np.uint8)
    rgb[:,:,0]=(np.arange(w)%251).astype(np.uint8)[None,:]
    rgb[:,:,1]=(np.arange(h)%253).astype(np.uint8)[:,None]
    rgb[:,:,2]=123
    k=np.array([[2000.,0.,(w-1)/2],[0.,2000.,(h-1)/2],[0.,0.,1.]])
    return View(d,rgb,k,np.eye(3),np.zeros(3))

def tests():
    v=fixture(12,16);v.z[0,0]=np.nan;v.z[0,1]=np.inf;v.z[0,2]=0;v.valid=np.ones(v.z.shape,bool);v.valid[0,3]=False
    p,c,s=backproject(v,1000)
    assert len(p)==188 and np.all(p[:,2]==5)
    assert np.array_equal(c[0],v.rgb[0,4])
    uv=p@v.K.T;uv=uv[:,:2]/uv[:,2,None]
    assert np.allclose(uv,np.rint(uv)) and np.array_equal(v.rgb[np.rint(uv[:,1]).astype(int),np.rint(uv[:,0]).astype(int)],c)
    w=fixture(12,16);w.R=np.array([[0,-1,0],[1,0,0],[0,0,1.]])
    w.t=np.array([1.,2.,3.]);a,b,_=backproject(w,1000)
    cam=a@w.R.T+w.t;assert np.allclose(cam[:,2],5)
    uv2=cam@w.K.T;uv2=uv2[:,:2]/uv2[:,2,None];assert np.array_equal(w.rgb[np.rint(uv2[:,1]).astype(int),np.rint(uv2[:,0]).astype(int)],b)
    bad=fixture(4,4);bad.R[0,0]=-1
    try: backproject(bad,40)
    except ValueError: pass
    else: raise AssertionError("reflection")
    q=fixture(20,20);q.z[:]=np.nan;assert len(backproject(q)[0])==0
    v2=fixture(12,16);l,st=fuse([v2,v2],voxel=.001,sample_budget=1000)
    assert len(l[0][0])==192 and all(i['valid']==192 for i in st)
    shifted=fixture(12,16);shifted.t=np.array([-.0025,0.,0.]);m,ms=fuse([v2,shifted],voxel=.001,sample_budget=1000)
    assert len(m[0][0])==204 and np.array_equal(m[0][1][:192],v2.rgb.reshape(-1,3))
    original={(tuple(x),tuple(y)) for x,y in zip(l[0][0],l[0][1])}
    for a,b in l[1:]: assert all((tuple(x),tuple(y)) in original for x,y in zip(a,b))
    ply,pack,j=encode(*l[0]);assert len(pack)==9*len(l[0][0]);assert len(ply.split(b'end_header\n',1)[1])==15*len(l[0][0]);assert j['measured_max_axis_error_m']<=max(j['step'])/2+1e-12
    packed=np.frombuffer(pack,dtype=[('qxyz','<u2',(3,)),('rgb','u1',(3,))]);assert np.array_equal(packed['rgb'],l[0][1])
    assert np.max(abs(np.array(j['origin'])+packed['qxyz']*np.array(j['step'])-l[0][0]))<=max(j['step'])/2+1e-12
    assert encode(np.empty((0,3)),np.empty((0,3),np.uint8))[2]['count']==0
    print("9 groups: mask/NaN, RGB, reprojection, pose, reflection rejection, empty, duplicate+nested, translated fusion, PLY+Q16")
    start=time.perf_counter();v=fixture(2160,3840);v.z[:80,:]=np.nan;v.valid=np.ones(v.z.shape,bool);v.valid[-80:,:]=False
    l,st=fuse([v,v],voxel=.02); assert all(len(x[0])<=cap for x,cap in zip(l,[100000,25000,6000]))
    for (a,b),(a2,b2) in zip(l,l[1:]): assert len(a2)<=len(a)
    sizes=[]
    for p,c in l:
        ply,pk,j=encode(p,c);assert j['measured_max_axis_error_m']<=max(j['step'])/2+1e-12;sizes.append([len(p),len(ply),len(pk),j['measured_max_axis_error_m']])
    print(json.dumps({'fixture':'3840x2160 synthetic repeated view; top NaN/bottom mask','views':st,'lod_points_plybytes_qbytes_error_m':sizes,'elapsed_s':round(time.perf_counter()-start,4),'ru_maxrss_kib':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss}))

if __name__=='__main__': tests()
