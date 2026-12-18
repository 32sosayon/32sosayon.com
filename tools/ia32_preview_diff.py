#!/usr/bin/env python3
"""Produce un diff revisable para una sección experimental. No escribe archivos."""
import argparse
import difflib
import json
import re
import sys
from pathlib import Path

TARGET = "coordination/preview/tema.json"
ROOT = Path(__file__).resolve().parents[1]
KEYS = {"titulo","subtitulo","boton","acento","intensidad","calidad"}
LIMIT = 16384

def validate(changes):
    if type(changes) is not dict or not changes.keys()<=KEYS:raise ValueError("Campos de propuesta no admitidos.")
    for key,v in changes.items():
        if key in {"titulo","subtitulo","boton"}:
            ok = type(v) is str and 1<=len(v.strip())<={"titulo":65,"subtitulo":120,"boton":24}[key] and all(c not in "<>" and ord(c)>=32 and ord(c)!=127 for c in v)
        elif key=="acento":ok=type(v)is str and re.fullmatch(r"#[0-9a-fA-F]{6}",v)
        elif key=="intensidad":ok=type(v)is int and 0<=v<=100
        else:ok=type(v)is str and v in {"ligera","equilibrada","alta"}
        if not ok:raise ValueError("Valor no admitido para "+key)
    return changes

def read_local(path):
    with path.open("rb") as f:data=f.read(LIMIT+1)
    if len(data)>LIMIT:raise ValueError("Archivo demasiado grande.")
    return data.decode("utf-8")

def diff(base,proposal):
    current=validate(json.loads(base))
    if current.keys()!=KEYS:raise ValueError("La configuración base está incompleta.")
    if type(proposal)is not dict or type(proposal.get("version"))is not int or proposal["version"]!=1:
        raise ValueError("Versión de propuesta inválida.")
    if not set(proposal)<={"version","motor","cambios","actual","ms"}:raise ValueError("Se rechazó una propiedad ajena al esquema de propuestas.")
    changes=validate(proposal.get("cambios"))
    if "actual" in proposal and validate(proposal["actual"])!=current:
        raise ValueError("La propuesta se generó para otra base. Repite con los valores vigentes.")
    update={**current,**changes}
    if current==update:return ""
    body=json.dumps(update,ensure_ascii=False,indent=2)+"\n"
    return "".join(difflib.unified_diff(base.splitlines(keepends=True),body.splitlines(keepends=True),"a/"+TARGET,"b/"+TARGET))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("propuesta",type=Path)
    args=p.parse_args()
    try:
        base=(ROOT/TARGET).resolve(strict=True)
        if not base.is_relative_to(ROOT):raise ValueError("La base experimental apunta fuera del proyecto.")
        print(diff(read_local(base),json.loads(read_local(args.propuesta))),end="")
        return 0
    except (OSError,ValueError) as exc:
        print(f"IA32 diff: {exc}",file=sys.stderr)
        return 1

if __name__=="__main__":raise SystemExit(main())
