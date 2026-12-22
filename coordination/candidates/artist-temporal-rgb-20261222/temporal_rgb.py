"""Depth-guarded RGB temporal accumulation; no model or geometry output."""
import numpy as np

def srgb_to_linear(v):
    x=v.astype(np.float32)/255
    return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)

def linear_to_srgb(x):
    x=np.clip(x,0,1)
    return np.rint(np.clip(np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055),0,1)*255).astype(np.uint8)

def temporal_rgb(current, neighbors, depth_abs=.01, depth_rel=.005, gate=18, block=64):
    if not isinstance(current,np.ndarray) or current.dtype!=np.uint8 or current.ndim!=3 or current.shape[2]!=3:
        raise ValueError("RGB uint8 required")
    h,w=current.shape[:2]
    if h*w<1 or h*w>3840*2160 or len(neighbors)>2 or not isinstance(block,int) or not 1<=block<=128:
        raise ValueError("frame or working-set cap")
    if not all(np.isfinite((depth_abs,depth_rel,gate))) or not 0<=depth_abs<=.10 or not 0<=depth_rel<=.02 or not 1<=gate<=32:
        raise ValueError("gate cap")
    for rgb,z,x,y,expected,visible in neighbors:
        if (not all(isinstance(a,np.ndarray) for a in (rgb,z,x,y,expected,visible))
            or rgb.shape!=current.shape or rgb.dtype!=np.uint8
            or any(a.shape!=(h,w) or a.dtype.kind not in "fi" for a in (z,x,y,expected))
            or visible.shape!=(h,w) or visible.dtype!=np.bool_):
            raise ValueError("neighbor format")
    result=current.copy()
    admitted=depth_reject=color_reject=0
    for lo in range(0,h,block):
        hi=min(h,lo+block)
        base=current[lo:hi]
        total=srgb_to_linear(base)
        denom=np.ones(base.shape[:2],np.float32)
        for rgb,z,x,y,ex,vis in neighbors:
            xx=x[lo:hi];yy=y[lo:hi];expected=ex[lo:hi]
            valid=vis[lo:hi]&np.isfinite(xx)&np.isfinite(yy)&np.isfinite(expected)&(expected>0)&(xx>=0)&(yy>=0)&(xx<=w-1)&(yy<=h-1)
            ry,rx=np.nonzero(valid)
            if not len(rx):continue
            xx,yy,expected=xx[ry,rx],yy[ry,rx],expected[ry,rx]
            x0,y0=np.floor(xx).astype(np.intp),np.floor(yy).astype(np.intp)
            x1,y1=np.minimum(x0+1,w-1),np.minimum(y0+1,h-1)
            u,v=(xx-x0),(yy-y0)
            taps=((y0,x0,(1-u)*(1-v)),(y0,x1,u*(1-v)),(y1,x0,(1-u)*v),(y1,x1,u*v))
            sure=np.ones(len(rx),bool)
            cand=np.zeros((len(rx),3),np.float32)
            cand_rgb=np.zeros_like(cand)
            for ay,ax,coef in taps:
                zz=z[ay,ax]
                sure&=(coef<=1e-7)|(np.isfinite(zz)&(zz>0)&(np.abs(zz-expected)<=depth_abs+depth_rel*expected))
                samples=rgb[ay,ax]
                cand+=coef[:,None]*srgb_to_linear(samples)
                cand_rgb+=coef[:,None]*samples
            color=np.max(np.abs(cand_rgb-base[ry,rx]),axis=1)<=gate
            accept=sure&color
            depth_reject+=int(np.count_nonzero(~sure))
            color_reject+=int(np.count_nonzero(sure&~color))
            admitted+=int(np.count_nonzero(accept))
            total[ry[accept],rx[accept]]+=.5*cand[accept]
            denom[ry[accept],rx[accept]]+=.5
        changed=denom>1
        result[lo:hi][changed]=linear_to_srgb(total[changed]/denom[changed,None])
    return result,{"admitted":admitted,"depth_reject":depth_reject,"color_reject":color_reject}
