// Candidato diálogo/karma (39 comprobaciones), fuentes base vida.js 246cef06, juego.js 6acd4a5, sistema.js 9485efd.
// Integración: vida.cerca filtra seg,!pol,!caido,!susto>0; usar llama A.alConversar?.(q,p) con fallback original.
// En juego, crearDialogo32({mundo:NUM,storage:localStorage capturado try}); alConversar solo REAL, modo juego, no auto/silla/sec, NPC válido dentro de 2m, zona real.nombre estable.
// Reusar sis.telefono('dialogo') con app oculta, renderDialogo32(q,api.dialogo,()=>A.cerrar(),D). Cerrar diálogo en inicio/cerrar; omitir app oculta en iconos.
// NO alterar crimen, monedas ni policías; no IA externa. Pareja separada: solo adulto ficticio con ID estable y aceptación mutua explícita.
const MUNDOS = new Set(['32','27','509']);
const PERSONAS = Object.freeze([
 {nombre:'Vecino',saludo:'Buenas. ¿Qué te trae por aquí?',tema:'el barrio',confianza:'Te puedo mostrar un rincón tranquilo.'},
 {nombre:'Técnica de sonido',saludo:'Estoy preparando una sesión. ¿Qué necesitas?',tema:'la grabación',confianza:'Cuando esté listo el equipo, podríamos colaborar.'},
 {nombre:'Mensajero',saludo:'Voy de camino. ¿Buscas dirección?',tema:'el recorrido',confianza:'Te puedo contar sobre un próximo encargo.'},
 {nombre:'Artista local',saludo:'Hola. Ando buscando ideas para una sesión.',tema:'la música',confianza:'Podríamos preparar algo juntos.'}
]);
const CLAMP=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const BIT=Object.freeze({saludar:1,escuchar:2,ofender:4,disculpar:8,colaborar:16});
const canon=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/[^\p{L}\p{N} -]/gu,'').replace(/\s+/g,' ').slice(0,64);
function hash(s){let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return n>>>0}
export function identidadNPC32(mundo,zona,npc){
 const m=String(mundo),z=canon(zona),t=npc?.ti,i=npc?.i;
 return MUNDOS.has(m)&&z&&Number.isInteger(t)&&t>=0&&t<64&&Number.isInteger(i)&&i>=0&&i<1024?m+'|'+z+'|'+t+':'+i:null;
}
const estadoRelacion=n=>n>=5?'amistad':n<=-4?'conflicto':n>=2?'confianza':'neutral';
export function crearDialogo32({mundo,storage}={}){
 const m=String(mundo),key='motor32.dialogo.v1.'+m, perfiles=new Map();
 let reputacion=0,serial=0,abierto=null;
 const validoId=id=>typeof id==='string'&&id.length<=100&&id.startsWith(m+'|')&&/^\d{2,3}\|[\p{L}\p{N} -]{1,64}\|\d{1,2}:\d{1,4}$/u.test(id)&&identidadNPC32(m,id.split('|')[1],{ti:Number(id.split('|')[2].split(':')[0]),i:Number(id.split('|')[2].split(':')[1])})===id;
 try{
  const q=JSON.parse(storage?.getItem(key)||'null');
  if(q?.v===1&&Number.isFinite(q.reputacion)&&Array.isArray(q.perfiles)){
   reputacion=CLAMP(Math.trunc(q.reputacion),-100,100);
   for(const r of q.perfiles.slice(0,512)){
    if(!Array.isArray(r)||!validoId(r[0])||!Number.isInteger(r[1])||!Number.isInteger(r[2])||r[2]<0||r[2]>31)continue;
    perfiles.set(r[0],{conf:CLAMP(r[1],-10,10),usado:r[2]});
   }
  }
 }catch{}
 function guarda(){try{storage?.setItem(key,JSON.stringify({v:1,reputacion,perfiles:[...perfiles].map(([id,r])=>[id,r.conf,r.usado])}))}catch{}}
 function registro(id){return perfiles.get(id)||{conf:0,usado:0}}
 function opciones(r,p){
  const o=[{id:'saludar',texto:'Saludar con respeto'},{id:'escuchar',texto:'Preguntar por '+p.tema},{id:'ofender',texto:'Responder de mala manera'}];
  if((r.usado&BIT.ofender)&&!(r.usado&BIT.disculpar))o.push({id:'disculpar',texto:'Pedir disculpas'});
  if(r.conf>=5&&!(r.usado&BIT.colaborar))o.push({id:'colaborar',texto:'Ofrecer colaboración'});
  return o;
 }
 function relacion(id){const r=registro(id);return {confianza:r.conf,relacion:estadoRelacion(r.conf),colaboracion:!!(r.usado&BIT.colaborar)}}
 function estado(){
  if(!abierto)return null;
  const {id,token,p,fin,texto}=abierto,r=registro(id);
  return {token,nombre:p.nombre,confianza:r.conf,relacion:estadoRelacion(r.conf),reputacion,texto,fin,opciones:fin?[]:opciones(r,p),colaboracion:!!(r.usado&BIT.colaborar)};
 }
 function abrir(zona,npc,validar=()=>true){
  if(!MUNDOS.has(m)||!npc?.seg||npc.pol||npc.caido||npc.susto>0||typeof validar!=='function')return null;
  const id=identidadNPC32(m,zona,npc);if(!id)return null;
  try{if(!validar())return null}catch{return null}
  if(!perfiles.has(id)&&perfiles.size>=512)return null;
  const p=PERSONAS[hash(id)%PERSONAS.length],r=registro(id);
  abierto={id,token:++serial,p,validar,fin:false,texto:r.conf>=5?p.confianza:r.conf<=-4?'Prefiero que hablemos con calma.':p.saludo};
  return estado();
 }
 function responder(token,accion){
  if(!abierto||abierto.token!==token||abierto.fin)return null;
  try{if(!abierto.validar()){abierto=null;return null}}catch{abierto=null;return null}
  const {id,p}=abierto,r=registro(id),a=opciones(r,p).find(o=>o.id===accion);
  if(!a)return null;
  let dc=0,dr=0,texto='';
  switch(accion){
   case 'saludar':dc=2;dr=1;texto='Buenas. Gracias por saludar.';break;
   case 'escuchar':dc=3;dr=1;texto='Te cuento algo sobre '+p.tema+'.';break;
   case 'ofender':dc=-5;dr=-2;texto='No me hables así. Mejor dejémoslo por ahora.';break;
   case 'disculpar':dc=3;dr=1;texto='Está bien. Podemos empezar de nuevo.';break;
   case 'colaborar':dc=1;dr=1;texto='Anotado. Te aviso si aparece una oportunidad.';break;
  }
  if(!(r.usado&BIT[accion])){
   perfiles.set(id,{conf:CLAMP(r.conf+dc,-10,10),usado:r.usado|BIT[accion]});
   reputacion=CLAMP(reputacion+dr,-100,100);guarda();
  }else texto='Ya hablamos de esto. Nos vemos.';
  abierto.fin=true;abierto.texto=texto;
  return estado();
 }
 return {abrir,responder,estado,cerrar(){abierto=null},relacion,get reputacion(){return reputacion}};
}
export function renderDialogo32(contenedor,dialogo,cerrar,doc=document){
 const render=()=>{
  contenedor.replaceChildren();
  const make=(tag,txt)=>{const x=doc.createElement(tag);x.textContent=txt;return x};
  const s=dialogo.estado();
  if(s){
   contenedor.append(make('h3',s.nombre),make('p',s.texto),make('small',s.relacion+' · Confianza '+s.confianza+' · Reputación '+s.reputacion));
   for(const o of s.opciones){
    const b=make('button',o.texto);b.type='button';b.style.cssText='display:block;width:100%;margin:.55rem 0;min-height:44px;white-space:normal;text-align:left';
    b.addEventListener('click',()=>{dialogo.responder(s.token,o.id);render()});
    contenedor.append(b);
   }
  }else contenedor.append(make('p','La conversación ya terminó.'));
  const b=make('button','Terminar conversación');b.type='button';b.style.cssText='width:100%;min-height:44px;margin-top:.8rem';b.addEventListener('click',()=>{dialogo.cerrar();cerrar()});contenedor.append(b);
 };
 render();
}
export function crearPareja32({mundo,storage,jugador={},personajes=[]}={}){
 const m=String(mundo),key='motor32.pareja.v1.'+m;
 const elegible=p=>p?.adulto===true&&p?.ficticio===true&&p?.estable===true&&typeof p?.id==='string'&&/^[a-z0-9_-]{1,48}$/i.test(p.id)&&['acepta','rechaza'].includes(p?.respuestaNarrativa);
 const mapa=new Map();
 if(MUNDOS.has(m)&&jugador.adulto===true&&jugador.ficticio===true&&Array.isArray(personajes))
  for(const p of personajes.slice(0,128))if(elegible(p))mapa.set(p.id,{respuesta:p.respuestaNarrativa});
 let pareja=null,rechazos=new Set();
 try{const q=JSON.parse(storage?.getItem(key)||'null');if(q?.v===1){if(mapa.get(q.pareja)?.respuesta==='acepta')pareja=q.pareja;if(Array.isArray(q.rechazos))for(const id of q.rechazos.slice(0,128))if(mapa.has(id))rechazos.add(id)}}catch{}
 const guardar=()=>{try{storage?.setItem(key,JSON.stringify({v:1,pareja,rechazos:[...rechazos]}))}catch{}};
 return {
  get pareja(){return pareja},
  solicitar(id,confianza,confirmada){
   const p=mapa.get(id);
   if(!p||!Number.isFinite(confianza)||confianza<7||confirmada!==true||pareja||rechazos.has(id))return 'no_disponible';
   if(p.respuesta==='rechaza'){rechazos.add(id);guardar();return 'rechaza'}
   pareja=id;guardar();return 'acepta';
  },
  terminar(id,confirmada){if(!pareja||pareja!==id||confirmada!==true)return false;pareja=null;guardar();return true}
 };
}
