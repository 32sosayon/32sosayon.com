"""Señales y tareas sintéticas. Ejecuta Node real, sin credenciales ni red."""
import json
import sqlite3
import tempfile
from unittest.mock import patch
import importlib.util
from pathlib import Path
import shutil
import unittest

RAIZ = Path(__file__).resolve().parents[1]


def cargar(nombre):
    spec = importlib.util.spec_from_file_location(nombre, RAIZ / 'tools' / (nombre + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Ejecutor(unittest.TestCase):
    def test_motor_aislado(self):
        m = cargar('monitor-dot32')
        prueba = 'tests/fluidez32.test.mjs'
        archivos = {n: (RAIZ/n).read_bytes() for n in (prueba, 'juego/juego.js', 'juego/fluidez32.mjs')}
        r = m.suite(shutil.which('node'), archivos)
        self.assertEqual(r['estado'], 'correcto')
        self.assertGreaterEqual(r['aprobadas'], 9)

    def test_sin_seleccion_ambigua(self):
        m = cargar('monitor-dot32')
        for archivos in ({m.PRUEBA: b'', m.MOTOR: b''}, {'otro.js': b''}):
            self.assertEqual(m.suite(None, archivos)['estado'], 'entrada_no_identificada')


def lectura(**cambios):
    fila = dict(desde=500, hasta=2000, total=1000, medido=995, usado=29, reservado=0,
                saldo=500, coste_maximo=1)
    fila.update(cambios)
    return {'tarea': 'motor32-ia32', 'servicios': {'google_tasks': fila}}


class Puente(unittest.TestCase):
    def setUp(self):
        self.g = cargar('gemini32')
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.g.iniciar(self.db)
        self.tarea = dict(id='id-sintetico', title='Gemini 32: probar motor.', status='needsAction',
                          updated='1970-01-01T00:16:40.000Z')

    def enviar(self, *items):
        return self.g.atender(self.db, {'items': list(items)}, 999, 1001)

    def test_ordenes_cerradas(self):
        for voz in ('Gemini32, DIAGNÓSTICO', 'Gemini 32 diagno\u0301stico.'):
            self.assertEqual(self.g.orden(voz), 'diagnostico')
        for titulo in ('diagnóstico', 'Gemini32 probar motor && x', 'Gemini32 reanudar', 'Gemini32 abrir web', None):
            self.assertIsNone(self.g.orden(titulo))

    def test_una_por_turno_recibo_y_reuso(self):
        otra = dict(self.tarea, id='segundo', updated='1970-01-01T00:16:40.100Z')
        r = self.enviar(otra, self.tarea)
        self.assertEqual((r['perfil'], r['ejecutor'], r['estado']), ('SkyDev', 'node --test', 'correcto'))
        self.assertGreaterEqual(r['aprobadas'], 9)
        self.assertFalse(r['reutilizado'])
        with patch.object(self.g.monitor, 'suite', side_effect=AssertionError):
            self.assertTrue(self.enviar(self.tarea, otra)['reutilizado'])
            self.assertEqual(self.enviar(dict(self.tarea, title='Gemini32 diagnóstico'))['estado'], 'sin_orden_nueva')
        datos = ''.join(self.db.iterdump()) + json.dumps(r)
        for k in ('id', 'title'):
            self.assertNotIn(self.tarea[k], datos)

    def test_filtrado(self):
        for cambio in (dict(updated='1970-01-01T00:16:38Z'), dict(status='completed'), dict(id=''),
                       dict(updated='1970-01-01T00:16:40'), dict(updated='2100-01-01T00:00:00Z')):
            self.assertEqual(self.enviar(dict(self.tarea, **cambio))['estado'], 'sin_orden_nueva')
        p = {'items': [self.tarea], 'nextPageToken': 'mas'}
        self.assertEqual(self.g.atender(self.db, p, 999, 1001)['estado'], 'pagina_incompleta')

    def test_limite_acumulado(self):
        reservar = lambda datos: self.g.reservar(self.db, datos, 1000)
        for datos in ({}, lectura(reservado=1), lectura(medido=600), lectura(coste_maximo=0),
                      lectura(usado=30), lectura(saldo=0), lectura(coste_maximo=2)):
            self.assertFalse(reservar(datos))
        self.assertTrue(reservar(lectura(usado=28)))
        self.assertFalse(reservar(lectura(usado=28, medido=996)))
        self.assertFalse(reservar(lectura()))
        self.assertTrue(reservar(lectura(medido=996)))
        self.assertFalse(reservar(lectura(medido=997)))

    def test_sin_solicitudes_sin_permisos_o_medicion(self):
        with tempfile.TemporaryDirectory() as p, patch.object(self.g, 'CARPETA', Path(p)), \
                patch.object(self.g.http.client, 'HTTPSConnection', side_effect=AssertionError):
            ruta = Path(p) / 'autorizacion.json'
            for scope, expira, modo in (('otro', 9999999999, 0o600), (self.g.ALCANCE, 0, 0o600),
                                        (self.g.ALCANCE, 9999999999, 0o644)):
                ruta.write_text(json.dumps(dict(access_token='sintetico', scope=scope, expira=expira)))
                ruta.chmod(modo)
                self.assertEqual(self.g.consultar(self.db, 0)['estado'], 'falta_autorizacion_de_lectura')
            ruta.chmod(0o600)
            self.assertEqual(self.g.consultar(self.db, 0)['estado'], 'esperando_medicion_con_margen')

    def test_pausa_reanudar_detener(self):
        import io
        with patch.object(self.g.sys, 'stdin', io.StringIO('pausa\nreanudar\ndetener\n')), \
                patch.object(self.g.select, 'select', return_value=([1], [], [])), \
                patch.object(self.g, 'consultar', side_effect=AssertionError), patch.object(self.g, 'informar') as eventos:
            self.assertEqual(self.g.vivo(self.db), 0)
            self.assertEqual([c.args[0]['estado'] for c in eventos.call_args_list], ['iniciado', 'pausado', 'reanudado'])
