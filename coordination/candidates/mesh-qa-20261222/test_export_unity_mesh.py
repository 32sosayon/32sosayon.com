import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
from export_unity_mesh import build_payload, export_unity_mesh
from triangulate_grid import triangulate_grid


def sample():
    xyz=np.array([[[0.,0.,1.],[.05,0.,1.]],[[0.,.05,1.],[.05,.05,1.]]])
    rgb=np.arange(12,dtype=np.uint8).reshape(xyz.shape)
    return triangulate_grid(xyz,np.ones((2,2),bool),rgb)


class ExportTests(unittest.TestCase):
    def test_integrated_contract(self):
        r=sample(); o=build_payload(r)
        self.assertEqual(list(o),["vertices","triangles","original_index","colors"])
        self.assertEqual(len(o["triangles"]),6)
        self.assertEqual(o["original_index"],r["original_index"].tolist())
        self.assertEqual(o["colors"][0],{"r":0,"g":1,"b":2,"a":255})
        np.testing.assert_array_equal(np.array([list(p.values()) for p in o["vertices"]],dtype=np.float32),r["vertices"].astype(np.float32))
    def test_no_rgb(self):
        r=sample(); r["rgb"]=None
        self.assertNotIn("colors",build_payload(r))
    def test_nan(self):
        r=sample(); r["vertices"][0,0]=np.nan
        with self.assertRaises(ValueError): build_payload(r)
    def test_precision_loss(self):
        r=sample();r["vertices"][:,0]+=100000
        with self.assertRaisesRegex(ValueError,"precisión"): build_payload(r)
    def test_degenerate_after_conversion(self):
        r={"vertices":np.array([[100000.0,0.,0.],[100000.001,0.,0.],[100000.0,1.,0.]]),
           "triangles":np.array([[0,1,2]]),"original_index":np.arange(3)}
        with self.assertRaisesRegex(ValueError,"degenerado"): build_payload(r,precision_tol=.01)
    def test_large_index(self):
        n=65537
        xyz=np.zeros((n,3),np.float32)
        xyz[65535,0]=1.;xyz[65536,1]=1.
        r={"vertices":xyz,"triangles":np.array([[0,65535,65536]]),"original_index":np.arange(n)}
        p=build_payload(r)
        self.assertEqual(len(p["vertices"]),n)
        self.assertEqual(p["triangles"],[0,65535,65536])
    def test_rgb_invalid(self):
        r=sample();r["rgb"]=r["rgb"].astype(float)
        with self.assertRaises(ValueError): build_payload(r)
    def test_bad_mapping(self):
        r=sample();r["original_index"][1]=r["original_index"][0]
        with self.assertRaises(ValueError): build_payload(r)
        r=sample();r["original_index"][0]=2**31
        with self.assertRaises(ValueError): build_payload(r)
    def test_triangle_range(self):
        r=sample();r["triangles"][0,0]=999
        with self.assertRaises(ValueError): build_payload(r)
    def test_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/"new.json";export_unity_mesh(sample(),dest)
            old=dest.read_bytes()
            self.assertEqual(json.loads(old),build_payload(sample()))
            with self.assertRaises(FileExistsError):export_unity_mesh(sample(),dest)
            self.assertEqual(dest.read_bytes(),old)


if __name__=="__main__": unittest.main()
