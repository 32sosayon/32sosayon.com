"""Blender actual RGB + pinhole metric camera depth/world-space ray hits (offline)."""
import bpy,sys,json,math,hashlib
from pathlib import Path
import numpy as np
from mathutils import Vector

out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True)
scene=bpy.context.scene
W,H=320,180
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=2
scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED';scene.render.threads=1
scene.render.resolution_x=W;scene.render.resolution_y=H;scene.render.resolution_percentage=100
scene.render.pixel_aspect_x=1;scene.render.pixel_aspect_y=1
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
scene.render.film_transparent=False;scene.render.use_border=False
cam=scene.camera
assert cam and cam.data.type=='PERSP' and not scene.use_nodes
cam.data.dof.use_dof=False
reference=cam.matrix_world.copy()
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def png_mask(path,pixels):
    im=bpy.data.images.new(path.stem,width=W,height=H,alpha=False,float_buffer=False)
    a=(pixels[::-1]/255).astype(np.float32)
    pix=np.ones((H,W,4),np.float32);pix[:,:,:3]=a[:,:,None]
    im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(pix.ravel())
    im.filepath_raw=str(path);im.file_format='PNG';im.save()
    bpy.data.images.remove(im)
def export(name):
    bpy.context.view_layer.update()
    frame=cam.data.view_frame(scene=scene)
    x=[v.x/-v.z for v in frame];y=[v.y/-v.z for v in frame]
    l,r=min(x),max(x);bottom,top=min(y),max(y)
    fx=W/(r-l);fy=H/(top-bottom);cx=-l*fx;cy=top*fy
    T=np.array(cam.matrix_world,dtype=np.float64)
    CV=np.diag([1.,-1.,-1.,1.])
    world_to_cv=CV@np.linalg.inv(T);cv_to_world=T@CV
    org=cam.matrix_world.translation.copy();rot=cam.matrix_world.to_quaternion()
    z=np.zeros((H,W),np.float32);distance=z.copy()
    world=np.full((H,W,3),np.nan,np.float32)
    mask=np.zeros((H,W),np.uint8);asset_mask=mask.copy()
    dg=bpy.context.evaluated_depsgraph_get()
    for row in range(H):
      for col in range(W):
        x_cv=(col+.5-cx)/fx;y_cv=(row+.5-cy)/fy
        ray=rot@Vector((x_cv,-y_cv,-1));ray.normalize()
        invcos=math.sqrt(1+x_cv*x_cv+y_cv*y_cv)
        near=cam.data.clip_start*invcos;far=cam.data.clip_end*invcos
        hit,loc,normal,face,obj,_=scene.ray_cast(dg,org+near*ray,ray,distance=far-near)
        if not hit:continue
        point=np.asarray(loc,dtype=np.float64);zz=(world_to_cv[:3,:3]@point+world_to_cv[:3,3])[2]
        if not cam.data.clip_start-1e-6<=zz<=cam.data.clip_end+1e-6:continue
        z[row,col]=zz;distance[row,col]=(loc-org).length;world[row,col]=point;mask[row,col]=255
        if obj and obj.name[:3] in ('01 ','02 ','03 ','04 ','05 ','06 ','07 '):asset_mask[row,col]=255
    scene.render.filepath=str(out/(name+'-rgb.png'));bpy.ops.render.render(write_still=True)
    np.savez_compressed(out/(name+'-metric.npz'),depth_z_camera=z,depth_ray=distance,world_position=world,valid_mask=mask,mirror_mask=asset_mask)
    png_mask(out/(name+'-mask.png'),mask)
    png_mask(out/(name+'-mirror-mask.png'),asset_mask)
    files={suffix:sha(out/(name+'-'+suffix)) for suffix in ('rgb.png','metric.npz','mask.png','mirror-mask.png')}
    return {'id':name,'image_size':[W,H],'intrinsics_cv':[[fx,0,cx],[0,fy,cy],[0,0,1]],'world_to_cv':world_to_cv.tolist(),'cv_to_world':cv_to_world.tolist(),
            'clip_camera_z':[cam.data.clip_start,cam.data.clip_end],'geometry_pixels':int(np.count_nonzero(mask)),'mirror_pixels':int(np.count_nonzero(asset_mask)),
            'files_sha256':files}
records=[export('view-a')]
cam.matrix_world=reference.copy()
cam.location+=Vector((.64,.12,.11))
cam.rotation_euler=(Vector((.04,.42,.91))-cam.location).to_track_quat('-Z','Y').to_euler()
records.append(export('view-b'))
metadata={
 'source':'espejo-calle-nocturna.blend (geometry and lighting unchanged; camera B is a new baseline)',
 'world_units':'Blender scene units treated as meters; original authored scene, not calibrated real-world scan',
 'camera':'Pinhole perspective, no lens distortion or depth of field. CV camera +X right +Y down +Z forward.',
 'pixels':'Top-left origin, pixel center (column+0.5,row+0.5). Clip planes use camera-Z.',
 'depth_z_camera':'positive +Z axial depth in CV camera units. Zero sky/invalid.',
 'depth_ray':'Euclidean range from camera center to nearest hit. Zero sky/invalid.',
 'world_position':'XYZ world-space mesh intersection from evaluated Blender geometry/raycast. NaN at invalid pixels.',
 'masks':'8-bit 0/255. Valid = any mesh hit, invalid = sky. Mirror mask = near mirror asset subset.',
 'rgb':'Actual Cycles CPU two-sample preview with AgX; the PNG contains display light/reflections, not material albedo; rays use exact pinhole pixel centers, while RGB has per-pixel sampling.',
 'render_samples':2,'views':records}
(out/'calibration.json').write_text(json.dumps(metadata,indent=2)+'\n')
