# Genera la receta en texto (receta-1..4.txt) para la copia de prueba en PHP, a partir de realismo32.py.
import sys, hashlib
sys.path.insert(0, "/mnt/project-files/32sosayon/juego")
import realismo32 as r
from pathlib import Path
PRUEBA = [["href=\"./pantalla.webmanifest\"", "href=\"/jugar/pantalla.webmanifest\""],
          ["srcset=\"andes32-uhd.webp\"", "srcset=\"/jugar/andes32-uhd.webp\""],
          ["src=\"andes32-web.webp\"", "src=\"/jugar/andes32-web.webp\""],
          ["location.href='/jugar/?entrada=", "location.href=location.pathname+'?entrada="],
          ["load('assets/ciudad32-panorama-lluvia-v1.png'", "load('/jugar/assets/ciudad32-panorama-lluvia-v1.png'"]]
def texto(texturas=None, carpeta="/jugar/atlas-prueba-32/", prueba=PRUEBA):
    texturas = r.TEXTURAS if texturas is None else texturas
    frag = Path("/mnt/project-files/32sosayon/juego/puente-ia32.html").read_text(encoding="utf-8").strip()
    p = []
    for a, n in r.CAMBIOS: p += ["@@32 CAMBIO", a, "@@32 NUEVO", n]
    for a, n in r.OPCIONALES: p += ["@@32 OPCIONAL", a, "@@32 NUEVO", n]
    for a, n in prueba: p += ["@@32 PRUEBA", a, "@@32 NUEVO", n]
    p += ["@@32 PUENTE", frag, "@@32 CARPETA", carpeta]
    for k, (f, t) in texturas.items(): p += ["@@32 TEXTURA", f"{k} {f} {t}"]
    t = "\n".join(p) + "\n@@32 FIN\n"
    assert t.count("@@32") == len([x for x in p if x.startswith("@@32")]) + 1
    return t
def escribir(t, carpeta, partes=4):
    lines = t.splitlines(keepends=True); n = len(t.encode()) / partes; out = [[]]; size = 0
    for l in lines:
        if size > n * len(out) and len(out) < partes: out.append([])
        out[-1].append(l); size += len(l.encode())
    for f in Path(carpeta).glob("receta-*.txt"): f.unlink()
    for i, p in enumerate(out, 1):
        c = "".join(p); Path(carpeta, f"receta-{i}.txt").write_text(c, encoding="utf-8")
        print(i, len(c.encode()), hashlib.sha256(c.encode()).hexdigest()[:12])
    print("total", hashlib.sha256(t.encode()).hexdigest())
if __name__ == "__main__":
    escribir(texto(), sys.argv[1] if len(sys.argv) > 1 else "juego")
