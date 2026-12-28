import importlib.util
from pathlib import Path
import shutil
import unittest
from unittest.mock import patch

RAIZ=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('monitor',RAIZ/'tools/monitor-dot32.py')
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class Cache(unittest.TestCase):
    def test_no_persistir_intentos_sin_pruebas(self):
        datos={}
        with patch.object(m,'suite',return_value={'estado':'sin_ejecucion_verificada'}):
            r=m.comprobar(RAIZ,shutil.which('node'),{},datos)
        self.assertEqual(r['estado'],'sin_ejecucion_verificada')
        self.assertEqual(datos,{})

import os
import sys
import json
import subprocess
import tempfile
import time

class Supervisor(unittest.TestCase):
    def test_ciclo_privado(self):
        with tempfile.TemporaryDirectory() as tmp:
            env={'PATH':os.environ['PATH'],'HOME':tmp,'XDG_STATE_HOME':tmp}
            cli=[sys.executable,'-B',str(RAIZ/'tools/ia32.py')]
            def call(*args,ok=0):
                r=subprocess.run([*cli,*args,'--json'],env=env,timeout=20,capture_output=True,text=True)
                self.assertEqual(r.returncode,ok,r.stderr)
                return json.loads(r.stdout.splitlines()[-1])
            def wait_for(status,cache=False):
                fin=time.monotonic()+15
                ruta=Path(tmp)/'monitor-dot32/equipo.json'
                while time.monotonic()<fin:
                    if ruta.exists():
                        r=json.loads(ruta.read_text())
                        if r['estado']==status and (not cache or all(x['reutilizado'] for x in r['resultados'].values())):
                            return r
                    time.sleep(.03)
                self.fail(status)
            p=subprocess.Popen([*cli,'watch','--json'],env=env,stdout=subprocess.DEVNULL)
            try:
                first=wait_for('correcto')
                self.assertEqual(list(first['resultados']),['Rattle32','Dot32','SkyDev32','Ada32'])
                self.assertFalse(any(x['reutilizado'] for x in first['resultados'].values()))
                self.assertEqual(call('run',ok=1)['estado'],'monitor ocupado')
                call('pause')
                wait_for('pausado')
                self.assertEqual(call('status')['estado'],'pausado')
                call('resume')
                wait_for('correcto',True)
                for profile in ['ChatGPT32','Claude32','DeepSeek32','Qwen32']:
                    h=call('handoff','-p',profile)
                    self.assertFalse(h['enviado'])
                    self.assertEqual(profile,h['perfil'])
                call('stop')
                self.assertEqual(p.wait(timeout=3),0)
                self.assertFalse((Path(tmp)/'monitor-dot32/equipo.fifo').exists())
                self.assertTrue(all(x['reutilizado'] for x in call('run')['resultados'].values()))
            finally:
                if p.poll() is None:
                    p.terminate()
                    p.wait(timeout=5)
