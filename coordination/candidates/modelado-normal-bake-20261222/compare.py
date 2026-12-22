import bpy, math
from pathlib import Path
from mathutils import Vector
root=Path.cwd();out=root/'modelado-normal-bake-local'
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=8;s.cycles.use_denoising=False
s.render.threads_mode='FIXED';s.render.threads=2
s.render.resolution_x=320;s.render.resolution_y=320;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.film_transparent=True
s.world=bpy.data.worlds.new('Simple studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.12,.12,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.7
def imp(path):
 bpy.ops.import_scene.gltf(filepath=str(path));return next(o for o in bpy.context.selected_objects if o.type=='MESH')
hi=imp(root/'modelado-real-resultado/mesh.glb');lo=imp(out/'lod-1200-baked-normal.glb')
for poly in hi.data.polygons:poly.use_smooth=True
m=bpy.data.materials.new('Neutral same original vertex color');m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Metallic'].default_value=0;bs.inputs['Roughness'].default_value=1
v=m.node_tree.nodes.new('ShaderNodeVertexColor');v.layer_name=hi.data.color_attributes[0].name;m.node_tree.links.new(v.outputs['Color'],bs.inputs['Base Color'])
hi.data.materials.clear();hi.data.materials.append(m)
bpy.context.view_layer.update()
center=sum((hi.matrix_world@Vector(v) for v in hi.bound_box),Vector())/8
def aim(o,pt):o.rotation_euler=(pt-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=center+Vector((1.6,-2.7,1.7)));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=1.5;aim(cam,center);s.camera=cam
for pos,power,size in [((-.8,-2,2),110,1.5),((2,.5,1),60,1.5)]:
 bpy.ops.object.light_add(type='AREA',location=center+Vector(pos));light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;aim(light,center)
def render(name,visible):
 hi.hide_render=visible is not hi;lo.hide_render=visible is not lo
 s.render.filepath=str(out/f'{name}.png');bpy.ops.render.render(write_still=True)
render('hi-5408-lit',hi)
render('lo-1200-baked-lit',lo)
bs=lo.data.materials[0].node_tree.nodes.get('Principled BSDF');links=lo.data.materials[0].node_tree.links
for link in list(bs.inputs['Normal'].links):links.remove(link)
render('lo-1200-no-normal-lit',lo)
