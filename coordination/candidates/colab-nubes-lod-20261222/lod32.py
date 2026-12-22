# IA32 – prueba sintética de procesamiento de nubes por sectores y LOD.
# No monta Drive, no descarga modelos, no usa datos privados ni inicia GPU.
import numpy as np, hashlib, json, time, os
SECTOR=8.0
VOXELES=(0.125,0.25,0.5)
N=32880
rng=np.random.default_rng(32)

def seleccionar_lod(p, v):
    if p.ndim!=2 or p.shape[1]!=3 or not np.isfinite(p).all():
        raise ValueError('Puntos inválidos')
    sectores=np.floor(p[:,[0,2]]/SECTOR).astype(np.int64)
    voxeles=np.floor(p/v).astype(np.int64)
    claves=np.concatenate((sectores,voxeles),axis=1)
    _,indices=np.unique(claves,axis=0,return_index=True)
    indices=np.sort(indices)
    return indices,sectores[indices]

t0=time.perf_counter(); resultados=[]; hashes=[]
for i in range(6):
    xz=rng.uniform(-32,32,(N,2)); y=0.45*np.sin(xz[:,0]*0.4)+0.2*np.cos(xz[:,1]*0.8)
    p=np.column_stack((xz[:,0],y,xz[:,1])).astype(np.float32)
    rgb=rng.integers(0,256,(N,3),dtype=np.uint8)
    anteriores=set(range(N)); conteos=[]
    for v in VOXELES:
        idx,sec=seleccionar_lod(p,v)
        idx2,_=seleccionar_lod(p,v)
        assert np.array_equal(idx,idx2)
        assert set(idx.tolist()).issubset(anteriores)
        assert np.array_equal(sec,np.floor(p[idx][:,[0,2]]/SECTOR).astype(np.int64))
        assert len(idx)>0 and len(idx)<=len(anteriores)
        anteriores=set(idx.tolist()); conteos.append(len(idx))
        hashes.append(hashlib.sha256(p[idx].tobytes()+rgb[idx].tobytes()).hexdigest())
    resultados.append({'escena_sintetica':i+1,'original':N,'lod':conteos})
# Bordes negativos y positivos; preservar el lado de un límite de sector.
b=np.array([[-8.001,0,0],[-8.0,0,0],[-0.001,0,0],[0,0,0],[7.999,0,0],[8,0,0]])
idx,sec=seleccionar_lod(b,0.5)
assert sec[:,0].tolist()==[-2,-1,-1,0,0,1]
try:
    seleccionar_lod(np.array([[np.nan,0,0]]),0.5)
except ValueError: pass
else: raise AssertionError('No rechazó NaN')
print(json.dumps({'casos':len(resultados)*len(VOXELES),'estado':'APROBADO','datos':'sinteticos','total_puntos':6*N,'sector_m':SECTOR,'voxel_m':VOXELES,'escenas':resultados,'segundos_cpu':round(time.perf_counter()-t0,3),'cpu_logicas':os.cpu_count(),'hash_conjunto':hashlib.sha256(''.join(hashes).encode()).hexdigest(),'render_3d':'no probado'},ensure_ascii=False,indent=2))
