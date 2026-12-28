#!/usr/bin/env python3
"""IA32 · comprobaciones locales, sin inferencia, publicación ni red externa."""
import argparse
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import select
import shutil
import stat
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('monitor32', ROOT / 'tools/monitor-dot32.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
STATE = Path(os.getenv('XDG_STATE_HOME') or Path.home()/'.local/state')/'monitor-dot32'
CHANNEL = STATE/'equipo.fifo'
REPORT = STATE/'equipo.json'
CHECKS = {'Rattle32':m.RATTLE, 'Dot32':m.PRUEBA, 'SkyDev32':m.MOTOR, 'Ada32':m.ADA}
# Destinatarios de un informe local, nunca nombres de ejecutores.
PROFILES = {
    'ChatGPT32':'Prioriza el siguiente cambio comprobable y sus riesgos.',
    'Claude32':'Revisa el alcance del cambio y busca regresiones.',
    'DeepSeek32':'Aísla la causa y propone una prueba mínima.',
    'Qwen32':'Propón un parche pequeño que funcione sin red.',
    'Gemini32':'Revisa el flujo en Android y los controles táctiles.',
    'Mistral32':'Compara alternativas y coste de memoria.',
    'ClaudeDuet32':'Prepara el relevo con decisiones y pendientes.',
    'SkyDev32':'Revisa tiempos de cuadro y escala.',
    'Ada32':'Revisa geometría y discontinuidades.',
    'Dot32':'Coordina una sola tarea con una prueba de cierre.',
    'Rattle32':'Comprueba contratos y permisos de las órdenes.'
}
COMMANDS = ('pause','resume','stop')


def emit(data, machine):
    if machine:
        print(json.dumps(data, ensure_ascii=False), flush=True)
        return
    if 'perfil' in data:
        print(data['perfil'], '· borrador local sin enviar ·', data['objetivo'])
    if 'estado' in data:
        print(data['estado'],data.get('paso',''), data.get('hora',''), flush=True)
    for name, r in data.get('resultados',{}).items():
        fuente = 'caché' if r.get('reutilizado') else 'Node' if 'total' in r else 'sin verificar'
        print(f"  {name:11} {r['estado']:25} {r.get('aprobadas','–')}/{r.get('total','–')} · {fuente} · {r.get('version','')[:10]}",flush=True)


def pending(channel, wait, paused):
    while select.select([channel],[],[],None if paused else max(0,wait))[0]:
        msg=os.read(channel,1)
        if msg==b's':
            return 'detenido'
        if msg==b'p':
            return 'pausado'
        if msg==b'r' and paused:
            return 'listo'
        wait=0
    return None


def supervise(channel, watch, machine):
    report={'resultados':{},'ejecutor':'node --test'}
    def publish(status, step=''):
        report.update(estado=status, paso=step, hora=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
        m.guardar(REPORT,report)
        emit(report if status in ('correcto','fallo') else dict(estado=status,paso=step), machine)
    def control(wait=0):
        command=pending(channel,wait,False)
        while command=='pausado':
            publish(command)
            command=pending(channel,0,True)
        if command=='detenido':
            publish(command)
            return True
        return False
    while True:
        start=time.monotonic()
        report['resultados']={}
        previous=m.leer_json(STATE/'estado.json').get('cache',{})
        cache=m.leer_json(STATE/'equipo-cache.json')
        if isinstance(previous,dict):
            cache.update(previous)
        current={}
        for name,test in CHECKS.items():
            if control():
                return 0
            publish('comprobando',name)
            result=m.comprobar(ROOT,shutil.which('node'),cache,current,test)
            report['resultados'][name]=result
            if name=='Rattle32' and result['estado']!='correcto':
                break
        # Conservar resultados reutilizables de las demás etapas si falló la primera.
        if len(report['resultados'])==len(CHECKS):
            m.guardar(STATE/'equipo-cache.json',current)
        ok=all(r['estado']=='correcto' for r in report['resultados'].values())
        publish('correcto' if ok else 'fallo')
        if not watch:
            return int(not ok)
        if control(max(1,m.INTERVALO-(time.monotonic()-start))):
            return 0


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['run','watch','status','profiles','handoff',*COMMANDS])
    parser.add_argument('--json',action='store_true')
    parser.add_argument('-p','--profile',default='Dot32',choices=PROFILES)
    args=parser.parse_args()
    if args.action=='profiles':
        print(json.dumps(PROFILES,ensure_ascii=False,indent=None if args.json else 2))
        return 0
    os.umask(0o077)
    STATE.mkdir(mode=0o700,parents=True,exist_ok=True)
    if STATE.is_symlink() or STATE.stat().st_uid!=os.getuid() or STATE.stat().st_mode & 0o077:
        parser.error('Se necesita un directorio privado del usuario.')
    with (STATE/'activo.lock').open('a') as lock:
        try:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            busy=False
        except BlockingIOError:
            busy=True
        if args.action in ('status','handoff'):
            report=m.leer_json(REPORT)
            if not report:
                emit({'estado':'sin informe'},args.json)
                return 1
            if not busy:
                report['estado']='última ejecución · '+report['estado']
            if args.action=='handoff':
                report.update(perfil=args.profile,objetivo=PROFILES[args.profile],enviado=False)
            emit(report,args.json)
            return 0
        if args.action in COMMANDS:
            if not busy:
                emit({'estado':'sin supervisor activo'},args.json)
                return 1
            fd=os.open(CHANNEL,os.O_WRONLY|os.O_NONBLOCK|os.O_NOFOLLOW)
            try:
                if not stat.S_ISFIFO(os.fstat(fd).st_mode):
                    return 1
                os.write(fd,args.action[0].encode())
            finally:
                os.close(fd)
            emit({'estado':'solicitud local · '+args.action},args.json)
            return 0
        if busy:
            emit({'estado':'monitor ocupado'},args.json)
            return 1
        CHANNEL.unlink(missing_ok=True)
        os.mkfifo(CHANNEL,0o600)
        channel=os.open(CHANNEL,os.O_RDWR|os.O_NONBLOCK|os.O_NOFOLLOW)
        try:
            return supervise(channel,args.action=='watch',args.json)
        finally:
            os.close(channel)
            CHANNEL.unlink(missing_ok=True)


if __name__=='__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
    except OSError as error:
        print('Revisa el supervisor local y sus permisos.',error.errno,file=sys.stderr)
        sys.exit(1)
