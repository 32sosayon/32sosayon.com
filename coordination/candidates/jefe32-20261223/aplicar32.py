#!/usr/bin/env python3
# aplicar32.py · Aplica a juego/juego.js los candidatos de Claude (rayos32, parkour32, evolucion32, jefe32) por anclas de texto,
# para que sirvan aunque juego.js cambie. Cada ancla debe existir (las del shader pueden repetirse: se cambian todas).
# Uso: python3 aplicar32.py ruta/juego.js [rayos] [parkour] [evolucion] [jefe]   (sin nombres = todos; jefe incluye parkour y evolución)
import sys
from pathlib import Path
def cambiar(s, a, n, todas=False):
    k = s.count(a)
    if k == 0 or (k > 1 and not todas): raise SystemExit(f"ancla {'ausente' if k == 0 else 'repetida'}: {a[:70]}")
    return s.replace(a, n)
def rayos(s):
    s = cambiar(s, "import { crearCielo } from './cielo.js'", "import { crearCielo } from './cielo.js'\nimport { crearRayos32 } from './rayos32.mjs'")
    s = cambiar(s, "aoK: { value: 0 }, tAO", "aoK: { value: 0 }, tR: { value: null }, rk: { value: 0 }, tAO")
    s = cambiar(s, "col*=ex;", "col+=texture2D(tR,w).rgb*rk;col*=ex;", True)
    s = cambiar(s, "uniform float tl,gra,aoK,ne;uniform sampler2D tAO;", "uniform float tl,gra,aoK,ne,rk;uniform sampler2D tAO,tR;", True)
    s = cambiar(s, "rAO.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1));", "rAO.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1)); rayos32.talla(W, H);")
    s = cambiar(s, "pase(mAO, rAO); mF.uniforms.aoK.value = .7 }", "pase(mAO, rAO); mF.uniforms.aoK.value = .7 } mF.uniforms.rk.value = 0; if (CFG.real && REAL && !e && cielo && rt.depthTexture) { try { mF.uniforms.rk.value = rayos32.paso(pase, rt.texture, rt.depthTexture, cam, cielo.u.uL.value, cielo.u.uSo.value) } catch { mF.uniforms.rk.value = 0 } }")
    s = cambiar(s, "// sombra de contacto calculada en pantalla", "const rayos32 = crearRayos32(T); mF.uniforms.tR.value = rayos32.rt.texture\n// sombra de contacto calculada en pantalla")
    return s
def parkour(s, evo=False, jefe=False):
    s = cambiar(s, "import { crearCielo } from './cielo.js'", "import { crearCielo } from './cielo.js'\nimport { crearParkour32 } from './parkour32.mjs'" + ("\nimport { crearEvolucion32 } from './evolucion32.mjs'" if evo else "") + ("\nimport { crearJefe32 } from './jefe32.mjs'" if jefe else ""))
    s = cambiar(s, "function choca(p, r, camara, anterior32) {", "const parkour32 = crearParkour32({ T, S, lista: CFG.parkour || [] })" + (", evo32 = crearEvolucion32({ T, S, J, num: NUM })" if evo else "") + (", jefe32 = crearJefe32({ T, S, J, num: NUM, evo: evo32, choca: p => choca(p, .5, false) })" if jefe else "") + ", QA32 = /[?&]qa=parkour/.test(location.search)\nfunction choca(p, r, camara, anterior32) {")
    s = cambiar(s, "for (const [a, b, c, d, bajo] of cosas ? caja.concat(cosas.cajas) : caja)", "for (const [a, b, c, d, bajo] of (cosas ? caja.concat(cosas.cajas) : caja).concat(parkour32.cajas))")
    s = cambiar(s, "J.pos.addScaledVector(J.vel, dt); choca(J.pos, .32, false, {x:ax32,z:az32});",
        "if (QA32 && !window.__pk32) window.__pk32 = { J, K, mira, parkour32" + (", evo32" if evo else "") + (", jefe32" if jefe else "") + " }; if (!parkour32.paso(dt, J, { corre: vmax > 4, libre: !OTRO })) { J.pos.addScaledVector(J.vel, dt); choca(J.pos, .32, false, {x:ax32,z:az32}) }" +
        (" evo32.paso(dt, { libre: !OTRO, corre: vmax > 4 && m > .08, salta: !!J.alt, parkour: parkour32.activo });" if evo else "") + (" jefe32.paso(dt, { libre: !OTRO, corre: vmax > 4 });" if jefe else ""))
    if evo:
        s = cambiar(s, "*salud32.factorMovimiento();", "*salud32.factorMovimiento()*evo32.factor;")
        s = cambiar(s, "J.vy = TR.salto; J.alt = .01", "J.vy = TR.salto * evo32.salto; J.alt = .01")
    return s
if __name__ == "__main__":
    p = Path(sys.argv[1]); pedir = set(sys.argv[2:]) or {"rayos", "parkour", "evolucion", "jefe"}
    s = p.read_text(encoding="utf-8")
    if "rayos" in pedir: s = rayos(s)
    if "jefe" in pedir: pedir |= {"parkour", "evolucion"}
    if "parkour" in pedir or "evolucion" in pedir: s = parkour(s, "evolucion" in pedir, "jefe" in pedir)
    p.write_text(s, encoding="utf-8"); print("aplicado:", ", ".join(sorted(pedir)))
