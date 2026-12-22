"""Build Ruta FN single-file candidate with original verified assets, no network."""
import base64,hashlib,json,pathlib,sys
root=pathlib.Path(sys.argv[1])
expected={
 'route.glb':'8f0e1709d2ba0ca055373c54911643c613dabf171376934c2ffc94c01ff88a8f',
 'car.glb':'0e7eb854eeb85f2402e67711f4dea71142983c4ae1870f463ac148277f1077eb',
 'mirror.glb':'28e5e52511369b81c1ad4ccda0a4e3e4b9e06bc74f830d92c508ef96fb90322e',
 'collision.json':'a88119db1a3ebc83c735032cc4d52059c97c688b6ff43a94b4be831cfb54b84f'
}
def get(name):
 data=(root/name).read_bytes()
 if hashlib.sha256(data).hexdigest()!=expected[name]:raise ValueError('asset hash differs: '+name)
 return data
assets={key:base64.b64encode(get(key+'.glb')).decode('ascii') for key in ('route','car','mirror')}
assets['collisions']=json.loads(get('collision.json'))
encoded=json.dumps(assets,separators=(',',':'),ensure_ascii=True).replace('<','\\u003c')
template=(root/'index.template.html').read_text()
script=(root/'game.js').read_text()
if template.count('__ASSETS__')!=1 or template.count('__SCRIPT__')!=1 or '</script' in script.lower():raise ValueError('inline template invalid')
html=template.replace('__ASSETS__',encoded).replace('__SCRIPT__',script)
out=root/'index.html'
if out.exists() and out.read_text()!=html:raise ValueError('refusing overwrite of non-identical generated HTML')
out.write_text(html,encoding='utf-8')
print('Ruta FN generated',out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
