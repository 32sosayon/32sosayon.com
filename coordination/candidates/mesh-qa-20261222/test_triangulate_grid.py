import unittest
import numpy as np
from triangulate_grid import triangulate_grid


def plane():
    y,x = np.meshgrid(np.arange(5)*.05,np.arange(5)*.05,indexing="ij")
    return np.stack((x,y,np.ones_like(x)),axis=-1), np.ones((5,5),bool)


class GridTests(unittest.TestCase):
    def check(self,p,m,n,**kw):
        r=triangulate_grid(p,m,**kw)
        t=r['triangles']; ids=r['original_index']
        self.assertEqual(t.shape,(n,3))
        self.assertTrue(np.isfinite(r['vertices']).all())
        self.assertTrue(m.ravel()[ids].all())
        np.testing.assert_array_equal(r['vertices'],p.reshape(-1,3)[ids])
        self.assertEqual(len(ids),len(np.unique(t)))
        return r
    def test_plane(self):
        p,m=plane()
        self.check(p,m,32)
    def test_step(self):
        p,m=plane()
        p[:,3:,2]+=.4
        r=self.check(p,m,24)
        for tri in r['triangles']:
            self.assertEqual(np.unique(r['vertices'][tri,2]).size,1)
    def test_hole(self):
        p,m=plane()
        m[2,2]=False
        self.check(p,m,28)
    def test_nan(self):
        p,m=plane()
        p[2,2,1]=np.nan
        self.check(p,m,28)
    def test_depth(self):
        p,m=plane(); dep=p[...,2].copy(); dep[:,3:]+=.3
        self.check(p,m,24,depth=dep)
    def test_winding(self):
        p,m=plane()
        a=self.check(p,m,32); b=self.check(p,m,32,flip_winding=True)
        np.testing.assert_array_equal(a['triangles'][:,[0,2,1]],b['triangles'])
        pts=a['vertices'][a['triangles']]
        self.assertTrue((np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])[:,2]>0).all())
    def test_rgb(self):
        p,m=plane(); m[2,2]=False
        rgb=np.arange(75,dtype=np.uint8).reshape(p.shape)
        r=self.check(p,m,28,rgb=rgb)
        np.testing.assert_array_equal(r['rgb'],rgb.reshape(-1,3)[r['original_index']])
    def test_degenerate(self):
        p,m=plane()
        p[:,:,1]=0
        self.check(p,m,0)
    def test_long_edge(self):
        p,m=plane()
        self.check(p,m,0,max_edge=.049)
    def test_short_diagonal(self):
        p=np.array([[[0,0,1],[.05,0,1]],[[.01,.03,1],[.07,.05,1]]])
        m=np.ones((2,2),bool)
        r=self.check(p,m,2)
        ids=r['original_index'][r['triangles']]
        np.testing.assert_array_equal(ids,[[0,1,2],[1,3,2]])
    def test_empty(self):
        p,m=plane()
        self.check(p,m&False,0)
        self.check(p[:1],m[:1],0)
    def test_infinite_depth_and_rgb(self):
        p,m=plane(); d=p[...,2].copy(); d[2,2]=np.inf
        self.check(p,m,28,depth=d)
        rgb=np.zeros_like(p); rgb[2,2,0]=np.nan
        self.check(p,m,28,rgb=rgb)
    def test_input_contract(self):
        p,m=plane()
        with self.assertRaises(ValueError): triangulate_grid(p,m.astype(int))
        with self.assertRaises(ValueError): triangulate_grid(p,m,max_edge=np.nan)
        with self.assertRaises(ValueError): triangulate_grid(p,m,depth=p)
        with self.assertRaises(ValueError): triangulate_grid(p,m,rgb=p[:1])
    def test_preserve_inputs(self):
        p,m=plane(); rgb=np.arange(75).reshape(p.shape)
        pc,mc,rc=p.copy(),m.copy(),rgb.copy()
        self.check(p,m,32,rgb=rgb)
        for got,want in [(p,pc),(m,mc),(rgb,rc)]: np.testing.assert_array_equal(got,want)

if __name__=='__main__':
    unittest.main()
