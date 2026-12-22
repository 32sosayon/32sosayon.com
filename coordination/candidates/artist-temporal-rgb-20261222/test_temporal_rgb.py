import unittest
import numpy as np
from temporal_rgb import temporal_rgb

class TemporalTests(unittest.TestCase):
    def setUp(self):
        self.h=24; self.w=32
        self.y,self.x=np.indices((self.h,self.w),dtype=np.float32)
        self.z=np.full((self.h,self.w),5,np.float32)
        self.v=np.ones_like(self.z,dtype=bool)
        self.base=np.repeat((80+self.x.astype(np.uint8))[...,None],3,axis=2)
    def neighbor(self,rgb,z=None,x=None,y=None,v=None):
        return (rgb,self.z if z is None else z,self.x if x is None else x,self.y if y is None else y,self.z,self.v if v is None else v)
    def test_motion_noise(self):
        cur=self.base.copy();cur[4:20,4:28]+=8
        a=np.roll(self.base,2,axis=1); b=np.roll(self.base,-1,axis=1)
        out,s=temporal_rgb(cur,[self.neighbor(a,x=self.x+2),self.neighbor(b,x=self.x-1)])
        err=lambda val:np.abs(val.astype(float)-self.base).mean()
        self.assertLess(err(out),err(cur)*.65); print('MAE',err(cur),err(out))
        self.assertGreater(s['admitted'],0)
    def test_occluded_subpixel(self):
        z=self.z.copy();z[:,12]=3
        rgb=self.base.copy()+8
        out,s=temporal_rgb(self.base,[self.neighbor(rgb,z=z,x=self.x+.5)])
        np.testing.assert_array_equal(out[:,11:13],self.base[:,11:13])
        self.assertGreater(s['depth_reject'],0)
    def test_colors_and_visibility(self):
        vis=self.v.copy();vis[:,0:4]=False
        rgb=self.base.copy();rgb[:,4:8]+=35;rgb[:,0:4]+=8
        out,s=temporal_rgb(self.base,[self.neighbor(rgb,v=vis)])
        np.testing.assert_array_equal(out,self.base)
        self.assertGreater(s['color_reject'],0)
    def test_stable_and_limits(self):
        out,s=temporal_rgb(self.base,[self.neighbor(self.base)])
        np.testing.assert_array_equal(out,self.base)
        with self.assertRaises(ValueError):temporal_rgb(self.base,[self.neighbor(self.base)]*3)
        with self.assertRaises(ValueError):temporal_rgb(self.base,[],block=1.1)
if __name__=='__main__':unittest.main()
