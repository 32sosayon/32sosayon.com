#!/usr/bin/env python3
"""Inspecciona una traza local sin enviarla a red; rAF no equivale a presentación."""
import argparse
from collections import defaultdict
import gzip
import json
import math
from pathlib import Path

SIZE=25*1024*1024
TASKS={"RunTask","ThreadControllerImpl::RunTask","GPUTask","MajorGC","FunctionCall","FireAnimationFrame"}

def numeric(x):return type(x) in {int,float} and math.isfinite(x)
def union_us(intervals):
    end=None;total=0
    for a,b in sorted(intervals):
        if end is None or a>=end:
            total+=b-a;end=b
        elif b>end:
            total+=b-end;end=b
    return total
def ms(x):return round(x/1000,3)
def inspect(events,pid=None,explicit=None):
    threads={}
    timed=[]
    for e in events:
        if not isinstance(e,dict):continue
        p,t=e.get("pid"),e.get("tid")
        if not (type(p)is int and type(t)is int):continue
        if e.get("ph")=="M" and e.get("name")=="thread_name" and isinstance(e.get("args"),dict) and e["args"].get("name")=="CrRendererMain":
            threads[p,t]="CrRendererMain"
        if e.get("ph")!="M" and numeric(e.get("ts")):timed.append(e)
    if not timed:raise ValueError("La traza no tiene eventos con tiempos válidos.")
    zero=min(e["ts"] for e in timed)
    main=[k for k in threads if pid is None or k[0]==pid]
    by_thread={}
    for k in main:
        times=sorted({e["ts"] for e in timed if (e["pid"],e["tid"])==k and e.get("name")=="FireAnimationFrame" and e.get("ph") in {"B","X","I","i"}})
        if len(times)>=2:by_thread[k]=times
    out={"proxy":"FireAnimationFrame: callback, no cuadro presentado ni tiempo GPU","hilos_renderer_con_raf":[{"pid":k[0],"tid":k[1],"callbacks":len(t)} for k,t in by_thread.items()],"resultado":"pendiente"}
    if len(by_thread)!=1:
        out["resultado"]="No hay un único renderer con callbacks. Si hay varios, selecciona el PID con --pid; no prometemos un hueco medido."
        return out
    (renderer,points),=by_thread.items()
    gap=max(zip(points,points[1:]),key=lambda w:w[1]-w[0])
    out["mayor_hueco_raf_ms"]={"inicio":ms(gap[0]-zero),"fin":ms(gap[1]-zero),"duracion":ms(gap[1]-gap[0])}
    start,end=gap if explicit is None else (zero+1000*explicit[0],zero+1000*explicit[1])
    if start>=end:raise ValueError("La ventana debe tener inicio menor que fin.")
    buckets=defaultdict(list)
    for e in timed:
        if e.get("ph")!="X" or e.get("name") not in TASKS or not numeric(e.get("dur")) or e["dur"]<=0:continue
        a=max(start,e["ts"]);b=min(end,e["ts"]+e["dur"])
        if b>a:buckets[e["pid"],e["tid"],e["name"]].append((a,b))
    stats=[{"pid":p,"tid":t,"evento":n,"en_renderer_elegido":(p,t)==renderer,"n":len(v),"max_solapado_ms":ms(max(b-a for a,b in v)),"union_en_ventana_ms":ms(union_us(v))} for (p,t,n),v in buckets.items()]
    stats.sort(key=lambda x:x["union_en_ventana_ms"],reverse=True)
    out["ventana_ms"]={"inicio":ms(start-zero),"fin":ms(end-zero),"duracion":ms(end-start)}
    out["eventos_completos_en_ventana"]=stats[:40]
    out["resultado"]="Ventana delimitada; no se atribuye causalidad ni se suman hilos o tipos de eventos."
    return out
def load(path):
    opener=gzip.open if path.suffix==".gz" else open
    with opener(path,"rb") as f:raw=f.read(SIZE+1)
    if len(raw)>SIZE:raise ValueError("La traza descomprimida excede 25 MiB.")
    data=json.loads(raw)
    events=data.get("traceEvents") if isinstance(data,dict) else data
    if not isinstance(events,list) or len(events)>250000:raise ValueError("Formato no admitido o demasiados eventos.")
    return events
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("traza",type=Path)
    p.add_argument("--pid",type=int)
    p.add_argument("--ventana-ms",nargs=2,type=float,metavar=("INICIO","FIN"),help="Relativa al primer evento con timestamp.")
    a=p.parse_args()
    try:
        if a.ventana_ms and not all(numeric(x) for x in a.ventana_ms):raise ValueError("Ventana no finita.")
        print(json.dumps(inspect(load(a.traza),a.pid,a.ventana_ms),ensure_ascii=False,indent=2))
        return 0
    except (OSError,ValueError) as e:
        print(json.dumps({"error":str(e)},ensure_ascii=False))
        return 2
if __name__=="__main__":raise SystemExit(main())
