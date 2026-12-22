"""Procedural original tileable surfaces (no references/assets imported)."""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image

FAMILIES=("calle27-humeda","concreto-metal","asfalto-nocturno")
def periodic(rng,n,periods):
    """Independent periodic value-noise layers; cross-edge interpolation wraps."""
    result=np.zeros((n,n))
    for grid,weight in periods:
        tile=rng.uniform(-1,1,(grid,grid))
        a=np.arange(n)*grid/n; i=a.astype(int);j=(i+1)%grid
        f=a-i;s=f*f*(3-2*f)
        row=tile[:,i]*(1-s)+tile[:,j]*s
        result+=weight*(row[i,:]*(1-s[:,None])+row[j,:]*s[:,None])
    return result
def smoothstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def rgb_srgb(linear):
    x=np.clip(linear,0,1)
    return np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055)
def quant(x):return np.rint(np.clip(x,0,1)*255).astype(np.uint8)
def make(name,n,seed=3207):
    if name not in FAMILIES or n not in (256,512):raise ValueError('perfil o tamaño fuera de rango')
    rng=np.random.default_rng(seed+FAMILIES.index(name))
    coarse=periodic(rng,n,[(3,.6),(7,.4),(15,.25)])
    fine=periodic(rng,n,[(32,.55),(64,.35),(128,.17)])
    pore=smoothstep(.15,.44,-fine)
    zero=np.zeros((n,n))
    if name=="calle27-humeda":
        # Puddles follow the low mesoscale height, not blue pigment.
        wet=1-smoothstep(-.29,.03,coarse)
        color=np.array([.13,.115,.097])*(1+.42*coarse+.42*fine-.16*pore)[...,None]*(1-.34*wet[...,None])
        rough=.69-.44*wet+.09*fine
        height=.0012*fine*(1-.75*wet)+.0019*coarse
        metal=zero
    elif name=="concreto-metal":
        # A narrow painted metal seam and adjacent mineral face; both replaceable.
        x=np.arange(n)/n
        band=1-smoothstep(.048,.065,np.abs((x+.5)%1-.5))
        band=np.broadcast_to(band,(n,n))
        stain=smoothstep(.02,.5,coarse)
        cement=np.array([.33,.30,.265])*(1+.24*fine-.18*stain-.13*pore)[...,None]
        steel=np.array([.22,.245,.25])*(1+.18*fine)[...,None]
        color=cement*(1-band[...,None])+steel*band[...,None]
        rough=(.8+.08*fine)*(1-band)+(.36+.09*fine)*band
        metal=.91*band
        height=(.0015*fine-.0005*pore)*(1-band)+.00033*fine*band
    else:
        # Neutral asphalt: red is a linear scene light, never baked into albedo.
        wet=1-smoothstep(-.22,.22,coarse)
        color=np.array([.095,.095,.095])*(1+.44*fine+.27*coarse-.15*pore)[...,None]*(1-.24*wet[...,None])
        rough=.76-.47*wet+.1*fine
        height=.0018*fine*(1-.55*wet)+.001*coarse
        metal=zero
    # 2-meter repeat. Image rows descend; +green encodes tangent +V (up).
    dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*n/4
    dy=(np.roll(height,1,axis=0)-np.roll(height,-1,axis=0))*n/4
    normal=np.stack([-dx,-dy,np.ones_like(height)],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1)[...,None]
    rough=np.clip(rough,.06,.98)
    metal=np.clip(metal,0,1)
    packed=np.stack([metal,zero,zero,1-rough],axis=-1)
    return {"basecolor":quant(rgb_srgb(color)),"normal":quant((normal+1)*.5),
            "roughness":quant(rough),"metallic":quant(metal),"metallic-smoothness":quant(packed)}
def save(root,n,seed):
    folder=Path(root)/str(n)
    folder.mkdir(parents=True,exist_ok=True)
    for name in FAMILIES:
        for semantic,data in make(name,n,seed).items():
            p=folder/f"{name}-{semantic}.png"
            Image.fromarray(data).save(p,optimize=True)
    return folder
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("output",type=Path);p.add_argument("--size",type=int,choices=(256,512),default=256);p.add_argument("--seed",type=int,default=3207);a=p.parse_args()
    print(json.dumps({"output":str(save(a.output,a.size,a.seed)),"seed":a.seed,"size":a.size}))
if __name__=="__main__":main()
