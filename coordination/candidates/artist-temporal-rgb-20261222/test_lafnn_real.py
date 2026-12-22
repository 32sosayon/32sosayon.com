"""Real Blender multiview smoke test. No ground-truth denoised frame; not quality validation."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image
from temporal_rgb import temporal_rgb
root=Path('../lafnn-espejo-multiview-local')
meta=json.loads((root/'calibration.json').read_text())
def read(v):
    id=v['id']
    for suffix,sha in v['files_sha256'].items():
        assert hashlib.sha256((root/(id+'-'+suffix)).read_bytes()).hexdigest()==sha
    with np.load(root/(id+'-metric.npz'),allow_pickle=False) as a: d={k:a[k] for k in a.files}
    d['rgb']=np.asarray(Image.open(root/(id+'-rgb.png')).convert('RGB'))
    return d
a,b=[read(v) for v in meta['views']]
v=meta['views'][1]; matrix=np.array(v['world_to_cv']); K=np.array(v['intrinsics_cv'])
world=a['world_position']; cam=world@matrix[:3,:3].T+matrix[:3,3]
hom=cam@K.T
with np.errstate(invalid='ignore',divide='ignore'):
    xx=hom[:,:,0]/hom[:,:,2]-.5;yy=hom[:,:,1]/hom[:,:,2]-.5
ok=(a['valid_mask']>0)&(a['mirror_mask']==0)&np.isfinite(xx)&np.isfinite(yy)&(xx>=0)&(yy>=0)&(xx<=319)&(yy<=179)
# Reject source mirror and invalid geometry in any bilinear tap. Keep target same for occlusion/mirror.
xxi=np.floor(np.where(ok,xx,0)).astype(int);yyi=np.floor(np.where(ok,yy,0)).astype(int)
src_z=np.where((b['valid_mask']>0)&(b['mirror_mask']==0),b['depth_z_camera'],np.nan)
out,report=temporal_rgb(a['rgb'],[(b['rgb'],src_z,xx,yy,cam[:,:,2],ok)])
changed=np.any(out!=a['rgb'],axis=2); forbidden=(a['valid_mask']==0)|(a['mirror_mask']>0)
assert not changed[forbidden].any()
assert changed.any() and report['admitted']>0 and report['depth_reject']>0
assert report['color_reject']>0
report.update(changed_pixels=int(changed.sum()),preserved_mirror_pixels=int((a['mirror_mask']>0).sum()),preserved_invalid_pixels=int((a['valid_mask']==0).sum()),input_resolution=[320,180],source_calibrated=True,source_hashes_verified=True,scope='real Blender frames, RGB filter only; no denoised reference for claimed quality')
Image.fromarray(np.concatenate([a['rgb'],out],axis=1)).save('lafnn-real-before-after.png')
Path('lafnn-real-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
