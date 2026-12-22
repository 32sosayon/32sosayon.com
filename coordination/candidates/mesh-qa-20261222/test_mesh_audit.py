#!/usr/bin/env python3
"""QA por la misma CLI JSON que usaría un operador, sin Unity/red."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT=Path(__file__).with_name("mesh_audit.py")
V=[[0,0,0],[1,0,0],[0,1,0]]
F=[[0,1,2]]
class QA(unittest.TestCase):
    def cli(self,doc=None,raw=None,args=(),ok=False,term=None):
        r=subprocess.run([sys.executable,str(SCRIPT),*args],
                         input=raw if raw is not None else json.dumps(doc),text=True,capture_output=True)
        self.assertEqual(r.returncode,0 if ok else 1,r.stderr)
        o=json.loads(r.stdout)
        self.assertIs(o["ok"],ok)
        self.assertEqual(r.stderr,"")
        if term: self.assertIn(term," ".join(o["errores"]))
        return o
    def test_valida(self):
        o=self.cli({"vertices":V,"faces":F},ok=True)
        self.assertEqual(o["estadisticas"]["caras"],1)
        self.assertFalse(o["advertencias"])
    def test_sueltos_solo_warning(self):
        o=self.cli({"vertices":V+[[5,5,5]],"faces":F},ok=True)
        self.assertEqual(o["estadisticas"]["vertices_sueltos"],1)
        self.assertTrue(o["advertencias"])
    def test_raices_malformed(self):
        for x in (None,[],True,23,"malla",{},{"vertices":{},"faces":F},{"vertices":V,"faces":None}):
            with self.subTest(x=x):self.cli(x)
        for raw in ("",'{"vertices": [','{"vertices":[],"vertices":[],"faces":[]}','{"vertices": [[NaN,0,0]], "faces": []}'):
            with self.subTest(raw=raw):self.cli(raw=raw,term="entrada inválida")
    def test_vacio(self):
        self.cli({"vertices":[],"faces":[]},term="sin vértices")
        self.cli({"vertices":V,"faces":[]},term="sin caras")
    def test_vertices_invalidos(self):
        for v in ([True,0,0],[0,1],["1",0,0],[0,0,0,0],{},[float("inf"),0,0],[10**400,0,0]):
            with self.subTest(v=str(v)[:40]):
                o=self.cli({"vertices":[v]+V[1:],"faces":F})
                self.assertTrue(any("vértice" in x or "no finito" in x for x in o["errores"]))
        self.cli(raw='{"vertices":[[1e309,0,0],[1,0,0],[0,1,0]],"faces":[[0,1,2]]}',term="vértice inválido")
    def test_caras_invalidas(self):
        for f in ([True,1,2],[0,1,2.0],[-1,1,2],[0,1,3],[0,1],[0,1,2,2],{},[0,"1",2],[0,0,99999999999999999999999999999]):
            with self.subTest(f=f):self.cli({"vertices":V,"faces":[f]},term="índices inválidos")
    def test_degeneradas(self):
        for vs,f in ((V,[0,0,1]),([[0,0,0],[1,0,0],[2,0,0]],[0,1,2]),([[0,0,0],[1e-8,0,0],[0,1e-8,0]],[0,1,2]),([[0,0,0],[0,0,0],[0,1,0]],[0,1,2])):
            with self.subTest(vs=vs,f=f):
                o=self.cli({"vertices":vs,"faces":[f]},term="degenerada")
                self.assertEqual(o["estadisticas"]["degeneradas"],1)
    def test_magnitudes_gigantes(self):
        for vs in ([[-1e308,0,0],[1e308,0,0],[0,1,0]],[[0,0,0],[1e200,0,0],[0,1e200,0]]):
            with self.subTest(vs=vs):
                o=self.cli({"vertices":vs,"faces":F},term="área no finita")
                self.assertEqual(o["estadisticas"]["areas_no_finitas"],1)
        self.cli({"vertices":[[0,0,0],[1e150,0,0],[0,1e150,0]],"faces":F},ok=True)
    def test_duplicada_sin_orientacion(self):
        for f in ([0,1,2],[2,1,0],[1,2,0]):
            with self.subTest(f=f):
                o=self.cli({"vertices":V,"faces":F+[f]},term="cara duplicada")
                self.assertEqual(o["estadisticas"]["duplicadas"],1)
    def test_nonmanifold(self):
        vs=V+[[0,-1,0],[0,0,1]]
        self.cli({"vertices":vs,"faces":[[0,1,2],[1,0,3]]},ok=True)
        o=self.cli({"vertices":vs,"faces":[[0,1,2],[1,0,3],[0,1,4]]},term="no manifold")
        self.assertEqual(o["estadisticas"]["aristas_no_manifold"],1)
    def test_epsilon_y_archivo(self):
        self.cli({"vertices":V,"faces":F},args=("--epsilon","nan"),term="epsilon inválido")
        self.cli({"vertices":V,"faces":F},args=("--epsilon","-1"),term="epsilon inválido")
        self.cli({"vertices":V,"faces":F},args=("--epsilon","1"),term="degenerada")
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"malla.json"
            path.write_text(json.dumps({"vertices":V,"faces":F}),encoding="utf8")
            self.cli(args=(str(path),),ok=True)
            self.cli(args=(str(Path(tmp)/"inexistente"),),term="entrada inválida")
if __name__=="__main__":
    unittest.main(verbosity=2)
