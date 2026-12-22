import bpy, hashlib, json
from pathlib import Path
from mathutils import Vector

ROOT=Path.cwd()
SRC=ROOT/'signal27-framing-v3-local/signal27-portrait-v3.blend'
OUT=ROOT/'signal27-framing-v4b-local'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
source_hash=sha(SRC)
bpy.ops.wm.open_mainfile(filepath=str(SRC))
s=bpy.context.scene
def geometry_fingerprint():
    # Full transforms, vertex positions, topology and camera parameters; lights purposely omitted.
    import struct
    h=hashlib.sha256()
    def f(v): h.update(struct.pack('<d',float(v)))
    for o in sorted(s.objects,key=lambda v:v.name):
        if o.type not in ('MESH','CAMERA'):continue
        h.update((o.name+'\0'+o.type+'\0').encode())
        for row in o.matrix_world:
            for v in row:f(v)
        if o.type=='MESH':
            for v in o.data.vertices:
                for c in v.co:f(c)
            for p in o.data.polygons:
                h.update(struct.pack('<I',len(p.vertices)))
                for i in p.vertices:h.update(struct.pack('<I',i))
        else:
            for k in ('lens','sensor_width','sensor_height','shift_x','shift_y','clip_start','clip_end'):f(getattr(o.data,k))
    return h.hexdigest()
before=geometry_fingerprint()
def tune_cloth(name,dark,light,rough,sheen,fold,scale):
    m=bpy.data.materials[name];n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    ramp=n['Color Ramp'].color_ramp
    ramp.elements[0].color=(*dark,1);ramp.elements[1].color=(*light,1)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Sheen Weight'].default_value=sheen
    b.inputs['Sheen Roughness'].default_value=.75
    b.inputs['Specular IOR Level'].default_value=.27
    existing=n['Bump'];existing.inputs['Distance'].default_value*=.55
    # Directional medium-sized creases as normal detail, not extra triangles.
    vec=n.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.inputs[1].default_value=(1.8,.55,4.0)
    l.new(n['Texture Coordinate'].outputs['Generated'],vec.inputs[0])
    noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=2.2;noise.inputs['Roughness'].default_value=.45
    l.new(vec.outputs['Vector'],noise.inputs['Vector'])
    fold_bump=n.new('ShaderNodeBump');fold_bump.inputs['Distance'].default_value=fold
    fold_bump.inputs['Strength'].default_value=.35
    l.new(noise.outputs['Fac'],fold_bump.inputs['Height'])
    l.new(fold_bump.outputs['Normal'],existing.inputs['Normal'])
    l.new(existing.outputs['Normal'],b.inputs['Normal'])
tune_cloth('Generic pale warm cotton',(.22,.16,.135),(.385,.283,.23),.87,.20,.013,4.5)
tune_cloth('Cotton seam and cuff',(.12,.105,.095),(.27,.22,.195),.90,.18,.008,6)
tune_cloth('Generic charcoal taupe cap',(.038,.042,.044),(.12,.12,.112),.88,.15,.003,8)
tune_cloth('Cotton cap brim',(.075,.075,.069),(.22,.205,.18),.88,.15,.003,8)
# A matte, original graphic disk—not a face or a branded sticker.
badge=bpy.data.materials['Original face-occlusion disk yellow'].node_tree.nodes['Principled BSDF']
badge.inputs['Base Color'].default_value=(.67,.49,.001,1)
badge.inputs['Roughness'].default_value=.66
badge.inputs['Specular IOR Level'].default_value=.16
badge.inputs['Emission Color'].default_value=(.82,.60,.0001,1)
badge.inputs['Emission Strength'].default_value=.04
flash=bpy.data.objects['Soft camera flash']
flash.data.energy=26;flash.data.color=(1,.86,.76);flash.data.size=.26
fill=bpy.data.objects['Cool weak fill']
fill.data.energy=4.0;fill.data.color=(.68,.79,1);fill.data.size=.6
# Keep the night silhouette, restore soft wire legibility without a new luminaire.
wire=bpy.data.materials['Generic overhead wires'].node_tree.nodes['Principled BSDF']
wire.inputs['Roughness'].default_value=.72
wire.inputs['Base Color'].default_value=(.065,.061,.051,1)
wire.inputs['Emission Color'].default_value=(.055,.065,.076,1)
wire.inputs['Emission Strength'].default_value=.10
after=geometry_fingerprint()
assert before==after
s.render.threads_mode='FIXED';s.render.threads=1
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=48
s.cycles.use_denoising=False
s.render.resolution_x=202;s.render.resolution_y=360;s.render.resolution_percentage=100
s.render.filepath=str(OUT/'portrait-render.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'signal27-portrait-v4b.blend'))
bpy.ops.render.render(write_still=True)
assert sha(SRC)==source_hash
(OUT/'material-report.json').write_text(json.dumps({'source_sha256':source_hash,'source_unchanged':True,'geometry_camera_fingerprint_before':before,'geometry_camera_fingerprint_after':after,'geometry_camera_identical':before==after,'render_width':202,'render_height':360,'samples':48,'CPU_threads':1,'render_sha256':sha(OUT/'portrait-render.png'),'limitations':'Procedural cloth and original generic graphic only; not a scan, accurate human likeness, or Unity gameplay.'},indent=2)+'\n')
