"""IA32 local-only, interactive DeskDive helper. Not a network or model tool."""
from __future__ import annotations
import json, os, stat, subprocess, sys
from pathlib import Path

MAX_REPORT = 16384
ENV_KEYS = ('HOME','USER','LOGNAME','LANG','LC_ALL','LC_CTYPE','TERM','DISPLAY',
            'WAYLAND_DISPLAY','XDG_RUNTIME_DIR','XDG_SESSION_TYPE','XAUTHORITY',
            'DBUS_SESSION_BUS_ADDRESS','XDG_CONFIG_HOME','XDG_DATA_HOME')

def local_binary(home=None):
    root = Path(home) if home is not None else Path.home()
    p = root / '.local' / 'bin' / 'deskdive'
    try:
        st = p.lstat()
        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o022 or not st.st_mode & 0o100:
            return None
    except (OSError, AttributeError):
        return None
    return p

def safe_env(source=None):
    source = os.environ if source is None else source
    env = {k: source[k] for k in ENV_KEYS if k in source}
    env['PATH'] = '/usr/bin:/bin:' + str(Path.home() / '.local' / 'bin')
    return env

def status(home=None, runner=subprocess.run, source=None):
    p = local_binary(home)
    if not p:
        return {'instalado':False,'pantalla':False,'diagnostico':'no instalado o archivo inseguro'}
    env = safe_env(source); screen = bool(env.get('DISPLAY') or env.get('WAYLAND_DISPLAY'))
    result = {'instalado':True,'pantalla':screen,'diagnostico':'no disponible'}
    try:
        q = runner([str(p),'doctor','--json'],timeout=8,check=False,
                   stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env)
        if q.returncode != 0 or not isinstance(q.stdout,bytes) or len(q.stdout)>MAX_REPORT:
            return result
        data=json.loads(q.stdout)
        if not isinstance(data,dict) or data.get('status') not in ('ok','issues','healthy','ready'):
            return result
        checks=data.get('checks')
        if not isinstance(checks,list): return result
        passed=sum(isinstance(c,dict) and c.get('ok') is True for c in checks)
        result.update(diagnostico='listo' if passed==len(checks) and screen and checks else 'requiere revisión',comprobaciones=len(checks),aprobadas=passed)
    except (OSError,ValueError,subprocess.SubprocessError,RecursionError):
        pass
    return result

def session_status(home=None, runner=subprocess.run, source=None):
    """Read daemon status only. Never resumes, records, observes or acts."""
    out={'sesion':'no disponible','pausa':None,'grabacion':'no disponible','modo':'desconocido'}
    p=local_binary(home)
    if not p:return out
    try:
        q=runner([str(p),'daemon','status','--json'],timeout=5,check=False,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=safe_env(source))
        if q.returncode!=0 or not isinstance(q.stdout,bytes) or len(q.stdout)>MAX_REPORT:return out
        d=json.loads(q.stdout)
        if not isinstance(d,dict) or not isinstance(d.get('status'),dict):return out
        s=d['status']; session=s.get('session') or {}; rec=s.get('recording') or {}; settings=s.get('settings') or {}
        if not all(isinstance(v,dict) for v in (session,rec,settings)):return out
        state=session.get('state'); out['sesion']=state if state in ('active','paused','terminated','reviewing','idle','stopped') else 'desconocido'
        cause=session.get('pause_cause'); values=list(cause.values()) if isinstance(cause,dict) else [cause]
        if 'evidence_unavailable' in values:out['pausa']='Falta evidencia de pantalla; volver a observar y reanudar manualmente.'
        elif any(v in ('physical_input','physical','user_input') for v in values if isinstance(v,str)):out['pausa']='Tomaste el control físico; reanuda manualmente.'
        elif out['sesion']=='paused':out['pausa']='Pausa de seguridad o usuario; comprueba DeskDive y reanuda manualmente.'
        rs=rec.get('state');out['grabacion']=rs if rs in ('idle','recording','unavailable','stopped') else 'desconocido'
        if rec.get('error_code')=='no_ffmpeg':out['grabacion']='FFmpeg no detectado por servicio'
        mode=settings.get('mode');out['modo']=mode if mode in ('step_confirm','standard','dry_run','guide') else 'desconocido'
    except (OSError,ValueError,subprocess.SubprocessError,RecursionError,TypeError):pass
    return out

def status_report():
    return {**status(),**session_status()}

def open_ui(home=None, source=None, *, interactive=None, execute=os.execve):
    # A website, scheduler, model output or noninteractive pipe must not trigger a desktop agent.
    if interactive is None:
        interactive=sys.stdin.isatty() and sys.stdout.isatty()
    p=local_binary(home); env=safe_env(source)
    if not interactive or not p or not (env.get('DISPLAY') or env.get('WAYLAND_DISPLAY')):
        return 2
    # No model/provider credentials, MCP registration, remote routes, desktop_act or CLI actions.
    execute(str(p),[str(p),'ui'],env)
    return 0

def command_escritorio(args):
    if args.accion == 'estado':
        print(json.dumps(status_report(),ensure_ascii=False));return 0
    if args.accion == 'abrir':
        n=open_ui()
        if n: print('Abre DeskDive desde una terminal gráfica local e interactiva.',file=sys.stderr)
        return n
    return 2

def add_parser(sub):
    p=sub.add_parser('escritorio',help='DeskDive local: consultar estado o abrir interfaz manual')
    p.add_argument('accion',choices=('estado','abrir'))
    p.set_defaults(func=command_escritorio)
