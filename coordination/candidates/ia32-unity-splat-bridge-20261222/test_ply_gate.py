import unittest,struct
from ply_gate import fixture,check_ply
class TestGate(unittest.TestCase):
 def setUp(self):self.data=fixture(128)
 def test_synthetic(self):
  r=check_ply(self.data);self.assertEqual(r["vertices"],128);self.assertEqual(r["triangles"],0);self.assertEqual(r["sh_degree"],0)
 def test_truncation(self):
  with self.assertRaises(ValueError):check_ply(self.data[:-1])
 def test_extra_bytes(self):
  with self.assertRaises(ValueError):check_ply(self.data+b"x")
 def test_face(self):
  with self.assertRaises(ValueError):check_ply(self.data.replace(b"end_header\n",b"element face 1\nend_header\n",1))
 def test_duplicate(self):
  with self.assertRaises(ValueError):check_ply(self.data.replace(b"property float y\n",b"property float x\n",1))
 def test_missing(self):
  with self.assertRaises(ValueError):check_ply(self.data.replace(b"property float opacity",b"property float nx",1))
 def test_nans(self):
  a=bytearray(self.data); k=a.index(b"end_header\n")+11;struct.pack_into("<f",a,k,float("nan"))
  with self.assertRaises(ValueError):check_ply(a)
 def test_scale(self):
  a=bytearray(self.data);k=a.index(b"end_header\n")+11;struct.pack_into("<f",a,k+10*4,51)
  with self.assertRaises(ValueError): check_ply(a)
 def test_quaternion(self):
  a=bytearray(self.data);k=a.index(b"end_header\n")+11;struct.pack_into("<f",a,k+13*4,0)
  with self.assertRaises(ValueError):check_ply(a)
 def test_wrong_count(self):
  with self.assertRaises(ValueError):check_ply(self.data.replace(b"element vertex 128\n",b"element vertex 999999999\n"))
 def test_wrong_encoding(self):
  with self.assertRaises(ValueError):check_ply(self.data.replace(b"binary_little_endian",b"binary_big_endian"))
 def test_determinism(self):self.assertEqual(fixture(128),self.data)
if __name__=="__main__":unittest.main()
