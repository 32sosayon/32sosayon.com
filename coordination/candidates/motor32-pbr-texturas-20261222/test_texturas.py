import tempfile,unittest
from pathlib import Path
import numpy as np
from PIL import Image
from texturas import FAMILIES,make,periodic,rgb_srgb,save
class Tests(unittest.TestCase):
 def test_sizes_determinism_and_seed(self):
  for name in FAMILIES:
   a=make(name,256);b=make(name,256)
   self.assertEqual(a['basecolor'].shape,(256,256,3));self.assertEqual(a['metallic-smoothness'].shape,(256,256,4))
   self.assertTrue(all(np.array_equal(a[k],b[k]) for k in a))
   self.assertFalse(np.array_equal(a['basecolor'],make(name,256,3208)['basecolor']))
  self.assertEqual(make('calle27-humeda',512)['normal'].shape,(512,512,3))
 def test_periodic_boundary_continuity(self):
  for name in FAMILIES:
   m=make(name,256)
   for channel in ('basecolor','roughness','normal','metallic'):
    v=m[channel].astype(float)
    for axis in (0,1):
     d=np.abs(v-np.roll(v,1,axis=axis))
     boundary=np.take(d,0,axis=axis)
     self.assertLessEqual(boundary.mean(),1.8*d.mean()+1.2,(name,channel,axis))
 def test_normals_quantized_unit_and_up(self):
  for name in FAMILIES:
   nm=make(name,256)['normal']/127.5-1
   self.assertGreater(nm[:,:,2].min(),0)
   self.assertLess(np.max(np.abs(np.linalg.norm(nm,axis=-1)-1)),.008)
 def test_packing(self):
  for name in FAMILIES:
   m=make(name,256);p=m['metallic-smoothness']
   np.testing.assert_array_equal(p[:,:,0],m['metallic'])
   np.testing.assert_array_equal(p[:,:,3],255-m['roughness'])
   self.assertFalse(p[:,:,1:3].any())
 def test_physical_channels_no_baked_lighting(self):
  a=make('asfalto-nocturno',256)['basecolor'];np.testing.assert_array_equal(a[:,:,0],a[:,:,1]);np.testing.assert_array_equal(a[:,:,1],a[:,:,2])
  self.assertFalse(make('calle27-humeda',256)['metallic'].any());self.assertGreater(make('concreto-metal',256)['metallic'].max(),200)
  self.assertAlmostEqual(rgb_srgb(.18),.461356,places=5)
 def test_written_pngs(self):
  with tempfile.TemporaryDirectory() as d:
   p=save(d,256,3207)
   self.assertEqual(len(list(Path(p).glob('*.png'))),15)
   with Image.open(p/'concreto-metal-metallic-smoothness.png') as i:self.assertEqual((i.mode,i.size),('RGBA',(256,256)))
