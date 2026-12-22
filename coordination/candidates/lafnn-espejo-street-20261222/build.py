import bpy,math,sys,json
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]);bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def material(name,c,metal=0,rough=.42,coat=0,emit=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.2),('Emission Color',(*c,1)),('Emission Strength',emit)]:p.inputs[k].default_value=v
 return m
def assign(o,m):o.data.materials.append(m);return o
def bevel(o,w=.013,n=3):
 mod=o.modifiers.new('Soft manufactured edges','BEVEL');mod.width=w;mod.segments=n
 mod=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def box(name,pos,scale,m,round=.0,rot=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=name;o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler.z=rot;assign(o,m)
 return bevel(o,round,3) if round else o
def tube(name,a,b,r,m):
 a,b=Vector(a),Vector(b);d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=d.length,location=(a+b)/2)
 o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();assign(o,m);return bevel(o,.004,2)
def aim(obj,at):obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,loc,at,c,power,size):
 d=bpy.data.lights.new(name,'AREA');d.color=c;d.energy=power;d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=loc;aim(o,at);return o
def shell(name,shape,front,back,m,width):
 v=[(x,y,z) for y in (front,back) for x,z in shape];n=len(shape)
 f=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.validate();mesh.update()
 o=bpy.data.objects.new(name,mesh);S.collection.objects.link(o)
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 return bevel(assign(o,m),width,4)
coal=material('Paint · graphite clear coat',(.022,.027,.032),.52,.27,.4)
trim=material('Textured black polymer',(.015,.016,.019),.04,.5)
red=material('Oxide red / subtle trim',(.24,.012,.016),.45,.32,.35)
glass=material('Mirror · dark neutral glass',(.31,.35,.42),.92,.16,.35)
paint=material('Car fragment · satin charcoal',(.033,.036,.047),.55,.29,.5)
street=material('Damp asphalt · neutral',(.075,.07,.071),.03,.31)
cement=material('Concrete footway',(.145,.145,.155),0,.72)
walls=[material('House '+str(i),col,0,.87) for i,col in enumerate(((.16,.14,.13),(.16,.18,.18),(.20,.16,.14)))]
roof=material('Roof · slate',(.044,.041,.044),0,.79)
window=material('Window · tungsten',(.65,.29,.13),0,.4,emit=2.8)
reflective=material('Distant street paint',(.3,.33,.35),0,.68)
black=material('Dark street iron',(.023,.025,.032),.5,.52)
sign=material('Red strip · brake-like accent',(.9,.015,.025),.2,.36,emit=1.4)
# Mirror toward camera (-Y), original silhouette, asymmetric housing and hand-shaped rim.
shape=[(-.59,.88),(-.55,.75),(-.40,.68),(.11,.665),(.30,.70),(.40,.79),(.39,.91),(.27,1.005),(-.29,1.055),(-.49,1.025),(-.57,.965)]
def inner(f):
 return [(-.076+(x+.076)*f,.86+(z-.86)*f) for x,z in shape]
asset=[]
asset.append(shell('01 Graphite mirror housing',shape,-.07,.18,coal,.043))
asset.append(shell('02 Red rim accent',inner(.92),-.092,-.054,red,.016))
asset.append(shell('03 Recessed polymer bezel',inner(.87),-.108,-.08,trim,.012))
asset.append(shell('04 Neutral mirror glass',inner(.783),-.123,-.10,glass,.009))
asset.append(tube('05 Mirror support stalk',(.25,.13,.77),(.57,.27,.69),.058,trim))
asset.append(box('06 Car attachment gasket',(.52,.28,.69),(.26,.14,.21),trim,.045,rot=.22))
asset.append(box('07 Thin indicator accent',(-.368,.031,.735),(.227,.021,.022),sign,.005,rot=.03))
box('Partial car door',(.94,.51,.56),(1.36,.52,.56),paint,.13,rot=-.09)
box('Door window base',(.99,.56,.83),(1.35,.35,.04),trim,.013,rot=-.09)
box('Road',(0,10,-.079),(18,36,.14),street,.02)
for side in (-1,1):
 xx=4.65*side;box('Continuous curb',(xx,9,-.025),(.21,30,.16),cement,.023)
 box('Sidewalk',(5.3*side,9,-.014),(1.18,30,.18),cement,.014)
 for idx,yy in enumerate((3.8,7.2,10.6,14)):
  xxx=side*(7.1+(.18 if idx%2 else 0))
  box('Modest residential facade',(xxx,yy,1.10),(2.82,2.68,2.16),walls[idx%3],.03)
  top=box('Sloped roof',(xxx,yy,2.28),(3.10,2.91,.16),roof,.026);top.rotation_euler.y=side*.12
  box('Warm small window',(side*5.666,yy+.39,1.44),(.026,.58,.45),window if idx%2==0 else trim,.027)
  box('Door recess',(side*5.655,yy-.52,.67),(.035,.55,1.19),trim,.023)
 for yy in (5.1,11.1,17.1):tube('Thin residential posts',(side*4.93,yy,0),(side*4.93,yy,4.2),.035,black)
 for yy in (5.1,11.1):tube('Overhead line',(side*4.93,yy,4.2),(side*4.93,yy+6,4.13),.008,black)
for y in (1.5,4.2,6.9,9.6,12.3,15.0):box('Worn centre line',(0,y,-.005),(.085,.91,.008),reflective,.002)
light('Intense red edge key',(-1.55,-1.4,1.78),(0,0,.72),(1,.019,.047),185,1.1)
light('Cool reflection fill',(1.75,-2.6,2.05),(-.12,.0,.90),(.18,.35,.75),94,2.4)
light('Red street wall wash',(1.1,5.8,1.65),(-1.1,7,0),(1,.013,.03),650,3.0)
light('Blue background ambient',(-2.0,10,5),(0,8,0),(.25,.37,1),300,5)
light('Warm pavement accent',(-3.9,4.0,3.8),(0,5,0),(1,.49,.22),110,1.2)
light('Mirror white soft edge',(-.2,-3.2,2.6),(-.12,0, .84),(.69,.79,1),87,1.7)
world=bpy.data.worlds.new('Quiet neutral blue night');S.world=world;world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.023,.033,.065,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.24
bpy.ops.object.camera_add(location=(-1.46,-4.5,1.46));cam=bpy.context.object;aim(cam,(.04,.42,.91));cam.data.lens=53;S.camera=cam
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=(cam.location-Vector((-.08,0,.86))).length;cam.data.dof.aperture_fstop=3.8
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=24;S.cycles.use_denoising=False
S.render.resolution_x=640;S.render.resolution_y=360;S.render.resolution_percentage=100
S.view_settings.view_transform='AgX';S.render.image_settings.file_format='PNG';S.render.filepath=str(out/'espejo-calle-nocturna.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'espejo-calle-nocturna.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in asset:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'espejo-generico.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False)
try:
 bpy.ops.export_scene.fbx(filepath=str(out/'espejo-generico.fbx'),use_selection=True,add_leaf_bones=False,mesh_smooth_type='FACE')
except (RuntimeError,AttributeError) as e:print('FBX export unavailable:',e)
bpy.ops.render.render(write_still=True)
