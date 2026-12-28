"""Optimización opcional de la cola SQLite privada de Servidor32. Sin acceso a mensajes."""
import argparse
import json
from pathlib import Path
import sqlite3
from contextlib import closing

SIGUIENTE="select rowid from jobs where state='queued' and attempt<2 order by rowid limit 1"
ACTIVAS="select count(*) from jobs where state in ('queued','running')"
INDICE='idx_servidor32_estado_v1'


def pasos(db,consulta):
    # EXPLAIN no necesita leer los datos de las filas.
    return [r[3] for r in db.execute('EXPLAIN QUERY PLAN '+consulta)]


def optimizar(db,aplicar=False):
    if [r[1] for r in db.execute('pragma table_info(jobs)')]!=['id','role','task','prompt','state','attempt','result']:
        raise ValueError('Esquema de Servidor32 incompatible')
    antes=[pasos(db,q) for q in (SIGUIENTE,ACTIVAS)]
    if not aplicar or all(any('SEARCH' in p for p in plan) for plan in antes):
        return dict(cambio=False,planes=antes)
    with db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('CREATE INDEX IF NOT EXISTS '+INDICE+' ON jobs(state)')
        despues=[pasos(db,q) for q in (SIGUIENTE,ACTIVAS)]
        if not all(any('SEARCH' in p for p in plan) for plan in despues):
            raise ValueError('No se verificó la mejora. Se revierte la transacción.')
    return dict(cambio=True,antes=antes,planes=despues)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path)
    p.add_argument('--aplicar',action='store_true')
    args=p.parse_args()
    uri=args.base.resolve(strict=True).as_uri()+('?mode=rw' if args.aplicar else '?mode=ro')
    with closing(sqlite3.connect(uri,uri=True,timeout=1)) as db:
        print(json.dumps(optimizar(db,args.aplicar),ensure_ascii=False))
