"""IA32 local CPU TripoSR controller. No network, no installs. Default dry-run; one isolated opt-in job."""
import argparse, hashlib, importlib.metadata as md, json, os, resource, shutil, subprocess, sys, time
from pathlib import Path
SOURCE='107cefdc244c39106fa830359024f6a2f1c78871'
WEIGHT='429e2c6b22a0923967459de24d67f05962b235f79cde6b032aa7ed2ffcd970ee'
MREV='5b521936b01fbe1890f6f9baed0254ab6351c04a'
DREV='f205d5d8e640a89a2b8ef0369670dfc37cc07fc2'
GIB=1024**3
PINS={'torch':'2.7.1','torchvision':'0.22.1','numpy':'1.26.4','scipy':'1.13.1','Pillow':'10.1.0','omegaconf':'2.3.0','antlr4-python3-runtime':'4.9.3','einops':'0.7.0','trimesh':'4.0.5','transformers':'4.35.0','tokenizers':'0.14.1','huggingface-hub':'0.17.3','imageio':'2.34.2','scikit-image':'0.24.0'}
# Explicit pinned architecture values inspected at published model revision. No dynamic user configuration/classes.
CFG={'cond_image_size':512,'image_tokenizer_cls':'tsr.models.tokenizers.image.DINOSingleImageTokenizer','image_tokenizer':{'pretrained_model_name_or_path':'facebook/dino-vitb16'},'tokenizer_cls':'tsr.models.tokenizers.triplane.Triplane1DTokenizer','tokenizer':{'plane_size':32,'num_channels':1024},'backbone_cls':'tsr.models.transformer.transformer_1d.Transformer1D','backbone':{'in_channels':1024,'num_attention_heads':16,'attention_head_dim':64,'num_layers':16,'cross_attention_dim':768},'post_processor_cls':'tsr.models.network_utils.TriplaneUpsampleNetwork','post_processor':{'in_channels':1024,'out_channels':40},'decoder_cls':'tsr.models.network_utils.NeRFMLP','decoder':{'in_channels':120,'n_neurons':64,'n_hidden_layers':9,'activation':'silu'},'renderer_cls':'tsr.models.nerf_renderer.TriplaneNeRFRenderer','renderer':{'radius':.87,'feature_reduction':'concat','density_activation':'exp','density_bias':-1.0,'num_samples_per_ray':128}}
DINO={'architectures':['ViTModel'],'attention_probs_dropout_prob':0.0,'hidden_act':'gelu','hidden_dropout_prob':0.0,'hidden_size':768,'image_size':224,'initializer_range':.02,'intermediate_size':3072,'layer_norm_eps':1e-12,'model_type':'vit','num_attention_heads':12,'num_channels':3,'num_hidden_layers':12,'patch_size':16,'torch_dtype':'float32','transformers_version':'4.10.0.dev0'}
def sha(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()
def resource_snapshot(work):
    ram=int(next(l.split()[1] for l in Path('/proc/meminfo').read_text().splitlines() if l.startswith('MemAvailable:')))*1024
    # Honor Linux cgroup memory limit if one is advertised, rather than assuming host total.
    try:
        maxval=Path('/sys/fs/cgroup/memory.max').read_text().strip()
        if maxval!='max':
            ram=min(ram,max(0,int(maxval)-int(Path('/sys/fs/cgroup/memory.current').read_text())))
    except (OSError,ValueError):pass
    return ram,shutil.disk_usage(work).free
def version_check(installed):
    return [f'{name}=={v} required; found {installed.get(name)}' for name,v in PINS.items() if str(installed.get(name,'')).split('+')[0]!=v]
def preflight(work,source,weight,verify=False):
    ram,disk=resource_snapshot(work)
    problems=[]
    if sys.version_info[:2]!=(3,12):problems.append('Python 3.12 required')
    if ram<10*GIB:problems.append('>=10 GiB available RAM required; no swap assumption')
    if disk<4*GIB:problems.append('>=4 GiB free disk required AFTER weights+venv are present')
    installed={}
    for n in PINS:
        try:installed[n]=md.version(n)
        except md.PackageNotFoundError:installed[n]=None
    problems+=version_check(installed)
    if not source.is_dir(): problems.append('missing pinned source folder')
    elif verify:
        try:
            commit=subprocess.check_output(['git','-c','core.fsmonitor=false','rev-parse','HEAD'],cwd=source,text=True,timeout=10).strip()
            dirty=subprocess.check_output(['git','-c','core.fsmonitor=false','status','--porcelain','--untracked-files=all'],cwd=source,text=True,timeout=10).strip()
            if commit!=SOURCE or dirty:problems.append('source commit differs or source tree dirty')
        except (OSError,subprocess.SubprocessError):problems.append('cannot validate source')
    if not weight.is_file():problems.append('missing reviewed checkpoint')
    elif not (1.60e9<=weight.stat().st_size<=1.80e9):problems.append('checkpoint size outside expected range')
    elif verify and sha(weight)!=WEIGHT:problems.append('checkpoint SHA mismatch')
    return {'mode':'local_cpu_only','ram_available':ram,'disk_free':disk,'dependency_versions':installed,'problems':problems,'ready':not problems,'hash_verified':bool(verify and not problems)}
def validate_glb(path):
    import struct
    if not 20<=path.stat().st_size<=64*1024**2:raise ValueError('GLB size')
    b=path.read_bytes()
    magic,version,total=struct.unpack_from('<4sII',b)
    if (magic,version,total)!=(b'glTF',2,len(b)):raise ValueError('GLB header')
    ln,t=struct.unpack_from('<I4s',b,12)
    if t!=b'JSON' or ln%4 or 20+ln+8>len(b):raise ValueError('JSON chunk')
    j=json.loads(b[20:20+ln])
    bn,bt=struct.unpack_from('<I4s',b,20+ln)
    if bt!=b'BIN\x00' or bn%4 or 28+ln+bn!=len(b):raise ValueError('BIN chunk')
    if not j.get('meshes') or any('uri' in x for x in j.get('buffers',[])+j.get('images',[])):raise ValueError('mesh/external resources')
    return {'sha256':sha(path),'bytes':len(b),'structural_gate_passed':True}
def clean_env():
    # No token inheritance; offline HF flags; true network isolation must be provided by OS.
    env={k:os.environ[k] for k in ('PATH','LANG','LC_ALL','HOME','TMPDIR','LD_LIBRARY_PATH','VIRTUAL_ENV') if k in os.environ}
    return {**env,'HF_HUB_OFFLINE':'1','TRANSFORMERS_OFFLINE':'1','HF_HUB_DISABLE_TELEMETRY':'1','CUDA_VISIBLE_DEVICES':'','OMP_NUM_THREADS':'2','MKL_NUM_THREADS':'2','OPENBLAS_NUM_THREADS':'2','PYTHONDONTWRITEBYTECODE':'1'}
def main():
    p=argparse.ArgumentParser();p.add_argument('--work',required=True,type=Path);p.add_argument('--source',required=True,type=Path);p.add_argument('--weights',required=True,type=Path);p.add_argument('--input',type=Path);p.add_argument('--run',action='store_true');p.add_argument('--offline-container-confirmed',action='store_true');a=p.parse_args()
    report=preflight(a.work,a.source,a.weights,verify=a.run)
    print(json.dumps(report,indent=2))
    if not a.run:return 0 if report['ready'] else 2
    if not report['ready'] or not a.offline_container_confirmed:raise SystemExit('Blocked: dependencies, memory, pinned local artifacts and an OS-level offline container required')
    # The caller must already own an offline execution environment (no network and no private mounted files).
    if not a.input or not a.input.is_file() or a.input.stat().st_size>2*1024**2:raise SystemExit('reviewed <=2MB PNG required')
    with a.input.open('rb') as f:
        h=f.read(24)
    if len(h)!=24 or h[:8]!=b'\x89PNG\r\n\x1a\n' or h[12:16]!=b'IHDR' or not all(1<=int.from_bytes(h[i:i+4],'big')<=1024 for i in (16,20)):raise SystemExit('PNG only, max 1024 pixels per dimension')
    out=a.work/'attempt';out.mkdir(exist_ok=False)
    # Unique attempt path created once; no retry loop. Read-only symlinks point at verified local assets.
    (out/'source').symlink_to(a.source.resolve(),target_is_directory=True)
    (out/'model.ckpt').symlink_to(a.weights.resolve())
    shutil.copy2(a.input,out/'objeto_sintetico.png')
    (out/'config.json').write_text(json.dumps(CFG));(out/'dino_config.json').write_text(json.dumps(DINO))
    def limits():
        resource.setrlimit(resource.RLIMIT_AS,(12*GIB,12*GIB))
        resource.setrlimit(resource.RLIMIT_CPU,(1200,1200))
    with (out/'worker.log').open('wb') as log:
        subprocess.run([sys.executable,str(Path(__file__).with_name('infer_cpu.py').resolve()),str(out.resolve())],cwd=out,env=clean_env(),stdout=log,stderr=subprocess.STDOUT,timeout=1200,check=True,preexec_fn=limits)
    print(json.dumps(validate_glb(out/'mesh.glb')));return 0
if __name__=='__main__':sys.exit(main())
