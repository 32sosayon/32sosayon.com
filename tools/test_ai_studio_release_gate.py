import hashlib
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from ai_studio_release_gate import PROJECTS, REQUIRED, inspect, prepare, verify


class GateTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.cfg = {}
        for i, project in enumerate(PROJECTS):
            source = self.zip(f'source{i}.zip', {'src/index.ts': f'// app {i}'})
            build = self.zip(f'build{i}.zip', {'index.html': f'<h1> app {i}</h1>', 'assets/index.js': f'console.log({i});'})
            self.cfg[project] = {'checks': dict.fromkeys(REQUIRED, True), 'evidence': 'synthetic fixture only'}
            for kind, p in [('source', source), ('build', build)]:
                self.cfg[project][kind + '_zip'] = str(p)
                self.cfg[project][kind + '_sha256'] = hashlib.sha256(p.read_bytes()).hexdigest()

    def zip(self, name, files):
        path = self.base / name
        with ZipFile(path, 'w') as f:
            for k,v in files.items():
                f.writestr(k,v)
        return path

    def test_both_static_bundles_stage(self):
        result=prepare(self.cfg,self.base/'target')
        self.assertEqual(len(result['routes']),2)
        self.assertEqual(len(list((self.base/'target').glob('*/index.html'))),2)
        with self.assertRaises(FileExistsError):
            prepare(self.cfg,self.base/'target')

    def test_no_zip_yet(self):
        with self.assertRaisesRegex(ValueError,'dos apps'):
            prepare({},None)

    def test_failed_android_check(self):
        self.cfg[PROJECTS[1]]['checks']['android_gameplay']=False
        with self.assertRaisesRegex(ValueError,'jugabilidad'):
            prepare(self.cfg,None)

    def test_build_digest_mismatch(self):
        self.cfg[PROJECTS[1]]['build_sha256']='0'*64
        with self.assertRaisesRegex(ValueError,'no coincide'):
            prepare(self.cfg,None)

    def test_static_extension_filter(self):
        build=self.zip('blocked.zip', {'index.html':'abc','private.env':'simple fixture'})
        with self.assertRaisesRegex(ValueError,'no estático'):
            inspect(build)

    def test_duplicate_names(self):
        build=self.zip('dup.zip',{'index.html':'ok','INDEX.HTML':'dup'})
        with self.assertRaisesRegex(ValueError,'duplicado'):
            inspect(build)

    def test_verify_refuses_unapproved_route_without_network(self):
        with self.assertRaisesRegex(ValueError,'fuera'):
            verify({'unknown':{'project':PROJECTS[0],'build_sha256':'0'*64},'other':{}})


if __name__=='__main__':
    unittest.main()
