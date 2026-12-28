#!/usr/bin/env python3
"""Monitor local de Dot32 para Linux. Sin modelos, red ni acciones sobre otros procesos."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time

INTERVALO = 300
PRUEBA = 'tests/dot150.test.cjs'
MOTOR = 'tests/fluidez32.test.mjs'
RATTLE = 'tests/rattle32.test.mjs'
ADA = 'tests/ada32.test.cjs'
SERVICIOS = {'chatgpt', 'dot', 'claude', 'qwen', 'deepseek', 'mistral', 'gemini', 'colab', 'kaggle', 'google_tasks'}
MIB = 1024 ** 2


def cpu():
    # user, nice, system, idle, iowait, irq, softirq, steal. guest ya viene en user.
    with open('/proc/stat') as archivo:
        valores = list(map(int, archivo.readline().split()[1:9]))
    return sum(valores), valores[3] + valores[4]


def recursos(anterior, actual, ruta):
    total, inactivo = (b - a for a, b in zip(anterior, actual))
    uso = round(100 * (total - inactivo) / total, 1) if total > 0 and 0 <= inactivo <= total else None
    mem = {s.split(':')[0]: int(s.split()[1]) // 1024 for s in Path('/proc/meminfo').read_text().splitlines()
           if s.startswith(('MemAvailable:', 'SwapFree:'))}
    return dict(cpu_pct=uso, ram_disponible_mib=mem.get('MemAvailable'), swap_libre_mib=mem.get('SwapFree'),
                disco_libre_mib=shutil.disk_usage(ruta).free // MIB)


def leer_json(ruta, limite=65536):
    if ruta is None:
        return {}
    try:
        if not ruta.is_file() or ruta.stat().st_size > limite:
            return {}
        with ruta.open('rb') as archivo:
            datos = json.loads(archivo.read(limite + 1))
        return datos if isinstance(datos, dict) else {}
    except (OSError, ValueError, RecursionError):
        return {}


def cuotas(datos, ahora, marcas):
    # Solo cifras acumuladas de la tarea. Ni tokens estimados ni una reserva de gasto.
    if datos.get('tarea') != 'motor32-ia32' or not isinstance(datos.get('servicios'), dict):
        return {}
    informe = {}
    for nombre, fila in datos['servicios'].items():
        if nombre not in SERVICIOS:
            continue
        informe[nombre] = {'estado': 'sin_verificar'}
        claves = ('desde', 'hasta', 'medido', 'total', 'usado', 'reservado', 'saldo', 'coste_maximo')
        if not isinstance(fila, dict) or not all(type(fila.get(k)) is int and 0 <= fila[k] <= 2**63-1 for k in claves):
            continue
        inicio, fin, fecha, total, usado, reserva, saldo, coste = (fila[k] for k in claves)
        if not (inicio <= fecha <= ahora < fin and ahora - fecha <= INTERVALO and total and usado <= total and saldo <= total):
            continue
        marca = marcas.get(nombre)
        if marca and inicio < marca['hasta']:
            if (inicio, fin, total) != (marca['desde'], marca['hasta'], marca['total']) or fecha < marca['medido']:
                continue
            if usado < marca['usado']:
                continue
        marcas[nombre] = {k: fila[k] for k in ('desde', 'hasta', 'medido', 'total', 'usado')}
        margen = min(total * 3 // 100 - usado, saldo) - reserva
        informe[nombre] = {'estado': 'sin_margen' if margen <= 0 or coste > margen else 'dentro_del_tope',
                           'margen': max(0, margen), 'medido': fecha}
    return informe


def suite(node, archivos):
    # Seleccionar una sola prueba conocida a partir de la copia local.
    pruebas = archivos.keys() & {PRUEBA, MOTOR, RATTLE, ADA}
    if len(pruebas) != 1:
        return {'estado': 'entrada_no_identificada'}
    prueba = pruebas.pop()
    # Copia exacta de la revisión. No se heredan claves, configuración de npm ni NODE_OPTIONS.
    with tempfile.TemporaryDirectory(prefix='dot32-') as tmp:
        for nombre, contenido in archivos.items():
            destino = Path(tmp, nombre)
            destino.parent.mkdir(exist_ok=True)
            destino.write_bytes(contenido)
        env = {'HOME': tmp, 'LANG': 'C', 'NODE_OPTIONS':
               '--permission --allow-fs-read=. --test-isolation=none --test-reporter=tap'}
        t = time.monotonic()
        try:
            res = subprocess.run([node, '--test', prueba], cwd=tmp, env=env, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=15)
        except (OSError, subprocess.TimeoutExpired):
            return {'estado': 'sin_ejecucion_verificada'}
        tap = res.stdout.decode('utf8', errors='replace')
        conteos = dict(re.findall(r'^# (tests|pass|fail|skipped|cancelled|todo) (\d+)$', tap, re.M))
        if len(conteos) != 6 or not int(conteos['tests']):
            return {'estado': 'sin_ejecucion_verificada'}
        n, ok = int(conteos['tests']), int(conteos['pass'])
        bien = res.returncode == 0 and n == ok and all(conteos[k] == '0' for k in ('fail','skipped','cancelled','todo'))
        return {'estado': 'correcto' if bien else 'fallo', 'aprobadas': ok, 'total': n,
                'duracion_ms': round((time.monotonic() - t) * 1000)}


def comprobar(raiz, node, cache, vigentes, prueba=PRUEBA):
    if not node:
        return {'estado': 'falta_node'}
    try:
        if prueba == MOTOR:
            archivos = {n: (raiz / n).read_bytes() for n in (MOTOR, 'juego/juego.js', 'juego/fluidez32.mjs')}
        elif prueba == RATTLE:
            archivos = {n: (raiz / n).read_bytes() for n in (RATTLE, 'juego/rattle32.mjs')}
        elif prueba == ADA:
            archivos = {n: (raiz / n).read_bytes() for n in (ADA, 'ia32.js')}
        elif prueba == PRUEBA:
            # Las webs de artistas incluyen ambos scripts. Seguir el que carga la prueba.
            contenido = (raiz / PRUEBA).read_bytes()
            nombres = [n for n in ('ia32.js', 'conversar32.js') if ('../' + n).encode() in contenido]
            if len(nombres) != 1:
                return {'estado': 'entrada_no_identificada'}
            archivos = {nombres[0]: (raiz / nombres[0]).read_bytes(), PRUEBA: contenido}
        else:
            return {'estado': 'entrada_no_identificada'}
        info = Path(node).stat()
        firma = hashlib.sha256(Path(__file__).read_bytes())
        firma.update(f'{info.st_ino}/{info.st_size}/{info.st_mtime_ns}'.encode())
        for nombre, contenido in archivos.items():
            firma.update(nombre.encode() + hashlib.sha256(contenido).digest())
        clave = firma.hexdigest()
        respuesta = vigentes.get(clave, cache.get(clave))
        previo = (isinstance(respuesta, dict) and respuesta.get('estado') in ('correcto', 'fallo')
                  and type(respuesta.get('total')) is int and respuesta['total'] > 0
                  and type(respuesta.get('aprobadas')) is int
                  and 0 <= respuesta['aprobadas'] <= respuesta['total']
                  and (respuesta['estado'] != 'correcto' or respuesta['aprobadas'] == respuesta['total']))
        if not previo:
            respuesta = suite(node, archivos)
        if any((raiz / n).read_bytes() != b for n, b in archivos.items()):
            return {'estado': 'revision_en_cambio'}
        if respuesta['estado'] in ('correcto', 'fallo'):
            vigentes[clave] = respuesta
        return dict(respuesta, version=clave, reutilizado=previo)
    except OSError:
        return {'estado': 'lectura_incompleta'}


def guardar(destino, datos):
    with tempfile.NamedTemporaryFile('w', dir=destino.parent, delete=False) as archivo:
        json.dump(datos, archivo, separators=(',', ':'))
    os.replace(archivo.name, destino)


def medir(raices, carpeta, fuente, previa, node):
    ruta = carpeta / 'estado.json'
    estado = leer_json(ruta)
    marcas, cache = estado.get('marcas', {}), estado.get('cache', {})
    vigentes = {}
    resultados = [comprobar(r, node, cache, vigentes) for r in raices]
    hora = int(time.time())
    presupuesto = cuotas(leer_json(fuente), hora, marcas)
    lectura = cpu()
    informe = {'utc_s': hora, 'equipo': recursos(previa, lectura, carpeta),
               'dot32': resultados, 'cuotas': presupuesto or 'sin_verificar'}
    guardar(ruta, {'marcas': marcas, 'cache': vigentes, 'ultima': informe})
    return informe, lectura


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--continuo', action='store_true', help='Muestreo cada cinco minutos')
    parser.add_argument('--cuotas', type=Path, help='Lectura privada acumulada por servicio')
    parser.add_argument('repos', nargs='*', type=Path, default=[Path(__file__).resolve().parents[1]])
    args = parser.parse_args()
    carpeta = Path(os.getenv('XDG_STATE_HOME') or Path.home() / '.local/state') / 'monitor-dot32'
    carpeta.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (carpeta / 'activo.lock').open('a') as bloqueo:
        try:
            fcntl.flock(bloqueo, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print('Ya hay un monitor Dot32 activo.', file=sys.stderr)
            return 2
        terminar = threading.Event()
        for sig in (signal.SIGTERM, signal.SIGINT):
            signal.signal(sig, lambda *_: terminar.set())
        previa = cpu()
        if terminar.wait(0.2):
            return 0
        while not terminar.is_set():
            t = time.monotonic()
            informe, previa = medir(args.repos, carpeta, args.cuotas, previa, shutil.which('node'))
            print(json.dumps(informe, separators=(',', ':')), flush=True)
            if not args.continuo:
                return int(any(p['estado'] != 'correcto' for p in informe['dot32']))
            terminar.wait(max(1, INTERVALO - (time.monotonic() - t)))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
