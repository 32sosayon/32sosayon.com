#!/usr/bin/env python3
"""NPC shader. Candidato de revisión; no lo aplica automáticamente a ningún juego."""
from pathlib import Path
from hashlib import sha1
import sys
BASE = "b813a168d5984604b510da81a754043be986920e"
OLD = b"if(vC<.5&&vD.y>1.2){float k=smoothstep(.05,.0,abs(vD.y-1.52))*.0;c*=1.-k;}"
NEXT = b"diffuseColor.rgb=c*(luz(vW,N)+noc(vW,N));"
def candidate(data):
    actual = sha1(f"blob {len(data)}\0".encode()+data).hexdigest()
    if actual != BASE:
        raise ValueError(f"No aplicar: blob distinto de la fuente revisada ({actual})")
    if data.count(OLD) != 1 or data.count(OLD+NEXT) != 1:
        raise ValueError("Ancla no unívoca")
    before, after = data.split(OLD)
    patched = before+after
    assert patched[:len(before)] == before and patched[len(before):] == after
    assert len(data)-len(patched)==len(OLD) and NEXT in patched
    return patched
if __name__ == "__main__":
    if len(sys.argv) not in (2,3):
        raise SystemExit("Uso: python3 npc-shader.py vida.base.js [vida.copia.mjs]")
    out = candidate(Path(sys.argv[1]).read_bytes())
    if len(sys.argv)==3:
        with Path(sys.argv[2]).open("xb") as f:
            f.write(out)
    print("Guard + única eliminación de bytes: OK")
# Se ejecutó node --check en la copia generada.
# Fixture Mesa OpenGL ES 3.2 del fragmento literal: misma RGBA en base/candidato
# para piel alta / piel baja / texturas de ropa y pelo. Valores:
# (146,112,93,255), (146,112,93,255), (12,16,27,255), (4,4,3,255), (6,9,12,255).
# No se verificó el runtime WebGL del juego. No se cambia textura ni color.
