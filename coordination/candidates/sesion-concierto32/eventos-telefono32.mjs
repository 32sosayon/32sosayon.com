// Adapter for existing phone Eventos; no network, rendering, autoplay or schedule invented.
import {crearSesionConcierto32} from './sesion-concierto32.mjs'
export function crearEventosTelefono32({api,ahora=()=>Date.now()}){
 const ses=crearSesionConcierto32({ahora});let revision=null,proveedor=null,shows=[],pendientes=[],notifica=false,auto=false
 function refresh(){
  const p=api.conciertoAgenda32
  if(p!==proveedor){proveedor=p;revision=null;shows=[];pendientes=[];ses.salir();ses.programa([])}
  let a=null;try{a=p?.snapshot?.()}catch{}
  if(a?.verified!==true||typeof a.revision!=='string'||!Array.isArray(a.shows)){if(shows.length){shows=[];pendientes=[];revision=null;ses.salir();ses.programa([])}}
  else if(a.revision!==revision){try{ses.programa(a.shows);shows=a.shows.map(x=>({id:x.id,artist:String(x.artist||'').slice(0,100),startMs:x.startMs}));revision=a.revision}catch{shows=[];pendientes=[];revision=null;ses.salir();ses.programa([])}}
  if(a?.verified===true&&a.clock)ses.setReloj(a.clock)
  const t=ses.tick();pendientes=pendientes.filter(x=>ses.vista(x.id));for(const n of t.avisos)if(!pendientes.some(x=>x.id===n.id))pendientes.push(n)
  if(auto&&t.autoJoinId&&!t.sesion){const r=ses.unir(t.autoJoinId,{origen:'auto'});if(r.ok)pendientes=pendientes.filter(x=>x.id!==t.autoJoinId)}
  return {avisos:pendientes.slice(),sesion:ses.vista(),autoJoinId:t.autoJoinId,shows:shows.map(x=>({...x,viva:!!ses.vista(x.id)})),notifica,auto}
 }
 function prefs(n,a){notifica=!!n;auto=!!a;ses.preferencias({notificaciones:notifica,autoJoin:auto});if(!notifica)pendientes=[]}
 function unir(id,manual=true){
  const r=ses.unir(id,manual?{interaccion:true}:{origen:'auto'});if(!r.ok)return r
  pendientes=pendientes.filter(x=>x.id!==id);return {...r,metadata:true}
 }
 function salir(){ses.salir()}
 return {refresh,prefs,unir,salir}
}
