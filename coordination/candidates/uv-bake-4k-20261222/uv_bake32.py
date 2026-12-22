from dataclasses import dataclass
import numpy as np
@dataclass
class UVMap:
    xyz: np.ndarray
    normal: np.ndarray
    valid: np.ndarray
    overlap: np.ndarray
    size: int
@dataclass
class Frame:
    rgb: np.ndarray
    depth: np.ndarray
    R: np.ndarray
    t: np.ndarray
    K: np.ndarray
    trusted: bool = True
def raster_uv(vertices, faces, uv, size=512, normals=None):
    v=np.asarray(vertices,dtype=np.float64); f=np.asarray(faces); uv=np.asarray(uv,dtype=np.float64)
    if not isinstance(size,int) or not 2<=size<=1024 or v.ndim!=2 or v.shape[1]!=3 or f.ndim!=2 or f.shape[1]!=3 or f.dtype.kind not in 'iu' or not np.isfinite(v).all() or np.any(f<0) or np.any(f>=len(v)):
        raise ValueError('invalid mesh')
    if uv.shape==(len(v),2): uv=uv[f]
    if uv.shape!=(len(f),3,2) or not np.isfinite(uv).all() or np.any((uv<0)|(uv>1)): raise ValueError('UV must be non-tiled [0,1]')
    n=None if normals is None else np.asarray(normals,dtype=np.float64)
    if n is not None and (n.shape!=v.shape or not np.isfinite(n).all()): raise ValueError('invalid normals')
    xyz=np.zeros((size*size,3),np.float32); nor=np.zeros_like(xyz); covered=np.zeros(size*size,bool); overlap=np.zeros_like(covered)
    for k,tri in enumerate(f):
        p=v[tri]; fn=np.cross(p[1]-p[0],p[2]-p[0]); leng=np.linalg.norm(fn)
        if leng<1e-12: continue
        fn/=leng
        u=uv[k].copy(); u[:,0]=u[:,0]*size-.5; u[:,1]=(1-u[:,1])*size-.5
        a,b,c=u; ba=b-a; ca=c-a; det=ba[0]*ca[1]-ba[1]*ca[0]
        if abs(det)<1e-12: continue
        x0=max(0,int(np.ceil(u[:,0].min()))); x1=min(size-1,int(np.floor(u[:,0].max())))
        y0=max(0,int(np.ceil(u[:,1].min()))); y1=min(size-1,int(np.floor(u[:,1].max())))
        if x0>x1 or y0>y1: continue
        xs=np.arange(x0,x1+1)
        for y in range(y0,y1+1,64):
            ys=np.arange(y,min(y+64,y1+1)); dx=xs[None,:]-a[0]; dy=ys[:,None]-a[1]
            wb=(dx*ca[1]-dy*ca[0])/det; wc=(ba[0]*dy-ba[1]*dx)/det; wa=1-wb-wc
            yy,xx=np.nonzero((wa>=-1e-8)&(wb>=-1e-8)&(wc>=-1e-8))
            if not len(xx): continue
            index=ys[yy]*size+xs[xx]; w=np.stack((wa[yy,xx],wb[yy,xx],wc[yy,xx]),axis=1)
            pos=w@p; nn=np.broadcast_to(fn,pos.shape).copy() if n is None else w@n[tri]
            m=np.linalg.norm(nn,axis=1); good=m>1e-8; index=index[good]; pos=pos[good]; nn=nn[good]/m[good,None]
            old=covered[index]
            if old.any():
                ii=index[old]; conflict=(np.linalg.norm(xyz[ii]-pos[old],axis=1)>1e-5)|(np.einsum('ij,ij->i',nor[ii],nn[old])<.999)
                overlap[ii[conflict]]=True
            new=~old; ii=index[new]; xyz[ii]=pos[new]; nor[ii]=nn[new]; covered[ii]=True
    return UVMap(xyz,nor,covered&~overlap,overlap,size)
def srgb_to_linear(c):
    c=c.astype(np.float32)/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def linear_to_srgb(c):
    c=np.clip(c,0,1);return np.rint(np.where(c<=.0031308,12.92*c,1.055*c**(1/2.4)-.055)*255).astype(np.uint8)
def bake(uvmap, loaders, abs_depth=.02,rel_depth=.01,max_delta=28,min_cos=.15,chunk=32768):
    if not (np.isfinite([abs_depth,rel_depth,max_delta,min_cos]).all() and 0<=abs_depth<=1 and 0<=rel_depth<=.1 and 0<=max_delta<=255 and 0<min_cos<=1 and isinstance(chunk,int) and 1<=chunk<=65536): raise ValueError('bad gate limits')
    count=uvmap.size**2; ids=np.flatnonzero(uvmap.valid); reference=np.zeros((count,3),np.uint8)
    weight=np.zeros(count,np.float32); accum=np.zeros((count,3),np.float32); trusted_seen=np.zeros(count,bool); conflict=np.zeros(count,bool)
    report={'uv_texels':int(len(ids)),'uv_overlap':int(uvmap.overlap.sum()),'views':[],'peak_source_bytes':0}
    for load in loaders:
        frame=load()
        rgb=depth=None
        try:
            rgb,depth=frame.rgb,frame.depth; R=np.asarray(frame.R,np.float64);t=np.asarray(frame.t,np.float64);K=np.asarray(frame.K,np.float64)
            if rgb.ndim!=3 or rgb.shape[2]!=3 or rgb.dtype!=np.uint8 or depth.shape!=rgb.shape[:2] or depth.dtype.kind!='f' or R.shape!=(3,3) or t.shape!=(3,) or K.shape!=(4,) or not all(np.isfinite(a).all() for a in (R,t,K)) or min(K[:2])<=0 or not np.allclose(R@R.T,np.eye(3),atol=1e-5) or abs(np.linalg.det(R)-1)>1e-5: raise ValueError('invalid calibrated frame')
            H,W=depth.shape; fx,fy,cx,cy=K; camera=-R.T@t
            stats={'size':[W,H],'trusted':bool(frame.trusted),'depth_reject':0,'front_reject':0,'color_reject':0,'enhanced_without_reference':0,'accepted':0,'max_sample_xy':[-1,-1]}
            report['peak_source_bytes']=max(report['peak_source_bytes'],int(rgb.nbytes+depth.nbytes))
            for j in range(0,len(ids),chunk):
                ii=ids[j:j+chunk]; p=uvmap.xyz[ii].astype(np.float64); cam=p@R.T+t; z=cam[:,2]
                direction=camera-p; distance=np.linalg.norm(direction,axis=1); cos=np.einsum('ij,ij->i',uvmap.normal[ii],direction)/np.maximum(distance,1e-12)
                ok=(z>1e-8)&np.isfinite(z)&(cos>=min_cos);stats['front_reject']+=int((~ok).sum())
                ii=ii[ok];cam=cam[ok];z=z[ok];cos=cos[ok];distance=distance[ok]
                if not len(ii):continue
                u=fx*cam[:,0]/z+cx; vv=fy*cam[:,1]/z+cy
                inside=np.isfinite(u)&np.isfinite(vv)&(u>=-.5)&(u<W-.5)&(vv>=-.5)&(vv<H-.5)
                ii=ii[inside];z=z[inside];cos=cos[inside];distance=distance[inside];x=np.floor(u[inside]+.5).astype(np.intp);y=np.floor(vv[inside]+.5).astype(np.intp)
                if not len(ii):continue
                d=depth[y,x]; valid=np.isfinite(d)&(d>0)&(np.abs(d-z)<=abs_depth+rel_depth*z)
                stats['depth_reject']+=int((~valid).sum());ii=ii[valid];cos=cos[valid];distance=distance[valid];x=x[valid];y=y[valid]
                if not len(ii):continue
                color=rgb[y,x]; known=trusted_seen[ii]; delta=np.max(np.abs(color.astype(np.int16)-reference[ii].astype(np.int16)),axis=1)
                bad=known&(delta>max_delta); conflict[ii[bad]]=True;stats['color_reject']+=int(bad.sum())
                if frame.trusted:
                    fresh=~known;reference[ii[fresh]]=color[fresh];trusted_seen[ii[fresh]]=True;accept=~bad
                else:
                    stats['enhanced_without_reference']+=int((~known).sum());accept=known&~bad
                ii=ii[accept];color=color[accept];cos=cos[accept];distance=distance[accept];x=x[accept];y=y[accept]
                if not len(ii):continue
                w=(cos*cos/np.maximum(distance*distance,.01)).astype(np.float32)
                if not frame.trusted:w*=.5
                accum[ii]+=srgb_to_linear(color)*w[:,None];weight[ii]+=w
                stats['accepted']+=int(len(ii));stats['max_sample_xy']=[max(stats['max_sample_xy'][0],int(x.max())),max(stats['max_sample_xy'][1],int(y.max()))]
            report['views'].append(stats)
        finally:
            rgb=depth=frame=None
    valid=uvmap.valid&trusted_seen&(weight>0); rgba=np.zeros((count,4),np.uint8)
    rgba[valid,:3]=linear_to_srgb(accum[valid]/weight[valid,None]);rgba[valid,3]=255
    report.update(covered_texels=int(valid.sum()),unknown_texels=int(count-valid.sum()),color_conflicts=int(conflict.sum()))
    return rgba.reshape(uvmap.size,uvmap.size,4),valid.reshape(uvmap.size,uvmap.size),report
