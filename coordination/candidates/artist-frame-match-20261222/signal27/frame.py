import bpy,math,struct,json,hashlib
from pathlib import Path
from mathutils import Vector
root=Path.cwd();out=root/'signal27-framing-local'
bpy.ops.wm.open_mainfile(filepath=str(root/'signal27-street-local/signal27-calle-noche.blend'))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=16;s.cycles.use_denoising=False
s.render.threads_mode='FIXED';s.render.threads=1;s.render.resolution_x=202;s.render.resolution_y=360;s.render.resolution_percentage=100
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.10,.12,.15,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.075
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
# Camera closeup set deliberately matches portrait framing, not actual original unknown camera.
cam=s.camera;cam.location=(1.8,-8,2.15);cam.rotation_euler=Vector((0,1,.62)).to_track_quat('-Z','Y').to_euler();cam.data.lens=29
bpy.context.view_layer.update()
fr=cam.data.view_frame(scene=s);depth=-fr[0].z;xl,xh=min(v.x for v in fr)/depth,max(v.x for v in fr)/depth;yl,yh=min(v.y for v in fr)/depth,max(v.y for v in fr)/depth
m=cam.matrix_world.copy();rot=m.to_quaternion()
def local(x,y,d):return Vector(((xl+(xh-xl)*x)*d,(yh-(yh-yl)*y)*d,-d))
def pos(x,y,d):return m@local(x,y,d)
def material(name,color,rough=.6,emission=None,es=0):
 ma=bpy.data.materials.new(name);ma.use_nodes=True;b=ma.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough
 if emission:b.inputs['Emission Color'].default_value=(*emission,1);b.inputs['Emission Strength'].default_value=es
 return ma
hood=material('Generic pale warm cotton',(.56,.49,.42),.92)
clothshade=material('Cotton seam and cuff',(.40,.35,.31),.92)
cap=material('Generic charcoal taupe cap',(.16,.13,.10),.89)
brim=material('Cotton cap brim',(.27,.23,.18),.9)
yellow=material('Original face-occlusion disk yellow',(.94,.54,.018),.58,(.75,.34,.008),.16)
dark=material('Original graphic ink',(.055,.023,.006),.78)
teeth=material('Original ivory graphic',(.91,.85,.70),.68)
wire=material('Generic overhead wires',(.04,.039,.034),.7)
# Camera relative geometry with true depth.
def ell(name,x,y,d,w,h,dd,ma,segments=24):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=12,location=pos(x,y,d));o=bpy.context.object;o.name=name;o.rotation_euler=rot.to_euler()
 o.scale=(w*(xh-xl)*d/2,h*(yh-yl)*d/2,dd)
 o.data.materials.append(ma)
 for p in o.data.polygons:p.use_smooth=True
 return o
def tube(name,a,b,r,ma,n=8):
 a,b=Vector(a),Vector(b);dif=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=dif.length,location=(a+b)/2)
 o=bpy.context.object;o.name=name;o.rotation_euler=dif.to_track_quat('Z','Y').to_euler();o.data.materials.append(ma)
 for p in o.data.polygons:
  if len(p.vertices)==4:p.use_smooth=True
 return o
# Low-poly fabric form with asymmetrical folds and distinct collar. No face is created.
ell('Generic hoodie torso',.27,.954,1.27,1.42,.43,.26,hood,32)
ell('Shoulder right',.57,.857,1.29,.50,.32,.18,hood)
ell('Sleeve right',.82,.964,1.34,.56,.27,.17,hood)
ell('Shoulder left',-.10,.84,1.26,.54,.34,.17,hood)
ell('Fictional hood collar',.13,.696,1.18,.55,.19,.12,clothshade)
ell('Hood collar inner',.13,.710,1.08,.42,.126,.08,hood)
# Chest seam and loose drawstrings only, no marks/lettering.
for x in [.06,.21]:
 pts=[pos(x+.018*math.sin(t*4),.72+.16*t,1.025+.055*t) for t in [i/7 for i in range(8)]]
 for a,b in zip(pts,pts[1:]):tube('Hood cord',a,b,.007,clothshade,6)
# Cap silhouette: crown and curved peak, no head/face behind the yellow badge.
ell('Unbranded cap crown',.14,.413,1.09,.53,.105,.13,cap)
ell('Unbranded cap peak',.18,.451,.99,.59,.057,.09,brim)
# Badge opaque disk in forward plane; no facial image.
ell('Original occlusion circle',.155,.532,.93,.47,.262,.035,yellow,40)
# Stylized original graphic, distinct from emoji asset: sparse curved eyes and smile polygon.
def graphicline(name,points,r,ma,d=.888):
 for a,b in zip(points,points[1:]):tube(name,pos(*a,d),pos(*b,d),r,ma,8)
for x in [.065,.205]:
 pts=[(x+.038*math.cos(t),.518-.022*math.sin(t)) for t in [i*math.pi/8 for i in range(9)]]
 graphicline('Curved ink eye',pts,.006,dark)
def polygon(name,xy,d,ma):
 vertices=[pos(x,y,d) for x,y in xy];me=bpy.data.meshes.new(name);me.from_pydata(vertices,[],[tuple(range(len(xy)))]);me.update()
 o=bpy.data.objects.new(name,me);s.collection.objects.link(o);me.materials.append(ma);return o
polygon('Original smiling mouth silhouette',[(.015,.582),(.045,.584),(.11,.593),(.19,.594),(.27,.580),(.25,.607),(.22,.620),(.16,.627),(.09,.622),(.04,.606)],.886,dark)
polygon('Simple ivory smile insert',[(.042,.591),(.11,.601),(.19,.602),(.249,.591),(.225,.608),(.16,.618),(.09,.612),(.060,.603)],.88,teeth)
# Rebuild composition-specific wires against sky, anchored in the scene far away from face.
for offset in [0,.018,.041]:
 points=[pos(.66+offset+.35*t,.83-.48*t-.025*t*(1-t),8.0+2.0*t) for t in [i/12 for i in range(13)]]
 for a,b in zip(points,points[1:]):tube('Diagonal utility wire',a,b,.010,wire,6)
# Light as stylized camera flash rather than copying face, and mild ambient edge light.
def light(name,xyz,power,color,size):
 bpy.ops.object.light_add(type='AREA',location=m@Vector(xyz));o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size
 o.rotation_euler=(pos(.19,.72,1.1)-o.location).to_track_quat('-Z','Y').to_euler()
light('Soft camera flash',(-.38,.35,-.2),35,(1,.81,.65),.65)
light('Cool weak fill',(.6,-.15,-.5),7,(.6,.8,1),.5)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'signal27-portrait-composition.blend'))
s.render.filepath=str(out/'portrait-render.png');bpy.ops.render.render(write_still=True)
report={'portrait_render':'actual Blender Cycles CPU 202x360 16 samples 1 thread','full_canvas':'compose actual rendered portrait into 640x360 black letterbox matching original visible area height, no original pixels reused','reference':'rrcv00mMTlc exact visible framing reference; authored approximate, no identity/face/logo','camera_relative_fixture':'fictional clothing shapes, nonidentifying graphic; not scanned person','notes':'Scene source intact. This is a composition study, not Unity, not final gameplay asset.'}
(out/'report.json').write_text(json.dumps(report,indent=2));print(report)
