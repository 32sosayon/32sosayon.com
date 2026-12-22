import {models,selectModel} from './selector.mjs';
const number = n=>Number.isSafeInteger(n)&&n>0;
const MiB = n=>Math.floor(n/(1024**2));
export function viewModel(mode,memory,artifacts=[]) {
 const viewport=memory && typeof memory==='object'?memory:{};
 const result=selectModel({...viewport,mode,artifacts});
 const memoryLabel=number(viewport.availableBytes)&&number(viewport.totalBytes)&&viewport.availableBytes<=viewport.totalBytes
  ?`${MiB(viewport.availableBytes)} MiB disponibles de ${MiB(viewport.totalBytes)} MiB totales.`
  :'Memoria aún no verificada.';
 const states={
   unknown_mode:'Modo no disponible.',
   device_memory_unknown:'Sin telemetría suficiente para recomendar un modelo.',
   device_low_memory:'Android indica memoria baja. No se carga un modelo.',
   no_verified_candidate:'No hay modelo local, motor y perfil de RAM verificados para esta capacidad.',
   release_current_first:'Primero se debe liberar el modelo en uso.',
   candidate:'Candidato compatible. No se ha cargado ningún modelo.'
 };
 return {memoryLabel,stateLabel:states[result.state],names:models.filter(m=>m.capabilities.includes(mode)).map(m=>m.name),result};
}
export const localKey='ia32.local-work.v1';
const maxItems=16;
const control=/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
function validText(x) {
 if(typeof x!=='string'||x.length>600||control.test(x))return null;
 return x.trim()||null;
}
export function localWorkspace(storage) {
 let enabled=false, chat=[], tasks=[], lastId=0, status='Solo se conserva mientras la app está abierta.';
 try {
  const raw=storage?.getItem(localKey);
  if(typeof raw==='string'&&raw.length<=150000){
   const o=JSON.parse(raw);
   if(o?.v===1&&o.enabled===true&&Array.isArray(o.chat)&&Array.isArray(o.tasks)){
    chat=o.chat.slice(-maxItems).filter(x=>validText(x)!==null);
    const prev=new Set();
    tasks=o.tasks.slice(-maxItems).filter(x=>{
     if(!x||!Number.isSafeInteger(x.id)||x.id<1||x.id>=Number.MAX_SAFE_INTEGER||
      prev.has(x.id)||!validText(x.text)||typeof x.archived!=='boolean')return false;
     prev.add(x.id);lastId=Math.max(lastId,x.id);return true;
    }).map(x=>({id:x.id,text:x.text,archived:x.archived}));
    enabled=true;status='Se guardan solo en este teléfono.';
   }
  }
 }catch{status='No se pudo leer el guardado local.'}
 const persist=()=>{
  if(!enabled)return true;
  try {
   if(!storage)throw 0;
   storage.setItem(localKey,JSON.stringify({v:1,enabled:true,chat,tasks}));
   return true;
  }catch{status='No se pudo guardar el cambio. Podría conservarse la copia anterior.';return false}
 };
 const remove=()=>{
  try {storage?.removeItem(localKey);return true;}
  catch{status='No se pudo borrar la copia del teléfono.';return false}
 };
 return {
  snapshot:()=>({enabled,chat:[...chat],tasks:tasks.map(x=>({...x})),status}),
  enable(value){
   if(value===true){enabled=true;status='Se guardan solo en este teléfono.';if(!persist()){enabled=false;return false}}
   else if(value===false){if(!remove())return false;enabled=false;status='Guardado local desactivado; copia persistente eliminada.'}
   else return false;
   return true;
  },
  addMessage(input){
   const t=validText(input);
   if(!t||chat.length>=maxItems){status=t?'Límite de 16 mensajes. Puedes borrar el historial.':'Escribe un mensaje válido.';return false}
   chat.push(t);status='Anotado aquí. No se envió a un modelo.';persist();return true;
  },
  addTask(input){
   const t=validText(input);
   if(!t||tasks.length>=maxItems||lastId>=Number.MAX_SAFE_INTEGER-1){
    status=t?'Límite de 16 encargos. Puedes borrar el historial.':'Escribe un encargo válido.';return false
   }
   tasks.push({id:++lastId,text:t,archived:false});status='Borrador anotado. No fue ejecutado.';persist();return true;
  },
  archive(id){
   const found=tasks.find(x=>x.id===id&&!x.archived);
   if(!found)return false;
   found.archived=true;status='Borrador archivado sin ejecutar.';persist();return true;
  },
  clear(){
   if(!remove())return false;
   chat=[];tasks=[];lastId=0;enabled=false;status='Datos locales borrados. Guardado desactivado.';return true;
  }
 };
}
if(typeof document==='object'){
 const byId=id=>document.getElementById(id);
 const mode=byId('mode');
 const render=()=>{
  const v=viewModel(mode.value,window.ia32Memory,[]);
  byId('memory').textContent=v.memoryLabel;
  byId('state').textContent=v.stateLabel;
  byId('models').replaceChildren(...v.names.map(name=>{
   const li=document.createElement('li');li.textContent=name+' · sin preparar';return li;
  }));
 };
 let storage;
 try{storage=window.localStorage}catch{}
 const workspace=localWorkspace(storage);
 const renderLocal=()=>{
  const state=workspace.snapshot();
  byId('persist').checked=state.enabled;
  byId('local-status').textContent=state.status;
  byId('chat-history').replaceChildren(...state.chat.map(msg=>{
   const li=document.createElement('li');li.textContent=msg;return li;
  }));
  byId('task-list').replaceChildren(...state.tasks.map(task=>{
   const li=document.createElement('li');const content=document.createElement('span');
   content.textContent=(task.archived?'Archivado sin ejecutar: ':'Borrador sin ejecutar: ')+task.text;
   li.append(content);
   if(!task.archived){
    const b=document.createElement('button');b.type='button';b.textContent='Archivar borrador';
    b.addEventListener('click',()=>{workspace.archive(task.id);renderLocal();byId('task-text').focus()});
    li.append(document.createTextNode(' '),b);
   }
   return li;
  }));
 };
 for(const [id,method] of [['chat','addMessage'],['task','addTask']]){
  byId(id+'-form').addEventListener('submit',ev=>{
   ev.preventDefault();
   const field=byId(id+'-text');
   if(workspace[method](field.value))field.value='';
   renderLocal();
  });
 }
 byId('persist').addEventListener('change',ev=>{workspace.enable(ev.target.checked);renderLocal()});
 const closeClear=()=>{byId('confirm-clear').hidden=true;byId('clear-local').focus()};
 byId('clear-local').addEventListener('click',()=>{
  byId('confirm-clear').hidden=false;byId('clear-no').focus();
 });
 byId('clear-no').addEventListener('click',closeClear);
 byId('clear-yes').addEventListener('click',()=>{workspace.clear();renderLocal();closeClear()});
 renderLocal();
 mode.addEventListener('change',render);
 window.addEventListener('ia32-memory',render);
 render();
}
