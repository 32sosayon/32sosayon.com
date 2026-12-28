#!/usr/bin/env python3
"""Gemini32. Dos diagnósticos locales y entrada opcional de Google Tasks en primer plano."""
import argparse
from datetime import datetime, timezone
import fcntl
import hashlib
import http.client
import importlib.util
import json
import os
from pathlib import Path
import re
import select
import shutil
import sqlite3
import stat
import sys
import time
import unicodedata
from urllib.parse import urlencode

RAIZ = Path(__file__).resolve().parents[1]
CARPETA = Path.home() / '.local/state/gemini32'
ALCANCE = 'https://www.googleapis.com/auth/tasks.readonly'
SERVICIO = 'google_tasks'
spec = importlib.util.spec_from_file_location('monitor_dot', RAIZ / 'tools/monitor-dot32.py')
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)
RUTAS = {'diagnostico': ('Dot32', monitor.PRUEBA), 'probar motor': ('SkyDev', monitor.MOTOR)}


def orden(titulo):
    if not isinstance(titulo, str) or len(titulo) > 80:
        return None
    limpio = ' '.join(unicodedata.normalize('NFC', titulo.lower()).replace('ó', 'o').split())
    m = re.fullmatch(r'gemini ?32(?:[:,])? (diagnostico|probar motor)[.]?', limpio)
    return m[1] if m else None


def iniciar(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS atendidas (huella TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS pruebas (nombre TEXT PRIMARY KEY, dato TEXT);
        CREATE TABLE IF NOT EXISTS cuota (id INTEGER PRIMARY KEY, marca TEXT);
    """)


def ejecutar(db, accion, origen='terminal', huella=None):
    perfil, prueba = RUTAS[accion]
    fila = db.execute('SELECT dato FROM pruebas WHERE nombre=?', (accion,)).fetchone()
    anterior = json.loads(fila[0]) if fila else {}
    vigentes = {}
    resultado = monitor.comprobar(RAIZ, shutil.which('node'), anterior, vigentes, prueba)
    recibo = dict(resultado, canal='Gemini32', origen=origen, perfil=perfil, ejecutor='node --test', prueba=prueba)
    if resultado['estado'] in ('correcto', 'fallo'):
        with db:
            db.execute('INSERT OR REPLACE INTO pruebas VALUES (?, ?)', (accion, json.dumps(vigentes)))
            if huella:
                db.execute('INSERT INTO atendidas VALUES (?)', (huella,))
    return recibo


def atender(db, pagina, desde, ahora):
    if not isinstance(pagina, dict) or pagina.get('nextPageToken') or not isinstance(pagina.get('items', []), list):
        return {'estado': 'pagina_incompleta'}
    candidatas = []
    for item in pagina.get('items', []):
        if not isinstance(item, dict) or item.get('status') != 'needsAction':
            continue
        clave, accion = item.get('id'), orden(item.get('title'))
        if not accion or not isinstance(clave, str) or not clave:
            continue
        try:
            hora = datetime.fromisoformat(item['updated'].replace('Z', '+00:00'))
            if hora.tzinfo is None or not desde <= hora.timestamp() <= ahora:
                continue
        except (ValueError, AttributeError, KeyError, OverflowError):
            continue
        huella = hashlib.sha256(clave.encode()).hexdigest()
        if not db.execute('SELECT 1 FROM atendidas WHERE huella=?', (huella,)).fetchone():
            candidatas.append((hora, huella, accion))
    if not candidatas:
        return {'estado': 'sin_orden_nueva'}
    _, huella, accion = min(candidatas)
    return ejecutar(db, accion, 'Google Tasks', huella)


def privado(ruta):
    try:
        fd = os.open(ruta, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, 'rb') as archivo:
            s = os.fstat(fd)
            if not stat.S_ISREG(s.st_mode) or s.st_uid != os.getuid() or s.st_mode & 0o077 or s.st_size > 16384:
                return {}
            valor = json.loads(archivo.read(16385))
            return valor if isinstance(valor, dict) else {}
    except (OSError, ValueError, RecursionError):
        return {}


def reservar(db, lectura, ahora):
    # Una medición nueva por GET. Cargar el máximo antes de abrir la conexión, incluso si falla.
    with db:
        db.execute('BEGIN IMMEDIATE')
        fila = db.execute('SELECT marca FROM cuota WHERE id=1').fetchone()
        ultima = json.loads(fila[0]) if fila else {}
        marcas = {SERVICIO: ultima} if ultima else {}
        informe = monitor.cuotas(lectura, ahora, marcas).get(SERVICIO, {})
        if informe.get('estado') != 'dentro_del_tope' or informe['medido'] <= ultima.get('medido', -1):
            return False
        coste = lectura['servicios'][SERVICIO]['coste_maximo']
        if coste < 1:
            return False
        marca = marcas[SERVICIO]
        marca['usado'] += coste
        db.execute('INSERT OR REPLACE INTO cuota VALUES (1, ?)', (json.dumps(marca),))
        return True


def consultar(db, desde):
    ahora = int(time.time())
    cred = privado(CARPETA / 'autorizacion.json')
    token = cred.get('access_token')
    if (cred.get('scope') != ALCANCE or type(cred.get('expira')) is not int or cred['expira'] <= ahora + 10
            or not isinstance(token, str) or not re.fullmatch(r'[a-zA-Z0-9._~+/-]+=*', token)):
        return {'estado': 'falta_autorizacion_de_lectura'}
    if not reservar(db, privado(CARPETA / 'cuota.json'), ahora):
        return {'estado': 'esperando_medicion_con_margen'}
    params = urlencode(dict(updatedMin=datetime.fromtimestamp(desde, timezone.utc).isoformat(),
                            showCompleted='false', showHidden='false', maxResults=100,
                            fields='nextPageToken,items(id,title,updated,status)'))
    conexion = http.client.HTTPSConnection('tasks.googleapis.com', timeout=6)
    try:
        conexion.request('GET', '/tasks/v1/lists/@default/tasks?' + params,
                         headers={'Authorization': 'Bearer ' + token})
        respuesta = conexion.getresponse()
        if respuesta.status != 200:
            return {'estado': 'http_error', 'codigo': respuesta.status}
        cuerpo = respuesta.read(262145)
        if len(cuerpo) > 262144:
            return {'estado': 'respuesta_demasiado_grande'}
        pagina = json.loads(cuerpo)
    except (http.client.HTTPException, OSError, ValueError, RecursionError):
        return {'estado': 'lectura_interrumpida'}
    finally:
        conexion.close()
    return atender(db, pagina, desde, time.time())


def informar(resultado):
    print(json.dumps(resultado, ensure_ascii=False), flush=True)


def vivo(db):
    desde, pausa, ultimo = time.time(), False, None
    informar({'estado': 'iniciado', 'controles': ['pausa', 'reanudar', 'detener']})
    espera = 0
    while True:
        if select.select([sys.stdin], [], [], espera)[0]:
            texto = sys.stdin.readline()
            comando = texto.strip().lower()
            if not texto or comando == 'detener':
                return 0
            if comando == 'pausa':
                pausa, espera = True, None
                informar({'estado': 'pausado'})
            elif comando == 'reanudar' and pausa:
                pausa, espera, ultimo, desde = False, 0, None, time.time()
                informar({'estado': 'reanudado'})
            continue
        r = consultar(db, desde)
        if r != ultimo or 'prueba' in r:
            informar(r)
        ultimo, espera = r, 30
        if r['estado'] not in ('correcto', 'sin_orden_nueva', 'esperando_medicion_con_margen'):
            return 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    grupo = parser.add_mutually_exclusive_group(required=True)
    grupo.add_argument('--local', metavar='ORDEN')
    grupo.add_argument('--vivo', action='store_true')
    args = parser.parse_args()
    accion = orden(args.local)
    if not args.vivo and not accion:
        parser.error('Usa «Gemini32 diagnóstico» o «Gemini32 probar motor».')
    os.umask(0o077)
    CARPETA.mkdir(parents=True, exist_ok=True, mode=0o700)
    info = CARPETA.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        informar({'estado': 'carpeta_no_privada'})
        return 1
    with (CARPETA / 'turno').open('a') as bloqueo:
        try:
            fcntl.flock(bloqueo, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            informar({'estado': 'ocupado'})
            return 1
        db = sqlite3.connect(CARPETA / 'registro.sqlite')
        try:
            iniciar(db)
            if args.vivo:
                return vivo(db)
            resultado = ejecutar(db, accion)
            informar(resultado)
            return int(resultado['estado'] != 'correcto')
        finally:
            db.close()


if __name__ == '__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
    except (OSError, sqlite3.Error, ValueError):
        informar({'estado': 'error_local'})
        sys.exit(1)
