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

export const backupSchema='ia32.offline-work.v1';
const maxBackupBytes=131072;
function exactKeys(o, keys) {
 return !!o&&Object.getPrototypeOf(o)===Object.prototype&&
  Object.keys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
}
export function parseBackup(raw) {
 // File limit before parsing. Accept only canonical JSON produced by this exporter.
 // Roundtrip rejects duplicate keys, hidden extra content, and ambiguous escaping.
 if(typeof raw!=='string'||raw.length>maxBackupBytes||
    new TextEncoder().encode(raw).length>maxBackupBytes)return null;
 let o;
 try {o=JSON.parse(raw);if(JSON.stringify(o)!==raw)return null;}catch{return null}
 if(!exactKeys(o,['schema','chat','tasks'])||o.schema!==backupSchema||
    !Array.isArray(o.chat)||!Array.isArray(o.tasks)||
    o.chat.length>maxItems||o.tasks.length>maxItems||
    !o.chat.every(x=>validText(x)!==null)||
    !o.tasks.every(t=>exactKeys(t,['text','archived'])&&validText(t.text)!==null&&typeof t.archived==='boolean'))return null;
 return o;
}
function unmatched(current, incoming, key) {
 // Count duplicates rather than dropping legitimate repeated notes/borradores.
 const counts=new Map();
 for(const x of current){const k=key(x);counts.set(k,(counts.get(k)||0)+1)}
 return incoming.filter(x=>{const k=key(x),n=counts.get(k)||0;if(n){counts.set(k,n-1);return false}return true});
}

export function localWorkspace(storage) {
 let pending=null;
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
 const persistedState=()=>JSON.stringify({v:1,enabled:true,chat,tasks});
 const currentState=()=>JSON.stringify({enabled,chat,tasks,lastId});
 const persistedIsCurrent=()=>{
  if(!enabled)return true;
  try{return !!storage&&storage.getItem(localKey)===persistedState()}catch{return false}
 };
 const persist=()=>{
  if(!enabled)return true;
  try {
   if(!storage)throw 0;
   storage.setItem(localKey,persistedState());
   return true;
  }catch{status='No se pudo guardar el cambio. Podría conservarse la copia anterior.';return false}
 };
 const remove=()=>{
  try {storage?.removeItem(localKey);return true;}
  catch{status='No se pudo borrar la copia del teléfono.';return false}
 };
 return {
  snapshot:()=>({enabled,chat:[...chat],tasks:tasks.map(x=>({...x})),status}),
  exportBackup(){
   // No passwords, model data, settings, IDs, request IDs or execution state.
   return JSON.stringify({schema:backupSchema,chat:[...chat],tasks:tasks.map(t=>({text:t.text,archived:t.archived}))});
  },
  previewRestore(raw){
   pending=null;
   const backup=parseBackup(raw);
   if(!backup){status='Copia inválida, ambigua o demasiado grande. Nada cambió.';return null}
   if(!persistedIsCurrent()){status='El guardado anterior no coincide con la sesión. Exporta primero; no se cambia nada.';return null}
   const messages=unmatched(chat,backup.chat,x=>x);
   const drafts=unmatched(tasks,backup.tasks,t=>JSON.stringify([t.text,t.archived]));
   if(chat.length+messages.length>maxItems||tasks.length+drafts.length>maxItems||
       lastId+drafts.length>=Number.MAX_SAFE_INTEGER){
    status='No cabe la copia completa (16 notas y 16 borradores). Nada cambió.';return null;
   }
   // No change until a user confirms this exact preview. Do not return mutable internal values.
   pending={base:currentState(),messages:[...messages],drafts:drafts.map(t=>({...t}))};
   status='Vista previa: nada fue restaurado ni ejecutado todavía.';
   return {messages:[...messages],drafts:drafts.map(t=>({...t})),
     skippedMessages:backup.chat.length-messages.length,skippedDrafts:backup.tasks.length-drafts.length};
  },
  cancelRestore(){pending=null;status='Restauración cancelada. Nada cambió.'},
  confirmRestore(){
   const plan=pending;pending=null;
   if(!plan||plan.base!==currentState()||!persistedIsCurrent()){
    status='La vista previa ya no coincide. Vuelve a importar; nada se sobrescribió.';return false;
   }
   if(!plan.messages.length&&!plan.drafts.length){status='No hay registros adicionales que restaurar.';return true}
   const newChat=[...chat,...plan.messages],newTasks=[...tasks];
   let nextId=lastId;
   for(const t of plan.drafts)newTasks.push({id:++nextId,text:t.text,archived:t.archived});
   // An opt-in persistent workspace must commit before changing memory. A storage
   // failure leaves both the prior persistent state and in-memory state unchanged.
   if(enabled){try{storage.setItem(localKey,JSON.stringify({v:1,enabled:true,chat:newChat,tasks:newTasks}))}
    catch{status='No se pudo guardar la restauración. Los datos de la sesión no cambiaron.';return false}}
   chat=newChat;tasks=newTasks;lastId=nextId;
   status=enabled?'Registros agregados sin sobrescribir ni ejecutar.':'Registros agregados solo a esta sesión; activa Recordar si quieres conservarlos.';
   return true;
  },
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
 // Native WebView evaluates these two fixed functions on its pinned offline page.
 // Neither can write/restore automatically or invoke a native method.
 window.ia32BackupSnapshot=()=>workspace.exportBackup();
 const hidePreview=()=>{byId('restore-preview').hidden=true;byId('restore-notes').replaceChildren();byId('restore-drafts').replaceChildren()};
 window.ia32PreviewBackup=raw=>{
  hidePreview();const p=workspace.previewRestore(raw);renderLocal();
  if(!p)return false;
  const node=(text)=>{const li=document.createElement('li');li.textContent=text;return li};
  byId('restore-summary').textContent=
     p.messages.length+' notas y '+p.drafts.length+' borradores nuevos; '+(p.skippedMessages+p.skippedDrafts)+' registros equivalentes ya presentes. Se conservan todos los datos actuales.';
  byId('restore-notes').replaceChildren(...p.messages.map(node));
  byId('restore-drafts').replaceChildren(...p.drafts.map(t=>node((t.archived?'Archivado: ':'Borrador: ')+t.text)));
  byId('restore-yes').disabled=p.messages.length+p.drafts.length===0;
  byId('restore-preview').hidden=false;byId('restore-no').focus();return true;
 };
 byId('restore-no').addEventListener('click',()=>{workspace.cancelRestore();hidePreview();renderLocal()});
 byId('restore-yes').addEventListener('click',()=>{workspace.confirmRestore();hidePreview();renderLocal()});
 renderLocal();
 mode.addEventListener('change',render);
 window.addEventListener('ia32-memory',render);
 render();
}
