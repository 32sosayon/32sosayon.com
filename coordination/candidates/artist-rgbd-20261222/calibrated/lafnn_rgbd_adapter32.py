"""Adapter for Blender LaFnn multiview v1. Read-only; no synthesized depth or reflected objects."""
import hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image
from rgbd_calibrated32 import View, backproject, encode
from rgbd_lazy32 import fuse_lazy

def sha(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()

def read_meta(root):
    m=json.loads((root/'calibration.json').read_text())
    if not m['pixels'].startswith('Top-left origin, pixel center (column+0.5,row+0.5)') or not m['depth_z_camera'].startswith('positive +Z axial depth') or not m['camera'].startswith('Pinhole perspective'):
        raise ValueError('not LaFnn v1 calibrated RGBD')
    views=m['views']; ids=[v['id'] for v in views]
    if not 1<=len(views)<=32 or len(set(ids))!=len(ids) or any(not x or len(x)>64 or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-_' for c in x) for x in ids): raise ValueError('invalid view IDs')
    return views

def load_view(root, meta, mirror_only=False, verify=True):
    name=meta['id'];w,h=meta['image_size']
    if (w,h) not in ((320,180),(640,360)): raise ValueError('only approved size v1')
    expected={'rgb.png','metric.npz','mask.png','mirror-mask.png'}
    if set(meta['files_sha256'])!=expected: raise ValueError('missing or extra input')
    if verify:
        for part,signature in meta['files_sha256'].items():
            if sha(root/(name+'-'+part))!=signature: raise ValueError('sha mismatch: '+part)
    K=np.array(meta['intrinsics_cv'],dtype=np.float64)
    M=np.array(meta['world_to_cv'],dtype=np.float64)
    N=np.array(meta['cv_to_world'],dtype=np.float64)
    if M.shape!=(4,4) or N.shape!=(4,4) or not np.isfinite(M).all() or not np.isfinite(N).all() or not np.allclose(M@N,np.eye(4),atol=1e-6,rtol=0): raise ValueError('invalid pose')
    if not np.allclose(M[3],[0,0,0,1],rtol=0,atol=1e-9): raise ValueError('not affine pose')
    # Exact convention translation: original centres (x+.5,y+.5) -> View indices (x,y).
    K[0,2]-=.5; K[1,2]-=.5
    with np.load(root/(name+'-metric.npz'),allow_pickle=False) as data:
        z=data['depth_z_camera']; mask_raw=data['valid_mask']; mirror_raw=data['mirror_mask']
        if z.shape!=(h,w) or z.dtype.kind!='f' or mask_raw.shape!=z.shape or mirror_raw.shape!=z.shape: raise ValueError('shape mismatch')
        if mask_raw.dtype!=np.uint8 or mirror_raw.dtype!=np.uint8 or not np.all((mask_raw==0)|(mask_raw==255)) or not np.all((mirror_raw==0)|(mirror_raw==255)): raise ValueError('invalid binary mask')
        mask=mask_raw==255; mirror=mirror_raw==255
    if mask.sum()!=meta['geometry_pixels'] or mirror.sum()!=meta['mirror_pixels'] or np.any(mirror&~mask): raise ValueError('mask count/membership mismatch')
    lo,hi=meta['clip_camera_z']
    if not (0<lo<hi<=1000) or not np.isfinite(z[mask]).all() or np.any(z[mask]<lo-1e-6) or np.any(z[mask]>hi+1e-6) or np.any(z[~mask]!=0): raise ValueError('invalid depth')
    for suffix,arr in [('mask.png',mask),('mirror-mask.png',mirror)]:
        with Image.open(root/(name+'-'+suffix)) as f:
            if f.size!=(w,h): raise ValueError('mask PNG dimensions')
            png=np.asarray(f.convert('L'))
            if not np.all((png==0)|(png==255)) or not np.array_equal(png==255,arr): raise ValueError('PNG mask mismatch')
    with Image.open(root/(name+'-rgb.png')) as f:
        if f.size!=(w,h) or f.mode!='RGB': raise ValueError('RGB PNG mismatch')
        rgb=np.array(f,dtype=np.uint8)
    # The mirror mask covers near asset (not just glass); this conservative exclusion avoids
    # treating display reflections as physical surface colour. Preserve untouched source PNG separately.
    if mirror_only:
        rgb[:]=128 # neutral geometry visualization, not material estimate
        valid=mirror
    else:
        valid=mask&~mirror
    return View(z,rgb,K,M[:3,:3],M[:3,3],valid)

def validate_view(root,meta,mirror_only):
    v=load_view(root,meta,mirror_only)
    p,c,stats=backproject(v,quota=v.z.size)
    # Full-size accepted only if stride=1; for 640x360 quota remains <400000.
    expected_xy=np.argwhere(v.valid)[:,::-1]
    with np.load(root/(meta['id']+'-metric.npz'),allow_pickle=False) as x:
        ref=x['world_position'][v.valid].astype(np.float64)
        ranges=x['depth_ray'][v.valid]
    if not len(p) or len(p)!=len(ref) or stats['stride']!=1 or not np.isfinite(ref).all() or not np.isfinite(ranges).all(): raise ValueError('invalid reference world hits')
    err=np.linalg.norm(p-ref,axis=1)
    cam=p@v.R.T+v.t; uv=cam@v.K.T; uv=uv[:,:2]/uv[:,2,None]
    pixel=np.linalg.norm(uv-expected_xy,axis=1)
    # Compare independent stored Blender ray-hit reprojection too; guards calibration mismatch.
    rc=ref@v.R.T+v.t; ruv=rc@v.K.T;ruv=ruv[:,:2]/ruv[:,2,None]
    refpx=np.linalg.norm(ruv-expected_xy,axis=1)
    dr=np.abs(np.linalg.norm(cam,axis=1)-ranges)
    if err.max()>.0001 or pixel.max()>.001 or refpx.max()>.02 or dr.max()>.0001: raise ValueError('calibration QA failed')
    if not np.array_equal(c,v.rgb[v.valid]): raise ValueError('RGB alignment failed')
    if mirror_only and not np.all(c==128): raise ValueError('mirror RGB leakage')
    return {'view':meta['id'],'partition':'mirror-neutral' if mirror_only else 'non-mirror','count':len(p),'max_world_difference_m':float(err.max()),'max_reprojection_px':float(pixel.max()),'reference_reprojection_px':float(refpx.max()),'max_range_difference_m':float(dr.max())}

def run(root):
    records=read_meta(root)
    diag=[validate_view(root,r,mode) for mode in [False,True] for r in records]
    for r in records:
        a=next(d['count'] for d in diag if d['view']==r['id'] and d['partition']=='non-mirror')
        b=next(d['count'] for d in diag if d['view']==r['id'] and d['partition']=='mirror-neutral')
        if a+b!=r['geometry_pixels']: raise ValueError('partition mismatch')
    outputs={}
    for partition,mode,voxel in [('non-mirror',False,.01),('mirror-neutral',True,.003)]:
        l,stats=fuse_lazy([lambda r=r:load_view(root,r,mode) for r in records],voxel=voxel)
        levels=[]
        for i,(p,c) in enumerate(l):
            ply,q,j=encode(p,c)
            if len(p)>(100000,25000,6000)[i] or (mode and not np.all(c==128)): raise ValueError('invalid LOD')
            levels.append({'count':len(p),'ply_bytes':len(ply),'q_bytes':len(q),'quant_max_axis_error_m':j['measured_max_axis_error_m'],'q_sha256':j['sha256']})
        outputs[partition]={'stats':stats,'levels':levels}
    return {'source':'LaFnn Blender authored multiview v1','calibration_sha256':sha(root/'calibration.json'),'view_QA':diag,'fusion':outputs,'note':'Mirror near asset geometry separated and neutral; source display RGB PNG remains separate unchanged. No hidden/reflected geometry reconstructed, display RGB is not albedo.'}

if __name__=='__main__':
    import sys, time, resource
    start=time.perf_counter()
    result=run(Path(sys.argv[1]));result.update(seconds=round(time.perf_counter()-start,4),ru_maxrss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    print(json.dumps(result,indent=2))
