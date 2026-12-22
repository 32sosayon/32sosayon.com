
import os,sys,types,json,time,hashlib,resource,pathlib,math
from importlib.metadata import version
from PIL import Image
import numpy as np
import torch
from skimage.measure import marching_cubes as sk_marching
import trimesh
from omegaconf import OmegaConf
p=pathlib.Path(sys.argv[1]); device='cpu'
os.environ['HF_HUB_OFFLINE']='1'
os.environ['TRANSFORMERS_OFFLINE']='1'
torch.set_num_threads(2); torch.manual_seed(32); np.random.seed(32)
# No background-removal package/weights: upstream utils imports it but test already has gray RGB.
rembg=types.ModuleType('rembg')
def forbid(*a,**k): raise RuntimeError('Remoción de fondo deshabilitada en esta prueba')
rembg.remove=forbid; rembg.new_session=forbid; sys.modules['rembg']=rembg
# TripoSR forward helper espera vertex x/z intercambiados desde torchmcubes; CPU bridge invierte salida skimage para compensar.
bridge=types.ModuleType('torchmcubes')
def mc_cpu(volume,iso):
    a=volume.detach().float().cpu().numpy()
    if a.ndim!=3 or not np.isfinite(a).all() or not (a.min()<iso<a.max()): raise ValueError('Isosurface inválida')
    v,f,_,_=sk_marching(a,level=iso,gradient_direction='descent',allow_degenerate=False)
    return torch.from_numpy(v[:,[2,1,0]].copy()),torch.from_numpy(f.astype(np.int64,copy=True))
bridge.marching_cubes=mc_cpu; sys.modules['torchmcubes']=bridge
sys.path.insert(0,str(p/'source'))
from tsr.system import TSR
from tsr.models.isosurface import MarchingCubeHelper
from tsr.models.tokenizers import image as tsr_image
from tsr.utils import BaseModule
# Validate actual axis handling in upstream helper with asymmetric ellipsoid before loading weights.
n=24;x,y,z=torch.meshgrid(*[torch.linspace(0,1,n)]*3,indexing='ij')
field=1-((x-.30)/.12)**2-((y-.55)/.20)**2-((z-.68)/.26)**2
v,faces=MarchingCubeHelper(n)(-field.flatten())
center=(v.min(0).values+v.max(0).values)/2
assert torch.max(torch.abs(center-torch.tensor([.30,.55,.68])))<.05
assert len(faces)>0 and faces.min()>=0 and faces.max()<len(v)
print('Axis fixture passed (skimage bridge, not model)',flush=True)
# No access token or network after dependencies/assets are fetched. Exact local config only.
def dino_local(repo_id,filename,**kw):
    if repo_id=='facebook/dino-vitb16' and filename=='config.json': return str(p/'dino_config.json')
    raise RuntimeError('Unexpected model/config fetch denied')
tsr_image.hf_hub_download=dino_local
cfg=OmegaConf.load(p/'config.json'); OmegaConf.resolve(cfg)
assert cfg.image_tokenizer.pretrained_model_name_or_path=='facebook/dino-vitb16'
start=time.monotonic()
net=TSR(cfg)
# Safe-load strict. Never change weights_only to False.
state=torch.load(p/'model.ckpt',map_location='cpu',weights_only=True)
net.load_state_dict(state,strict=True); del state
net.renderer.set_chunk_size(2048); net=net.eval().to(device)
t_load=time.monotonic()-start
with torch.inference_mode():
    code=net([Image.open(p/'objeto_sintetico.png').convert('RGB')],device=device)
    t_infer=time.monotonic()-start-t_load
    mesh=net.extract_mesh(code,True,resolution=96)[0]
    if not isinstance(mesh,trimesh.Trimesh): raise TypeError('Unexpected mesh')
    if len(mesh.vertices)<8 or len(mesh.faces)<4 or len(mesh.vertices)>2_000_000 or not np.isfinite(mesh.vertices).all() or not np.isfinite(mesh.area_faces).all() or np.any(mesh.area_faces<=1e-12): raise ValueError('Invalid geometry')
    if mesh.faces.min()<0 or mesh.faces.max()>=len(mesh.vertices): raise ValueError('Face out of range')
    if not mesh.visual.kind=='vertex': raise ValueError('Expected vertex colors')
    mesh.fix_normals(); out=p/'mesh.glb'; mesh.export(out); mesh.export(p/'mesh.obj')
    reopened=trimesh.load(out,force='mesh',process=False)
    assert len(reopened.faces)==len(mesh.faces) and np.isfinite(reopened.vertices).all()
result={'status':'model_generated_candidate','device':'cpu','torch':torch.__version__,'source_commit':'107cefdc244c39106fa830359024f6a2f1c78871','model_revision':'5b521936b01fbe1890f6f9baed0254ab6351c04a','extractor':'scikit_image_cpu_bridge','weights_only':True,'vertices':len(mesh.vertices),'triangles':len(mesh.faces),'watertight':bool(mesh.is_watertight),'bbox':mesh.bounds.tolist(),'color_kind':mesh.visual.kind,'time_model_load_s':t_load,'time_inference_s':t_infer,'time_total_s':time.monotonic()-start,'peak_rss_kib':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'glb_sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'glb_bytes':out.stat().st_size,'dependencies':{n:version(n) for n in ['numpy','scipy','Pillow','transformers','tokenizers','huggingface-hub','trimesh','scikit-image']}}
(p/'result.json').write_text(json.dumps(result,indent=2)); print(json.dumps(result,indent=2),flush=True)
