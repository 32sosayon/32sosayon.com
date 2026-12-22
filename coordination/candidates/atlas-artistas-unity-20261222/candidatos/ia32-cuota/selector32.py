#!/usr/bin/env python3
"""Selector de políticas IA32, sin red, instalación, consumo ni compras."""
import argparse
import json
import math
import sys

NIVELES = ("local", "ligero", "intermedio", "fuerte_bajo")
TAREAS = ("rutinaria", "normal", "compleja", "bloqueo")

def objeto(v, nombre):
    if not isinstance(v, dict):
        raise ValueError(nombre + " debe ser objeto JSON")
    return v

def booleano(v, nombre):
    if type(v) is not bool:
        raise ValueError(nombre + " debe ser booleano")
    return v

def numero(v, nombre, minimo=0, maximo=100):
    if type(v) not in (float, int) or not minimo <= v <= maximo or not math.isfinite(v):
        raise ValueError(nombre + " fuera de rango")
    return v

def techo(cuota, tarea):
    # Fronteras conservadoras: 80/70/40/20 usan el tramo inferior.
    if cuota is None:
        return "ligero"
    if cuota <= 20:
        return "local"
    if cuota <= 40 or tarea == "rutinaria":
        return "ligero"
    if cuota <= 70:
        return "intermedio"
    if tarea == "bloqueo" or (cuota > 80 and tarea == "compleja"):
        return "fuerte_bajo"
    return "intermedio"

def seleccionar(datos):
    datos = objeto(datos, "entrada")
    tarea = datos.get("tarea")
    if tarea not in TAREAS:
        raise ValueError("tarea desconocida")
    candidatos = []
    motivos = {}
    for proveedor, conf in objeto(datos.get("proveedores", {}), "proveedores").items():
        if not isinstance(proveedor, str) or not proveedor.strip():
            raise ValueError("nombre de proveedor inválido")
        conf = objeto(conf, proveedor)
        local = booleano(conf.get("local", False), proveedor + ".local")
        disponible = booleano(conf.get("disponible", False), proveedor + ".disponible")
        cuota = conf.get("cuota_restante")
        if cuota is not None:
            cuota = numero(cuota, proveedor + ".cuota_restante")
        limite = "local" if local else techo(cuota, tarea)
        motivos[proveedor] = {"techo": limite, "cuota_restante": cuota, "disponible": disponible}
        for nivel, cfg in objeto(conf.get("modelos", {}), proveedor + ".modelos").items():
            if nivel not in NIVELES or (local != (nivel == "local")):
                raise ValueError("nivel incompatible: " + proveedor + "/" + nivel)
            cfg = objeto(cfg, proveedor + "/" + nivel)
            alias = cfg.get("alias")
            if not isinstance(alias, str) or not alias.strip():
                raise ValueError("alias de modelo inválido")
            activo = booleano(cfg.get("disponible", False), alias + ".disponible")
            rango = NIVELES.index(nivel)
            if disponible and activo and rango <= NIVELES.index(limite):
                if not local and cuota is not None and cuota <= 20:
                    continue
                # Primero calidad permitida; empate con mayor cuota conocida, luego nombre.
                prioridad = (10 if local and tarea == "rutinaria" else rango,
                             -1 if cuota is None else cuota)
                candidatos.append((prioridad, proveedor, nivel, alias))
    candidatos.sort(key=lambda v: (-v[0][0], -v[0][1], v[1], v[3]))
    if candidatos:
        _, proveedor, nivel, alias = candidatos[0]
        elegido = {"proveedor": proveedor, "nivel": nivel, "alias": alias,
                   "esfuerzo": "bajo" if nivel == "fuerte_bajo" else "configurado"}
    else:
        elegido = None
    colab = objeto(datos.get("colab", {}), "colab")
    solicitado = booleano(colab.get("solicitado", False), "colab.solicitado")
    cpu = booleano(colab.get("cpu_disponible", False), "colab.cpu_disponible")
    gpu = booleano(colab.get("gpu_disponible", False), "colab.gpu_disponible")
    permiso = booleano(colab.get("gpu_autorizada", False), "colab.gpu_autorizada")
    beneficio = colab.get("beneficio_medido_pct")
    if beneficio is not None:
        beneficio = numero(beneficio, "colab.beneficio_medido_pct")
    recurso = ("gpu" if gpu and permiso and beneficio is not None and beneficio > 0
               else "cpu" if cpu else "no_disponible") if solicitado else "no_solicitado"
    return {"seleccion": elegido, "estado": "prioridad_calculada" if elegido else "sin_modelo",
            "colab": recurso, "politicas": motivos, "ejecutado": False}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("entrada", nargs="?", help="JSON; si se omite, se lee stdin")
    args = ap.parse_args()
    try:
        datos = json.loads(args.entrada if args.entrada is not None else sys.stdin.read(),
                           parse_constant=lambda v: (_ for _ in ()).throw(ValueError("Número JSON inválido: "+v)))
        print(json.dumps(seleccionar(datos), ensure_ascii=False, allow_nan=False))
        return 0
    except (ValueError, TypeError, OverflowError) as e:
        print(json.dumps({"error": str(e)}, ensure_ascii=False), file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
