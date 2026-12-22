"""Reassemble exact hashed assets, never execute or overwrite a differing file."""
import base64,gzip,hashlib,io,json,pathlib,re,sys
def digest(b):return hashlib.sha256(b).hexdigest()
def fail(msg):raise ValueError(msg)
manifest=pathlib.Path(sys.argv[1]);root=pathlib.Path(sys.argv[2]).resolve()
obj=json.loads(manifest.read_text())
if set(obj)!={'schema','entries'} or obj['schema']!='artist-web-qa-fixtures.v1':fail('schema')
seen=set()
for e in obj['entries']:
 if set(e)!={'dest','bytes','sha256','gzip_bytes','gzip_sha256','parts'}:fail('fields')
 dest=e['dest']
 if not re.fullmatch(r'(signal|fn)/[A-Za-z0-9_.-]+\.(glb|json)',dest) or '..' in dest or dest in seen:fail('destination')
 seen.add(dest)
 if type(e['bytes'])!=int or not 0<e['bytes']<=8*1024*1024 or type(e['gzip_bytes'])!=int or not 0<e['gzip_bytes']<=8*1024*1024:fail('cap')
 parts=e['parts']
 if not isinstance(parts,list) or not 1<=len(parts)<=80 or len(parts)!=len(set(parts)):fail('parts')
 if any(not isinstance(p,str) or not re.fullmatch(r'asset[0-9]{2}-[0-9]{3}\.b64',p) for p in parts):fail('part path')
 chunks=[]
 for p in parts:
  loc=manifest.parent/p
  if loc.is_symlink() or loc.stat().st_size>192001:fail('part size/symlink')
  chunks.append(loc.read_bytes())
 compressed=base64.b64decode(b''.join(chunks),validate=True)
 if len(compressed)!=e['gzip_bytes'] or digest(compressed)!=e['gzip_sha256']:fail('compressed integrity')
 with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as gz:
  raw=gz.read(e['bytes']+1)
 if len(raw)!=e['bytes'] or digest(raw)!=e['sha256']:fail('asset integrity')
 out=root/dest
 out.parent.mkdir(parents=True,exist_ok=True)
 if not out.parent.resolve().is_relative_to(root) or out.is_symlink():fail('output path')
 if out.exists():
  if not out.is_file() or out.read_bytes()!=raw:fail('refuse overwrite')
 else:
  with out.open('xb') as f:f.write(raw)
 print(dest,len(raw),e['sha256'])
if not seen:fail('empty fixture')
