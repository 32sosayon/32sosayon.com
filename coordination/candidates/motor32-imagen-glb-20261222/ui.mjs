import {MAX_IMAGE,MAX_GLB,imageType,inspectGlb,freshState,updateState} from './archivos.mjs';
const root=document.querySelector('#motor32-imagen-glb');
if(root){
const get=id=>root.querySelector('#'+id), photo=get('photo'), canvas=get('preview'), tools=get('tools'),save=get('save');
let state=freshState(),a=0,picture='',download='',epochImage=0,epochGlb=0;
const release=x=>{if(x)URL.revokeObjectURL(x);return ''};
get('image').addEventListener('change',async e=>{
 const id=++epochImage,f=e.target.files?.[0],st=get('image-status');
 picture=release(picture);photo.hidden=true;photo.removeAttribute('src');state=updateState(state,'image',null);st.textContent='';
 if(!f)return;
 try{
  if(f.size>MAX_IMAGE)throw Error('La imagen supera 10 MB.');
  const mime=imageType(new Uint8Array(await f.slice(0,16).arrayBuffer()));
  if(id!==epochImage)return;
  picture=URL.createObjectURL(new Blob([f],{type:mime}));photo.src=picture;await photo.decode();
  if(id!==epochImage)return;
  if(photo.naturalWidth*photo.naturalHeight>24000000)throw Error('La imagen supera los 24 megapíxeles.');
  state=updateState(state,'image',true);photo.hidden=false;st.textContent='Referencia lista. No se envió ni generó un modelo.';
 }catch(err){if(id===epochImage){picture=release(picture);photo.removeAttribute('src');st.textContent=err.message||'No se pudo abrir la imagen.';}}
});
get('glb').addEventListener('change',async e=>{
 const id=++epochGlb,f=e.target.files?.[0],st=get('model-status');
 download=release(download);save.removeAttribute('href');canvas.hidden=tools.hidden=true;state=updateState(state,'model',null);st.textContent='';
 if(!f)return;
 try{
  if(f.size>MAX_GLB)throw Error('El archivo supera 32 MB.');
  const model=inspectGlb(new Uint8Array(await f.arrayBuffer()));if(id!==epochGlb)return;
  state=updateState(state,'model',model);download=URL.createObjectURL(new Blob([f],{type:'model/gltf-binary'}));
  save.href=download;a=0;canvas.hidden=tools.hidden=false;paint();
  st.textContent='Modelo local: '+model.sampled+' puntos mostrados de '+model.total+' vértices de la primera primitiva; sin materiales ni animación.';
 }catch(err){if(id===epochGlb)st.textContent=err.message;}
});
function paint(){
 if(!state.model)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const pts=state.model.points,sin=Math.sin(a),cos=Math.cos(a);
 ctx.clearRect(0,0,500,320);ctx.fillStyle='#a3ead4';
 const rx=pts.map(([x,y,z])=>[x*cos-z*sin,y]);
 const xs=rx.map(p=>p[0]),ys=rx.map(p=>p[1]),lo=Math.min(...xs),hi=Math.max(...xs),bot=Math.min(...ys),top=Math.max(...ys);
 const scale=Math.min(450/Math.max(hi-lo,1e-7),270/Math.max(top-bot,1e-7));
 for(const [x,y] of rx)ctx.fillRect(250+(x-(lo+hi)/2)*scale,160-(y-(bot+top)/2)*scale,2,2);
}
get('left').addEventListener('click',()=>{a-=Math.PI/12;paint()});get('right').addEventListener('click',()=>{a+=Math.PI/12;paint()});
window.addEventListener('pagehide',e=>{if(!e.persisted){release(picture);release(download);}});
}
