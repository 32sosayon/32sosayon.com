#!/usr/bin/env python3
"""Aplica las mejoras de páginas a una copia de public_html de 32sosayon.com.

Uso: python3 -I aplicar_sitio.py ORIGEN DESTINO
Lee los archivos de ORIGEN y escribe los cambiados en DESTINO. No toca ORIGEN.
Cada cambio busca un texto exacto que debe aparecer una sola vez; si el sitio
en vivo cambió desde el 23-12-2026, se detiene y no escribe nada.
"""
import re, shutil, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent

META_INICIO = ('<meta name="description" content="El escritorio web de 32SOSAYON: juegos 3D, videoclips, música y herramientas para abrir en el navegador.">'
 '<meta name="theme-color" content="#101820"><link rel="icon" href="/apps-32/icon-192.png"><link rel="apple-touch-icon" href="/apps-32/icon-192.png">'
 '<meta property="og:type" content="website"><meta property="og:locale" content="es_CL"><meta property="og:url" content="https://32sosayon.com/">'
 '<meta property="og:title" content="32SOSAYON · Juegos, videos y música"><meta property="og:description" content="Entra a jugar, mira los videoclips y explora los mundos 3D de 32SOSAYON.">'
 '<meta property="og:image" content="https://32sosayon.com/32sosayon-bahia-portada.webp"><meta name="twitter:card" content="summary_large_image">')

ESTILO_INICIO = '''<style id="paginas32-inicio">
/* El fondo antiguo de 2 MB queda siempre tapado por la escena: no se descarga. */
html body[data-fondo32=realista]{background:#141a2c}
#p32-welcome .p32w-hero{min-height:clamp(96px,21vh,176px)}
#p32-welcome .p32w-hero::before{background-position:center 9%}
/* Monito y Perrito quedaban detrás de la tarjeta de portada. */
@media(min-width:900px){body[data-portada-mascotas32]:not(:has(dialog[open])):has(#p32w-card:not([hidden])) :is(#portada-pulso32,#mesa) #acompanantes32{right:560px!important}}
/* En el celular, el botón de olas tapaba el control de opacidad de la tarjeta. */
@media(max-width:899px){body:not(:has(dialog[open])):has(#p32w-card:not([hidden])) #pulso-explorar-fondo32:not([hidden]){bottom:calc(min(47dvh,340px) + 96px + env(safe-area-inset-bottom))}}
@media(max-width:899px){body[data-portada-mascotas32]:not(:has(dialog[open])):has(#p32w-card:not([hidden])) :is(#portada-pulso32,#mesa) #acompanantes32{bottom:calc(min(47dvh,340px) + 96px + env(safe-area-inset-bottom))!important}}
</style>'''

JUGAR = '''<section id="jugar" aria-labelledby="jtitle"><div class="section-head"><div><p class="eyebrow">02 / JUGAR</p><h2 id="jtitle">Juega ahora</h2></div><a class="text-link" href="/apps-32/?tipo=juego">Ver todos los juegos ↗</a></div>
<a class="juego-principal32" href="/jugar/32sosayon/"><img src="/jugar/32sosayon/portada.jpg" width="1280" height="720" loading="lazy" decoding="async" alt=""><span><strong>32SOSAYON</strong><small>Puerto de noche, interiores y concierto en el muelle. En 3D y en el navegador.</small><b class="button">Jugar</b></span></a>
<div class="juegos32"><a href="/apps-32/abrir/bahia-beta/"><img src="/apps-32/miniaturas-v1/bahia-beta.svg" width="384" height="240" loading="lazy" alt=""><strong>Bahía Omega · demo</strong><small>La costa violeta, en su primera versión web.</small></a><a href="/jugar/neon-coast-sandbox/"><img src="/apps-32/miniaturas-v1/neon-coast-sandbox.svg" width="384" height="240" loading="lazy" alt=""><strong>Neon Coast</strong><small>Motos, autos y costa en mundo abierto.</small></a><a href="/jugar/caos-voxel-3d/"><img src="/apps-32/miniaturas-v1/caos-voxel-3d.svg" width="384" height="240" loading="lazy" alt=""><strong>Caos Voxel</strong><small>Mundo de bloques para construir y explorar.</small></a></div>
</section>'''

ESTILO_PORTADA = '''<style id="paginas32-portada">
.hero-identidad .city-background img{object-position:62% 14%}
.radio+.feature-credit{margin-top:12px}
.juego-principal32{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:center;color:inherit;text-decoration:none;background:#2b1016;border:1px solid var(--line);border-radius:14px;overflow:hidden}
.juego-principal32 img{display:block;width:100%;height:100%;aspect-ratio:16/9;object-fit:cover}
.juego-principal32>span{display:grid;gap:10px;justify-items:start;padding:clamp(16px,3vw,32px)}
.juego-principal32 strong{font:400 clamp(1.7rem,4vw,2.8rem)/1 "New Rocker","Pirata One",Georgia,serif;color:#ffe4c6}
.juego-principal32 small{font-size:1rem;color:var(--muted)}
.juegos32{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:14px;margin-top:14px}
.juegos32 a{display:grid;gap:4px;align-content:start;color:inherit;text-decoration:none;background:#2b1016;border:1px solid var(--line);border-radius:12px;overflow:hidden;padding-bottom:13px}
.juegos32 img{display:block;width:100%;height:auto;aspect-ratio:8/5;object-fit:cover;margin-bottom:7px}
.juegos32 :is(strong,small){padding-inline:13px}.juegos32 small{color:var(--muted);font-size:.9rem}
.juego-principal32:hover,.juegos32 a:hover{border-color:#ffbf9b}
.juego-principal32:focus-visible,.juegos32 a:focus-visible{outline:3px solid #ffe0b6;outline-offset:3px}
@media(max-width:660px){.juego-principal32{grid-template-columns:1fr}}
</style>'''

ESTILO_CATALOGO = '''<style id="paginas32-catalogo">
.cardBody{gap:4px 9px;flex-wrap:wrap}.ficha-modos32 .cardBody small{margin-top:0;padding:2px 8px;border-radius:99px;background:#263650}
.grid{align-items:start}.game>.card{min-height:0}
.grove-post32{position:relative}.grove-post32 [data-grove-post][aria-expanded=false]{position:absolute;top:8px;right:8px;margin:0;box-shadow:0 3px 12px #0007}
@media(min-width:680px){.cardBody{min-height:58px}}
</style>'''

def cambiar(texto, pares, nombre):
    for viejo, nuevo in pares:
        n = texto.count(viejo)
        if n != 1:
            raise SystemExit(f'{nombre}: esperaba 1 vez y hay {n}: {viejo[:90]!r}. No se escribió nada.')
        texto = texto.replace(viejo, nuevo)
    return texto

def inicio(t):
    dato = re.findall(r'--recinto32:url\("data:image/webp;base64,[^"]+"\)', t)
    if len(dato) != 1:
        raise SystemExit('index.html: no encuentro la imagen de fondo antigua.')
    return cambiar(t, [
        (dato[0], '--recinto32:url("/fondos32/saturno.webp")'),
        ('<title>Pulso · Escritorio web</title>', '<title>32SOSAYON · Pulso, escritorio web</title>' + META_INICIO),
        ("document.title='Pulso · '+nombre;", "document.title='32SOSAYON · Pulso, '+nombre.toLowerCase();"),
        # El fondo dibuja cada 120 ms, pero el control de calidad creía que eso era lentitud
        # y bajaba siempre a 240 px de ancho. Ahora descuenta la espera que es a propósito.
        ('calidad.cuadro(intervalo,', 'calidad.cuadro(intervaloFondo32>56?intervalo-intervaloFondo32+40:intervalo,'),
        ('limiteAnchoFondo32:340,', 'limiteAnchoFondo32:680,'),
        ('<div id="p32-welcome">', ESTILO_INICIO + '<div id="p32-welcome">'),
    ], 'index.html')

def catalogo(t, ruta, nombre):
    return cambiar(t, [
        ('placeholder="Buscar en 26 apps…"', 'placeholder="Buscar juego o app…"'),
        ('<link rel="canonical" href="https://32sosayon.com/">', '<link rel="canonical" href="https://32sosayon.com/apps-32/">'
         '<meta property="og:title" content="Apps y juegos · 32SOSAYON"><meta property="og:image" content="https://32sosayon.com/jugar/32sosayon/portada.jpg">'),
        ('</head>', ESTILO_CATALOGO + '</head>'),
    ], nombre)

def portada(t):
    seccion = re.findall(r'<section id="jugar".*?</section>', t, re.S)
    if len(seccion) != 1:
        raise SystemExit('portada: no encuentro la sección Jugar.')
    return cambiar(t, [
        (seccion[0], JUGAR),
        (' y estudio creativo · Vista previa</title>', ' y estudio creativo</title>'),
        ('<p class="muted">El taller web funciona ahora. El chat con el modelo local de IA Studio todavía no está conectado.</p>', ''),
        ('<strong>Bahía Omega</strong><small>Información · no se ejecuta aquí</small>', '<strong>Juegos</strong><small>Juega en el navegador</small>'),
        ('<small>Ir a descargas · no se ejecuta aquí</small>', '<small>Ir a descargas</small>'),
        ('Mira mis videoclips, sigue el desarrollo de Bahía Omega y crea una portada o un guion.', 'Mira mis videoclips, juega en el navegador y crea una portada o un guion.'),
        ('</head>', ESTILO_PORTADA + '</head>'),
    ], 'portada')

def main(origen, destino):
    o, d = Path(origen), Path(destino)
    if 'src="PLACEHOLDER"' in (o/'index.html').read_text('utf-8'):
        raise SystemExit('ORIGEN es una copia de prueba incompleta, no el sitio real.')
    salida = {
        'index.html': inicio((o/'index.html').read_text('utf-8')),
        'apps-32/index.html': catalogo((o/'apps-32/index.html').read_text('utf-8'), 'apps-32', 'apps-32/index.html'),
        'catalogo.html': catalogo((o/'catalogo.html').read_text('utf-8'), 'catalogo', 'catalogo.html'),
        'portada-32sosayon-ia.html': portada((o/'portada-32sosayon-ia.html').read_text('utf-8')),
    }
    for n, t in salida.items():
        (d/n).parent.mkdir(parents=True, exist_ok=True); (d/n).write_text(t, 'utf-8'); print('listo', n, len(t.encode()))
    (d/'fondos32').mkdir(parents=True, exist_ok=True)
    shutil.copyfile(AQUI/'archivos/fondos32/saturno.webp', d/'fondos32/saturno.webp')

if __name__ == '__main__':
    if len(sys.argv) != 3 or Path(sys.argv[1]).resolve() == Path(sys.argv[2]).resolve():
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
