"""Pinned LaFnn far-facade LOD. UV seams must remain exact; any failed guard retains original."""
from pathlib import Path
from collections import defaultdict
import hashlib,json,sys
import numpy as np
from scipy.spatial import ConvexHull
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/'lafnn-static-batches-local'))
from batch_glb import Model,Writer,transform,sha
S=ROOT.parent/'lafnn-unity-export-local'/'lafnn-interior-unity.glb'
B=ROOT.parent/'lafnn-static-batches-local'/'lafnn-batched.glb'
OUT=ROOT/'lafnn-facade-lod1.glb'
SRC_PIN='265b6a637e7a6c34edcc3be79fd12bed48bc52d51761867bd666b6fcfdbdb7b4'
BAT_PIN='67582e5b2981c43bfcdd07321f7c6fd22482a13e95353e2d5f53b5bf6e814bca'
MAT={9,13,14}
TARGET={11,15,16}

def face_norm(p,t):
    tr=p[t]
    cross=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0])
    lens=np.linalg.norm(cross,axis=1)
    assert np.all(lens>1e-10)
    return cross/lens[:,None]

def edges(t):
    e=defaultdict(list)
    for i,row in enumerate(t):
        for a,b in ((0,1),(1,2),(2,0)):
            x,y=row[a],row[b];assert x!=y
            key=tuple(sorted((x,y)))
            e[key].append((i,a,b) if x<y else (i,b,a))
    assert all(len(x)==2 for x in e.values())
    return e

def seam_data(t,uv):
    e=edges(t); seam={}
    for k,rows in e.items():
        i,a,b=rows[0];j,c,d=rows[1]
        l=uv[i,[a,b]];r=uv[j,[c,d]]
        if not np.array_equal(l,r):
            # orientation of sorted edge in outward-wound triangle
            direct=lambda a,b: (b-a)%3==1
            assert direct(a,b)!=direct(c,d)
            seam[k]={direct(a,b):l,direct(c,d):r}
    return seam

def surface_dist(points,triangles):
    p=points[:,None,:].astype(float)
    a,b,c=triangles[:,0].astype(float),triangles[:,1].astype(float),triangles[:,2].astype(float)
    u=b-a;v=c-a;w=p-a
    d00=np.sum(u*u,axis=1);d01=np.sum(u*v,axis=1);d11=np.sum(v*v,axis=1)
    d20=np.sum(w*u,axis=2);d21=np.sum(w*v,axis=2)
    den=d00*d11-d01*d01
    assert np.min(den)>1e-16
    s=(d11*d20-d01*d21)/den; t=(d00*d21-d01*d20)/den
    proj=a+s[...,None]*u+t[...,None]*v
    d2=np.sum((p-proj)**2,axis=2)
    d2[(s<0)|(t<0)|(s+t>1)]=np.inf
    for x,y in ((a,b),(b,c),(c,a)):
        k=y-x;z=np.clip(np.sum((p-x)*k,axis=2)/np.sum(k*k,axis=1),0,1)
        q=x+z[...,None]*k
        d2=np.minimum(d2,np.sum((p-q)**2,axis=2))
    return np.sqrt(np.min(d2,axis=1))

def points_for_error(tris):
    a,b,c=tris[:,0],tris[:,1],tris[:,2]
    return np.concatenate([a,b,c,(a+b)/2,(b+c)/2,(a+c)/2,(a+b+c)/3])

def reduce_facade(a,f):
    p=a['POSITION'];t=f.reshape(-1,3); uv=a['TEXCOORD_0'][t]
    vertices,imap=np.unique(p,axis=0,return_inverse=True); geom=imap[t]
    srcnorm=face_norm(vertices,geom)
    seam=seam_data(geom,uv)
    keep=set(x for e in seam for x in e)
    main=np.where(np.max(abs(srcnorm),axis=1)>1-1e-7)[0]
    assert len(main)==12 and len(t)==188 and len(seam)==34
    keep.update(geom[main].reshape(-1))
    ids=np.array(sorted(keep))
    hull=ConvexHull(vertices[ids]);new=ids[hull.simplices].copy()
    # ConvexHull does not promise winding of simplices: orient against outward plane.
    flip=np.sum(face_norm(vertices,new)*hull.equations[:,:3],axis=1)<0
    new[flip]=new[flip][:,[0,2,1]]
    # Restore original central 6 quads' triangulations and exact corner attributes.
    new_axis=np.max(abs(face_norm(vertices,new)),axis=1)>1-1e-7
    assert new_axis.sum()==len(main)
    new=np.concatenate([geom[main],new[~new_axis]])
    nedges=edges(new)
    assert set(seam)<=nedges.keys()
    # Propagate UV only across non-seam edge corners. For each seam transfer
    # original UV on its matching oriented side; no UV islands welded.
    parent=np.arange(new.size)
    def root(i):
        while parent[i]!=i:
            parent[i]=parent[parent[i]];i=parent[i]
        return i
    def union(i,j):parent[root(i)]=root(j)
    for k,rs in nedges.items():
        if k in seam:continue
        i,a0,b0=rs[0];j,c0,d0=rs[1]
        union(i*3+a0,j*3+c0);union(i*3+b0,j*3+d0)
    bound={}
    def assign(i,x):
        k=root(i)
        if k in bound:assert np.array_equal(bound[k],x)
        else:bound[k]=x.copy()
    for k in seam:
        for i,a0,b0 in nedges[k]:
            z=seam[k][(b0-a0)%3==1]
            assign(3*i+a0,z[0]);assign(3*i+b0,z[1])
    lookup={frozenset(r):i for i,r in enumerate(geom)}
    normals=np.repeat(face_norm(vertices,new)[:,None,:],3,axis=1).astype(np.float32)
    unchanged=0
    for k,row in enumerate(new):
        i=lookup.get(frozenset(row))
        if i is None:continue
        for j,x in enumerate(row):
            h=np.where(geom[i]==x)[0][0]
            assign(3*k+j,uv[i,h]);normals[k,j]=a['NORMAL'][t[i,h]]
        unchanged+=1
    uv_out=np.empty((len(new),3,2),np.float32)
    for i,row in enumerate(new):
        for j,v in enumerate(row):
            k=root(3*i+j)
            if k not in bound:
                pts=np.unique(a['TEXCOORD_0'][imap==v],axis=0)
                assert len(pts)==1,'ambiguous UV fan without original seam constraint'
                bound[k]=pts[0]
            uv_out[i,j]=bound[k]
    actual=seam_data(new,uv_out)
    assert actual.keys()==seam.keys()
    for k,v in seam.items():
        assert all(np.array_equal(v[s],actual[k][s]) for s in v)
    assert np.array_equal(uv_out[:len(main)],uv[main])
    assert np.array_equal(normals[:len(main)],a['NORMAL'][t[main]])
    # Geometric error on deterministic 7 samples per triangle (not full Hausdorff).
    oldt=vertices[geom];newt=vertices[new]
    da=surface_dist(points_for_error(oldt),newt)
    db=surface_dist(points_for_error(newt),oldt)
    assert max(da.max(),db.max())<.0125, 'candidate exceeds 12.5mm scene-unit error'
    # face-normal deviation is expected only on coarse bevel; main faces identical
    # The GLB vertices are still split by per-face corner, so even UV seams survive.
    attrs={'POSITION':newt.reshape(-1,3).astype(np.float32),'NORMAL':normals.reshape(-1,3),'TEXCOORD_0':uv_out.reshape(-1,2)}
    indices=np.arange(new.size,dtype=np.uint32)
    return attrs,indices,dict(source_triangles=len(t),lod_triangles=len(new),preserved_seam_edges=len(seam),main_triangles_exact=len(main),unchanged_triangles=unchanged,max_sampled_old_to_lod_m=float(da.max()),max_sampled_lod_to_old_m=float(db.max()))

def raster(tris,project,w=1280,h=720):
    # Deterministic binary projected mask; not PBR, not depth-occlusion render.
    im=Image.new('1',(w,h)); draw=ImageDraw.Draw(im)
    for xyz in tris:
        xy=project(xyz)
        if xy is None:continue
        draw.polygon([(float(x),float(y)) for x,y in xy],fill=1)
    return np.asarray(im,dtype=bool)

def compare_mask(a,b):
    union=(a|b).sum();same=(a&b).sum()
    return {'original_pixels':int(a.sum()),'lod_pixels':int(b.sum()),'difference_pixels':int((a^b).sum()),'iou':None if not union else float(same/union)}

def run():
    assert sha(S)==SRC_PIN and sha(B)==BAT_PIN
    source=Model(S);bat=Model(B)
    assert source.d['materials']==bat.d['materials'] and not source.d.get('images')
    combined=defaultdict(list);orig_world=[];new_world=[];details=[]
    for n in source.d['nodes']:
        if 'mesh' not in n or n.get('translation',[0,0,0])[2]<=8:continue
        prim=source.mesh(n)
        if len(prim)!=1 or prim[0][2] not in MAT:continue
        a,f,m=prim[0]
        assert n['name'].startswith('Residence compact')
        # Decline textured materials; this candidate is for untextured reviewed plaster only.
        mat=source.d['materials'][m]
        assert 'texture' not in json.dumps(mat).lower()
        b,g,report=reduce_facade(a,f)
        r,t=transform(n)
        assert np.allclose(r,np.eye(3))
        world=lambda x:x.astype(np.float64)@r.T+t
        orig_world.extend(world(a['POSITION'])[f.reshape(-1,3)])
        new_world.extend(world(b['POSITION'])[g.reshape(-1,3)])
        b['POSITION']=world(b['POSITION']).astype(np.float32)
        b['NORMAL']=(b['NORMAL'].astype(np.float64)@r.T).astype(np.float32)
        combined[m].append((b,g))
        details.append(dict(name=n['name'],material=m,**report))
    assert len(details)==8 and len(combined)==3
    writer=Writer(bat); expected={}
    for n in bat.d['nodes']:
        if n.get('mesh') not in TARGET:writer.node(n,bat.mesh(n) if 'mesh' in n else None);continue
        a,f,m=bat.mesh(n)[0]
        assert n['name'].endswith('distant_mat'+str(m)) and m in MAT
        data=combined.pop(m)
        assert len(f)//3==sum(188 for _ in data)
        attrs={k:np.concatenate([a[k] for a,_ in data],axis=0) for k in data[0][0]}
        inds=[];base=0
        for a,g in data:inds.append(g+base);base+=len(a['POSITION'])
        g=np.concatenate(inds); expected[n['mesh']]=(attrs,g,m)
        writer.node(n,[(attrs,g,m)])
    assert not combined
    # Test projected silhouettes, actual camera, and planar-mirror reflection
    # using authored front glass plane. No claim about runtime mirror shading.
    cam=next(n for n in bat.d['nodes'] if n.get('camera')==0)
    r,t=transform(cam)
    spec=bat.d['cameras'][0]['perspective']; fy=np.tan(spec['yfov']/2);fx=fy*spec['aspectRatio']
    def proj(x):
        q=(x-t)@r;z=-q[:,2]
        if (z<spec['znear']).any():return None
        return np.column_stack((640*(1+q[:,0]/(z*fx)),360*(1-q[:,1]/(z*fy))))
    glass=next(n for n in bat.d['nodes'] if n['name']=='Mirror 04 reflective inner glass')
    a,f,m=bat.mesh(glass)[0];rg,tg=transform(glass);gt=(a['POSITION']@rg.T+tg)[f.reshape(-1,3)]
    glass_mask=raster(gt,proj)
    plane=float(gt[:,:,2].max())
    def reflect(x):
        q=x.copy();q[:,2]=2*plane-q[:,2];return proj(q)
    old=np.asarray(orig_world);new=np.asarray(new_world)
    direct=compare_mask(raster(old,proj),raster(new,proj))
    mirror=compare_mask(raster(old,reflect)&glass_mask,raster(new,reflect)&glass_mask)
    assert mirror['original_pixels']>0 and mirror['iou']>=.99
    # Orthographic projected silhouette across all eight façades at 720p.
    checks=[]
    for vec in (np.array([1,0,0]),np.array([0,0,1]),np.array([0,1,0]),np.array([1,1,1])):
        vz=vec/np.linalg.norm(vec); ref=np.array([0,1,0]) if abs(vz[1])<.99 else np.array([1,0,0])
        vx=np.cross(ref,vz);vx/=np.linalg.norm(vx);vy=np.cross(vz,vx)
        xy=old.reshape(-1,3)@np.column_stack((vx,vy));lo=xy.min(0);hi=xy.max(0)
        scale=min(1260/max(hi[0]-lo[0],1e-8),700/max(hi[1]-lo[1],1e-8))
        def ortho(x):return (x@np.column_stack((vx,vy))-lo)*scale+10
        v=compare_mask(raster(old,ortho),raster(new,ortho));assert v['iou']>.99
        checks.append(dict(direction=vec.tolist(),**v))
    writer.save(OUT)
    lod=Model(OUT);assert lod.d['materials']==bat.d['materials'] and lod.d['cameras']==bat.d['cameras']
    oldtri=totaltri=0;preserved=0;dyn=0;mirrortri=0
    for n,o in zip(bat.d['nodes'],lod.d['nodes']):
        assert {k:v for k,v in n.items() if k!='mesh'}=={k:v for k,v in o.items() if k!='mesh'}
        if 'mesh' not in n:continue
        (a,f,m),=bat.mesh(n);(b,g,mm),=lod.mesh(o)
        assert m==mm
        oldtri+=len(f)//3;totaltri+=len(g)//3
        if n['mesh'] not in TARGET:
            assert np.array_equal(f,g) and a.keys()==b.keys() and all(np.array_equal(a[k],b[k]) for k in a)
            preserved+=1
            if n['mesh']<8:dyn+=len(g)//3
            if n['mesh']<5:mirrortri+=len(g)//3
        else:
            exp,eg,em=expected[n['mesh']]
            assert m==em and np.array_equal(g,eg) and all(np.array_equal(exp[k],b[k]) for k in exp)
    assert oldtri==29916 and preserved==28 and dyn==2272 and mirrortri==1708
    report={'source_sha256':BAT_PIN,'output_sha256':sha(OUT),'original_bytes':B.stat().st_size,'output_bytes':OUT.stat().st_size,
            'source_triangles':oldtri,'lod_triangles':totaltri,'removed_triangles':oldtri-totaltri,
            'far_facades':details,'unchanged_meshes':preserved,'mirror_only_unchanged_triangles':mirrortri,'mirror_and_vehicle_unchanged_triangles':dyn,
            'direct_camera_mask':direct,'planar_mirror_mask':mirror,'mirror_plane_scene_m':plane,'orthographic_masks':checks,
            'limitations':'Binary geometric projection only (no shading, occlusion, actual Unity, PBR, or image fidelity proof); original preserved. Error is sampled surface distance, not continuous Hausdorff.'}
    (ROOT/'qa-facade-lod1.json').write_text(json.dumps(report,indent=2)+'\n')
    print({k:v for k,v in report.items() if k not in ('far_facades','limitations')})
if __name__=='__main__':run()
