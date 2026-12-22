"""Triangulación conservadora de una cuadrícula XYZ organizada.
No interpola, rellena ni modifica vértices. Índices originales = fila*W+columna.
"""
import numpy as np


def triangulate_grid(xyz, mask, rgb=None, depth=None, *, max_edge=.15,
                     max_jump=.08, max_relative=.05, min_area=1e-10,
                     flip_winding=False):
    """Devuelve dict: vertices, triangles (índices compactos), rgb, original_index.
    Toda la salida se restringe a vértices referenciados por triángulos.
    """
    xyz = np.asarray(xyz)
    mask = np.asarray(mask)
    if xyz.ndim != 3 or xyz.shape[-1] != 3 or xyz.dtype.kind not in "iuf":
        raise ValueError("xyz debe ser HxWx3 real")
    h, w = xyz.shape[:2]
    if mask.shape != (h, w) or mask.dtype.kind != "b":
        raise ValueError("mask debe ser HxW bool")
    if rgb is not None:
        rgb = np.asarray(rgb)
        if rgb.shape != xyz.shape or rgb.dtype.kind not in "iuf":
            raise ValueError("rgb debe ser HxWx3 real")
    dep = np.asarray(xyz[..., 2] if depth is None else depth)
    if dep.shape != (h, w) or dep.dtype.kind not in "iuf":
        raise ValueError("depth debe ser HxW real")
    bounds = (max_edge, max_jump, max_relative, min_area)
    if not all(np.isfinite(v) and v >= 0 for v in bounds) or max_edge <= 0:
        raise ValueError("umbrales deben ser finitos y no negativos; max_edge > 0")
    flat = xyz.reshape(-1, 3)
    colors = None if rgb is None else rgb.reshape(-1, 3)
    p = flat.astype(np.float64, copy=False)
    z = dep.reshape(-1).astype(np.float64, copy=False)
    valid = mask.ravel() & np.isfinite(p).all(axis=1) & np.isfinite(z)
    if colors is not None:
        valid &= np.isfinite(colors).all(axis=1)

    grid = np.arange(h*w, dtype=np.int64).reshape(h, w)
    a = grid[:-1, :-1].ravel()
    b = grid[:-1, 1:].ravel()
    c = grid[1:, :-1].ravel()
    d = grid[1:, 1:].ravel()
    # Sustituye únicamente en un buffer de cálculo; jamás exporta estos ceros.
    safe_p = np.where(valid[:, None], p, 0.)
    safe_z = np.where(valid, z, 0.)

    def edge(i, j):
        delta = safe_p[i] - safe_p[j]
        dist = np.hypot(np.hypot(delta[:, 0], delta[:, 1]), delta[:, 2])
        jump = np.abs(safe_z[i] - safe_z[j])
        limit = max_jump + max_relative * np.minimum(np.abs(safe_z[i]), np.abs(safe_z[j]))
        ok = valid[i] & valid[j] & np.isfinite(dist) & np.isfinite(jump)
        return ok & (dist <= max_edge) & (jump <= limit), dist

    def accepted(i, j, k, ij, jk, ki):
        cross = np.cross(safe_p[j] - safe_p[i], safe_p[k] - safe_p[i])
        area = .5 * np.hypot(np.hypot(cross[:, 0], cross[:, 1]), cross[:, 2])
        return ij & jk & ki & np.isfinite(area) & (area > min_area)

    with np.errstate(over="ignore", invalid="ignore"):
        ab,_ = edge(a,b); bd,_ = edge(b,d); dc,_ = edge(d,c); ca,_ = edge(c,a)
        ad, len_ad = edge(a,d); bc, len_bc = edge(b,c)
        ok0 = accepted(a,b,d,ab,bd,ad)
        ok1 = accepted(a,d,c,ad,dc,ca)
        ok2 = accepted(a,b,c,ab,bc,ca)
        ok3 = accepted(b,d,c,bd,dc,bc)
    count_ad = ok0.astype(np.uint8) + ok1
    count_bc = ok2.astype(np.uint8) + ok3
    choose_ad = (count_ad > count_bc) | ((count_ad == count_bc) & (len_ad <= len_bc))
    candidates = np.stack((np.column_stack((a,b,d)), np.column_stack((a,d,c)),
                           np.column_stack((a,b,c)), np.column_stack((b,d,c))), axis=1)
    chosen = np.column_stack((ok0 & choose_ad, ok1 & choose_ad,
                              ok2 & ~choose_ad, ok3 & ~choose_ad))
    tris = candidates[chosen]
    if flip_winding:
        tris = tris[:, [0,2,1]]
    indices, inverse = np.unique(tris, return_inverse=True)
    return dict(vertices=flat[indices].copy(),
                triangles=inverse.reshape(-1,3),
                rgb=None if colors is None else colors[indices].copy(),
                original_index=indices)
