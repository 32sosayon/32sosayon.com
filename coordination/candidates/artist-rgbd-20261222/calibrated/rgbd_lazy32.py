"""Sequential RGBD view fusion; original calibrated projection and reduction unchanged."""
import numpy as np
from rgbd_calibrated32 import backproject, voxel_reduce

def fuse_lazy(loaders, voxel=.02, sample_budget=400000):
    n=len(loaders)
    if not 1<=n<=32 or not n<=sample_budget<=400000 or not np.isfinite(voxel) or not 1e-5<=voxel<=100:
        raise ValueError("invalid fusion budget")
    points=[]; colors=[]; stats=[]
    for load in loaders:
        v=load()
        p,c,s=backproject(v,sample_budget//n)
        del v
        points.append(p); colors.append(c); stats.append(s)
    p=np.concatenate(points); c=np.concatenate(colors)
    levels=[]
    for factor,cap in ((1,100000),(2,25000),(4,6000)):
        p,c=voxel_reduce(p,c,voxel*factor,cap)
        levels.append((p,c))
    return levels,stats

if __name__=='__main__':
    import weakref, time
    from rgbd_calibrated32 import fixture, fuse, encode
    refs=[]
    def fresh(z):
        assert all(r() is None for r in refs), "retained previous image"
        v=fixture(2160,3840,z)
        v.z[:80,:]=np.nan
        refs.extend([weakref.ref(v.z),weakref.ref(v.rgb)])
        return v
    start=time.perf_counter()
    levels,info=fuse_lazy([lambda:fresh(5),lambda:fresh(5.1)])
    assert all(r() is None for r in refs)
    for (p,c),cap in zip(levels,[100000,25000,6000]):
        assert len(p)<=cap and len(encode(p,c)[1])==9*len(p)
    small=[fixture(12,16,5),fixture(12,16,5.1)]
    a,_=fuse(small,voxel=.001,sample_budget=1000)
    b,_=fuse_lazy([lambda:small[0],lambda:small[1]],voxel=.001,sample_budget=1000)
    assert all(np.array_equal(x,y) for l,m in zip(a,b) for x,y in zip(l,m))
    print("4K independent views released; original fusion parity passed; LODs", [len(p) for p,c in levels], "seconds",round(time.perf_counter()-start,3))
