"""Mejoras de la página de estrenos de 27gunssosa y LaFnn509.

mejorar(html, artista) devuelve el HTML mejorado. Sirve para la página que
genera publicar-feed.py y para una copia de la publicada en Cloudflare.
Conserva colores, textos e identidad de cada artista. Se puede aplicar dos veces.
"""
import html as _html, re

MARCA = 'id="mejoras32"'
CSS = '''<style id="mejoras32">
.stage h1{font-size:clamp(2.15rem,4.4vw,4rem);line-height:1;letter-spacing:-.03em;word-spacing:.06em;overflow-wrap:break-word;text-wrap:balance}
a.cta,main a[href^="./ruta-fn"],main a[href^="./boveda"]{display:inline-flex;align-items:center;min-height:46px;margin:0;padding:.7rem 1.15rem;border-radius:99px;font-weight:750;color:#18151c;background:var(--accent);text-decoration:none}
.controls a,.download3d,header a{display:inline-flex;align-items:center;min-height:44px}
.clip:hover{border-color:var(--accent)}.clip span{line-height:1.35}
.screen{position:relative}.sinvideo32{position:absolute;inset:0;z-index:1;display:grid;place-content:center;justify-items:center;gap:.7rem;padding:1rem;text-align:center;color:#fff;text-decoration:none;background:linear-gradient(#0008,#000b),var(--cover) center/cover}
.sinvideo32 b{padding:.75rem 1.15rem;border-radius:99px;color:#18151c;background:var(--accent)}
@media(max-width:720px){.stage h1{font-size:clamp(2.1rem,10.5vw,3.6rem)}.controls{gap:.55rem}.controls .cta{padding:.7rem .85rem;font-size:.94rem}#watch{order:3}main.wrap{padding-top:1.4rem}}
</style>'''

API = "const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.append(s);"
API_NUEVA = ("const cargarApi=()=>{const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.append(s);};\n"
 "  if('IntersectionObserver' in window){const cerca=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){cerca.disconnect();cargarApi();}},{rootMargin:'500px'});cerca.observe(screen);}else cargarApi();")
ERROR = "onError(){state.textContent='Este video no se puede reproducir aquí. Ábrelo en YouTube.';},"
ERROR_NUEVO = ("onError(){state.textContent='';screen.querySelector('.sinvideo32')?.remove();const v=document.createElement('a');v.className='sinvideo32';v.href=out.href;"
 "const t=document.createElement('span'),b=document.createElement('b');t.textContent='Este video se ve en YouTube';b.textContent='Ver '+title.textContent;v.append(t,b);screen.append(v);},")
MARK = "current=id; title.textContent=name;"

UNIDADES = {'minute': ('minuto', 'minutos'), 'hour': ('hora', 'horas'), 'day': ('día', 'días'), 'week': ('semana', 'semanas'),
            'month': ('mes', 'meses'), 'year': ('año', 'años')}

def fecha(texto):
    m = re.fullmatch(r'(\d+) (minute|hour|day|week|month|year)s? ago( \(edited\))?', texto.strip())
    if not m: return texto
    n = int(m[1]); return f"hace {n} {UNIDADES[m[2]][n != 1]}" + (' (editado)' if m[3] else '')

def mejorar(pagina, artista):
    if MARCA in pagina: return pagina
    for ancla in ('</head>', API, ERROR, MARK, '<iframe id="player"'):
        if pagina.count(ancla) != 1:
            raise ValueError('La página cambió, revisa este texto: ' + ancla[:60])
    e = lambda t: _html.escape(t, quote=True)
    n = artista['name']; video = re.search(r'data-video="([A-Za-z0-9_-]{11})"', pagina)[1]
    desc = f'Videoclips, música y juego 3D de {n}. Mira el último estreno y entra a jugar desde el navegador.'
    foto = f'https://i.ytimg.com/vi/{video}/hqdefault.jpg'
    meta = (f'<meta name="description" content="{e(desc)}"><meta name="theme-color" content="#0c0b10"><link rel="icon" href="{e(artista["arte"][0])}">'
            f'<meta property="og:type" content="website"><meta property="og:locale" content="es_CL"><meta property="og:title" content="{e(n)} · Estrenos y juego">'
            f'<meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{foto}"><meta name="twitter:card" content="summary_large_image">')
    pagina = pagina.replace('</head>', meta + CSS + '</head>').replace(API, API_NUEVA).replace(ERROR, ERROR_NUEVO)
    pagina = pagina.replace(MARK, "screen.querySelector('.sinvideo32')?.remove();" + MARK)
    pagina = pagina.replace('<iframe id="player"', '<iframe loading="lazy" id="player"')
    return re.sub(r'<small>([^<]{3,60})</small>', lambda m: '<small>' + fecha(m[1]) + '</small>', pagina)
