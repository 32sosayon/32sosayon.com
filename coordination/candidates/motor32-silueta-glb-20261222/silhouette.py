"""Offline mesh extrusion from a bounded, caller-supplied binary silhouette."""
import argparse, json, math, struct
from collections import defaultdict
from pathlib import Path

MAX_SIDE=96
MAX_INPUT=180000

def validate(vertices,faces):
    if not vertices or not faces: raise ValueError("empty mesh")
    edges=defaultdict(list)
    links=defaultdict(list)
    for a,b,c in faces:
        if len({a,b,c})!=3 or any(i<0 or i>=len(vertices) for i in (a,b,c)):
            raise ValueError("invalid triangle")
        for i,j in ((a,b),(b,c),(c,a)):
            edges[min(i,j),max(i,j)].append((i,j))
        for i,j,k in ((a,b,c),(b,c,a),(c,a,b)):
            links[i].append((j,k))
    if any(len(pair)!=2 or pair[0]!=pair[1][::-1] for pair in edges.values()):
        raise ValueError("missing or inconsistent manifold edge")
    for pairs in links.values():
        ring=defaultdict(set)
        for a,b in pairs: ring[a].add(b);ring[b].add(a)
        if any(len(v)!=2 for v in ring.values()):raise ValueError("invalid vertex ring")
        q=[next(iter(ring))];seen=set()
        while q:
            i=q.pop()
            if i not in seen:
                seen.add(i);q.extend(ring[i]-seen)
        if len(seen)!=len(ring):raise ValueError("pinched vertex")
    return {"closed_oriented":True,"vertices":len(vertices),"triangles":len(faces),"edges":len(edges)}

def extrude(rows, height=.18, pixel=.04, base=(93,188,161)):
    if not isinstance(rows,list) or not 1<=len(rows)<=MAX_SIDE or not all(isinstance(r,str) for r in rows):
        raise ValueError("expected list of binary rows")
    w=len(rows[0]);d=len(rows)
    if not 1<=w<=MAX_SIDE or any(len(r)!=w or set(r)-{"0","1"} for r in rows):
        raise ValueError("invalid binary rows")
    if not all(type(x) in (int,float) and math.isfinite(x) and .001<=x<=10 for x in (height,pixel)):
        raise ValueError("height/pixel in metres must be 0.001–10")
    if len(base)!=3 or any(type(x) is not int or not 0<=x<=255 for x in base):raise ValueError("invalid RGB")
    for z in range(d-1):
        for x in range(w-1):
            if rows[z][x:x+2]+rows[z+1][x:x+2] in ('1001','0110'):
                raise ValueError("diagonal corner contact; adjust mask")
    verts=[];colors=[];idx={};tris=[];boundary={}
    def point(x,z,h):
        key=(x,z,h)
        if key not in idx:
            idx[key]=len(verts);verts.append(((x-w/2)*pixel,h*height,(z-d/2)*pixel))
            # Authored unlit-style tint; no invented back-side image content.
            colors.append(tuple(c if h else round(c*.65) for c in base)+(255,))
        return idx[key]
    for z,r in enumerate(rows):
        for x,value in enumerate(r):
            if value=='0':continue
            corners=((x,z),(x,z+1),(x+1,z+1),(x+1,z))
            a,b,c,e=[point(*q,1) for q in corners];f,g,h,i=[point(*q,0) for q in corners]
            tris.extend(((a,b,c),(a,c,e),(f,h,g),(f,i,h)))
            for t,u,bot_t,bot_u in ((a,b,f,g),(b,c,g,h),(c,e,h,i),(e,a,i,f)):
                if (u,t) in boundary:del boundary[u,t]
                else:boundary[t,u]=(bot_t,bot_u)
    for (a,b),(c,d_) in boundary.items():tris.extend(((b,a,c),(b,c,d_)))
    report=validate(verts,tris)
    accum=[[0.,0.,0.] for _ in verts]
    for tri in tris:
        p,q,r=(verts[i] for i in tri)
        u=[q[k]-p[k] for k in range(3)];v=[r[k]-p[k] for k in range(3)]
        normal=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
        if not any(normal):raise ValueError("degenerate face")
        for i in tri:
            for k in range(3):accum[i][k]+=normal[k]
    normals=[tuple(x/math.hypot(*n) for x in n) for n in accum]
    return verts,normals,colors,tris,report

def glb(mesh):
    vs,ns,cs,faces,_=mesh
    raw=bytearray();views=[];acc=[]
    def put(values,fmt,count,component,typ,normalized=False):
        while len(raw)%4:raw.append(0)
        pos=len(raw);pack=struct.Struct(fmt).pack
        for row in values:raw.extend(pack(*row))
        views.append({"buffer":0,"byteOffset":pos,"byteLength":len(raw)-pos})
        a={"bufferView":len(views)-1,"componentType":component,"count":count,"type":typ}
        if normalized:a["normalized"]=True
        acc.append(a)
    put(vs,"<3f",len(vs),5126,"VEC3")
    acc[0].update(min=[min(v[k] for v in vs) for k in range(3)],max=[max(v[k] for v in vs) for k in range(3)])
    put(ns,"<3f",len(ns),5126,"VEC3")
    put(cs,"<4B",len(cs),5121,"VEC4",True)
    short=len(vs)<=65536
    put(((i,) for face in faces for i in face),"<H" if short else "<I",len(faces)*3,5123 if short else 5125,"SCALAR")
    g={"asset":{"version":"2.0","generator":"Motor32 Silueta CPU"},"scene":0,"scenes":[{"nodes":[0]}],
       "nodes":[{"mesh":0}],"meshes":[{"primitives":[{"attributes":{"POSITION":0,"NORMAL":1,"COLOR_0":2},"indices":3,"material":0}]}],
       "materials":[{"pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.8}}],
       "buffers":[{"byteLength":len(raw)}],"bufferViews":views,"accessors":acc}
    js=json.dumps(g,separators=(",",":"),allow_nan=False).encode();js+=b" "*(-len(js)%4);raw+=b"\0"*(-len(raw)%4)
    out=struct.pack("<I4s",len(js),b"JSON")+js+struct.pack("<I4s",len(raw),b"BIN\0")+raw
    return struct.pack("<4sII",b"glTF",2,len(out)+12)+out

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("mask",type=Path);p.add_argument("output",type=Path);p.add_argument("--height",type=float,default=.18);p.add_argument("--pixel",type=float,default=.04)
    args=p.parse_args()
    try:
        with args.mask.open("rb") as f:data=f.read(MAX_INPUT+1)
        if len(data)>MAX_INPUT:raise ValueError("input too large")
        mesh=extrude(json.loads(data),args.height,args.pixel);encoded=glb(mesh)
        with args.output.open("xb") as f:f.write(encoded)
        print(json.dumps({**mesh[-1],"bytes":len(encoded),"type":"deterministic_silhouette_extrusion"}))
    except (ValueError,OSError,RecursionError) as e:p.exit(1,f"{e}\n")
if __name__=="__main__":main()
