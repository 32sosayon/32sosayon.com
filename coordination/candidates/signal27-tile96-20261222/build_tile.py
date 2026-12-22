"""Señal27, 96 m authored walking block. Uses existing original procedural PBR image maps.
No artist image, face, brands, weapons, literal real-world architecture or copyrighted textures.
"""
import bpy, math, json, hashlib, struct, random
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
ROOT=Path.cwd()
OUT=ROOT/'signal27-tile96-local'
TEX=ROOT/'motor32-pbr-texturas-local/assets/512'
CAT=ROOT/'artist-reference-qa/channel/catalog-world-art.json'
catalog=json.loads(CAT.read_text())['27gunssosa']['items']
rows={r['id']:r for r in catalog}
assert rows['rrcv00mMTlc']['zone']=='calle_inicio'
observed=[{k:rows[i][k] for k in ('id','title','zone','visual_reference','verified_image')} for i in ('rrcv00mMTlc',)]
random.seed(2732)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.unit_settings.system='METRIC';s.unit_settings.scale_length=1
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=16;s.cycles.use_denoising=False
s.render.threads_mode='FIXED';s.render.threads=1
s.render.resolution_x=640;s.render.resolution_y=360;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Dark neutral sky');s.world.use_nodes=True
bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.10,.14,.21,1);bg.inputs[1].default_value=.09
def m(name,color,rough=.75,metal=0,emit=None,strength=0):
    n=bpy.data.materials.new(name);n.use_nodes=True;n.diffuse_color=(*color,1);b=n.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=strength
    return n
def textured(name,prefix):
    a=m(name,(1,1,1));ns=a.node_tree.nodes;lk=a.node_tree.links;b=ns['Principled BSDF']
    for suffix,socket,space in [('basecolor','Base Color','sRGB'),('roughness','Roughness','Non-Color'),('normal','Normal','Non-Color')]:
        load=bpy.data.images.load(str(TEX/f'{prefix}-{suffix}.png'),check_existing=True)
        load.colorspace_settings.name=space;load.pack()
        t=ns.new('ShaderNodeTexImage');t.image=load;t.extension='REPEAT'
        if suffix=='normal':
            n=ns.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.48
            lk.new(t.outputs['Color'],n.inputs['Color']);lk.new(n.outputs['Normal'],b.inputs['Normal'])
        else:lk.new(t.outputs['Color'],b.inputs[socket])
    return a
asphalt=textured('Original wet asphalt','asfalto-nocturno')
pavement=textured('Original concrete','calle27-humeda')
soil=m('Inferred dark backlots',(.038,.035,.031),.95)
walls=[m('Inferred warm plaster',(.22,.19,.16)),m('Inferred clay plaster',(.18,.105,.073)),m('Inferred cool plaster',(.12,.15,.145))]
roof=m('Charcoal roof',(.055,.058,.06),.72,.16)
steel=m('Weathered steel',(.075,.077,.079),.63,.26)
door=m('Dark wood',(.12,.07,.04),.70)
glass=m('Dark window',(.028,.04,.045),.29,.10)
interior=m('Warm inferred interior',(.33,.18,.083),.55,0,(1,.57,.31),.7)
wire=m('Overhead cable',(.035,.034,.030),.82,0,(.07,.07,.066),.06)
lens=m('Amber lamp',(.72,.44,.17),.30,0,(1,.55,.20),3)
line=m('Faded painted marking',(.29,.27,.21),.83)
colliders=[]
def bound(n,loc,dim,kind):
    colliders.append({'id':n,'center_blender_xyz':list(loc),'size_blender_xyz':list(dim),'kind':kind})
def uv_world(o,step=2):
    me=o.data
    if not me.uv_layers:me.uv_layers.new()
    uv=me.uv_layers.active.data
    for face in me.polygons:
        ax=max(range(3),key=lambda k:abs(face.normal[k]))
        a,b=[k for k in range(3) if k!=ax]
        for li in face.loop_indices:
            co=o.matrix_world@me.vertices[me.loops[li].vertex_index].co
            uv[li].uv=(co[a]/step,co[b]/step)
def cube(n,c,d,mat,coll=None,text=False):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.name=n;o.dimensions=d
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    if text:uv_world(o)
    if coll:bound(n,c,d,coll)
    return o
def tube(n,a,b,r,mat,vertices=6):
    a,b=Vector(a),Vector(b);delta=b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=delta.length,location=(a+b)/2)
    o=bpy.context.object;o.name=n;o.rotation_euler=delta.to_track_quat('Z','Y').to_euler();o.data.materials.append(mat)
    return o
def wire_span(n,points,r=.02):
    for a,b in zip(points,points[1:]):tube(n,a,b,r,wire,6)
# Tile footprint is exactly [-48,48] in both horizontal axes.
cube('Ground 96m block',(0,0,-.24),(96,96,.4),soil,'ground')
cube('Street surface',(0,0,-.08),(8,96,.16),asphalt,'ground',True)
for side in (-1,1):
    cube('Sidewalk surface',(side*5.10,0,.07),(2.20,96,.18),pavement,'ground',True)
    # A single long curb per side, decorative; sidewalk collider is its walk surface.
    cube('Curb edge',(side*4.05,0,.05),(.10,96,.20),pavement,None,True)
for y in range(-44,45,8):cube('Faded road marking',(0,y,.006),(.105,2.2,.012),line)
# Frontage inspired by generic modest urban blocks. Facades are wholly inferred.
# Near/mid details are preserved, ends simplify manually, no imported real facades.
for side in (-1,1):
    for i,y in enumerate(range(-42,43,6)):
        x=side*8.0;front=side*6.2;h=2.70+.14*(i%3)
        ident=f'House_{side:+d}_{i:02d}'
        cube(ident,(x,y,h/2),(3.60,5.78,h),walls[(i+(side==1))%3],'solid')
        cube('Roof slab',(x,y,h+.10),(3.80,5.96,.20),roof)
        # Door and window silhouettes always present but modeled fixtures only in center.
        cube('Door inset',(front-side*.045,y-1.28,1.0),(.090,1.04,2.0),door)
        cube('Window inset',(front-side*.045,y+1.15,1.42),(.09,1.35,1.1),interior if i%7==2 else glass)
        if -30<=y<=24:
            cube('Foundation band',(front-side*.055,y,.18),(.11,5.78,.26),pavement,None,True)
            cube('Window reveal',(front-side*.097,y+1.15,1.42),(.06,1.43,1.20),steel)
            cube('Recess glazing',(front-side*.135,y+1.15,1.42),(.032,1.28,1.04),interior if i%7==2 else glass)
            cube('Window sill',(front-side*.16,y+1.15,.84),(.24,1.44,.1),pavement,None,True)
            for d in (-.40,0,.40):cube('Bar',(front-side*.18,y+1.15+d,1.42),(.035,.04,1.10),steel)
            cube('Door frame top',(front-side*.105,y-1.28,2.0),(.07,1.10,.10),steel)
            cube('Door handle',(front-side*.13,y-.95,1.0),(.055,.06,.11),steel)
# Observed motif: aerial wires crossing the dark sky. Poles, luminaires and boxes are inferred supports.
pole_ys=[-42,-26,-10,6,22,38]
for y in pole_ys:
    tube('Pole',(4.65,y,.16),(4.65,y,6.65),.135,pavement,8)
    # Proxy covers pole and small maintenance box, stays clear of the walk corridor x=5.45.
    bound(f'Pole_{y}',(4.65,y,3.30),(.32,.32,6.28),'solid')
    tube('Crossarm',(4.04,y,6.48),(5.26,y,6.48),.055,steel,6)
    tube('Light arm',(4.65,y,5.8),(3.76,y,6.06),.046,steel,6)
    cube('Luminaire',(3.70,y,6.06),(.42,.24,.16),steel)
    cube('Lens',(3.70,y,5.965),(.32,.18,.04),lens)
    cube('Utility box',(4.68,y,.95),(.24,.30,.38),steel)
for y0,y1 in zip([-48]+pole_ys,pole_ys+[48]):
    for offset in (-.50,0,.50):
        pts=[(4.65+offset,y0+(y1-y0)*t,6.66-1.90*t*(1-t)) for t in [i/5 for i in range(6)]]
        wire_span('Sagging visible cable',pts,.018)
# Cross-street overhead diagonals, clearance > 6m.
for y in (-10,22):
    pts=[(4.65-9.3*t,y+2.2*t,6.64-1.24*t*(1-t)) for t in [i/7 for i in range(8)]]
    wire_span('Diagonal cable crossing',pts,.019)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp_at(n,loc,energy,color,target,size=.4):
    bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=n
    o.data.energy=energy;o.data.color=color;o.data.shape='DISK';o.data.size=size;aim(o,target)
for y in pole_ys:lamp_at('Warm street lamp',(3.70,y,5.92),470,(1,.65,.34),(2.5,y,0))
lamp_at('Cool weak night fill',(-4,-18,12),165,(.47,.64,1),(0,-4,0),7)
# Local walking path. Camera eye height measured above the sidewalk plane z=.16.
path_xy=[(5.45,float(y)) for y in range(-46,47,2)]
floor_z=.16;eye_height=1.70;radius=.35
coll_solid=[a for a in colliders if a['kind']=='solid']
def collision_dist(px,py,a):
    c=a['center_blender_xyz'];d=a['size_blender_xyz']
    dx=max(abs(px-c[0])-d[0]/2,0)
    dy=max(abs(py-c[1])-d[1]/2,0)
    return math.hypot(dx,dy)
# Continuous polyline axis aligned, sample every 0.1m, capsule radius .35m.
samples=[(5.45,-46+i*.10) for i in range(921)]
clearance=min(collision_dist(x,y,a) for x,y in samples for a in coll_solid)
assert clearance>radius,(clearance,radius)
assert all(4.0+radius<=x<=6.2-radius and -48+radius<=y<=48-radius for x,y in samples)
assert all(abs(eye_height-1.70)<1e-9 for _ in samples)
# A walking shot glancing upward toward the thumbnail's most credible motif.
bpy.ops.object.camera_add(location=(5.45,-18.0,floor_z+eye_height));cam=bpy.context.object
cam.name='Walk eye 1.70m above sidewalk'
cam.data.lens=26;cam.data.clip_start=.05;cam.data.clip_end=160
aim(cam,(4.2,2.0,3.40));s.camera=cam
# Batch render meshes by material, preserve texture UVs and true geometry.
meshes=[o for o in s.objects if o.type=='MESH']
groups=defaultdict(list)
for o in meshes:groups[o.data.materials[0].name].append(o)
for name,objs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join();bpy.context.object.name='Tile96 '+name
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
    if o.type=='MESH':o.select_set(True)
# Explicit triangulation ensures parity FBX/GLB and repeatable counts.
for o in bpy.context.selected_objects:
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new('Export triangles','TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=mod.name)
tri=0
for o in bpy.context.selected_objects:
    o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
assert tri<=20000,tri
s.render.filepath=str(OUT/'walk-camera.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'signal27-tile96.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'signal27-tile96.glb'),export_format='GLB',use_selection=True,export_normals=True,export_texcoords=True,export_tangents=True,export_materials='EXPORT')
bpy.ops.export_scene.fbx(filepath=str(OUT/'signal27-tile96.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,global_scale=1,path_mode='COPY',embed_textures=True,add_leaf_bones=False)
b=(OUT/'signal27-tile96.glb').read_bytes();n,=struct.unpack_from('<I',b,12);j=json.loads(b[20:20+n])
tris_exported=sum(j['accessors'][p['indices']]['count']//3 for mesh in j['meshes'] for p in mesh['primitives'])
assert tris_exported==tri,(tri,tris_exported)
def map_point(v):return [v[0],v[2],-v[1]]
def map_size(v):return [v[0],v[2],v[1]]
for a in colliders:
    a['center_gltf_xyz']=map_point(a['center_blender_xyz']);a['size_gltf_xyz']=map_size(a['size_blender_xyz'])
metadata={'schema':'motor32.authored_tile_proxy.v1','units':'meter','tile_local_blender_xy':[-48,-48,48,48],
 'axes':'Blender +Z up; glTF authored node transform +Y up, map x,z,-y. Import basis must be validated in Unity before colliders are placed.',
 'road_endpoints_blender_xyz':[[0,-48,0],[0,48,0]],'road_endpoints_gltf_xyz':[map_point([0,-48,0]),map_point([0,48,0])],
 'colliders':colliders,'path':{'walk_radius_m':radius,'floor_z_blender_m':floor_z,'eye_height_above_floor_m':eye_height,'points_blender_xyz':[[x,y,floor_z] for x,y in path_xy],'camera_points_blender_xyz':[[x,y,floor_z+eye_height] for x,y in path_xy],'points_gltf_xyz':[map_point([x,y,floor_z]) for x,y in path_xy],'camera_points_gltf_xyz':[map_point([x,y,floor_z+eye_height]) for x,y in path_xy],'minimum_horizontal_clearance_m':clearance,'sample_count':len(samples),'sample_spacing_m':.1},
 'walk_camera':{'position_blender_xyz':list(cam.location),'rotation_euler_blender':list(cam.rotation_euler),'lens_mm':cam.data.lens,'target_blender_xyz':[4.2,2.0,3.4]},
 'integration_warning':'Road endpoints are local fixed demo endpoints. WorldStreamingGrid road endpoints are hash-selected; align this tile or its road adapters before streaming adjacent tiles. Not imported or walked in Unity.'}
(OUT/'collision-path.json').write_text(json.dumps(metadata,indent=2)+'\n')
bpy.ops.render.render(write_still=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
report={'catalog_observed':observed,'inferred_not_observed':'facades, pavement, night streetlight, backplots, generic home layout and supports; original authored environment, not specific real street or literal thumbnail scene.',
  'tile_m':[96,96],'triangles':tri,'exported_triangles':tris_exported,'meshes_before_batching':len(meshes),'export_meshes':len(j['meshes']),'materials':len(j.get('materials',[])),'textures':len(j.get('textures',[])),
  'camera_height_above_walk_surface_m':eye_height,'path_total_m':92,'path_proxy_checks':{'waypoints':len(path_xy),'samples':len(samples),'minimum_clearance_m':clearance,'radius_m':radius,'solid_proxies':len(coll_solid),'ground_proxies':len(colliders)-len(coll_solid),'continuous_aligned_path':True},
  'exports':{p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in [OUT/'signal27-tile96.blend',OUT/'signal27-tile96.glb',OUT/'signal27-tile96.fbx',OUT/'walk-camera.png',OUT/'collision-path.json']},
  'render':'Blender Cycles CPU 640x360, 16 samples, 1 thread','limits':'Proxy/path validated against authored geometry analytically; not Unity collision, real navigation, gameplay, or fotorrealism. No adjacent grid integration tested.'}
(OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report),flush=True)
