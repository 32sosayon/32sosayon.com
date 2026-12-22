import hashlib, unittest
from medidor import cost, work, measure
class Tests(unittest.TestCase):
    def test_checksum(self):
        expected=hashlib.sha256((1015568748).to_bytes(4,"little")).hexdigest()
        self.assertEqual(work(1,1),expected)
        self.assertEqual(work(1,50),work(1,50))
        self.assertNotEqual(work(1,50),work(2,50))
    def test_no_rate(self):
        self.assertEqual(cost(None,None,1),{"configurado":False,"estimado":None})
    def test_hypothetical(self):
        self.assertEqual(cost("3.6","CLP",1)["estimado"],"0.001000")
        with self.assertRaises(ValueError):cost("NaN","CLP",1)
    def test_manifest_structure(self):
        from unittest.mock import patch
        from subprocess import CompletedProcess
        out='{"checksum_sha256":"dummy","cpu_segundos":0.1,"rss_pico_kib":100}'
        with patch("medidor.subprocess.run",return_value=CompletedProcess([],0,out,"")):
            r=measure()
        self.assertEqual(r["medido"]["completados"],5)
        self.assertEqual(r["capacidad_vendible"],0)
