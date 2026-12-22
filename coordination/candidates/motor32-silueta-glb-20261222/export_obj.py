"""Export the exact silhouette mesh topology to a portable local OBJ+MTL pair."""
import argparse,json,math,re
from pathlib import Path
from silhouette import MAX_INPUT,extrude,glb

NAME=re.compile(r"[A-Za-z0-9_-]{1,64}\.mtl\Z")

def obj_mtl(mesh,mtl_name):
    if not isinstance(mtl_name,str) or not NAME.fullmatch(mtl_name):
        raise ValueError("MTL basename must use ASCII letters, digits, _ or -")
    vertices,normals,colors,tris,report=mesh
    if min(v[1] for v in vertices)==max(v[1] for v in vertices):raise ValueError("zero height")
    top=max(v[1] for v in vertices);bottom=min(v[1] for v in vertices)
    rgb_top=next(colors[i][:3] for i,v in enumerate(vertices) if v[1]==top)
    rgb_bottom=next(colors[i][:3] for i,v in enumerate(vertices) if v[1]==bottom)
    rgb_side=tuple((a+b)/2 for a,b in zip(rgb_top,rgb_bottom))
    def row(xs):return " ".join(format(x,'.17g') if x else '0' for x in xs)
    obj=["# Motor32: Y-up, metres; see paired MTL","mtllib "+mtl_name,"o Motor32Silueta"]
    obj.extend("v "+row(v) for v in vertices)
    obj.extend("vn "+row(v) for v in normals)
    last=None
    for face in tris:
        levels={vertices[i][1] for i in face}
        mat="superior" if levels=={top} else "inferior" if levels=={bottom} else "lateral"
        if mat!=last:
            obj.append("usemtl "+mat);last=mat
        obj.append("f "+" ".join(f"{i+1}//{i+1}" for i in face))
    mtl=["# Flat RGB per material; side is average of top and bottom."]
    for name,rgb in (("superior",rgb_top),("inferior",rgb_bottom),("lateral",rgb_side)):
        mtl.extend(["newmtl "+name,"Kd "+row(x/255 for x in rgb),"Ks 0 0 0","d 1","illum 1"])
    return ("\n".join(obj)+"\n").encode("ascii"),("\n".join(mtl)+"\n").encode("ascii")

def write_pair(obj_path,mtl_path,obj,mtl):
    created=[]
    try:
        for p,b in ((mtl_path,mtl),(obj_path,obj)):
            with p.open("xb") as out:
                created.append(p);out.write(b)
    except OSError:
        for p in created:
            try:p.unlink()
            except OSError:pass
        raise

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("mask",type=Path);p.add_argument("output",type=Path);p.add_argument("--height",type=float,default=.18);p.add_argument("--pixel",type=float,default=.04)
    a=p.parse_args()
    try:
        if a.output.suffix!=".obj":raise ValueError("output must end with .obj")
        mtl=a.output.with_suffix(".mtl")
        with a.mask.open("rb") as f:data=f.read(MAX_INPUT+1)
        if len(data)>MAX_INPUT:raise ValueError("input too large")
        mesh=extrude(json.loads(data),a.height,a.pixel)
        obj,material=obj_mtl(mesh,mtl.name)
        write_pair(a.output,mtl,obj,material)
        print(json.dumps({**mesh[-1],"obj_bytes":len(obj),"mtl_bytes":len(material)}))
    except (ValueError,OSError,RecursionError) as e:p.exit(1,f"{e}\n")
if __name__=="__main__":main()
