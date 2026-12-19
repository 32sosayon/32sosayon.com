#!/usr/bin/env python3
"""Prepare two already reviewed AI Studio builds; verify public bytes after upload."""
import argparse
import hashlib
import json
import re
import stat
import sys
import urllib.request
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

PROJECTS = ('60c7343c-8b3b-4de8-97bb-114d923f36bc', 'f1266de0-a36e-46d2-9cd5-5a80510c4c87')
SUFFIXES = set('.html .js .mjs .css .json .webmanifest .svg .png .jpg .jpeg .webp .avif .gif .ico .woff2 .woff .mp3 .ogg .wav .mp4 .webm .wasm .glb .gltf .bin .ktx2 .txt'.split())
REQUIRED = ('source_confirmed', 'public_content_reviewed', 'build', 'desktop_gameplay', 'android_gameplay', 'fallback_if_applicable')
MAX_FILE = 32 * 1024 * 1024
MAX_TOTAL = 200 * 1024 * 1024
SAFE_PART = re.compile(r'[A-Za-z0-9_-][A-Za-z0-9_.-]{0,159}\Z')
SHA = re.compile(r'[0-9a-f]{64}\Z')

def require(value, msg):
    if not value:
        raise ValueError(msg)

def digest(stream, limit=MAX_TOTAL):
    h = hashlib.sha256()
    size = 0
    while data := stream.read(65536):
        size += len(data)
        require(size <= limit, 'archivo supera el límite de verificación')
        h.update(data)
    return h.hexdigest(), size

def safe_path(name):
    pp = PurePosixPath(name)
    require(len(name) <= 240 and name == pp.as_posix() and all(SAFE_PART.fullmatch(part) for part in pp.parts), 'ruta no admitida')
    require(not pp.is_absolute() and pp.suffix.lower() in SUFFIXES, 'archivo no estático')
    require(not any(part.lower() in {'node_modules', 'cgi-bin'} for part in pp.parts), 'carpeta no publicable')
    require(not any(ext in pp.name.lower().split('.')[1:] for ext in ('php','phtml','phar','shtml','cgi','fcgi','asp','aspx','jsp','env','pem','key','py','sh','pl')), 'extensión no publicable')
    return pp

def local_sha(file):
    require(file.is_file() and not file.is_symlink(), 'falta un archivo regular de entrada')
    with file.open('rb') as f:
        return digest(f)[0]

def inspect(archive):
    files, folded = {}, set()
    with ZipFile(archive) as z:
        rows = z.infolist()
        require(len(rows) <= 3000, 'demasiadas entradas en ZIP')
        for row in rows:
            if row.is_dir():
                continue
            path = safe_path(row.filename).as_posix()
            mode = stat.S_IFMT(row.external_attr >> 16)
            require(mode in (0, stat.S_IFREG) and not row.flag_bits & 1, 'enlace, archivo especial o cifrado')
            require(path.casefold() not in folded, 'nombre duplicado')
            folded.add(path.casefold())
            require(row.file_size <= MAX_FILE, 'archivo estático demasiado grande')
            files[path] = row
        require(sum(x.file_size for x in files.values()) <= MAX_TOTAL, 'compilación demasiado grande')
        require('index.html' in files and files['index.html'].file_size > 0, 'falta index.html en la raíz del build')
        require(not any(str(parent).casefold() in folded for x in files for parent in PurePosixPath(x).parents), 'archivo en conflicto con carpeta')
        manifest = {}
        for name, row in sorted(files.items()):
            with z.open(row) as f:
                sha, size = digest(f, MAX_FILE)
            require(size == row.file_size, 'tamaño discordante')
            manifest[name] = {'sha256': sha, 'bytes': size}
        return manifest

def prepare(config, out):
    require(isinstance(config, dict) and set(config) == set(PROJECTS), 'hacen falta las dos apps originales')
    verified = []
    for i, project in enumerate(PROJECTS, start=1):
        entry = config[project]
        require(isinstance(entry, dict), 'ficha de revisión no válida')
        require(all(entry.get('checks', {}).get(k) is True for k in REQUIRED), 'faltan revisiones de procedencia, contenido o jugabilidad')
        require(isinstance(entry.get('evidence'), str) and bool(entry['evidence'].strip()), 'falta referencia a evidencia real')
        artifacts = {}
        for what in ('source', 'build'):
            supplied = entry.get(what + '_sha256', '')
            require(isinstance(supplied,str) and SHA.fullmatch(supplied), 'huella SHA-256 no válida')
            path = Path(entry[what + '_zip'])
            require(local_sha(path) == supplied, f'{what}: no coincide con la revisión')
            artifacts[what] = (supplied,path)
        build_sha, path = artifacts['build']
        manifest = inspect(path)
        route = f'ai-studio-{i}-{build_sha[:12]}'
        verified.append((project,route,path,manifest,artifacts['source'][0],build_sha))
    require(verified[0][4] != verified[1][4] and verified[0][5] != verified[1][5], 'los originales y builds deben ser distintos')
    if not out:
        return [{'id':p,'ruta':f'/jugar/{r}/','archivos':len(m)} for p,r,_,m,_,_ in verified]
    out.mkdir(parents=False, exist_ok=False)
    reports = {}
    for project,route,archive,manifest,source_sha,build_sha in verified:
        require(local_sha(archive) == build_sha, 'el build cambió durante la revisión')
        with ZipFile(archive) as z:
            for name, info in manifest.items():
                dest = out / route / name
                dest.parent.mkdir(parents=True,exist_ok=True)
                with z.open(name) as f, dest.open('xb') as to:
                    data=f.read(MAX_FILE+1)
                    require(len(data)==info['bytes'] and hashlib.sha256(data).hexdigest()==info['sha256'], 'archivo cambió durante preparación')
                    to.write(data)
        reports[route]={'project':project,'source_sha256':source_sha,'build_sha256':build_sha,'files':manifest}
    (out/'manifest.json').write_text(json.dumps(reports,indent=2)+'\n',encoding='utf-8')
    return {'stage':str(out),'routes':[f'/jugar/{r}/' for r in reports]}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def verify(reports):
    require(isinstance(reports,dict) and len(reports)==2,'manifiesto requiere dos rutas')
    opener=urllib.request.build_opener(NoRedirect())
    seen=set()
    count=0
    for route,info in reports.items():
        p=info['project']
        require(p in PROJECTS and p not in seen,'proyecto no reconocido o repetido')
        seen.add(p)
        sha=info['build_sha256']
        require(SHA.fullmatch(sha) and route==f'ai-studio-{PROJECTS.index(p)+1}-{sha[:12]}','ruta fuera del destino autorizado')
        require('index.html' in info['files'] and len(info['files'])<=3000,'manifiesto no válido')
        for filename,expected in info['files'].items():
            name=safe_path(filename).as_posix()
            require(isinstance(expected['bytes'],int) and 0<=expected['bytes']<=MAX_FILE and SHA.fullmatch(expected['sha256']),'archivo de manifiesto no válido')
            url=f'https://32sosayon.com/jugar/{route}/{name}'
            req=urllib.request.Request(url,headers={'Cache-Control':'no-cache','Accept-Encoding':'identity'})
            with opener.open(req,timeout=12) as res:
                require(res.status==200,'respuesta pública no válida')
                sha_actual,size=digest(res,expected['bytes'])
            require((sha_actual,size)==(expected['sha256'],expected['bytes']),f'bytes públicos distintos: {name}')
            count+=1
    return {'verified_files':count,'origin':'https://32sosayon.com'}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    cmd=p.add_subparsers(dest='command',required=True)
    pre=cmd.add_parser('prepare')
    pre.add_argument('receipt',type=Path)
    pre.add_argument('--stage',type=Path,help='carpeta NUEVA; omitir para solo revisar')
    post=cmd.add_parser('verify-live')
    post.add_argument('manifest',type=Path)
    a=p.parse_args()
    try:
        file=a.receipt if a.command=='prepare' else a.manifest
        require(file.stat().st_size <= 2_000_000,'archivo de metadatos demasiado grande')
        data=json.loads(file.read_text(encoding='utf-8'))
        result=prepare(data,a.stage) if a.command=='prepare' else verify(data)
    except Exception as e:
        print(json.dumps({'status':'blocked','reason':str(e)},ensure_ascii=False),file=sys.stderr)
        return 2
    print(json.dumps({'status':'ok','result':result},ensure_ascii=False))
    return 0

if __name__=='__main__':
    raise SystemExit(main())
