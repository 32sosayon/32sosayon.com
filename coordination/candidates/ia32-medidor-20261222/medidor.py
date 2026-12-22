#!/usr/bin/env python3
"""Sonda CPU sintética. No inventario, red, GPU ni servicio."""
import argparse, hashlib, json, os, resource, subprocess, sys, time
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path

JOBS=((1,5000),(2,10000),(3,15000),(4,20000),(5,25000))
BUDGET=3.0
def work(seed,n):
    x=seed
    out=bytearray(n*4)
    for i in range(n):
        x=(1664525*x+1013904223)&0xffffffff
        out[4*i:4*i+4]=x.to_bytes(4,"little")
    return hashlib.sha256(out).hexdigest()

def child(index):
    resource.setrlimit(resource.RLIMIT_CPU,(1,1))
    seed,n=JOBS[index]
    digest=work(seed,n)
    r=resource.getrusage(resource.RUSAGE_SELF)
    print(json.dumps(dict(checksum_sha256=digest, cpu_segundos=round(r.ru_utime+r.ru_stime,6),
                          rss_pico_kib=r.ru_maxrss)))

def cost(rate,currency,wall):
    if rate is None:
        return {"configurado":False,"estimado":None}
    try:
        v=Decimal(rate)
        if not v.is_finite() or v<0 or v>1000000 or not currency or len(currency)!=3 or not currency.isascii() or not currency.isalpha():
            raise ValueError
    except (InvalidOperation,ValueError):
        raise ValueError("Tarifa hipotética inválida") from None
    return {"configurado":True,"moneda":currency.upper(),"tarifa_por_hora":str(v),
            "estimado":str((v*Decimal(str(wall))/3600).quantize(Decimal("0.000001")))}

def measure(rate=None,currency=None):
    # Validate assumptions before spending CPU.
    cost(rate,currency,0)
    start=time.monotonic()
    tasks=[]
    for i,(seed,n) in enumerate(JOBS):
        t=time.monotonic()
        remaining=start+BUDGET-t
        if remaining<=0: break
        try:
            p=subprocess.run([sys.executable,"-I","-B",str(Path(__file__).resolve()),"--interno",str(i)],
                 stdin=subprocess.DEVNULL,capture_output=True,text=True,check=True,timeout=min(1.,remaining),
                 env={"PATH":"/usr/bin:/bin","LC_ALL":"C.UTF-8"})
            stats=json.loads(p.stdout)
        except (subprocess.SubprocessError,ValueError):
            tasks.append({"id":i+1,"error":"timeout o tarea no completada"})
            break
        tasks.append(dict(id=i+1,semilla=seed,iteraciones=n,pared_segundos=round(time.monotonic()-t,6),**stats))
    total=round(time.monotonic()-start,6)
    return {"fecha_utc":datetime.now(timezone.utc).isoformat(),"ambiente":"nube de prueba no comercial",
            "medido":{"trabajos":tasks,"completados":sum("checksum_sha256" in t for t in tasks),"pared_total_segundos":total},
            "hipotetico":{"costo_computo":cost(rate,currency,total),"costos_excluidos":["almacenamiento","transferencia","impuestos"]},
            "confianza":"limitada: cinco trabajos sintéticos seriales; sin extrapolar p95 ni producción",
            "capacidad_vendible":0,"infraestructura_comercial_verificada":False}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--tarifa-hora")
    p.add_argument("--moneda")
    p.add_argument("--interno",type=int,choices=range(len(JOBS)),help=argparse.SUPPRESS)
    a=p.parse_args()
    if a.interno is not None:
        child(a.interno)
        return 0
    try:
        data=measure(a.tarifa_hora,a.moneda)
    except ValueError as e:
        p.error(str(e))
    print(json.dumps(data,ensure_ascii=False,indent=2))
    return 0 if data["medido"]["completados"]==len(JOBS) else 1

if __name__=="__main__":
    raise SystemExit(main())
