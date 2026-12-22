"""Offline fail-closed 3DGS PLY envelope + semantic gate; no rendering nor conversion."""
from pathlib import Path
import argparse, hashlib, json, math, struct
MAX_VERTICES=262144
MAX_HEADER=16384
REQUIRED=("x","y","z","f_dc_0","f_dc_1","f_dc_2","opacity","scale_0","scale_1","scale_2","rot_0","rot_1","rot_2","rot_3")
NORMALS=("nx","ny","nz")
EXTRAS=tuple(f"f_rest_{i}" for i in range(45))
KNOWN=set(REQUIRED+NORMALS+EXTRAS)
# This gate protects a controlled test scene, not arbitrary valid PLY.
MAX_FILE=MAX_HEADER+MAX_VERTICES*62*4
def fail(message): raise ValueError(message)
def check_ply(data):
    if not (0 < len(data) <= MAX_FILE): fail("file size")
    end=data.find(b"\nend_header\n",0,MAX_HEADER)
    if end<0: fail("fixed LF binary header missing/too long")
    payload=end+len(b"\nend_header\n")
    lines=data[:end].decode("ascii",errors="strict").split("\n")
    if lines[:2]!=["ply","format binary_little_endian 1.0"]: fail("encoding")
    props=[]; count=None
    for line in lines[2:]:
        t=line.split()
        if not t: fail("blank header")
        if t[0] in ("comment","obj_info"): continue
        if t[0]=="element":
            if count is not None or len(t)!=3 or t[1]!="vertex" or not t[2].isdigit(): fail("only vertex element")
            count=int(t[2])
            if count<1 or count>MAX_VERTICES: fail("vertex count")
        elif t[0]=="property":
            if count is None or len(t)!=3 or t[1] not in ("float","float32") or t[2] not in KNOWN or t[2] in props: fail("property")
            props.append(t[2])
        else: fail("unsupported header line")
    if count is None or not set(REQUIRED)<=set(props): fail("required Gaussian attributes")
    if set(props)&set(NORMALS) and not set(NORMALS)<=set(props): fail("partial normals")
    sh=sum(p.startswith("f_rest_") for p in props)
    if sh not in (0,9,24,45) or set(p for p in props if p.startswith("f_rest_"))!=set(EXTRAS[:sh]): fail("SH degree")
    if len(data)-payload != count*len(props)*4: fail("exact payload size")
    ix={n:props.index(n) for n in props}
    mins=[math.inf]*3; maxs=[-math.inf]*3
    for row in struct.iter_unpack("<"+"f"*len(props),memoryview(data)[payload:]):
        if any(not math.isfinite(v) for v in row): fail("nonfinite")
        for i,k in enumerate(REQUIRED[:3]):
            v=row[ix[k]]
            if abs(v)>1e4: fail("position")
            mins[i]=min(mins[i],v); maxs[i]=max(maxs[i],v)
        if abs(row[ix["opacity"]])>30: fail("opacity logit")
        if any(not -20<=row[ix[k]]<=10 for k in REQUIRED[7:10]): fail("log scale")
        if any(abs(row[ix[k]])>32 for k in REQUIRED[3:6]): fail("SH DC")
        if any(abs(row[ix[k]])>32 for k in EXTRAS[:sh]): fail("SH extra")
        norm=math.sqrt(sum(row[ix[k]]**2 for k in REQUIRED[10:]))
        if not 0.99<=norm<=1.01: fail("unit quaternion")
    return {"kind":"gaussian_splat","source":"unverified","vertices":count,"triangles":0,"face_elements":0,"sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"bbox":[mins,maxs],"sh_degree":{0:0,9:1,24:2,45:3}[sh],"encoding":"3DGS log-scale/logit opacity/unit quaternion assumed verified by producer; not inferred from PLY"}
def read_checked(path):
    with Path(path).open("rb") as f: data=f.read(MAX_FILE+1)
    return check_ply(data)
def fixture(count=32768):
    if not 1<=count<=MAX_VERTICES: fail("count")
    props=("x","y","z",*NORMALS,*REQUIRED[3:6],"opacity",*REQUIRED[7:])
    lines=["ply","format binary_little_endian 1.0","comment IA32 synthetic fixture original not scene scan","element vertex "+str(count),*(f"property float {k}" for k in props),"end_header",""]
    body=bytearray()
    # 3D shape: layered asymmetric cylinder, not a mesh; colored bands make orientation apparent.
    for i in range(count):
        a=2*math.pi*(i%128)/128; layer=(i//128)%256
        y=layer/255*2.0-1.0
        x=(.75+.15*math.sin(3*a))*math.cos(a)
        z=(.45+.07*math.cos(2*a))*math.sin(a)+.2*y
        dc=(0.55,-.15,.2) if y>=0 else (-.4,.35,.7)
        body.extend(struct.pack("<17f",x,y,z,0,0,0,*dc,1.1,-4.0,-4.4,-4.2,1,0,0,0))
    return "\n".join(lines).encode("ascii")+body
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("path",type=Path);p.add_argument("--fixture",action="store_true");a=p.parse_args()
    if a.fixture:
        with a.path.open("xb") as f: f.write(fixture())
    print(json.dumps(read_checked(a.path),indent=2))
