#!/usr/bin/env python3
import argparse, datetime, hashlib, json, os, selectors, signal, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = {"mesh-qa": ("mesh-qa-20261222", ("test_mesh_audit", "test_triangulate_grid", "test_export_unity_mesh"))}
MESH_PINS = {'export_unity_mesh.py': '0165e109310f68bda8a38e25abae83c979c1df93e40c8b5d9f80ff6ef2abf7fe', 'mesh_audit.py': 'e4bdc86ff294373fb83234f87f50ac6307c29d83e2b841c1cadaabb7a3a278aa', 'test_export_unity_mesh.py': '890a1c7123e3543fe731f6b1ad6fbf8542b6637fd7a24cb0fb9b43ba6a19842f', 'test_mesh_audit.py': '8dc723deca439afb6ef45b412f428cf5b3a447e1ecec2607ec251de91f7030f0', 'test_triangulate_grid.py': 'bfa9c137d0a4c49eab842e4d573afba40d605275d2a33be5951f89c3bd9c2760', 'triangulate_grid.py': '743a575ced00afa775d2ba7f9dd7e425fe5bea4a1d98fac9f6b29a606c156c8b'}
PYTHON = "/usr/bin/python3"
LIMIT = 8192
TIMEOUT = 25

def checked_workspace(root, package):
    root = root.resolve(strict=True)
    folder = root / package
    if folder.is_symlink() or folder.resolve(strict=True).parent != root or not folder.is_dir():
        raise ValueError("Candidato fuera de la raíz o enlace.")
    for p in folder.rglob("*"):
        if p.is_symlink() or not (p.is_file() or p.is_dir()):
            raise ValueError("Candidato contiene enlaces o archivos especiales.")
    return folder

def result(command, cwd, timeout=TIMEOUT):
    streams = {k: {"hash": hashlib.sha256(), "preview": bytearray(), "bytes": 0} for k in ("stdout", "stderr")}
    started = time.monotonic()
    with subprocess.Popen(command, cwd=cwd, env={"PATH":"/usr/bin:/bin","LC_ALL":"C.UTF-8"},
                          stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          start_new_session=True) as p, selectors.DefaultSelector() as sel:
        for k in streams:
            sel.register(getattr(p,k), selectors.EVENT_READ,k)
        expired = False
        try:
            while sel.get_map():
                left = started + timeout - time.monotonic()
                if left <= 0:
                    raise TimeoutError
                for key,_ in sel.select(left):
                    chunk=os.read(key.fd,16384)
                    if not chunk:
                        sel.unregister(key.fileobj)
                        continue
                    s=streams[key.data]
                    s["hash"].update(chunk)
                    s["bytes"]+=len(chunk)
                    s["preview"].extend(chunk[:max(0,LIMIT-len(s["preview"]))])
            p.wait(timeout=max(0,started+timeout-time.monotonic()))
        except (TimeoutError,subprocess.TimeoutExpired):
            expired=True
        finally:
            if expired or p.poll() is None:
                try: os.killpg(p.pid,signal.SIGKILL)
                except ProcessLookupError: pass
                p.wait()
    return dict(codigo=p.returncode, timeout=expired, aprobado=not expired and p.returncode==0,
                duracion_ms=round((time.monotonic()-started)*1000),
                salidas={k:dict(sha256=s["hash"].hexdigest(),bytes=s["bytes"],truncado=s["bytes"]>LIMIT,
                    prefijo=s["preview"].decode("utf-8","replace"), captura_completa=not expired) for k,s in streams.items()})

def run(task):
    package, tests = REGISTRY[task]
    stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
    try:
        cwd=checked_workspace(ROOT,package)
        if task=="mesh-qa":
            actual={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in cwd.glob("*.py") if f.stat().st_size <= 131072}
            if actual != MESH_PINS:
                raise ValueError("El código Python no coincide con la versión aprobada.")
        for test in tests:
            if not (cwd / (test+".py")).is_file():
                raise ValueError("Falta un módulo aprobado.")
        # -E ignores Python environment; -s disables user site; -B leaves source unchanged.
        info=result([PYTHON,"-E","-s","-B","-X","pycache_prefix=/dev/null","-m","unittest","-q",*tests],cwd)
    except (OSError,ValueError):
        info=dict(codigo=None,timeout=False,aprobado=False,error="No se pudo iniciar el candidato aprobado.")
    return dict(tarea=task, fecha_utc=stamp, **info)

def main():
    parser=argparse.ArgumentParser()
    sub=parser.add_subparsers(dest="mode",required=True)
    sub.add_parser("list")
    call=sub.add_parser("run")
    call.add_argument("tarea",choices=REGISTRY)
    call.add_argument("--evidencia",action="store_true")
    a=parser.parse_args()
    if a.mode=="list":
        print(json.dumps({"tareas":list(REGISTRY)}))
        return 0
    evidence=run(a.tarea)
    rendered=json.dumps(evidence,ensure_ascii=True)
    if a.evidencia:
        path=Path(__file__).resolve().parent / ("evidencia-"+str(time.time_ns())+".json")
        try:
            fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
            with os.fdopen(fd,"w") as f: f.write(rendered+"\n")
        except OSError:
            print(json.dumps({"aprobado":False,"error":"No se pudo guardar evidencia exclusiva."}))
            return 1
    print(rendered)
    return 0 if evidence["aprobado"] else 1

if __name__=="__main__":
    raise SystemExit(main())
