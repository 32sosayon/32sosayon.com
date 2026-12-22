"""Validate multiview calibration; fuse world-space hits into original RGB PLY."""
import hashlib,json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent
meta=json.loads((root/'calibration.json').read_text())
clouds=[];colors=[];mirrors=[];mirror_colors=[];result=[]
board=Image.new('RGB',(960,2*208),'#161c23');draw=ImageDraw.Draw(board)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def pack(name,points,rgb,voxel):
    p=np.concatenate(points);c=np.concatenate(rgb)
    if not len(p) or not np.isfinite(p).all():raise ValueError('invalid scene cloud')
    key=np.floor(p/voxel+0.5).astype(np.int64)
    _,idx=np.unique(key,axis=0,return_index=True);p=p[idx];c=c[idx]
    v=np.empty(len(p),dtype=[('xyz','<f4',3),('rgb','u1',3)])
    v['xyz']=p;v['rgb']=c
    header=f'ply\nformat binary_little_endian 1.0\ncomment observed ray hits, voxel representatives, no hole fill\nelement vertex {len(v)}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
    path=root/name;path.write_bytes(header.encode()+v.tobytes())
    return {'vertices':len(v),'voxel_metres_scene_units':voxel,'sha256':digest(path),'bounds':[p.min(0).tolist(),p.max(0).tolist()]}
for n,view in enumerate(meta['views']):
    name=view['id'];w,h=view['image_size']
    for part,signature in view['files_sha256'].items():assert digest(root/(name+'-'+part))==signature
    with np.load(root/(name+'-metric.npz'),allow_pickle=False) as data:
        H=data['world_position'];z=data['depth_z_camera'];dist=data['depth_ray']
        mask=data['valid_mask']==255;mirror=data['mirror_mask']==255
    assert H.shape==(h,w,3) and z.shape==(h,w) and mask.any() and mirror.any()
    assert np.isfinite(H[mask]).all() and np.isnan(H[~mask]).all() and np.all(z[~mask]==0) and not np.any(mirror&~mask)
    points=H[mask].astype(np.float64)
    cc=np.array(view['world_to_cv']);inv=np.array(view['cv_to_world']);K=np.array(view['intrinsics_cv'])
    np.testing.assert_allclose(cc@inv,np.eye(4),rtol=1e-6,atol=1e-6)
    np.testing.assert_allclose(cc[:3,:3]@cc[:3,:3].T,np.eye(3),rtol=1e-6,atol=1e-6)
    V=points@cc[:3,:3].T+cc[:3,3]
    pix=V@K.T;pix=pix[:,:2]/pix[:,2:3]
    expected=np.argwhere(mask)[:,::-1]+.5
    px=np.linalg.norm(pix-expected,axis=1)
    dz=np.abs(V[:,2]-z[mask]);dr=np.abs(np.linalg.norm(V,axis=1)-dist[mask])
    assert px.max()<.02 and dz.max()<.0001 and dr.max()<.0001
    rgb=np.array(Image.open(root/(name+'-rgb.png')).convert('RGB'))
    assert rgb.shape==(h,w,3)
    for suffix,m in [('mask.png',mask),('mirror-mask.png',mirror)]:
        mpng=np.array(Image.open(root/(name+'-'+suffix)).convert('L'))
        assert np.array_equal(m,mpng==255)
    clouds.append(H[mask]);colors.append(rgb[mask]);mirrors.append(H[mirror]);mirror_colors.append(rgb[mirror])
    finite=z[mask];lo,hi=np.percentile(finite,[2,96]);visual=np.zeros((h,w,3),dtype='u1')
    val=np.uint8(np.clip((hi-finite)/(hi-lo),0,1)*255)
    visual[mask]=np.column_stack([val,val,np.maximum(val//2,40)])
    yy=n*208+25
    board.paste(Image.fromarray(rgb),(0,yy));board.paste(Image.fromarray(visual),(320,yy));board.paste(Image.fromarray(np.uint8(mirror)*255).convert('RGB'),(640,yy))
    for x,label in [(0,'RGB real de Cycles'),(320,'Profundidad axial (visual, no metrica)'),(640,'Mascara espejo')]:
        draw.text((x+7,yy-19),name+' | '+label, fill='#ffffff')
    max_pixel=float(px.max())
    result.append({'view':name,'valid_pixels':int(mask.sum()),'mirror_pixels':int(mirror.sum()),
                   'invalid_sky_pixels':int((~mask).sum()),'max_reprojection_pixels':max_pixel,
                   'max_axial_consistency_m':float(dz.max()),'max_range_consistency_m':float(dr.max()),
                   'valid_z_range_m':[float(finite.min()),float(finite.max())]})
board.save(root/'evidencia-multiview.png')
qa={'views':result,'cloud':pack('escena-multivista-rgb.ply',clouds,colors,.01),
    'mirror_cloud':pack('espejo-multivista-rgb.ply',mirrors,mirror_colors,.003),
    'montage_sha256':digest(root/'evidencia-multiview.png'),
    'calibration_sha256':digest(root/'calibration.json'),
    'note':'Only visible frontmost points; deterministic voxel representative, first camera wins; no inference/reconstruction or hidden surface fill.'}
(root/'qa-multiview.json').write_text(json.dumps(qa,indent=2)+'\n')
print(json.dumps(qa,indent=2))
