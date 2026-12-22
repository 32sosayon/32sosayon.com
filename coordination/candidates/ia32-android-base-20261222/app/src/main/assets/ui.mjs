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
 mode.addEventListener('change',render);
 window.addEventListener('ia32-memory',render);
 render();
}
