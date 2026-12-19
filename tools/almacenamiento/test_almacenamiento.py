import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
s=importlib.util.spec_from_file_location("app",Path(__file__).with_name("32SOSAYON_Almacenamiento.py"))
app=importlib.util.module_from_spec(s)
s.loader.exec_module(app)

class StorageTests(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.home=Path(self.folder.name).resolve()
    def test_reports_real_du_without_touching_documents(self):
        p=self.home/"Descargas";p.mkdir();f=p/"mi-proyecto";f.write_text("preservar")
        with patch.object(app,"ollama_models",return_value={"estado":"no responde","modelos":[]}):
            d=app.scan(self.home,11434)
        self.assertEqual(d["descargas"]["Descargas"]["estado"],"medido")
        self.assertGreater(d["descargas"]["Descargas"]["bytes"],0)
        self.assertEqual(f.read_text(),"preservar")
        self.assertFalse(any(x["categoria"]=="Descargas" for x in d["propuestas"]))
    def test_symlink_to_other_folder_never_read(self):
        with tempfile.TemporaryDirectory() as outside:
            (self.home/".cache").symlink_to(outside,target_is_directory=True)
            def unexpected(*a,**kw):self.fail("No ejecutar du sobre un enlace.")
            self.assertEqual(app.measure(self.home/".cache",self.home,run=unexpected)["estado"],"fuera del alcance")
    def test_permission_errors_are_not_reclaimable_sizes(self):
        p=self.home/".cache";p.mkdir()
        def bad(*a,**kw):return subprocess.CompletedProcess(a,1,"987\tfoo","permiso")
        r=app.measure(p,self.home,run=bad)
        self.assertIsNone(r["bytes"])
    def test_only_local_ollama_and_sanitized_report(self):
        class Resp:
            def __enter__(self):return self
            def __exit__(self,*a):return False
            def read(self,*a):return b'{"models":[{"name":"modelo-privado","size":1234}]}'
        class Opener:
            def open(inner,url,timeout):
                self.assertEqual(url,"http://127.0.0.1:11437/api/tags")
                return Resp()
        models=app.ollama_models(11437,Opener())
        with patch.object(app,"ollama_models",return_value=models):
            d=app.scan(self.home,11434)
        self.assertIn("modelo-privado",app.format_report(d,private=True))
        for body in (app.format_report(d),json.dumps(app.summary(d))):
            self.assertNotIn("modelo-privado",body)
            self.assertNotIn(str(self.home),body)
    def test_report_never_overwrites_and_is_private(self):
        with patch.object(app,"ollama_models",return_value={"estado":"no responde","modelos":[]}):
            d=app.scan(self.home,11434)
        f=self.home/"nuevo.txt";app.save_report(f,d)
        self.assertEqual(f.stat().st_mode & 0o777,0o600)
        old=f.read_text()
        with self.assertRaises(FileExistsError):app.save_report(f,d)
        self.assertEqual(f.read_text(),old)
    def test_only_regenerable_candidates_and_manual_trash(self):
        row={"estado":"medido","bytes":80*1024**2}
        for name in [".cache/pip",".cache/huggingface",".local/share/Trash","Descargas"]:
            (self.home/name).mkdir(parents=True)
        def measure(p,h,**kw):
            return row if p.exists() else {"estado":"no existe","bytes":None}
        with patch.object(app,"measure",side_effect=measure),patch.object(app,"ollama_models",return_value={"estado":"no responde","modelos":[]}):
            d=app.scan(self.home,11434)
        self.assertEqual([x["categoria"] for x in d["propuestas"]],["Caché de pip","Papelera"])
        self.assertEqual(d["propuestas"][-1]["accion"],"Solo revisión manual")
