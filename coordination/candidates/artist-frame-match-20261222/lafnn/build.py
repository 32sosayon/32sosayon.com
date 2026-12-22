import bpy,sys,math
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def material(name,c,metal=0,rough=.48,coat=0,emit=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.18),('Emission Color',(*c,1)),('Emission Strength',emit)]:p.inputs[k].default_value=v
 return m
def assign(o,m):o.data.materials.append(m);return o
def bevel(o,w,n=3):
 b=o.modifiers.new('Machined edge','BEVEL');b.width=w;b.segments=n
 wn=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL');wn.keep_sharp=True
 return o
def box(name,loc,dim,m,b=.0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);assign(o,m);return bevel(o,b) if b else o
def pole(name,loc,depth,r,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=depth,location=loc)
 o=bpy.context.object;o.name=name;return assign(o,m)
def shell(name,shape,fy,by,m,r):
 v=[(x,y,z) for y in (fy,by) for x,z in shape];n=len(shape)
 fs=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],fs);mesh.update()
 o=bpy.data.objects.new(name,mesh);S.collection.objects.link(o);assign(o,m)
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
 return bevel(o,r,3)
def aim(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
def area(name,p,target,c,e,size):
 d=bpy.data.lights.new(name,'AREA');d.color=c;d.energy=e;d.size=size
 o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=p;aim(o,target);return o
def source(name,p,c,e,r):
 d=bpy.data.lights.new(name,'POINT');d.color=c;d.energy=e;d.shadow_soft_size=r
 o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=p
black=material('Obsidian polymer rim',(.012,.010,.015),.2,.31,.38)
frame=material('Gloss black shell',(.012,.012,.017),.76,.2,.4)
redrim=material('Black red anodized trim',(.075,.003,.006),.55,.26,.43)
inner=material('Neutral dark reflecting glass',(.78,.78,.79),1,.055)
matte=material('Vehicle trim charcoal',(.008,.009,.013),.05,.51)
road=material('Wet asphalt, grayscale',(.078,.075,.08),.06,.34)
foundation=material('Cement',(.14,.13,.13),0,.66)
borders=material('Concrete edge',(.22,.20,.21),0,.66)
asphalt=road.node_tree.nodes;ln=road.node_tree.links
noise=asphalt.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=94
bump=asphalt.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.25;bump.inputs['Distance'].default_value=.018
ln.new(noise.outputs['Fac'],bump.inputs['Height']);ln.new(bump.outputs['Normal'],asphalt.get('Principled BSDF').inputs['Normal'])
facades=[material('Facades warm plaster '+str(i),c,0,.81) for i,c in enumerate(((.30,.23,.21),(.20,.18,.19),(.27,.245,.22)))]
glass=material('Dark window',(.025,.018,.026),.05,.34)
lightwin=material('Soft red-apricot practical',(.36,.025,.013),0,.42,emit=.8)
roof=material('Roof dark shingles',(.064,.052,.059),0,.81)
stripe=material('Worn asphalt stripe',(.20,.135,.10),0,.75)
streetlamp=material('Fixed red street practical',(.6,.004,.008),0,.24,emit=3.0)
shape=[(-1.47,.29),(-1.57,.52),(-1.57,1.24),(-1.47,1.48),(-1.25,1.58),(-.93,1.59),(-.46,1.52),(.02,1.37),(.51,1.19),(.73,.97),(.81,.71),(.79,.48),(.65,.32),(.41,.24),(-.57,.20),(-1.17,.21)]
def inset(f):return [(-.36+(x+.36)*f,.89+(z-.89)*f) for x,z in shape]
asset=[
 shell('Mirror 01 shell',shape,-.03,.18,frame,.065),
 shell('Mirror 02 molded surround',inset(.93),-.074,-.02,redrim,.039),
 shell('Mirror 03 rubber lip',inset(.88),-.096,-.07,black,.025),
 shell('Mirror 04 reflective inner glass',inset(.826),-.107,-.097,inner,.008),
 box('Mirror 05 mount',(-1.46,.13,.52),(.62,.35,.24),frame,.075)]
# Dark car cabin occupies left and lower edges. Nothing resembles a weapon.
door=box('Interior door upper sill',(-1.55,-.32,.04),(1.56,.67,.39),matte,.085);door.rotation_euler.y=-.07
pillar=box('Interior pillar',(-1.65,-.86,.9),(.26,.25,1.76),matte,.08);pillar.rotation_euler.y=-.12
box('Cabin corner',(-1.72,-.74,.22),(.49,.26,.6),black,.072)
# Camera sees right houses directly, left/center houses via actual mirror rays to negative Y.
box('Road continuous',(0,-3,-.15),(24,52,.22),road)
for side in (-1,1):
 box('Sidewalk',(side*3.05,-3,-.035),(1.1,47,.14),foundation,.02)
 box('Curb',(side*2.56,-3,.08),(.22,47,.17),borders,.018)
for y in (-17,-13,-9,-5,4,8,12):
 box('Loose road marking',(.08,y,-.037),(.075,.94,.007),stripe)
def house(side,y,i,close=False):
 x=side*(4.35 if not close else 3.17)
 width=2.35 if not close else 2.0
 box('Residence compact',(x,y,1.23),(width,2.56,2.5),facades[i%3],.03)
 r=box('Residence angled overhang',(x,y,2.55),(width+.23,2.8,.18),roof,.026);r.rotation_euler.y=.14*side
 facing=x-side*(width*.5+.018)
 for zz,yy in ((1.7,y+.52),(1.71,y-.51),(.74,y+.52)):
  box('Window wooden surround',(facing,yy,zz),(.055,.49,.61),frame,.023)
  box('Window with inset panes',(facing-side*.04,yy,zz),(.021,.37,.49),lightwin if (i+int(yy))%5==0 else glass,.014)
  box('Window cross bar',(facing-side*.055,yy,zz),(.012,.39,.025),roof)
  box('Window vertical bar',(facing-side*.055,yy,zz),(.012,.028,.5),roof)
 box('Entrance recess',(facing,y-.55,.63),(.04,.54,1.13),glass,.024)
for i,y in enumerate((-6.2,-9.2,-12.2,-15.2,-18.2)):
 house(1,y,i);house(-1,y,i+1)
for i,y in enumerate((1.3,4.2,7.2,10.2)):house(1,y,i,True)
for y in (-6,-12,-18,2.35,7):
 pole('Street utility pole',(2.81,y,1.62),3.4,.038,matte)
 box('Lamp arm',(2.54,y,3.2),(.50,.045,.045),matte,.02)
 box('Fixed red fixture',(2.32,y,3.16),(.18,.12,.055),streetlamp,.022)
 source('Emitting red street lamp',(2.24,y,3.08),(1,.011,.025),94,.17)
area('Right exterior red wash',(1.12,-1.03,3.02),(3.18,1,.8),(1,.012,.025),690,2.2)
area('Red reflected residential light',(.22,-5.9,2.1),(2.5,-10.6,.8),(1,.014,.032),450,2.1)
area('Red road side light',(-3.3,-7,1.6),(-.2,-12,.2),(1,.013,.035),420,2.0)
area('Dim midnight fill',(1.3,-1.9,3.8),(0,0,.85),(.2,.27,.49),27,2.3)
area('Rim red spill',(-.02,-2.0,2.05),(-.25,0,.75),(1,.012,.022),26,1.8)
world=bpy.data.worlds.new('Muted burgundy night');S.world=world;world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.09,.009,.02,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.24
bpy.ops.object.camera_add(location=(.04,-2.89,.97));cam=bpy.context.object;aim(cam,(-.1,.12,.90));cam.data.lens=35;cam.data.sensor_fit='HORIZONTAL';S.camera=cam
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=24;S.cycles.use_denoising=False
S.render.threads_mode='FIXED';S.render.threads=1;S.cycles.glossy_bounces=4
S.render.resolution_x=640;S.render.resolution_y=360;S.render.resolution_percentage=100
S.view_settings.view_transform='AgX';S.render.image_settings.file_format='PNG';S.render.filepath=str(out/'interior-espejo-rgb.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'interior-espejo-v2.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in asset:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'espejo-interior-v2.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_animations=False)
try:bpy.ops.export_scene.fbx(filepath=str(out/'espejo-interior-v2.fbx'),use_selection=True,add_leaf_bones=False)
except RuntimeError:pass
bpy.ops.render.render(write_still=True)
