"""Adaptador de triangulate_grid a Unity JsonUtility (JSON canónico v1).
Claves en orden: vertices, triangles, original_index, colors (opcional).
XYZ float32, unidades del origen. RGB/RGBA uint8; alpha=255.
Sin RGB se omite colors. No se inventa color.
"""
import json
from pathlib import Path
import numpy as np

MAX_COORD = 1e6
MIN_AREA = 1e-10
MAX_I32 = 2**31-1


def build_payload(result, *, precision_tol=1e-5):
    xyz = np.asarray(result["vertices"])
    tris = np.asarray(result["triangles"])
    ids = np.asarray(result["original_index"])
    rgb = result.get("rgb")
    if (not np.isfinite(precision_tol)) or precision_tol < 0:
        raise ValueError("precision_tol inválida")
    if xyz.ndim != 2 or xyz.shape[1] != 3 or xyz.dtype.kind not in "iuf":
        raise ValueError("vertices debe ser Nx3 real")
    n = len(xyz)
    if n < 3 or n > MAX_I32:
        raise ValueError("Se necesita una malla no vacía con tamaño int32")
    if tris.ndim != 2 or tris.shape[1] != 3 or tris.dtype.kind not in "iu" or not len(tris):
        raise ValueError("triangles debe ser Mx3 entero no vacío")
    if tris.size > MAX_I32 or np.any(tris < 0) or np.any(tris >= n):
        raise ValueError("índice de triángulo fuera de rango")
    if (ids.shape != (n,) or ids.dtype.kind not in "iu" or np.any(ids < 0)
            or np.any(ids > MAX_I32) or len(np.unique(ids)) != n):
        raise ValueError("original_index debe ser único e int32 no negativo")
    if not np.isfinite(xyz).all() or np.any(np.abs(xyz.astype(np.float64)) > MAX_COORD):
        raise ValueError("XYZ no finito o fuera de rango espacial")
    # Utiliza precisión extendida para detectar pérdida incluso en entradas float64.
    xyz32 = xyz.astype(np.float32)
    if np.any(np.abs(xyz.astype(np.longdouble)-xyz32.astype(np.longdouble)) > precision_tol):
        raise ValueError("pérdida de precisión float32 superior a tolerancia")
    t = tris.astype(np.int64)
    if (np.any(t[:,0]==t[:,1]) or np.any(t[:,1]==t[:,2]) or np.any(t[:,0]==t[:,2])):
        raise ValueError("triángulo con índice repetido")
    p = xyz32.astype(np.float64)[t]
    area = .5*np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)
    if not np.isfinite(area).all() or np.any(area <= MIN_AREA):
        raise ValueError("triángulo degenerado tras conversión float32")
    out = {"vertices":[dict(zip(("x","y","z"), map(float,row))) for row in xyz32],
           "triangles":t.ravel().tolist(), "original_index":ids.astype(np.int64).tolist()}
    if rgb is not None:
        rgb = np.asarray(rgb)
        if rgb.shape != (n,3) or rgb.dtype != np.uint8:
            raise ValueError("rgb debe ser Nx3 uint8 original")
        out["colors"] = [dict(r=int(r),g=int(g),b=int(b),a=255) for r,g,b in rgb]
    return out


def export_unity_mesh(result, destination, *, precision_tol=1e-5):
    """Escribe exclusivamente un archivo nuevo, jamás sobrescribe."""
    payload = build_payload(result, precision_tol=precision_tol)
    destination = Path(destination)
    if destination.suffix.lower() != ".json":
        raise ValueError("destino debe terminar en .json")
    created = False
    try:
        with destination.open("x", encoding="utf-8", newline="\n") as file:
            created = True
            json.dump(payload, file, allow_nan=False, separators=(",",":"))
            file.write("\n")
    except BaseException:
        # Solo se elimina un destino creado en esta llamada.
        if created:
            destination.unlink(missing_ok=True)
        raise
    return destination
