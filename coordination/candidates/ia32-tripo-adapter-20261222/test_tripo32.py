
from tripo32 import *
import io, unittest
from unittest.mock import MagicMock,patch
def png(w=64,h=64): 
    m=b'IHDR'+struct.pack('>IIBBBBB',w,h,8,2,0,0,0)
    return b'\x89PNG\r\n\x1a\n\x00\x00\x00\r'+m+struct.pack('>I',zlib.crc32(m))
class Test(unittest.TestCase):
    def test_image(self): check_image(png(),'image/png',True)
    def test_bad_images(self):
        for data,mime,c in [(png(),'image/png',False),(png(),'image/jpeg',True),(png(65535),'image/png',True),(png()[:-1]+b'!', 'image/png',True),(b'0'*(MAX_IMAGE+1),'image/png',True)]:
            with self.subTest(mime=mime,c=c), self.assertRaises(ValueError): check_image(data,mime,c)
    def test_command(self):
        c=argv(*(pathlib.Path('/sandbox') for _ in range(4)),'glb')
        self.assertIn('--unshare-all',c); self.assertNotIn('--share-net',c)
        self.assertIn('HF_HUB_OFFLINE',c); self.assertIn('--no-remove-bg',c)
        self.assertEqual(c[c.index('--device')+1],'cpu')
        self.assertIn('--as=5368709120',c)
        with self.assertRaises(ValueError): argv(*(pathlib.Path('/sandbox') for _ in range(4)),'--escape')
    def test_glb(self):
        p=MagicMock(); p.parent.is_symlink.return_value=False;p.is_symlink.return_value=False
        p.stat.return_value.st_size=24;p.stat.return_value.st_mode=stat.S_IFREG
        p.open.return_value=io.BytesIO(b'glTF'+struct.pack('<III4s',2,24,4,b'JSON')+b'{}  ')
        check_mesh(p,'glb')
        p.open.return_value=io.BytesIO(b'glTF'+struct.pack('<III4s',2,44,4,b'JSON')+b'{}  ')
        with self.assertRaises(RuntimeError): check_mesh(p,'glb')
    def test_runner(self):
        for ret,message in [(0,None),(3,'sandbox_or_inference_failed'),(None,'inference_timeout')]:
            p=MagicMock(); p.__truediv__.return_value=p
            r=MagicMock(return_value=subprocess.CompletedProcess([],ret))
            if ret is None:r.side_effect=subprocess.TimeoutExpired([],180)
            o=OfflineCad('/project','/env','/weights','/temporary',run=r,ready=MagicMock())
            with patch('os.open',return_value=42),patch('os.close'),patch('fcntl.flock'),patch('tempfile.TemporaryDirectory') as tmp,patch('pathlib.Path',return_value=p),patch('tripo32.check_mesh') as mesh:
                if message:
                    with self.assertRaisesRegex(RuntimeError,message):
                        with o.generate(png(),'image/png',consent=True): pass
                    mesh.assert_not_called()
                else:
                    with o.generate(png(),'image/png',consent=True) as output:self.assertIs(output,p)
                    mesh.assert_called_once()
                self.assertEqual(r.call_args.kwargs['timeout'],180)
                self.assertEqual(r.call_args.kwargs['env'],{})
                tmp.return_value.__exit__.assert_called_once()
unittest.main(verbosity=2)
