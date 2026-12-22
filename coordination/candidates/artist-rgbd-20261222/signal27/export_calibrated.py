import bpy, json, math, struct, zlib, time, hashlib
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
root=Path.cwd();out=root/'signal27-calibrated-cloud-local';src=root/'signal27-street-local/signal27-calle-noche.blend'
bpy.ops.wm.open_mainfile(filepath=str(src))
s=bpy.context.scene;s.render.threads_mode='FIXED';s.render.threads=1
cam=s.camera;assert cam and cam.data.type=='PERSP'
W,H=640,360;assert s.render.resolution_x==W and s.render.resolution_y==H and s.render.resolution_percentage==100
rgb=(out/'render.rgb').read_bytes();assert len(rgb)==W*H*3
fr=cam.data.view_frame(scene=s);z=fr[0].z;assert z<0 and all(abs(v.z-z)<1e-6 for v in fr)
xmin,xmax=min(v.x for v in fr),max(v.x for v in fr);ymin,ymax=min(v.y for v in fr),max(v.y for v in fr)
fx=-z*W/(xmax-xmin);fy=-z*H/(ymax-ymin);cx=-xmin*W/(xmax-xmin);cy=ymax*H/(ymax-ymin)
m=cam.matrix_world.copy();origin=m.translation.copy();rotation=m.to_quaternion()
dg=bpy.context.evaluated_depsgraph_get()
cal={'scene_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'color_sha256':hashlib.sha256((root/'signal27-street-local/signal27-calle-noche.png').read_bytes()).hexdigest(),'units':'Blender world meters. Z up. X/Y source scene axes.','camera_local_convention':'X right, Y up, -Z forward; pixel x right, y down; centers at x+.5,y+.5','image_size':[W,H],'intrinsics_px':{'fx':fx,'fy':fy,'cx':cx,'cy':cy},'camera_to_world_4x4':[[float(v) for v in row] for row in m],'near_far':[cam.data.clip_start,cam.data.clip_end],'data':'Exact ray-surface intersections of authored geometry, sampled using existing real Cycles render pixels as observed RGB (not albedo). Not LiDAR or monocular estimate; sky and occluded geometry have no point.'}
(out/'camera-calibration.json').write_text(json.dumps(cal,indent=2))
t0=time.perf_counter()
rows=[];tested=0;miss=0;max_reproj=0.;checks=0
for y in range(H):
 for x in range(W):
  tested+=1
  local=Vector((xmin+(x+.5)/W*(xmax-xmin),ymax-(y+.5)/H*(ymax-ymin),z))
  direction=(rotation@local).normalized()
  hit,pos,normal,index,obj,matrix=s.ray_cast(dg,origin,direction,distance=cam.data.clip_end)
  if not hit:miss+=1;continue
  depth=-(m.inverted()@pos).z
  if depth<cam.data.clip_start:miss+=1;continue
  assert all(math.isfinite(v) for v in pos)
  i=(y*W+x)*3;r,g,b=rgb[i:i+3]
  rows.append((x,y,float(pos.x),float(pos.y),float(pos.z),r,g,b))
  if len(rows)%1024==1:
   uv=world_to_camera_view(s,cam,pos)
   err=math.hypot(uv.x*W-(x+.5),(1-uv.y)*H-(y+.5))
   max_reproj=max(max_reproj,err);checks+=1
assert len(rows)>500 and max_reproj<.02,(len(rows),max_reproj)
ray_seconds=time.perf_counter()-t0
# Same exact rays for nested low-resolution sampling: pixels 0,2,... not separate low res render.
def output_cloud(label,selected,sample_stride):
 start=time.perf_counter();ps=[p[2:5] for p in selected];lo=[min(p[k] for p in ps) for k in range(3)];hi=[max(p[k] for p in ps) for k in range(3)];steps=[(hi[k]-lo[k])/65535 for k in range(3)]
 ply=out/f'{label}.ply';header=('ply\nformat binary_little_endian 1.0\ncomment exact authored scene ray intersections, render RGB observed not albedo\nelement vertex '+str(len(selected))+'\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n').encode('ascii')
 qbuf=bytearray();maxerror=0.;sumerr=0.
 with ply.open('wb') as f:
  f.write(header)
  for x,y,a,b,c,r,g,bl in selected:
   f.write(struct.pack('<fffBBB',a,b,c,r,g,bl))
   p=(a,b,c);q=[round((p[k]-lo[k])/steps[k]) if steps[k]>0 else 0 for k in range(3)]
   assert all(0<=v<=65535 for v in q)
   qbuf.extend(struct.pack('<HHHBBB',*q,r,g,bl))
   err=math.sqrt(sum((p[k]-(lo[k]+q[k]*steps[k]))**2 for k in range(3)))
   maxerror=max(maxerror,err);sumerr+=err*err
 bound=math.sqrt(sum((i/2)**2 for i in steps));assert maxerror<=bound+1e-8
 payload=zlib.compress(bytes(qbuf),level=6);assert zlib.decompress(payload)==qbuf
 path=out/f'{label}.q16z';path.write_bytes(payload)
 meta={'version':'M32-Q16-RGB-zlib-v1','records':'little-endian uint16 x,y,z then uint8 r,g,b; header external JSON; no point order/visibility semantics beyond row-major hits','count':len(selected),'min_xyz':lo,'step_xyz':steps,'max_error_m':maxerror,'rms_error_m':math.sqrt(sumerr/len(selected)),'analytic_half_cell_bound_m':bound,'bin_bytes':len(payload),'raw_quant_bytes':len(qbuf),'ply_bytes':ply.stat().st_size,'sha256':hashlib.sha256(payload).hexdigest(),'compression_ratio_vs_ply':ply.stat().st_size/len(payload),'sample_stride':sample_stride,'write_seconds':time.perf_counter()-start}
 (out/f'{label}.json').write_text(json.dumps(meta,indent=2));return meta
low=[r for r in rows if r[0]%2==0 and r[1]%2==0]
a=output_cloud('low-320x180',low,2);b=output_cloud('med-640x360',rows,1)
N4=3840*2160;factor=N4/(W*H)
report={'raycast_seconds_640x360':ray_seconds,'rays':tested,'hits':len(rows),'misses':miss,'reprojection_checked_points':checks,'max_reprojection_error_px':max_reproj,'low':a,'medium':b,'4k_target_estimate_not_executed':{'rays':N4,'sample_scale':factor,'full_coverage_raw_ply_vertices_bytes':15*N4,'full_coverage_quantized_raw_bytes':9*N4,'same_hit_fraction_assumption_points':round(len(rows)*factor),'same_compression_assumption_q16z_bytes':round(b['bin_bytes']*factor),'same_rate_ray_seconds':ray_seconds*factor,'recommendation':'Process independent calibrated 256x256 tiles; 4K actual shading requires new render and is not included.'}}
(out/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
