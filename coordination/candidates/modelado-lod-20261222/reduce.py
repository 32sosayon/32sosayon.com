import bpy,sys,pathlib,json
src,out=sys.argv[sys.argv.index('--')+1:]
out=pathlib.Path(out)
def reload():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if len(objects)!=1:raise RuntimeError("Expected one imported mesh")
    o=objects[0]
    bpy.context.view_layer.objects.active=o
    o.select_set(True)
    return o
def count(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)
report=[]
for target in (1200,400,120):
    o=reload(); original=count(o)
    before=[(c.name,c.domain,c.data_type) for c in o.data.color_attributes]
    m=o.modifiers.new('LOD QEM','DECIMATE')
    m.decimate_type='COLLAPSE';m.ratio=target/original;m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=m.name)
    actual=count(o)
    f=out/f'lod-{target}.glb'
    bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True)
    report.append(dict(target=target,original=original,result=actual,color_before=before,
        color_after=[(c.name,c.domain,c.data_type) for c in o.data.color_attributes]))
(out/'blender-report.json').write_text(json.dumps(report,indent=2))
