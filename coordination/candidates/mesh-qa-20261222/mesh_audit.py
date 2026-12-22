#!/usr/bin/env python3
"""Auditor sintético de mallas triangulares JSON; no renderiza ni modifica la malla."""
import argparse
from collections import Counter
import json
import math
import sys
from pathlib import Path

def fallo(mensaje):
    return {"ok": False, "errores": [mensaje], "advertencias": [],
            "estadisticas": {}}

def unico(pares):
    obj = {}
    for k, v in pares:
        if k in obj:
            raise ValueError("clave JSON repetida: "+k)
        obj[k] = v
    return obj

def area(a,b,c):
    u = [b[j]-a[j] for j in range(3)]
    v = [c[j]-a[j] for j in range(3)]
    if not all(math.isfinite(x) for x in u+v):
        return None
    cruz = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    if not all(math.isfinite(x) for x in cruz):
        return None
    resultado = math.hypot(*(x/2 for x in cruz))
    return resultado if math.isfinite(resultado) else None

def auditar(doc, epsilon=1e-12):
    if type(epsilon) not in (int,float) or not math.isfinite(epsilon) or epsilon < 0:
        return fallo("epsilon inválido: debe ser finito y no negativo")
    if not isinstance(doc,dict):
        return fallo("la raíz debe ser un objeto JSON")
    vertices, faces = doc.get("vertices"), doc.get("faces")
    if not isinstance(vertices,list) or not isinstance(faces,list):
        return fallo("vertices y faces deben ser listas")
    errores, avisos = [], []
    if not vertices: errores.append("malla sin vértices")
    if not faces: errores.append("malla sin caras")
    puntos = []
    for i,p in enumerate(vertices):
        try:
            if not isinstance(p,list) or len(p)!=3 or any(type(x) not in (int,float) for x in p):
                raise ValueError()
            coords = tuple(float(x) for x in p)
            if not all(math.isfinite(x) for x in coords):
                raise ValueError()
        except (ValueError,OverflowError):
            coords = None
            errores.append("vértice inválido: "+str(i))
        puntos.append(coords)
    usadas, conocidas, aristas = set(),set(),Counter()
    degeneradas = duplicadas = areas_no_finitas = 0
    for n,f in enumerate(faces):
        if not isinstance(f,list) or len(f)!=3 or any(type(i) is not int or not 0 <= i < len(puntos) for i in f):
            errores.append("índices inválidos en cara "+str(n))
            continue
        if any(puntos[i] is None for i in f):
            errores.append("cara referencia vértice inválido: "+str(n))
            continue
        usadas.update(f)
        canon = tuple(sorted(f))
        if canon in conocidas:
            duplicadas += 1
            errores.append("cara duplicada: "+str(n))
        conocidas.add(canon)
        if len(set(f)) < 3:
            degeneradas += 1
            errores.append("cara degenerada (índices repetidos): "+str(n))
            continue
        for i in range(3):
            aristas[tuple(sorted((f[i],f[(i+1)%3])))] += 1
        calculada = area(*(puntos[i] for i in f))
        if calculada is None:
            areas_no_finitas += 1
            errores.append("área no finita: cara "+str(n))
        elif calculada <= epsilon:
            degeneradas += 1
            errores.append("cara degenerada (área <= epsilon): "+str(n))
    no_manifold = sorted(e for e,n in aristas.items() if n > 2)
    for e in no_manifold:
        errores.append("arista no manifold (>2 caras): "+str(e))
    sueltos = sorted(i for i,p in enumerate(puntos) if p is not None and i not in usadas)
    if sueltos:
        avisos.append("vértices sin utilizar: "+str(len(sueltos)))
    return {"ok": not errores, "errores":errores, "advertencias":avisos,
            "estadisticas":{"vertices":len(vertices),"caras":len(faces),"degeneradas":degeneradas,
                           "duplicadas":duplicadas,"areas_no_finitas":areas_no_finitas,
                           "aristas_no_manifold":len(no_manifold),"vertices_sueltos":len(sueltos)}}

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("archivo",nargs="?",help="ruta JSON; stdin si se omite")
    ap.add_argument("--epsilon",type=float,default=1e-12,help="área mínima admisible")
    args=ap.parse_args()
    try:
        contenido=Path(args.archivo).read_text(encoding="utf-8") if args.archivo else sys.stdin.read()
        doc=json.loads(contenido,object_pairs_hook=unico,
                       parse_constant=lambda x: (_ for _ in ()).throw(ValueError("valor JSON no finito: "+x)))
        resultado=auditar(doc,args.epsilon)
    except (OSError,ValueError,OverflowError,RecursionError) as exc:
        resultado=fallo("entrada inválida: "+str(exc))
    print(json.dumps(resultado,ensure_ascii=False,allow_nan=False))
    return 0 if resultado["ok"] else 1

if __name__=="__main__":
    raise SystemExit(main())
