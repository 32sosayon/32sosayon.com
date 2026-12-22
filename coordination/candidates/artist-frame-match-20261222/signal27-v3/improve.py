import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector,Quaternion
root=Path.cwd();out=root/'signal27-framing-v3-local';source=root/'signal27-framing-local/signal27-portrait-composition.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
s=bpy.context.scene;s.render.threads_mode='FIXED';s.render.threads=1;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=24;s.cycles.use_denoising=False
s.render.resolution_x=202;s.render.resolution_y=360;s.render.resolution_percentage=100
def cotton(name,dark,light,rough=.9,scale=30,weave=125,bumpdist=.002):
 m=bpy.data.materials[name];m.use_nodes=True;nodes=m.node_tree.nodes;links=m.node_tree.links;b=nodes.get('Principled BSDF');b.inputs['Roughness'].default_value=rough;b.inputs['Sheen Weight'].default_value=.11
 uv=nodes.new('ShaderNodeTexCoord')
 tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=scale;tex.inputs['Detail'].default_value=3;tex.inputs['Roughness'].default_value=.6;links.new(uv.outputs['Generated'],tex.inputs['Vector'])
 ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.15;ramp.color_ramp.elements[0].color=(*dark,1);ramp.color_ramp.elements[1].position=.85;ramp.color_ramp.elements[1].color=(*light,1);links.new(tex.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs[0],b.inputs['Base Color'])
 # Fine woven height detail, procedural only: two perpendicular repeating fibres, mixed with modest organic irregularity.
 waves=[]
 for axis in ['X','Y']:
  w=nodes.new('ShaderNodeTexWave');w.wave_type='BANDS';w.bands_direction=axis;w.inputs['Scale'].default_value=weave;w.inputs['Distortion'].default_value=.25;links.new(uv.outputs['Generated'],w.inputs['Vector']);waves.append(w)
 multiply=nodes.new('ShaderNodeMath');multiply.operation='MULTIPLY';links.new(waves[0].outputs['Fac'],multiply.inputs[0]);links.new(waves[1].outputs['Fac'],multiply.inputs[1])
 mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MIX';mix.inputs['Fac'].default_value=.62;links.new(tex.outputs['Fac'],mix.inputs[1]);links.new(multiply.outputs[0],mix.inputs[2])
 bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.28;bump.inputs['Distance'].default_value=bumpdist;links.new(mix.outputs[0],bump.inputs['Height']);links.new(bump.outputs['Normal'],b.inputs['Normal'])
 return m
cotton('Generic pale warm cotton',(.25,.16,.12),(.38,.26,.19),scale=15,weave=102,bumpdist=.004)
cotton('Cotton seam and cuff',(.18,.115,.085),(.28,.19,.14),scale=24,weave=100,bumpdist=.002)
cotton('Generic charcoal taupe cap',(.055,.036,.025),(.10,.075,.052),scale=20,weave=112,bumpdist=.002)
cotton('Cotton cap brim',(.10,.064,.035),(.23,.16,.095),scale=17,weave=112,bumpdist=.002)
# Cloth shape only: modest wrinkles in the visible surface, no face reconstruction or marks.
params={'Generic hoodie torso':(.032,5,.6),'Shoulder right':(.044,4,1.4),'Sleeve right':(.046,5,2.3),'Shoulder left':(.036,5,2.0),'Fictional hood collar':(.028,4,0),'Hood collar inner':(.021,5,1.2)}
for name,(amp,freq,phase) in params.items():
 o=bpy.data.objects.get(name)
 if o is None:raise RuntimeError(name)
 for v in o.data.vertices:
  x,y,z=v.co;fac=max(0,z);fold=amp*fac*(math.sin(freq*x+3*y+phase)+.55*math.sin(11*x-7*y+phase))
  v.co.z+=fold
 o.data.update()
# Lower and flatten the shoulder bulge, making the silhouette less spherical.
shoulder=bpy.data.objects['Shoulder right'];shoulder.scale.y*=.80
brim=bpy.data.objects['Unbranded cap peak'];brim.scale.z*=.58
brim.rotation_euler=(brim.rotation_euler.to_quaternion()@Quaternion((0,0,1),-.09)).to_euler()
# Warm camera lighting, reduced overexposure; yellow graphic remains original.
flash=bpy.data.objects['Soft camera flash'];flash.data.energy=22;flash.data.color=(1,.69,.51)
fill=bpy.data.objects['Cool weak fill'];fill.data.energy=4
badge=bpy.data.materials['Original face-occlusion disk yellow'].node_tree.nodes['Principled BSDF'];badge.inputs['Base Color'].default_value=(.90,.35,.009,1);badge.inputs['Emission Color'].default_value=(.85,.24,.005,1);badge.inputs['Emission Strength'].default_value=.23
# Hide remote luminaire surfaces in portrait only; cables remain scene geometry.
for o in s.objects:
 if o.name.startswith('Batch Amber lamp glass'):o.hide_render=True
# Save revised candidate separately, original intact.
bpy.ops.wm.save_as_mainfile(filepath=str(out/'signal27-portrait-v3.blend'))
s.render.filepath=str(out/'portrait-render.png');bpy.ops.render.render(write_still=True)
print('DONE',flush=True)
