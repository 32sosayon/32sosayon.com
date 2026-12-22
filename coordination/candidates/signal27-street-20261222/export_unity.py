import bpy,struct,json,hashlib
from pathlib import Path
p=Path.cwd()/'signal27-street-local'
bpy.ops.wm.open_mainfile(filepath=str(p/'signal27-calle-noche.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 o.select_set(True);bpy.context.view_layer.objects.active=o
 mod=o.modifiers.new('Export triangles','TRIANGULATE');bpy.ops.object.modifier_apply(modifier=mod.name)
 o.select_set(False)
for o in bpy.context.scene.objects:
 if o.type=='MESH':o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'signal27-calle-noche-triangulated.glb'),export_format='GLB',use_selection=True,export_normals=True,export_texcoords=True,export_tangents=True,export_materials='EXPORT')
bpy.ops.export_scene.fbx(filepath=str(p/'signal27-calle-noche.fbx'),use_selection=True,object_types={'MESH'},axis_forward='-Z',axis_up='Y',apply_unit_scale=True,path_mode='COPY',embed_textures=True)
b=(p/'signal27-calle-noche-triangulated.glb').read_bytes();j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
tris=sum(j['accessors'][q['indices']]['count']//3 for mesh in j['meshes'] for q in mesh['primitives']);assert tris==5908
for m in j['meshes']:
 for q in m['primitives']:
  if 'normalTexture' in j['materials'][q['material']]:assert 'TANGENT' in q['attributes'],j['materials'][q['material']]['name']
r={'triangles':tris,'normal_mapped_materials_have_tangent':True,'files':{}}
for n in ['signal27-calle-noche-triangulated.glb','signal27-calle-noche.fbx']:
 b=(p/n).read_bytes();r['files'][n]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
(p/'unity-export-report.json').write_text(json.dumps(r,indent=2));print(r)
