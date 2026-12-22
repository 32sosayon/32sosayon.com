import bpy, json, math, os, sys, hashlib, struct
from pathlib import Path
from array import array
ROOT=Path.cwd()
out=ROOT/'modelado-normal-bake-local'
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=1
s.render.threads_mode='FIXED';s.render.threads=2
def imp(path,name):
    bpy.ops.import_scene.gltf(filepath=str(path))
    objs=[o for o in bpy.context.selected_objects if o.type=='MESH']
    assert len(objs)==1, f"{path}: {len(objs)} meshes"
    o=objs[0];o.name=name
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o.data.calc_loop_triangles()
    for p in o.data.polygons:p.use_smooth=True
    return o
hi=imp(ROOT/'modelado-real-resultado/mesh.glb','Source-5408')
lo=imp(ROOT/'modelado-lod-real-local/lod-1200-compact.glb','Bake-LOD1200')
assert len(hi.data.loop_triangles)==5408 and len(lo.data.loop_triangles)==1200
assert len(lo.data.color_attributes)==1
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.025)
bpy.ops.object.mode_set(mode='OBJECT')
uv=lo.data.uv_layers.active
assert uv is not None and all(math.isfinite(x) for d in uv.data for x in d.uv)
image=bpy.data.images.new('SourceGeometryNormal',width=256,height=256,alpha=False,float_buffer=False)
image.colorspace_settings.name='Non-Color'
mat=bpy.data.materials.new('LOD vertex color plus baked geometric normal');mat.use_nodes=True
mat.diffuse_color=(.8,.8,.8,1)
nodes=mat.node_tree.nodes; links=mat.node_tree.links
bsdf=nodes.get('Principled BSDF');bsdf.inputs['Metallic'].default_value=0;bsdf.inputs['Roughness'].default_value=1
color=nodes.new('ShaderNodeVertexColor');color.layer_name=lo.data.color_attributes[0].name
links.new(color.outputs['Color'],bsdf.inputs['Base Color'])
tex=nodes.new('ShaderNodeTexImage');tex.image=image
normal=nodes.new('ShaderNodeNormalMap');normal.space='TANGENT';normal.uv_map=uv.name
links.new(tex.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
lo.data.materials.clear();lo.data.materials.append(mat)
nodes.active=tex
bpy.ops.object.select_all(action='DESELECT');hi.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
print('BAKE START', flush=True)
bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT',use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.06,margin=4,use_clear=True)
image.filepath_raw=str(out/'source-geometry-normal-256.png');image.file_format='PNG';image.save()
pixels=array('f',[0])*(256*256*4);image.pixels.foreach_get(pixels)
assert all(math.isfinite(v) for v in pixels)
# Count sampled texels by UV coverage, rather than padded background.
covered=set()
lo.data.calc_loop_triangles()
for tri in lo.data.loop_triangles:
    a,b,c=[uv.data[i].uv*256 for i in tri.loops]
    area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
    if abs(area)<1e-8: continue
    for y in range(max(0,math.floor(min(a.y,b.y,c.y))),min(256,math.ceil(max(a.y,b.y,c.y)))):
        for x in range(max(0,math.floor(min(a.x,b.x,c.x))),min(256,math.ceil(max(a.x,b.x,c.x)))):
            px,py=x+.5,y+.5
            u=((px-a.x)*(c.y-a.y)-(py-a.y)*(c.x-a.x))/area
            v=((b.x-a.x)*(py-a.y)-(b.y-a.y)*(px-a.x))/area
            if u>=0 and v>=0 and u+v<=1:covered.add(y*256+x)
sampled=[pixels[4*i:4*i+3] for i in covered]
assert len(sampled)>200
black=sum(max(p)<.02 for p in sampled)
nonneutral=sum((abs(p[0]-.5)>.02 or abs(p[1]-.5)>.02) and max(p)>.02 for p in sampled)
unitlike=sum(.90<=math.sqrt(sum((2*v-1)**2 for v in p))<=1.10 for p in sampled)
assert nonneutral>0 and black/len(sampled)<.05 and unitlike/len(sampled)>.90, (len(sampled),black,nonneutral,unitlike)
bpy.ops.object.select_all(action='DESELECT');lo.select_set(True);bpy.context.view_layer.objects.active=lo
image.pack()
bpy.ops.export_scene.gltf(filepath=str(out/'lod-1200-baked-normal.glb'),export_format='GLB',use_selection=True,export_normals=True,export_tangents=True,export_texcoords=True,export_materials='EXPORT')
b= (out/'lod-1200-baked-normal.glb').read_bytes();n,=struct.unpack_from('<I',b,12);j=json.loads(b[20:20+n])
prim=j['meshes'][0]['primitives'][0]
assert j['accessors'][prim['indices']]['count']==3600
assert {'POSITION','NORMAL','TANGENT','TEXCOORD_0','COLOR_0'} <= set(prim['attributes'])
assert 'normalTexture' in j['materials'][prim['material']]
assert 'KHR_materials_unlit' not in j['materials'][prim['material']].get('extensions',{})
report={'input_high_triangles':5408,'output_low_triangles':1200,'bake':'Cycles CPU tangent, selected-to-active','texture_size':[256,256],'uv_covered_pixels':len(sampled),'black_pixels':black,'nonneutral_pixels':nonneutral,'unitlike_pixels':unitlike,'input_color':'original vertex colors kept, no new albedo/PBR maps','glb_bytes':len(b),'normal_map_bytes':(out/'source-geometry-normal-256.png').stat().st_size,'glb_sha256':hashlib.sha256(b).hexdigest(),'limitations':'Not Unity-tested; normal map restores shading only, not silhouettes or physical properties. Different neutral Lit material replaces input unlit for geometric normal response.'}
(out/'normal-bake-report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report),flush=True)
