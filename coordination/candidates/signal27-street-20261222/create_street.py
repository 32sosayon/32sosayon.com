import bpy, math, random, json, hashlib, struct
from pathlib import Path
from mathutils import Vector
root=Path.cwd(); out=root/'signal27-street-local'; texroot=root/'motor32-pbr-texturas-local/assets/512'
random.seed(2732)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=16;s.cycles.use_denoising=False
s.render.threads_mode='FIXED';s.render.threads=1
s.render.resolution_x=640;s.render.resolution_y=360;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0
s.world=bpy.data.worlds.new('Night sky');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.19,.27,.40,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.11
def mat(name,color,rough=.7,metal=0,emit=None,strength=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=strength
 return m
def textured(name,prefix,rough=.7,normal_strength=.4):
 m=mat(name,(1,1,1),rough);ns=m.node_tree.nodes;ln=m.node_tree.links;b=ns.get('Principled BSDF')
 for i,(suffix,socket,cs) in enumerate([('basecolor','Base Color','sRGB'),('roughness','Roughness','Non-Color'),('normal','Normal','Non-Color')]):
  im=bpy.data.images.load(str(texroot/f'{prefix}-{suffix}.png'),check_existing=True);im.colorspace_settings.name=cs;im.pack()
  t=ns.new('ShaderNodeTexImage');t.image=im;t.extension='REPEAT';t.location=(-560,-i*280)
  if suffix=='normal':
   n=ns.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=normal_strength;ln.new(t.outputs['Color'],n.inputs['Color']);ln.new(n.outputs['Normal'],b.inputs['Normal'])
  else:ln.new(t.outputs['Color'],b.inputs[socket])
 return m
asphalt=textured('Original periodic wet asphalt','asfalto-nocturno',normal_strength=.5)
concrete=textured('Original periodic concrete pavement','calle27-humeda',normal_strength=.4)
walls=[mat('Muted plaster warm gray',(.26,.23,.19)),mat('Weathered clay plaster',(.22,.13,.09)),mat('Muted sage stucco',(.14,.18,.16)),mat('Brown plaster',(.24,.18,.13))]
roof=mat('Weathered charcoal metal',(.045,.052,.054),.65,.35)
gate=mat('Painted iron gate',(.055,.069,.072),.48,.15)
iron=mat('Utility steel',(.09,.087,.081),.52,.25)
cablemat=mat('Rubber black',(.012,.014,.018),.75)
glass=mat('Dark window',(.036,.050,.061),.22,.12)
lamp=mat('Amber lamp glass',(.7,.44,.18),.24,0,(1,.6,.26),4)
windowemit=mat('Warm interior dim',(.4,.24,.10),.5,0,(1,.49,.17),.55)
whiteline=mat('Worn ivory line',(.35,.32,.24),.8)
puddle=mat('Water film dark',(.045,.048,.053),.10,.0)
doors=mat('Painted weathered brown',(.13,.072,.042),.7)
def plan_uv(o,step=2):
 me=o.data
 if not me.uv_layers:me.uv_layers.new()
 uv=me.uv_layers.active.data
 for poly in me.polygons:
  axis=max(range(3),key=lambda a:abs(poly.normal[a]))
  a,b=[i for i in range(3) if i!=axis]
  for li in poly.loop_indices:
   v=me.vertices[me.loops[li].vertex_index].co
   uv[li].uv=(v[a]/step,v[b]/step)
def cube(name,loc,dims,m,rotation=0,uv=False):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,rotation));o=bpy.context.object;o.name=name;o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if uv:plan_uv(o)
 return o
def cyl(name,a,b,r,m,n=10):
 a,b=Vector(a),Vector(b);d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d.length,location=(a+b)/2)
 o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(m)
 for p in o.data.polygons:
  if len(p.vertices)==4:p.use_smooth=True
 return o
def strip(name,points,m,r=.02):
 # Actual mesh tube via oriented segments, no unsupported curve export.
 for i in range(len(points)-1):cyl(name,points[i],points[i+1],r,m,6)
cube('Wet road 8m', (0,6,-.10),(8,34,.20),asphalt,uv=True)
for side in [-1,1]:
 cube('Sidewalk', (side*5.1,6,.04),(2.2,34,.16),concrete,uv=True)
 for y in range(-10,23,2):
  cube('Curb modular',(side*4.06,y,.055),(.16,1.97,.24),concrete,uv=True)
 for y in range(-9,22,4):
  cube('Pavement drain joint',(side*5.13,y,.122),(1.85,.016,.009),gate)
for y in range(-7,22,5):
 cube('Road paint worn',(0,y,.003),(.095,1.35,.006),whiteline)
# Low-rise modest original neighbourhood frontage.
for side in [-1,1]:
 for i,y in enumerate([-6,0,6,12,18]):
  x=side*8.0;h=2.75+.15*(i%3);front=side*6.20
  m=walls[(i+(side==1))%len(walls)]
  cube('Stucco home',(x,y,h/2),(3.6,5.8,h),m)
  cube('Wall skirt',(front-side*.04,y,.16),(.09,5.78,.30),concrete,uv=True)
  cube('Roof slab',(x,y,h+.08),(3.90,6.0,.17),roof)
  cube('Roof fascia',(front-side*.10,y,h-.01),(.16,6.0,.23),roof)
  # inset strips provide depth at window and entrance without fake photo.
  door_y=y-1.35
  cube('Door frame',(front-side*.09,door_y,1.07),(.16,1.18,2.15),iron)
  cube('Door panel',(front-side*.18,door_y,1.05),(.035,.96,1.97),doors)
  cube('Door handle',(front-side*.215,door_y+.34,1.05),(.05,.06,.12),iron)
  window_y=y+1.12
  cube('Recess frame',(front-side*.09,window_y,1.35),(.17,1.38,1.24),iron)
  cube('Window panes',(front-side*.185,window_y,1.35),(.03,1.19,1.06),windowemit if i==2 and side==-1 else glass)
  for j in [-.40,0,.40]:
   cube('Window security bars',(front-side*.22,window_y+j,1.35),(.040,.042,1.13),gate)
  cube('Window crossbar',(front-side*.24,window_y,1.34),(.04,1.28,.04),gate)
  cube('Sill',(front-side*.19,window_y,.72),(.22,1.44,.12),concrete,uv=True)
# A single distinct show entry: recessed roller shutter and steel grill, subdued amber lit.
for p in [(5.98,6.0,1.40),(5.98,8.2,1.40)]: cube('Entry column',p,(.33,.40,2.8),concrete,uv=True)
cube('Show canopy',(5.50,7.10,2.60),(1.40,2.70,.17),roof)
cube('Entry shutter',(5.78,7.10,1.32),(.09,1.85,2.42),gate)
for z in [.24+i*.17 for i in range(13)]: cube('Shutter ribs',(5.72,7.1,z),(.035,1.83,.035),iron)
cube('Entrance warm strip',(5.20,7.10,2.46),(.09,1.9,.05),lamp)
# Utility poles and sagging aerial cables echo exact thumbnail visual elements.
for x,y in [(4.70,-2.5),(4.70,10),(4.70,22.5),(-4.85,8)]:
 cyl('Utility pole concrete',(x,y,.17),(x,y,6.8),.15,concrete,12)
 cyl('Crossarm',(x-.64,y,6.55),(x+.64,y,6.55),.055,iron)
 for dx in [-.52,0,.52]:cyl('Insulator',(x+dx,y,6.55),(x+dx,y,6.72),.055,iron,8)
 cube('Utility box',(x+.16,y,.95),(.18,.34,.46),iron)
 for z in [1.75,2.0,2.25]:cyl('Maintenance peg',(x-.30,y,z),(x,y,z),.021,iron,6)
 for dy in [0]:
  cyl('Streetlight arm',(x,y,5.72),(x-.95,y,6.14),.045,iron)
  cube('Streetlight housing',(x-1.05,y,6.12),(.43,.24,.12),iron)
  cube('Streetlight luminous lens',(x-1.05,y,6.048),(.35,.18,.035),lamp)
for y0,y1 in [(-15,-2.5),(-2.5,10),(10,22.5)]:
 for dx in [-.52,0,.52]:
  pts=[(4.7+dx,y0+(y1-y0)*t,6.70-1.9*t*(1-t)) for t in [i/10 for i in range(11)]]
  strip('Sagging overhead cable',pts,cablemat,.019)
pts=[(4.7-9.55*t,10+(8-10)*t,6.65-1.25*t*(1-t)) for t in [i/12 for i in range(13)]]
strip('Across-street cable',pts,cablemat,.019)
# Sparse puddles irregular original silhouettes, transparent-like reflection via neutral dark water film.
for i,(x,y,rx,ry) in enumerate([(-2.7,-3,.58,1.0),(2.00,1,.70,1.6),(2.7,8,.42,1.0),(-2.4,14,.55,1.35),(.9,-6,.45,.74)]):
 pts=[(x,y,.006)];N=16
 for j in range(N):
  a=j*2*math.pi/N;k=.85+random.random()*.22;pts.append((x+rx*math.cos(a)*k,y+ry*math.sin(a)*k,.006))
 faces=[(0,j+1,1+(j+1)%N) for j in range(N)];me=bpy.data.meshes.new('Water film');me.from_pydata(pts,[],faces);me.update();o=bpy.data.objects.new('Puddle',me);s.collection.objects.link(o);me.materials.append(puddle)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,typ,loc,power,col,target=None,size=.5):
 bpy.ops.object.light_add(type=typ,location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=col
 if typ=='AREA':o.data.shape='DISK';o.data.size=size
 if typ=='POINT':o.data.shadow_soft_size=size
 if target:aim(o,target)
 return o
for x,y in [(4.7,-2.5),(4.7,10),(4.7,22.5)]:light('Amber street light','AREA',(x-1.05,y,5.98),430,(1,.67,.34),(x-2,y,0),.40)
light('Entry shelter warm pool','AREA',(5.2,7.1,2.35),75,(1,.58,.23),(4.3,7.1,.4),.8)
light('Soft moon fill','AREA',(-4,-4,12),145,(.45,.61,1),(0,6,0),8.0)
light('Dim cool reflected light','AREA',(0,17,8),175,(.5,.66,1),(0,-4,0),6)
bpy.ops.object.camera_add(location=(1.8,-10,1.55));cam=bpy.context.object;cam.name='Street-level lens';cam.data.lens=30;aim(cam,(1.8,4.0,2.55));s.camera=cam
# Collect meshes by material into ≤18 batches (textures stay with UVs); no geometry decimation or baked thumbnail.
meshes=[o for o in s.objects if o.type=='MESH']
before=len(meshes)
from collections import defaultdict
groups=defaultdict(list)
for o in meshes:groups[o.data.materials[0]].append(o)
for m,objs in groups.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0]
 bpy.ops.object.join()
 bpy.context.object.name='Batch '+m.name
tris=0
for o in s.objects:
 if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
assert tris<=20000,tris
bpy.ops.wm.save_as_mainfile(filepath=str(out/'signal27-calle-noche.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type=='MESH':o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'signal27-calle-noche.glb'),export_format='GLB',use_selection=True,export_normals=True,export_texcoords=True,export_tangents=True,export_materials='EXPORT')
b=(out/'signal27-calle-noche.glb').read_bytes();n,=struct.unpack_from('<I',b,12);j=json.loads(b[20:20+n]);export_tris=sum(j['accessors'][p['indices']]['count']//3 for mesh in j['meshes'] for p in mesh['primitives']);assert export_tris==tris
s.render.filepath=str(out/'signal27-calle-noche.png');bpy.ops.render.render(write_still=True)
report={'reference':'27gunssosa LO K SIENTE public thumbnail rrcv00mMTlc: black night, overhead wires, warm neutral colors; street set invented (not a reconstruction). No thumbnail reused as texture; no person/face/logo.','triangles':tris,'meshes_before_batching':before,'export_mesh_batches':len(j['meshes']),'materials':len(j['materials']),'textures':len(j.get('textures',[])),'glb_bytes':len(b),'glb_sha256':hashlib.sha256(b).hexdigest(),'render':'Blender Cycles CPU 640x360, 16 samples, 1 thread; not Unity','units':'meters, authored proportions approx 34m x 20m','limitations':'No Unity test, performance, exact street or AAA claim. GLB mesh+materials only; Blender .blend includes lights and camera; use URP scene lighting in Unity.'}
(out/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
