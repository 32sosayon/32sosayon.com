import hashlib, tempfile, unittest
from pathlib import Path
from runner_ia32 import checked_workspace, result, run, PYTHON, LIMIT

class RunnerTest(unittest.TestCase):
    def command(self, source, timeout=3):
        with tempfile.TemporaryDirectory() as tmp:
            return result([PYTHON,"-c",source],tmp,timeout)
    def test_error_nonzero(self):
        r=self.command("import sys; sys.exit(8)")
        self.assertFalse(r["aprobado"])
        self.assertEqual(r["codigo"],8)
    def test_timeout(self):
        r=self.command("import time;time.sleep(4)",.1)
        self.assertFalse(r["aprobado"])
        self.assertTrue(r["timeout"])
    def test_hash_entire_output(self):
        r=self.command("import sys;sys.stdout.write('x'*20000);sys.stderr.write('error')")
        self.assertTrue(r["aprobado"])
        out=r["salidas"]["stdout"]
        self.assertTrue(out["truncado"])
        self.assertEqual(len(out["prefijo"]),LIMIT)
        self.assertEqual(out["sha256"],hashlib.sha256(b"x"*20000).hexdigest())
        self.assertEqual(r["salidas"]["stderr"]["sha256"],hashlib.sha256(b"error").hexdigest())
    def test_directory_and_inner_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); folder=root/"candidate";folder.mkdir()
            self.assertEqual(checked_workspace(root,"candidate"),folder)
            (root/"redirect").symlink_to(folder,target_is_directory=True)
            with self.assertRaises(ValueError):checked_workspace(root,"redirect")
            (folder/"bad").symlink_to(root)
            with self.assertRaises(ValueError):checked_workspace(root,"candidate")
    def test_unregistered(self):
        with self.assertRaises(KeyError):run("../other")
