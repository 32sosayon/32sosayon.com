"""Deterministic CPU cluster baker for the reviewed Motor32 GLBs."""
import hashlib,json,math,struct,sys
from collections import defaultdict
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/'modelado-lod-real-local'))
from measure import load

MAX_V=64
MAX_F=126
FILES=(('original',ROOT.parent/'modelado-real-resultado/mesh.glb',5408,'8f58fbd0f295d595422382b222f3bf13dfac816717bdd5a2bbb42a393c019c0c'),
 ('lod1200',ROOT.parent/'modelado-lod-real-local/lod-1200-compact.glb',1200,'b11379046940af7514ec4bf85e4a240afde46905bce8819df4f5d4656f61d253'),
 ('lod400',ROOT.parent/'modelado-lod-real-local/lod-400-compact.glb',400,'da855f702271bcd47d85b72f6352cc464f560f8a2ed2d261a907862eceaca277'))

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def verify_source(p,n,pin):
    if sha(p)!=pin:raise ValueError('source SHA mismatch')
    v,f,c=load(p)
    if len(f)!=n or len(c)!=len(v) or not np.isfinite(v).all() or not np.isfinite(c).all() or f.min()<0 or f.max()>=len(v):
        raise ValueError('invalid reviewed mesh')
    return v,f,c

def morton(v):
    low,hi=v.min(axis=0),v.max(axis=0);delta=np.maximum(hi-low,1e-20)
    xyz=np.rint(np.clip((v-low)/delta,0,1)*1023).astype(np.uint32);out=np.zeros(len(v),np.uint32)
    for b in range(10):
        for axis in range(3):out|=((xyz[:,axis]>>b)&1)<<(b*3+axis)
    return out

def build(v,f):
    mid=v[f].astype(float).mean(axis=1)
    morton_keys=morton(mid);order=sorted(range(len(f)),key=lambda i:(int(morton_keys[i]),i))
    rank={face:i for i,face in enumerate(order)}
    adjacency=defaultdict(list)
    f=[tuple(map(int,r)) for r in f]
    for i,(a,b,c) in enumerate(f):
        for x,y in ((a,b),(b,c),(c,a)):adjacency[min(x,y),max(x,y)].append(i)
    def neighbors(i):
        a,b,c=f[i]
        for x,y in ((a,b),(b,c),(c,a)):
            yield from adjacency[min(x,y),max(x,y)]
    remaining=set(order);groups=[]
    for seed in order:
        if seed not in remaining:continue
        local={};triangles=[];ids=[];frontier={seed}
        while frontier and len(ids)<MAX_F:
            valid=[i for i in frontier if i in remaining and len(local)+len(set(f[i])-local.keys())<=MAX_V]
            if not valid:break
            i=min(valid,key=lambda t:(len(set(f[t])-local.keys()),float(np.dot(mid[t]-mid[seed],mid[t]-mid[seed])),rank[t]))
            frontier.discard(i);remaining.remove(i);ids.append(i)
            triangles.append(tuple(local.setdefault(j,len(local)) for j in f[i]))
            frontier.update(j for j in neighbors(i) if j in remaining)
        remap=list(local)
        coords=v[remap].astype(np.float64);low=coords.min(axis=0);hi=coords.max(axis=0)
        center=((low+hi)*.5).astype(np.float32)
        signed=np.linalg.norm(coords-center,axis=1)
        radius=float(np.nextafter(np.float32(signed.max()),np.float32(np.inf)))
        groups.append(dict(remap=remap,local=triangles,face_ids=ids,lo=low.tolist(),hi=hi.tolist(),center=center.tolist(),radius=radius))
    assert not remaining
    return groups

def encode(groups,vertex_count,triangle_count):
    if vertex_count>65536 or triangle_count>65536:raise ValueError('uint16 profile')
    # MLS1 header then each cluster metadata and local tables. Zero padding is unnecessary with struct reads.
    blob=bytearray(struct.pack('<4sIII',b'MLS1',vertex_count,triangle_count,len(groups)))
    for g in groups:
        blob+=struct.pack('<BB10f',len(g['remap']),len(g['local']),*g['lo'],*g['hi'],*g['center'],g['radius'])
        blob+=struct.pack('<'+'H'*len(g['remap']),*g['remap'])
        for f in g['local']:blob+=bytes(f)
        # Original triangle IDs permit exact original draw order when required.
        blob+=struct.pack('<'+'H'*len(g['face_ids']),*g['face_ids'])
    return bytes(blob)

def decode(blob):
    tag,nv,nf,n=struct.unpack_from('<4sIII',blob)
    if tag!=b'MLS1' or not 1<=nv<=65536 or not 1<=nf<=65536 or not 1<=n<=nf:raise ValueError('header')
    groups=[];i=16
    for _ in range(n):
        a,b,*bounds=struct.unpack_from('<BB10f',blob,i);i+=42
        if not 1<=a<=MAX_V or not 1<=b<=MAX_F:raise ValueError('cluster limits')
        remap=struct.unpack_from('<'+'H'*a,blob,i);i+=2*a
        loc=[struct.unpack_from('<3B',blob,i+j*3) for j in range(b)];i+=3*b
        ids=struct.unpack_from('<'+'H'*b,blob,i);i+=2*b
        if max(remap)>=nv or max(ids)>=nf or any(max(t)>=a for t in loc):raise ValueError('local range')
        groups.append(dict(remap=remap,local=loc,face_ids=ids,lo=bounds[:3],hi=bounds[3:6],center=bounds[6:9],radius=bounds[9]))
    if i!=len(blob):raise ValueError('trailing/truncated payload')
    return nv,nf,groups

def check(v,f,c,groups):
    roundtrip={}
    for g in groups:
        r=np.array(g['remap']);q=v[r].astype(np.float64)
        assert len(r)==len(set(r))<=MAX_V and len(g['local'])<=MAX_F
        assert np.all(q>=g['lo']) and np.all(q<=g['hi'])
        assert max(np.linalg.norm(q-g['center'],axis=1))<=g['radius']
        for triangle,face_id in zip(g['local'],g['face_ids']):
            assert face_id not in roundtrip
            roundtrip[face_id]=[g['remap'][x] for x in triangle]
    assert set(roundtrip)==set(range(len(f)))
    restored=np.array([roundtrip[i] for i in range(len(f))])
    assert np.array_equal(restored,f)
    assert np.array_equal(c[restored],c[f])
    return True

def frustum(pos,look,up=(0,1,0),fov=45,aspect=1.5,near=.03,far=8):
    pos=np.asarray(pos,dtype=float);z=np.asarray(look,dtype=float)-pos;z/=np.linalg.norm(z)
    x=np.cross(z,up);x/=np.linalg.norm(x);y=np.cross(x,z);t=math.tan(math.radians(fov)/2)
    return [(z,-z@pos-near),(-z,z@pos+far),*((n,-n@pos) for n in (z*t*aspect+x,z*t*aspect-x,z*t+y,z*t-y))]

def cull(g,planes):
    lo=np.array(g['lo']);hi=np.array(g['hi'])
    for n,d in planes:
        extreme=np.where(n>=0,hi,lo)
        if n@extreme+d < -1e-7:return True
    return False

def example(v,f,groups):
    v=v.astype(np.float64)
    mid=(v.min(0)+v.max(0))*.5;ext=v.max(0)-v.min(0);r=float(max(ext))
    report=[]
    for name,offset,focus,fov in (
        ('centered-wide',(0,.3,2.8),(0,0,0),55),
        ('front-tight',(0,.11,1.2),(.28,.10,0),24),
        ('side-tight',(1.4,.12,0),(0,.10,.28),26),
        ('outside-view',(0,0,2),(0,2,0),22)):
        pos=mid+np.array(offset)*r;look=mid+np.array(focus)*r
        planes=frustum(pos,look,fov=fov,near=r*.02,far=r*9)
        dropped=[g for g in groups if cull(g,planes)]
        tri_drop=[i for g in dropped for i in g['face_ids']]
        # Independent per-triangle support test across all planes.
        for i in tri_drop:
            p=v[f[i]]
            assert any(np.max(p@n+d)<-1e-7 for n,d in planes)
        report.append(dict(view=name,culled_clusters=len(dropped),culled_triangles=len(tri_drop),kept_triangles=len(f)-len(tri_drop),
                           camera=pos.tolist(),look=look.tolist(),vertical_fov_deg=fov))
    return report

def run():
    summary=[]
    for name,path,count,pin in FILES:
        v,f,c=verify_source(path,count,pin);data=encode(build(v,f),len(v),len(f))
        nv,nf,g=decode(data);assert nv==len(v) and nf==len(f) and check(v,f,c,g)
        output=ROOT/(name+'.mls');output.write_bytes(data)
        summary.append(dict(name=name,source_sha256=pin,triangles=len(f),vertices=len(v),clusters=len(g),
          max_vertices=max(len(x['remap']) for x in g),max_triangles=max(len(x['local']) for x in g),
          repeated_vertex_references=sum(len(x['remap']) for x in g)-len(np.unique(f)),
          source_face_coverage=1,duplicates=0,color_preservation='exact shared vertex lookup',
          sidecar_bytes=len(data),sidecar_sha256=sha(output),frustum=example(v,f,g)))
    dest=ROOT/'manifest.json';dest.write_text(json.dumps({'format':'MLS1','limits':{'vertices':MAX_V,'triangles':MAX_F},'models':summary},indent=2)+'\n')
    print(dest.read_text())
if __name__=='__main__':run()
