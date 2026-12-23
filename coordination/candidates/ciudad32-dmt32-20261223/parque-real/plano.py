import json,sys
from PIL import Image,ImageDraw
z=json.load(open(sys.argv[1]))["juanita"]
S=1.6; W=int(860*S)
im=Image.new("RGB",(W,W),"white"); d=ImageDraw.Draw(im)
f=lambda p:((p[0]+430)*S,(p[1]+430)*S)
for kind,b in z["buildings"] if isinstance(z["buildings"][0][0],(int,float)) else []:
    d.polygon([f(p) for p in b],fill=(200,150,120),outline=(120,80,60))
for name,w,pts in z["roads"]:
    d.line([f(p) for p in pts],fill=(60,60,60) if name else (150,150,220),width=max(1,int(w*S*0.6)))
for name,w,pts in z["roads"]:
    if name:
        m=pts[len(pts)//2]; d.text(f(m),name[:18],fill=(200,0,0))
px=-73.3; pz=-111.1
x,y=f((px,pz)); d.ellipse([x-6,y-6,x+6,y+6],outline=(0,150,0),width=3)
for g in range(-400,401,100):
    d.line([f((g,-430)),f((g,430))],fill=(230,230,230)); d.line([f((-430,g)),f((430,g))],fill=(230,230,230))
im.save(sys.argv[2])
