"""Motor32 offline static-GLB preflight; not a renderer or a complete glTF validator."""
import hashlib,json,math,struct,sys
from pathlib import Path

MAX_BYTES=32*1024*1024
FORM={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
COMP={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}
JSON=0x4e4f534a
BIN=0x004e4942

def need(ok,why):
    if not ok:raise ValueError(why)

def uint(x):return type(x) is int and x>=0

def unit_vec(x,n):
    return isinstance(x,list) and len(x)==n and all(type(v) in (int,float) and math.isfinite(v) for v in x)

def blender_to_gltf(x,y,z,meters=1):
    need(all(type(v) in (int,float) and math.isfinite(v) for v in (x,y,z,meters)) and meters>0,'invalid source scale')
    return (x*meters,z*meters,-y*meters)

def strict(pairs):
    d={}
    for k,v in pairs:
        need(k not in d,'duplicate JSON key');d[k]=v
    return d

def reject_constant(_):raise ValueError('nonfinite JSON')

def audit(data):
    need(isinstance(data,bytes) and 20<=len(data)<=MAX_BYTES,'GLB size')
    magic,v,size=struct.unpack_from('<4sII',data)
    need((magic,v,size)==(b'glTF',2,len(data)),'GLB header')
    chunks=[];i=12
    while i<len(data):
        need(i+8<=len(data),'truncated chunk')
        n,k=struct.unpack_from('<II',data,i);i+=8
        need(n%4==0 and i+n<=len(data),'chunk bounds')
        chunks.append((k,i,n));i+=n
        need(len(chunks)<=2,'unsupported chunk layout')
    need(bool(chunks) and chunks[0][0]==JSON and (len(chunks)==1 or chunks[1][0]==BIN),'unsupported chunk layout')
    _,off,n=chunks[0]
    need(n<=2*1024*1024,'JSON too large')
    try:g=json.loads(data[off:off+n].decode('utf-8'),object_pairs_hook=strict,parse_constant=reject_constant)
    except (RecursionError,UnicodeError) as e:raise ValueError('invalid JSON') from e
    need(isinstance(g,dict) and isinstance(g.get('asset'),dict) and g['asset'].get('version')=='2.0','asset version')
    need(not g.get('extensionsRequired') and not g.get('animations') and not g.get('skins'),'static core GLB only')
    work=[g]
    while work:
        x=work.pop()
        if isinstance(x,dict):
            need('uri' not in x,'external or inline URI prohibited')
            work.extend(x.values())
        elif isinstance(x,list):work.extend(x)
        elif isinstance(x,float):need(math.isfinite(x),'nonfinite number')
    def table(key):
        t=g.get(key,[])
        need(isinstance(t,list) and len(t)<=10000 and all(isinstance(x,dict) for x in t),'bad '+key)
        return t
    def get(t,i,label):
        need(uint(i) and i<len(t),'bad '+label)
        return t[i]
    buffers=table('buffers');views=table('bufferViews');access=table('accessors')
    meshes=table('meshes');nodes=table('nodes');mats=table('materials');scenes=table('scenes')
    imgs=table('images');tex=table('textures')
    end=0;start=0
    if len(chunks)==2:
        start=chunks[1][1];ln=chunks[1][2]
        need(len(buffers)==1 and uint(buffers[0].get('byteLength')),'single embedded buffer expected')
        end=buffers[0]['byteLength']
        need(0<end<=ln<=end+3 and not any(data[start+end:start+ln]),'BIN bounds or padding')
    else:need(not buffers and not views and not access,'missing BIN')
    for x in views:
        o=x.get('byteOffset',0);n=x.get('byteLength')
        need(x.get('buffer')==0 and uint(o) and uint(n) and n>0 and o%4==0 and o+n<=end,'invalid bufferView')
        need('byteStride' not in x or (uint(x['byteStride']) and 4<=x['byteStride']<=252 and x['byteStride']%4==0),'bad stride')
    for a in access:
        w=get(views,a.get('bufferView'),'accessor view')
        typ=a.get('type');comp=a.get('componentType');cnt=a.get('count');o=a.get('byteOffset',0)
        need('sparse' not in a and isinstance(typ,str) and typ in FORM and uint(comp) and comp in COMP and uint(cnt) and 0<cnt<=1000000 and uint(o),'unsupported accessor')
        el=FORM[typ]*COMP[comp];stride=w.get('byteStride',el)
        need(stride>=el and o%COMP[comp]==0 and o+(cnt-1)*stride+el<=w['byteLength'],'accessor bounds')
    for image in imgs:
        get(views,image.get('bufferView'),'image view')
        need(image.get('mimeType') in ('image/png','image/jpeg'),'unsupported embedded image')
    for texture in tex:get(imgs,texture.get('source'),'texture image')
    def check_texture(d,key):
        if key in d:
            x=d[key];need(isinstance(x,dict),'bad texture info');get(tex,x.get('index'),'texture index')
    for m in mats:
        p=m.get('pbrMetallicRoughness',{});need(isinstance(p,dict),'bad PBR')
        for f in ('metallicFactor','roughnessFactor'):
            if f in p:need(type(p[f]) in (int,float) and 0<=p[f]<=1,'bad '+f)
        if 'baseColorFactor' in p:need(unit_vec(p['baseColorFactor'],4) and all(0<=v<=1 for v in p['baseColorFactor']),'bad base color')
        for key in ('baseColorTexture','metallicRoughnessTexture'):check_texture(p,key)
        for key in ('normalTexture','occlusionTexture','emissiveTexture'):check_texture(m,key)
    checked_positions=set()
    for mesh in meshes:
        ps=mesh.get('primitives')
        need(isinstance(ps,list) and 0<len(ps)<=1000,'bad primitives')
        for p in ps:
            need(isinstance(p,dict) and p.get('mode',4)==4 and isinstance(p.get('attributes'),dict) and not p.get('targets'),'triangle static primitives only')
            for idx in p['attributes'].values():get(access,idx,'attribute')
            pos=get(access,p['attributes'].get('POSITION'),'position')
            need(pos['type']=='VEC3' and pos['componentType']==5126,'expected float VEC3')
            pi=p['attributes']['POSITION']
            if pi not in checked_positions:
                view=get(views,pos['bufferView'],'position view')
                po=start+view.get('byteOffset',0)+pos.get('byteOffset',0)
                stride=view.get('byteStride',12)
                need(all(all(math.isfinite(value) for value in struct.unpack_from('<3f',data,po+j*stride))
                         for j in range(pos['count'])),'position contains NaN or infinity')
                checked_positions.add(pi)
            if 'indices' in p:
                idx=get(access,p['indices'],'indices');v=get(views,idx['bufferView'],'index view')
                need(idx['type']=='SCALAR' and idx['componentType'] in (5121,5123,5125) and 'byteStride' not in v and idx['count']%3==0,'invalid triangle indices')
                w=COMP[idx['componentType']];io=start+v.get('byteOffset',0)+idx.get('byteOffset',0)
                need(all(n[0]<pos['count'] for n in struct.iter_unpack({1:'<B',2:'<H',4:'<I'}[w],memoryview(data)[io:io+w*idx['count']])),'index outside vertex count')
            else:need(pos['count']%3==0,'vertex count not divisible by three')
            if 'material' in p:get(mats,p['material'],'material')
    parents={}
    for i,x in enumerate(nodes):
        if 'mesh' in x:get(meshes,x['mesh'],'node mesh')
        if 'matrix' in x:need(unit_vec(x['matrix'],16) and not any(k in x for k in ('translation','rotation','scale')),'matrix/TRS conflict')
        for k,n in (('translation',3),('rotation',4),('scale',3)):
            if k in x:need(unit_vec(x[k],n),'invalid '+k)
        kids=x.get('children',[])
        need(isinstance(kids,list),'bad children')
        for j in kids:
            get(nodes,j,'node child');need(j not in parents,'shared or duplicate child');parents[j]=i
    roots=[i for i in range(len(nodes)) if i not in parents];todo=roots.copy();walked=0
    while todo:
        i=todo.pop();walked+=1;todo.extend(nodes[i].get('children',[]))
    need(walked==len(nodes),'node cycle')
    for x in scenes:
        ids=x.get('nodes',[]);need(isinstance(ids,list),'bad scene nodes')
        seen=set()
        for i in ids:
            get(nodes,i,'scene node');need(i in roots and i not in seen,'scene node not a distinct root');seen.add(i)
    if 'scene' in g:get(scenes,g['scene'],'default scene')
    return {'sha256':hashlib.sha256(data).hexdigest(),'profile':'motor32-static-glb-v1','units':'meters','up':'+Y',
            'normalized':False,'nodes':len(nodes),'roots':roots,'materials':len(mats),'meshes':len(meshes)}

def main(argv):
    if len(argv)!=2:return 2
    try:
        with Path(argv[1]).open('rb') as f:data=f.read(MAX_BYTES+1)
        print(json.dumps(audit(data)))
        return 0
    except (OSError,ValueError,OverflowError) as exc:
        print(json.dumps({'error':str(exc)}),file=sys.stderr)
        return 1

if __name__=='__main__':raise SystemExit(main(sys.argv))
