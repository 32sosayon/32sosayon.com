"""Regresión local con datos sintéticos, sin claves, peticiones ni modelos."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

RAIZ = Path(__file__).resolve().parents[1]
SCRIPT = RAIZ / 'tools/monitor-dot32.py'
spec = importlib.util.spec_from_file_location('monitor', SCRIPT)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def lectura(**cambios):
    fila = dict(desde=1, hasta=2000, medido=1000, total=10000, saldo=8000,
                usado=250, reservado=30, coste_maximo=20)
    return {'tarea':'motor32-ia32', 'servicios':{'dot':{**fila, **cambios}}}


class Monitor(unittest.TestCase):
    def test_no_confundir_cuota_ausente_con_cero(self):
        self.assertEqual(m.cuotas({}, 1000, {}), {})
        for entrada in [lectura(medido=699), lectura(medido=1001), lectura(hasta=1000),
                        lectura(coste_maximo=None), lectura(usado=False), lectura(total=0)]:
            self.assertEqual(m.cuotas(entrada, 1000, {})['dot'], {'estado':'sin_verificar'})

    def test_tope_acumulado_y_reservas(self):
        self.assertEqual(m.cuotas(lectura(),1000,{})['dot']['margen'],20)
        for caso in [lectura(coste_maximo=21), lectura(saldo=49), lectura(total=9999)]:
            self.assertEqual(m.cuotas(caso,1000,{})['dot']['estado'],'sin_margen')

    def test_una_continuacion_no_reinicia_consumo(self):
        marcas = {}
        m.cuotas(lectura(),1000,marcas)
        for caso in [lectura(usado=0), lectura(desde=2), lectura(medido=999)]:
            self.assertEqual(m.cuotas(caso,1000,marcas)['dot']['estado'],'sin_verificar')
        nuevo = lectura(desde=2000,hasta=3000,medido=2001,usado=0)
        self.assertEqual(m.cuotas(nuevo,2001,marcas)['dot']['margen'],270)

    def test_no_confundir_datos_del_equipo(self):
        self.assertEqual(m.recursos((100,40),(200,120),RAIZ)['cpu_pct'],20)
        self.assertIsNone(m.recursos((1,1),(1,1),RAIZ)['cpu_pct'])

    def test_dos_scripts_solo_revisar_el_que_carga_dot(self):
        with tempfile.TemporaryDirectory() as tmp:
            raiz=Path(tmp)
            (raiz/'tests').mkdir()
            prueba=(RAIZ/m.PRUEBA).read_text().replace('../ia32.js','../conversar32.js')
            (raiz/m.PRUEBA).write_text(prueba)
            (raiz/'ia32.js').write_text("throw Error('otro panel')")
            fuente=raiz/'conversar32.js'
            original=(RAIZ/'ia32.js').read_text()
            fuente.write_text(original)
            node=shutil.which('node')
            versiones={}
            r=m.comprobar(raiz,node,{},versiones)
            self.assertEqual(r['estado'],'correcto')
            self.assertTrue(m.comprobar(raiz,node,{},versiones)['reutilizado'])
            fuente.write_text(original.replace('function cuenta(q) {','function cuenta(q) { return null;'))
            self.assertNotEqual(fuente.read_text(),original)
            roto=m.comprobar(raiz,node,versiones,{})
            self.assertEqual(roto['estado'],'fallo')
            self.assertLess(roto['aprobadas'],roto['total'])
            self.assertNotEqual(r['version'],roto['version'])
            fuente.write_text(original)
            self.assertTrue(m.comprobar(raiz,node,versiones,{})['reutilizado'])

    def test_programa_segunda_muestra_sin_repetir_la_suite(self):
        with tempfile.TemporaryDirectory() as tmp:
            evento=m.threading.Event()
            esperas=[]
            def esperar(segundos):
                esperas.append(segundos)
                if len(esperas)==3:
                    evento.set()
                return False
            with patch.dict(os.environ, XDG_STATE_HOME=tmp), patch.object(sys,'argv',[str(SCRIPT),'--continuo']), \
                 patch.object(m.threading,'Event',return_value=evento), patch.object(evento,'wait',esperar), patch('builtins.print') as salida, \
                 patch.object(m.signal,'signal'), patch.object(m,'suite',wraps=m.suite) as runner:
                self.assertEqual(m.main(),0)
            self.assertEqual(salida.call_count,2)
            self.assertEqual(runner.call_count,1)
            self.assertTrue(280 < esperas[1] <= 300)
            self.assertTrue(json.loads(salida.call_args.args[0])['dot32'][0]['reutilizado'])

    def test_instancia_unica_y_cierre(self):
        with tempfile.TemporaryDirectory() as tmp:
            env=dict(os.environ,XDG_STATE_HOME=tmp)
            cmd=[sys.executable,str(SCRIPT)]
            with subprocess.Popen(cmd+['--continuo'],stdout=subprocess.PIPE,env=env) as proceso:
                try:
                    muestra=json.loads(proceso.stdout.readline())
                    self.assertEqual(muestra['cuotas'],'sin_verificar')
                    self.assertEqual(muestra['dot32'][0]['estado'],'correcto')
                    duplicado=subprocess.run(cmd,env=env,capture_output=True,timeout=5)
                    self.assertEqual(duplicado.returncode,2)
                finally:
                    proceso.terminate()
                    proceso.wait(timeout=5)
                self.assertEqual(proceso.returncode,0)
            archivo=Path(tmp,'monitor-dot32/estado.json')
            self.assertEqual(archivo.stat().st_mode & 0o777,0o600)
            segunda=subprocess.run(cmd,env=env,capture_output=True,timeout=10,check=True)
            self.assertTrue(json.loads(segunda.stdout)['dot32'][0]['reutilizado'])


if __name__ == '__main__':
    unittest.main()
