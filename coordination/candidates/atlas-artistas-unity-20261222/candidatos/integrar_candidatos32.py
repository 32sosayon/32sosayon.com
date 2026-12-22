#!/usr/bin/env python3
"""Integra candidatos independientes. Sin Unity, red ni sobrescritura."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import stat
import tempfile

DEST = Path('Assets/Atlas32Private/IA32Candidatos')
CRISTAL = Path('candidatos/como-esa-vez')

def relativo(v):
    p = Path(v)
    if p.is_absolute() or p.drive or not p.parts or '..' in p.parts or p.parts == ('.',):
        raise ValueError(f'Ruta relativa no permitida: {v}')
    return p

def estado(p):
    try:
        s = p.lstat()
    except FileNotFoundError:
        return None
    if stat.S_ISLNK(s.st_mode) or getattr(s, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0):
        raise ValueError(f'Enlace o punto de redirección: {p}')
    return s

def raiz(v):
    p = Path(os.path.abspath(v))
    for d in (*reversed(p.parents), p):
        s = estado(d)
        if not s or not stat.S_ISDIR(s.st_mode):
            raise ValueError(f'Directorio inválido: {d}')
    return p

def ruta(base, rel, tipo, permitir_falta=False):
    p = base
    partes = relativo(rel).parts
    for i, segmento in enumerate(partes):
        p /= segmento
        s = estado(p)
        if s is None:
            if not permitir_falta:
                raise ValueError(f'No existe: {p}')
            continue
        esperado = tipo if i == len(partes)-1 else 'dir'
        if not (stat.S_ISDIR(s.st_mode) if esperado == 'dir' else stat.S_ISREG(s.st_mode)):
            raise ValueError(f'Tipo de archivo inválido: {p}')
    if base not in p.parents:
        raise ValueError(f'Ruta fuera de raíz: {p}')
    return p

def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda: f.read(1024*1024), b''):
            h.update(b)
    return h.hexdigest()

def preparar(checkout, proyecto, cristal=CRISTAL):
    s, d = raiz(checkout), raiz(proyecto)
    if s == d or s in d.parents or d in s.parents:
        raise ValueError('Checkout y proyecto deben ser independientes')
    ruta(d, 'Assets', 'dir')
    ruta(d, 'ProjectSettings', 'dir')
    cristal = relativo(cristal)
    pares = [
        (cristal/'Cristal32PBR.shader', DEST/'Cristal32/Cristal32PBR.shader'),
        (cristal/'Editor/Cristal32AB.cs', DEST/'Cristal32/Editor/Cristal32AB.cs'),
        (cristal/'Editor/Cristal32Integrador.cs', DEST/'Cristal32/Editor/Cristal32Integrador.cs'),
        (Path('candidatos/qa-artistas/QAArtistas32.cs'), DEST/'QAArtistas/QAArtistas32.cs'),
    ]
    nombres = {b.name for _,b in pares}
    for root, dirs, files in os.walk(d/'Assets', followlinks=False):
        for nombre in nombres.intersection(files):
            raise FileExistsError(f'Posible símbolo duplicado: {Path(root)/nombre}')
    plan = []
    for a,b in pares:
        origen = ruta(s, a, 'archivo')
        destino = ruta(d, b, 'archivo', permitir_falta=True)
        if estado(destino) is not None or estado(Path(str(destino)+'.meta')) is not None:
            raise FileExistsError(f'Destino o metadato Unity ya existe: {destino}')
        plan.append((a,b,sha(origen)))
    return s,d,plan

def mkdir_seguro(base, rel):
    p = raiz(base)
    for parte in relativo(rel).parts:
        p /= parte
        try: p.mkdir()
        except FileExistsError: pass
        st = estado(p)
        if not st or not stat.S_ISDIR(st.st_mode):
            raise ValueError(f'Directorio inválido: {p}')

def integrar(checkout, proyecto, aplicar=False, cristal=CRISTAL):
    s,d,plan = preparar(checkout, proyecto, cristal)
    for a,b,h in plan:
        print(f'{"APLICAR" if aplicar else "SIMULACIÓN"}: {a} -> {b} | SHA256 {h}')
    if not aplicar: return plan
    nuevos = []
    try:
        for a,b,h in plan:
            origen = ruta(raiz(s), a, 'archivo')
            mkdir_seguro(d, b.parent)
            destino = ruta(raiz(d), b, 'archivo', permitir_falta=True)
            if estado(destino) is not None or estado(Path(str(destino)+'.meta')) is not None:
                raise FileExistsError(destino)
            with origen.open('rb') as entrada, destino.open('xb') as salida:
                st = os.fstat(salida.fileno())
                nuevos.append((b,(st.st_dev,st.st_ino)))
                shutil.copyfileobj(entrada, salida, 1024*1024)
            if sha(ruta(d,b,'archivo')) != h or sha(ruta(s,a,'archivo')) != h:
                raise IOError(f'Contenido cambió o no coincide: {b}')
        print(f'OK: {len(nuevos)} archivos copiados y verificados. No se ejecutó Unity.')
    except BaseException:
        for rel,identidad in reversed(nuevos):
            try:
                p = ruta(raiz(d), rel, 'archivo', permitir_falta=True)
                st = estado(p)
                if st and stat.S_ISREG(st.st_mode) and (st.st_dev,st.st_ino)==identidad:
                    p.unlink(); print(f'Reversión de archivo nuevo: {rel}')
                elif st: print(f'AVISO: no se revierte archivo cambiado: {rel}')
            except (OSError,ValueError) as e:
                print(f'AVISO: reversión omitida por seguridad: {rel}: {e}')
        raise
    return plan

def self_test():
    def rechazar(fn):
        try: fn()
        except (ValueError,OSError): return
        raise AssertionError('Debió rechazar')
    with tempfile.TemporaryDirectory(prefix='qa-integrar32-') as tmp:
        t=Path(tmp); s=t/'checkout'; d=t/'unity'
        (d/'Assets').mkdir(parents=True); (d/'ProjectSettings').mkdir()
        fuentes=[CRISTAL/'Cristal32PBR.shader', CRISTAL/'Editor/Cristal32AB.cs', CRISTAL/'Editor/Cristal32Integrador.cs', Path('candidatos/qa-artistas/QAArtistas32.cs')]
        for n,p in enumerate(fuentes):
            (s/p).parent.mkdir(parents=True,exist_ok=True)
            (s/p).write_text(f'contenido sintético {n}',encoding='utf-8')
        plan=integrar(s,d)
        if (d/DEST).exists(): raise AssertionError('dry-run modificó disco')
        integrar(s,d,True)
        for a,b,h in plan:
            if not sha(d/b)==sha(s/a)==h: raise AssertionError('Hash no coincide')
        rechazar(lambda: integrar(s,d,True))
        for a,b,h in plan:
            if sha(d/b)!=h: raise AssertionError('Alteró archivo existente')
        rechazar(lambda: preparar(s,d,'../externo'))
        otro=t/'unity2'; (otro/'Assets').mkdir(parents=True); (otro/'ProjectSettings').mkdir()
        try: (otro/'Assets/Atlas32Private').symlink_to(t,target_is_directory=True)
        except (OSError,NotImplementedError): print('Prueba de enlaces omitida: SO no permite crearlos')
        else:
            rechazar(lambda: integrar(s,otro,True))
            if (t/'IA32Candidatos').exists():raise AssertionError('Escapó raíz')
    print('AUTOPRUEBA SINTÉTICA OK: simulación, hashes, colisión, escape y enlace si soportado')

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('checkout',nargs='?'); ap.add_argument('proyecto',nargs='?')
    ap.add_argument('--raiz-cristal',default=str(CRISTAL))
    ap.add_argument('--apply',action='store_true',help='Autoriza crear cuatro archivos, nunca sobrescribir')
    ap.add_argument('--self-test',action='store_true')
    ns=ap.parse_args()
    if ns.self_test:
        if ns.checkout or ns.proyecto or ns.apply: ap.error('--self-test no acepta destinos ni --apply')
        self_test(); return 0
    if not ns.checkout or not ns.proyecto: ap.error('Indicar checkout y proyecto')
    try: integrar(ns.checkout,ns.proyecto,ns.apply,ns.raiz_cristal)
    except (ValueError,OSError) as e:
        print(f'ABORTADO: {e}'); return 1
    return 0
if __name__=='__main__': raise SystemExit(main())
