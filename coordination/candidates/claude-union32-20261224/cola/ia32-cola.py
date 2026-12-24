#!/usr/bin/env python3
"""Cola local de IA32: toma una tarea, se la pide a un modelo de Ollama en este computador y guarda la propuesta.
No cambia el juego, no ejecuta lo que responde el modelo, no usa git y no publica. Solo escribe en cola/propuestas/.
  python3 ia32-cola.py            hace lo pendiente y queda esperando tareas nuevas (Ctrl+C para apagar)
  python3 ia32-cola.py --una      hace una sola y termina
  MODELO=qwen2.5-coder:3b python3 ia32-cola.py   elige el modelo"""
import json, os, re, sys, time, fcntl, urllib.request
from pathlib import Path
AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent; SALE = AQUI / 'propuestas'; SALE.mkdir(exist_ok=True)
URL = 'http://127.0.0.1:11434'; LARGO = 6000
def pide(ruta, datos=None, espera=1800):
    r = urllib.request.Request(URL + ruta, json.dumps(datos).encode() if datos else None, {'Content-Type': 'application/json'})
    return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r, timeout=espera))
def modelo():
    # solo modelos ya instalados aquí; los de nube quedan fuera
    l = sorted((m for m in pide('/api/tags', espera=10)['models'] if 'cloud' not in m['name'] and m.get('size', 0) > 1e8), key=lambda m: m['size'])
    n = [m['name'] for m in l]; q = os.environ.get('MODELO')
    if q: return q if q in n else sys.exit(f'{q} no está instalado aquí. Hay: {", ".join(n) or "ninguno"}')
    return next((m for p in ('coder', 'qwen', 'deepseek') for m in n if p in m), n[0] if n else None) or sys.exit('No hay modelos. Instala uno: ollama pull qwen2.5-coder:3b')
def trozo(t):
    f = (AQUI / t['archivo']).resolve()
    if RAIZ not in f.parents: raise ValueError('archivo fuera de la carpeta del candidato')
    s = f.read_text(encoding='utf-8'); i = next((k for k in (s.find(t.get(c) or '\0') for c in ('buscar', 'alterno')) if k >= 0), 0)
    return s[max(0, i - 800):i + LARGO - 800]
def una(m):
    for t in json.loads((AQUI / 'tareas.json').read_text(encoding='utf-8')):
        if not re.fullmatch(r'[\w-]{1,60}', t['id']): continue
        d = SALE / (t['id'] + '.md')
        if d.exists(): continue
        print(time.strftime('%H:%M'), t['id'], '...', flush=True)
        r = pide('/api/generate', {'model': m, 'stream': False, 'options': {'num_ctx': 4096, 'num_predict': 900, 'temperature': .2}, 'prompt': f"Eres programador de un juego web con three.js. Responde en español, breve. Si no estás seguro, dilo. No inventes funciones.\n\nTarea: {t['pide']}\n\nTrozo de {Path(t['archivo']).name}:\n{trozo(t)}"})
        p = d.with_suffix('.tmp'); p.write_text(f"# {t['id']}\n\nPropuesta de {m}, sin revisar ni probar. {time.strftime('%Y-%m-%d %H:%M')}\n\n{r.get('response', '')}\n", encoding='utf-8'); p.rename(d); return True
    return False
if __name__ == '__main__':
    c = open(AQUI / '.candado', 'w')
    try: fcntl.flock(c, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError: sys.exit('Ya hay una cola andando.')
    os.nice(10); fallas = 0
    while True:
        try:
            hizo = una(modelo()); fallas = 0
            if '--una' in sys.argv: sys.exit(0 if hizo else 'No queda nada pendiente.')
            time.sleep(5 if hizo else 300)
        except KeyboardInterrupt: sys.exit('\nApagada.')
        except (OSError, ValueError, KeyError) as e:
            fallas += 1; print('No pude:', e, '· ¿está abierto Ollama?', flush=True)
            if '--una' in sys.argv or fallas > 5: sys.exit(1)
            time.sleep(60)
