export const MAX_IMAGE=10*1024*1024,MAX_GLB=32*1024*1024;
export const ENGINE_STATUS='Sin motor conectado. La imagen no se convierte en un modelo.';
const fail=msg=>{throw Error(msg)};
export function imageType(bytes){
 if(bytes.length<12||bytes.length>MAX_IMAGE)fail('Imagen vacía, truncada o mayor que 10 MB.');
 const at=(i,s)=>[...s].every((c,j)=>bytes[i+j]===c.charCodeAt(0));
 if([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(at(0,'RIFF')&&at(8,'WEBP'))return 'image/webp';
 fail('Usa PNG, JPEG o WebP; el SVG no está permitido.');
}
const uint=x=>Number.isSafeInteger(x)&&x>=0;
export function inspectGlb(bytes){
 if(bytes.length<28||bytes.length>MAX_GLB)fail('GLB truncado o mayor que 32 MB.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),get=i=>d.getUint32(i,true);
 if(get(0)!==0x46546c67||get(4)!==2||get(8)!==d.byteLength)fail('Cabecera GLB 2.0 inválida.');
 const n=get(12), binHead=20+n;
 if(n>2*1024*1024||n%4||!n||get(16)!==0x4e4f534a||binHead+8>bytes.length)fail('Se requiere JSON válido y un búfer GLB integrado.');
 let g;try{g=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,binHead)))}catch{fail('JSON GLB inválido.')}
 const work=[g];while(work.length){const x=work.pop();if(x&&typeof x==='object'){if(Object.hasOwn(x,'uri'))fail('No se permiten referencias externas o URI de datos.');for(const v of Object.values(x))if(v&&typeof v==='object')work.push(v);}}
 if(g?.asset?.version!=='2.0'||g?.extensionsRequired?.length||g?.skins?.length||g?.animations?.length)fail('Esta vista admite solo GLB estático sin extensiones obligatorias.');
 const bn=get(binHead),start=binHead+8;
 const declared=g?.buffers?.[0]?.byteLength;
 if(get(binHead+4)!==0x004e4942||bn%4||start+bn!==bytes.length||g?.buffers?.length!==1||!uint(declared)||declared>bn||bn-declared>3)fail('Búfer GLB integrado inválido.');
 const p=g.meshes?.[0]?.primitives?.[0], a=g.accessors?.[p?.attributes?.POSITION], w=g.bufferViews?.[a?.bufferView];
 if(!p||!a||!w||a.type!=='VEC3'||a.componentType!==5126||a.sparse||!uint(a.count)||!a.count||a.count>1000000||w.buffer!==0)fail('No hay una primitiva compatible para vista previa.');
 const off=w.byteOffset??0,ao=a.byteOffset??0,stride=w.byteStride??12;
 if(![off,ao,stride,w.byteLength].every(uint)||off%4||ao%4||stride<12||stride>252||stride%4||off+w.byteLength>declared||ao+(a.count-1)*stride+12>w.byteLength)fail('Rangos de vértices inválidos.');
 const points=[],samples=Math.ceil(a.count/1800);
 for(let i=0;i<a.count;i+=samples){
   const x=start+off+ao+i*stride;
   const point=[0,4,8].map(j=>d.getFloat32(x+j,true));
   if(!point.every(Number.isFinite))fail('Hay vértices no finitos en la muestra.');
   points.push(point);
 }
 return {points,total:a.count,sampled:points.length};
}
export function freshState(){return {image:null,model:null,engine:'offline'};}
export function updateState(state,kind,value){
 if(!['image','model'].includes(kind))return state;
 return {...state,[kind]:value,engine:'offline'};
}
