#!/usr/bin/env python3
"""Conecta la página nueva al generador de un artista.
Uso: python3 -I integrar_generador.py CARPETA_DEL_REPO
Copia pagina32.py y web32/ y cambia cuatro puntos de publicar-feed.py. Se detiene sin escribir si el texto cambió."""
import json, shutil, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent; R = Path(sys.argv[1]); h = json.loads((R/'artista.json').read_text())['handle']
p = R/'publicar-feed.py'; s = p.read_text('utf-8')
def r(a, b):
    global s
    if s.count(a) != 1: raise SystemExit('El generador cambió, revisa: ' + a[:70])
    s = s.replace(a, b)
r("def preparar_catalogo(a):\n", '''def miniaturas(datos):
    """Guarda las miniaturas junto a la página: la escena 3D solo puede usar imágenes propias."""
    for v,*_ in json.loads(datos['canal.json'])['videos']:
        for n in ('maxresdefault','mqdefault'):
            try:datos[f'miniaturas/{v}.jpg']=bajar(f'https://i.ytimg.com/vi/{v}/{n}.jpg',600_000);break
            except (OSError,ValueError):continue
        else:print('Sin miniatura:',v)
        try:datos[f'miniaturas/{v}-c.jpg']=bajar(f'https://i.ytimg.com/vi/{v}/mqdefault.jpg',200_000)
        except (OSError,ValueError):print('Sin miniatura chica:',v)
    return datos
def quitar_borrados(datos):
    """Saca de la lista los videos que YouTube ya no tiene (su miniatura da 404). Una falla de red no quita nada."""
    c=json.loads(datos['canal.json']);quedan=[]
    for v in c['videos']:
        try:bajar(f'https://i.ytimg.com/vi/{v[0]}/mqdefault.jpg',200_000)
        except OSError as x:
            if getattr(x,'code',0)==404:print('Ya no está en YouTube:',v[0]);continue
        except ValueError:pass
        quedan.append(v)
    if quedan and len(quedan)<len(c['videos']):c['videos']=quedan;datos['canal.json']=json.dumps(c,ensure_ascii=False).encode('utf-8')
    return datos
def vestir(a,datos):
    from pagina32 import pagina as nueva, boveda, afiche, historia
    datos=quitar_borrados(datos);c=json.loads(datos['canal.json']);datos['index.html']=nueva(a,c['videos'],c.get('shorts',[]),c.get('posts',[])).encode('utf-8');datos['boveda/index.html']=boveda(a,c['videos']).encode('utf-8');datos['afiche/index.html']=afiche(a).encode('utf-8');datos['historia/index.html']=historia(a,c['videos']).encode('utf-8')
    return miniaturas(datos)

def preparar_catalogo(a):
''')
if "    datos=acceso_juego(datos)\n" in s: r("    datos=acceso_juego(datos)\n", "    datos=vestir(a,datos)\n")
else: r("    datos,estado=preparar_catalogo(a)\n", "    datos,estado=preparar_catalogo(a)\n    datos=vestir(a,datos)\n")
r("    for nombre,b in datos.items():(out/nombre).write_bytes(b)\n", "    for nombre,b in datos.items():(out/nombre).parent.mkdir(parents=True,exist_ok=True);(out/nombre).write_bytes(b)\n")
r("    if Path('juego').is_dir():shutil.copytree('juego',out/'juego',dirs_exist_ok=True)\n", "    shutil.copytree('web32',out,dirs_exist_ok=True)\n    for f in ('apoyo.js','viaje.js','sitio.json','admin.html'):shutil.copyfile(f,out/f)\n    for d in ('juego','ruta-fn'):\n        if Path(d).is_dir():shutil.copytree(d,out/d,dirs_exist_ok=True)\n")
compile(s, str(p), 'exec'); p.write_text(s, 'utf-8'); shutil.copy(AQUI/'pagina32.py', R); shutil.copytree(AQUI/h/'web32', R/'web32', dirs_exist_ok=True); print('listo', h)
