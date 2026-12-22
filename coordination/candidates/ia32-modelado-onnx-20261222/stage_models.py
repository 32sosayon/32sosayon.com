"""Explicit runner-only download of the 2 pinned model files. No arbitrary URL."""
from pathlib import Path
import argparse,hashlib,json,subprocess
BASE='https://huggingface.co/alegauss/modelado-models/resolve/e2a71ca284483bcfd16426ae830cfbd1dfeb16c4/'
ROWS=[('encoder_int8','triposr-encoder-int8.onnx','encoder-int8.onnx',433359857,'8a94284bc2c914323e17774a247e47de0dd5b3a6843d026c68b2765c68a67cbd'),('decoder_fp32','triposr-decoder-fp32.onnx','decoder-fp32.onnx',173374,'1604a0dc1903eee485d5a388dd2b4bcac8fad484a96010a797d7c1f40583d985')]
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def validate_pins(lock):
 m=json.loads(lock.read_text())
 assert m['revision']==BASE.split('/')[-2] and m['reviewed'] is True and m['execution_authorized'] is False
 for key,name,local,size,hash_ in ROWS:
  r=m['files'][key];assert r['url']==BASE+name and r['bytes']==size and r['sha256']==hash_
  meta=lock.with_name(key+'.meta.json')
  assert meta.stat().st_size==r['meta']['bytes'] and sha(meta)==r['meta']['sha256']
  meta_doc=json.loads(meta.read_text());variant=meta_doc['variants']['int8' if key=='encoder_int8' else 'fp32']
  assert variant['bytes']==size and variant['sha256']==hash_ and meta_doc['upstream']['license']=='MIT'
 return m
def main():
 p=argparse.ArgumentParser();p.add_argument('--lock',type=Path,required=True);p.add_argument('--dest',type=Path,required=True);p.add_argument('--download',action='store_true');a=p.parse_args()
 validate_pins(a.lock)
 if not a.download:print('Pinned lock and metadata validated; no download');return
 a.dest.mkdir(exist_ok=False)
 for key,name,local,size,hash_ in ROWS:
  f=a.dest/local
  subprocess.run(['curl','-fLsS','--proto','=https','--proto-redir','=https','--max-time','180','--max-filesize',str(size),'--output',str(f),BASE+name],check=True)
  if f.stat().st_size!=size or sha(f)!=hash_:raise SystemExit('download digest mismatch')
  f.chmod(0o444)
 print('Two model files verified, no other model downloads')
if __name__=='__main__':main()
