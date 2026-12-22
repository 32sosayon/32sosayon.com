import ast,json,os,struct,tempfile,unittest
from pathlib import Path
from controller import *
class Tests(unittest.TestCase):
    def glb(self,d):
        b=json.dumps(d).encode();b+=b' '*(-len(b)%4);binchunk=b'\0'*4
        return struct.pack('<4sII','glTF'.encode(),2,28+len(b)+len(binchunk))+struct.pack('<I4s',len(b),b'JSON')+b+struct.pack('<I4s',len(binchunk),b'BIN\0')+binchunk
    def test_version_exact(self):
        self.assertEqual(version_check(PINS),[])
        self.assertEqual(version_check({**PINS,'torch':'2.7.1+cpu'}),[])
        self.assertEqual(len(version_check({**PINS,'transformers':'5.0.0'})),1)
    def test_no_tokens(self):
        e=clean_env(); self.assertNotIn('HF_TOKEN',e);self.assertNotIn('OPENAI_API_KEY',e);self.assertEqual(e['CUDA_VISIBLE_DEVICES'],'')
    def test_glb_checks(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'a.glb';p.write_bytes(self.glb({'asset':{'version':'2.0'},'meshes':[{}],'buffers':[{'byteLength':4}]}))
            self.assertTrue(validate_glb(p)['structural_gate_passed'])
            good=p.read_bytes();p.write_bytes(good[:-1])
            with self.assertRaises(ValueError):validate_glb(p)
            p.write_bytes(self.glb({'meshes':[{}],'buffers':[{'uri':'https://example.org'}]}))
            with self.assertRaises(ValueError):validate_glb(p)
    def test_missing_assets(self):
        with tempfile.TemporaryDirectory() as td:
            t=Path(td);r=preflight(t,t/'no-source',t/'no-weights')
            self.assertFalse(r['ready']);self.assertIn('missing reviewed checkpoint',r['problems']);self.assertFalse((t/'attempt').exists())
    def test_ast(self):ast.parse(Path('infer_cpu.py').read_text())
    def test_pins(self):self.assertEqual(len(WEIGHT),64);self.assertEqual(len(SOURCE),40);self.assertEqual(CFG['cond_image_size'],512)
if __name__=='__main__':unittest.main()
