"""Export only mirror, apply visible bevel and weighted normals; does not render."""
import bpy,sys,json
from pathlib import Path
p=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.object.select_all(action='DESELECT')
rr=[]
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o.name[:3] in ('01 ','02 ','03 ','04 ','05 ','06 ','07 '):
  o.select_set(True);rr.append(o.name)
if len(rr)!=7:raise ValueError('seven authored mirror parts expected')
bpy.ops.export_scene.gltf(filepath=str(p/'espejo-bisel.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_animations=False)
