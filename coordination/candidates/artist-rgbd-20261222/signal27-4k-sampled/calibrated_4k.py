import bpy, math, struct, json, time, zlib, hashlib
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
root=Path.cwd();out=root/'signal27-framing-4k-local';source=root/'signal27-framing-local/signal27-portrait-composition.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
s=bpy.context.scene;s.render.threads_mode='FIXED';s.render.threads=1
cam=s.camera;assert cam.data.type=='PERSP'
# Portrait scene is intentionally letterboxed: the 640x360 proof placed a 140x249 view at (250,56).
# Scale canvas and ROI 6x, do not claim 4K visual textures.
W,H=3840,2160;left,top,rw,rh=1500,336,840,1494
stride=4;sourceW,sourceH=640,360
rgb=(out/'source-640.rgb').read_bytes();assert len(rgb)==sourceW*sourceH*3
fr=cam.data.view_frame(scene=s);z=fr[0].z;assert z<0 and all(abs(v.z-z)<1e-6 for v in fr)
xl,xh=min(v.x for v in fr),max(v.x for v in fr);yl,yh=min(v.y for v in fr),max(v.y for v in fr)
m=cam.matrix_world.copy();inv=m.inverted();o=m.translation.copy();rot=m.to_quaternion();dg=bpy.context.evaluated_depsgraph_get()
fx=-z*rw/(xh-xl);fy=-z*rh/(yh-yl);cx=left-xl*rw/(xh-xl);cy=top+yh*rh/(yh-yl)
def ray(u,v):return (rot@Vector((xl+(u-left)/rw*(xh-xl),yh-(v-top)/rh*(yh-yl),z))).normalized()
def uv(pos):
 local=inv@pos
 return fx*local.x/(-local.z)+cx,cy-fy*local.y/(-local.z)
def color(u,v):
 # Direct nearest-sample observed RGB from existing 640x360 composite; no new texture resolution.
 xi=min(sourceW-1,max(0,int(u/6)));yi=min(sourceH-1,max(0,int(v/6)));i=(yi*sourceW+xi)*3;return rgb[i:i+3]
start=time.perf_counter();points=[];rays=miss=checks=0;maxerr=0
for y in range(top,top+rh,stride):
 for x in range(left,left+rw,stride):
  rays+=1;u,v=x+.5,y+.5
  hit,p,n,i,obj,mat=s.ray_cast(dg,o,ray(u,v),distance=cam.data.clip_end)
  if not hit or -(inv@p).z<cam.data.clip_start:miss+=1;continue
  assert all(math.isfinite(a) for a in p)
  points.append((x,y,float(p.x),float(p.y),float(p.z),*color(u,v)))
  if len(points)%256==1:
   xx,yy=uv(p);ref=world_to_camera_view(s,cam,p)
   err=max(math.hypot(xx-u,yy-v),math.hypot(left+ref.x*rw-u,top+(1-ref.y)*rh-v))
   maxerr=max(maxerr,err);checks+=1
assert rays<=100000 and len(points)>100 and maxerr<.02,(rays,len(points),maxerr)
secs=time.perf_counter()-start
# Include actual canvas pixel coordinates in compressed records for exact audit.
lo=[min(p[k] for p in points) for k in range(2,5)];hi=[max(p[k] for p in points) for k in range(2,5)];step=[(b-a)/65535 for a,b in zip(lo,hi)]
raw=bytearray();errmax=0;errsq=0;pixelmax=0;pixel_sq=0
for x,y,a,b,c,r,g,b1 in points:
 p=(a,b,c);q=[round((p[k]-lo[k])/step[k]) if step[k]>0 else 0 for k in range(3)];assert all(0<=v<=65535 for v in q)
 decoded=[lo[k]+q[k]*step[k] for k in range(3)];e=math.sqrt(sum((p[k]-decoded[k])**2 for k in range(3)));errmax=max(errmax,e);errsq+=e*e
 u,v=uv(Vector(decoded));ep=math.hypot(u-(x+.5),v-(y+.5));pixelmax=max(pixelmax,ep);pixel_sq+=ep*ep
 raw.extend(struct.pack('<HHHHHBBB',x,y,*q,r,g,b1))
packed=zlib.compress(raw,6);assert zlib.decompress(packed)==raw
output=out/'portrait-sampled-4k.q16z';output.write_bytes(packed)
cal={'scene_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'source_render_sha256':hashlib.sha256((root/'signal27-framing-local/portrait-letterbox-640x360.png').read_bytes()).hexdigest(),'viewport_px':[W,H],'portrait_roi':[left,top,rw,rh],'source_rgb_resolution':[sourceW,sourceH],'rgb_sampling':'nearest neighbor from previous 640x360 actual rendered composite; NOT 4K visual quality','orig_camera_local':'x right y up -z forward','pixel_center_offset':.5,'intrinsics_px_full_canvas':{'fx':fx,'fy':fy,'cx':cx,'cy':cy},'camera_to_world_4x4':[[float(v) for v in row] for row in m],'ray_stride_px':stride,'exact_raycast_scene_only':True,'world_units':'meters; perspective reprojection against modeled geometry, not real-world measurement'}
(out/'camera-calibration-4k.json').write_text(json.dumps(cal,indent=2))
report={'rays':rays,'points':len(points),'misses':miss,'ray_seconds':secs,'reprojection_pre_quant_checks':checks,'max_error_before_quant_px':maxerr,'quant_xyz_origin':lo,'quant_xyz_step':step,'quant_error_max_m':errmax,'quant_error_rms_m':math.sqrt(errsq/len(points)),'quant_projected_error_max_px':pixelmax,'quant_projected_error_rms_px':math.sqrt(pixel_sq/len(points)),'record_layout':'uint16 x-pixel, y-pixel, qx,qy,qz; uint8 r,g,b; little endian, zlib stream external calibration JSON','uncompressed_bytes':len(raw),'compressed_bytes':len(packed),'compression_ratio':len(raw)/len(packed),'sha256':hashlib.sha256(packed).hexdigest(),'scope':'Actual 4K-coordinate geometric sampling limited to <=100k rays. Original artwork not copied; 640 RGB upsampled; 4K visual fidelity still pending; no hidden surfaces inferred.'}
(out/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
