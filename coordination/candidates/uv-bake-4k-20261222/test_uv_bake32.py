import gc, unittest, weakref
import numpy as np
from uv_bake32 import raster_uv,bake,Frame
V=np.array([[-.5,-.5,2],[-.5,.5,2],[.5,.5,2],[.5,-.5,2]],float)
F=np.array([[0,1,2],[0,2,3]],int); UV=np.array([[0,0],[0,1],[1,1],[1,0]],float)
R=np.eye(3);T=np.zeros(3);K=np.array([16,16,16,16],float)
def frame(color=100,depth=2,trusted=True):
    rgb=np.full((32,32,3),color,np.uint8);d=np.full((32,32),depth,np.float32)
    return Frame(rgb,d,R,T,K,trusted)
def atlas(v=V,f=F,uv=UV):return raster_uv(v,f,uv,8)
class BakeTest(unittest.TestCase):
    def test_visible_and_compact(self):
        out,mask,r=bake(atlas(),[lambda:frame()]);self.assertEqual(out.shape,(8,8,4));self.assertTrue(mask.all());self.assertTrue((out[:,:,:3]==100).all());self.assertEqual(r['covered_texels'],64)
    def test_occluder(self):
        out,m,r=bake(atlas(),[lambda:frame(depth=1)]);self.assertFalse(m.any());self.assertTrue((out==0).all());self.assertEqual(r['views'][0]['depth_reject'],64)
    def test_behind(self):
        v=V.copy();v[:,2]=-2;_,m,r=bake(atlas(v),[lambda:frame()]);self.assertFalse(m.any());self.assertEqual(r['views'][0]['front_reject'],64)
    def test_backface(self):
        _,m,r=bake(atlas(V,F[:,::-1]),[lambda:frame()]);self.assertFalse(m.any());self.assertEqual(r['views'][0]['front_reject'],64)
    def test_depth_holes(self):
        def hole():
            fr=frame();fr.depth[:,:16]=np.nan;return fr
        out,m,_=bake(atlas(),[hole]);self.assertTrue(0<m.sum()<64);self.assertTrue((out[~m]==0).all());self.assertTrue((out[m,3]==255).all())
    def test_uv_overlap(self):
        v=np.concatenate((V,V+[0,0,1]));f=np.concatenate((F,F+4));u=np.concatenate((UV,UV));a=atlas(v,f,u);self.assertTrue(a.overlap.all());self.assertFalse(a.valid.any());_,m,_=bake(a,[lambda:frame()]);self.assertFalse(m.any())
    def test_color_drift_keeps_trusted(self):
        out,m,r=bake(atlas(),[lambda:frame(100),lambda:frame(220,2,False)]);self.assertTrue(m.all());self.assertTrue((out[:,:,:3]==100).all());self.assertEqual(r['views'][1]['color_reject'],64)
    def test_geometry_drift_reject(self):
        out,m,r=bake(atlas(),[lambda:frame(100),lambda:frame(101,2.4,False)]);self.assertTrue(m.all());self.assertTrue((out[:,:,:3]==100).all());self.assertEqual(r['views'][1]['depth_reject'],64)
    def test_enhanced_cannot_fill(self):
        out,m,r=bake(atlas(),[lambda:frame(100,2,False)]);self.assertFalse(m.any());self.assertTrue((out==0).all());self.assertEqual(r['views'][0]['enhanced_without_reference'],64)
    def test_nearby_enhanced_accepted(self):
        out,m,r=bake(atlas(),[lambda:frame(100),lambda:frame(112,2,False)]);self.assertTrue(m.all());self.assertEqual(r['views'][1]['accepted'],64);self.assertTrue(np.all((out[:,:,:3]>100)&(out[:,:,:3]<112)))
    def test_real_4k_sampling_lazy_release(self):
        refs=[]
        def source():
            gc.collect();self.assertTrue(all(w() is None for w in refs))
            rgb=np.zeros((2160,3840,3),np.uint8);rgb[:,:,0]=17;rgb[:,3000:,0]=200;depth=np.full((2160,3840),2,np.float32)
            refs.extend((weakref.ref(rgb),weakref.ref(depth)))
            return Frame(rgb,depth,R,T,np.array([2000,2000,3200,1600],float),True)
        out,m,r=bake(raster_uv(V,F,UV,512),[source,source]);self.assertEqual(out.shape,(512,512,4));self.assertTrue(m.all());self.assertEqual(set(np.unique(out[:,:,0])),{17,200});self.assertEqual(r['peak_source_bytes'],3840*2160*7);self.assertGreater(r['views'][0]['max_sample_xy'][0],3000);self.assertGreater(r['views'][0]['max_sample_xy'][1],1700)
if __name__=='__main__':unittest.main()
