import {sceneView,pos} from './scene.mjs';
const $=id=>document.getElementById(id),store='rutas-del-umbral-browser-v1';
let api,state, locked=false, stateIssue='';
const modeReq=new URLSearchParams(location.search).get('modo')==='mapa';
const pref=matchMedia('(prefers-reduced-motion:reduce)');
const view=sceneView($('view'),modeReq,()=>updateMode());
const updateMode=()=>{$('mode').textContent=view.mode()==='3d'?'3D · vista del pueblo':'2D · mapa de pueblo';$('mapmode').textContent=view.mode()==='3d'?'Mapa 2D':'Probar vista 3D'};
$('mapmode').onclick=()=>{view.switchMode(view.mode()==='3d'?'map':'3d');updateMode()};
function el(tag,value,cls){const n=document.createElement(tag);if(value)n.textContent=value;if(cls)n.className=cls;return n}
function link(parent,label,sub,handler,badge='›',disabled=false){
  const b=el('button');b.type='button';b.disabled=disabled;
  const c=el('span',label);if(sub)c.append(el('small',sub));
  b.append(c,el('em',badge));b.onclick=handler;parent.append(b);
}
const go=(name,p)=>{if(locked||!state||(state.vault&&name!=='boveda'))return;run('focus',name);if(p)view.walk(p)};
function run(kind,a='',b=''){
 if(!api||locked)return;state=JSON.parse(api.Act(kind,''+a,''+b));
 if(!stateIssue)try{localStorage.setItem(store,api.Saved())}catch{stateIssue=' El navegador no permitió guardar la partida.'}
 render();
}
function render(){
 $('time').textContent=state.time;$('credits').textContent=state.credits;$('fragments').textContent=state.fragments;
 $('town').textContent=state.vault?'Bóveda de la señal':state.town;$('biome').textContent=state.vault?'SECRETO DESCUBIERTO':state.climate.toUpperCase()+' / '+state.phase.toUpperCase();
 $('coord').textContent='Sector '+state.sector;$('worldname').textContent=state.world;$('notice').textContent=state.message+stateIssue;
 updateMode();view.show(state);
 const f=state.focus;
 for(let [id,on] of [['tabmap',f!=='terminal'&&f!=='diario'],['tabbus',f==='terminal'],['tablog',f==='diario']]){
  $(id).setAttribute('aria-pressed',String(on));$(id).disabled=state.vault||locked;
 }
 const panel=$('panel');panel.replaceChildren();
 const section=(over,title,desc='')=>{panel.append(el('span',over,'eyebrow'),el('h2',title));if(desc)panel.append(el('p',desc,'secondary'));const a=el('div',null,'actions');panel.append(a);return a};
 if(f==='terminal'){
  const root=section('01 / TRANSPORTE','Tablón de rutas','Los horarios dependen de tu pueblo y de la hora.');
  state.routes.forEach((r,i)=>link(root,r.name+' · '+r.destination,(r.wait?'Sale en '+r.wait+' min':'Sale ahora'),()=>ride(i),r.fee+' boletos',locked));
  link(root,'Consultar encargos','Trabajo del terminal',()=>run('contract'));
 } else if(f==='diario'){
  const root=section('02 / REGISTRO','Bitácora');
  const journal=el('p',state.journal);journal.style.whiteSpace='pre-line';root.append(journal);
  root.append(el('p',state.world,'position'));
  if(state.contract===1)root.append(el('p','Encargo activo: lleva la cinta al depósito.','position'));
  link(root,'Esperar una hora','Los habitantes cambian de turno',()=>run('wait'));
 } else if(f==='deposito'){
   const root=section('03 / ENCARGOS','Depósito','Aquí se entregan los recados del terminal.');
   link(root,'Entregar la cinta',null,()=>run('contract'));link(root,'Volver al pueblo',null,()=>go('mapa'));
 } else if(f.startsWith('npc')){
   const n=+f.slice(3), person=state.npc[n],a=section('03 / HABITANTES',person.name,person.where+' · Confianza local: '+state.trust);
   link(a,'Conversar','Preguntar por el pueblo',()=>run('talk',n,0));
   link(a,'Ayudar','Dedica tiempo al pueblo',()=>run('talk',n,1));
   link(a,'Pagar por una pista','Puede bajar la confianza',()=>run('talk',n,2),'2 boletos');
   link(a,'Volver al pueblo',null,()=>go('mapa'));
 } else if(f==='dial'){
   const root=section('04 / ARCHIVO','Portón sin nombre','El dial exige testimonios. Consulta la bitácora si la piedra no cede.');
   state.glyphs.forEach((g,i)=>link(root,g,null,()=>run('dial',i),'◇'));
   link(root,'Volver al pueblo',null,()=>go('mapa'));
 } else if(f==='boveda'){
   const root=section('SEÑAL ENTERRADA','El resonador',state.ending?'Tu elección quedó registrada.':'La señal puede volver al pueblo o viajar contigo.');
   if(!state.ending){
     link(root,'Restaurar para el pueblo','Mejora la confianza y reduce la tarifa local',()=>run('resolve',0),'↗');
     link(root,'Conservar el fragmento','Ganas boletos y pierdes confianza',()=>run('resolve',1),'12 boletos');
   }
   if(state.forward)link(root,'Cruzar al siguiente mundo','Proyección '+state.portalDim+'D · no consume boletos',()=>run('portal',1),'∞');
   link(root,'Salir de la bóveda' ,null,()=>{run('exit');view.walk(pos[2])});
 } else {
   const root=section('03 / HABITANTES','Pueblo','Visita a un habitante, toma un encargo o investiga el archivo.');
   state.npc.forEach(n=>link(root,n.name,'Turno: '+n.where,()=>go('npc'+n.index,pos[n.place])));
   link(root,'Visitar el depósito','Entrega encargos',()=>go('deposito',pos[4]));
   link(root,'Examinar el archivo','Algo suena detrás del muro',()=>go('dial',pos[2]),'◇');
   if(state.realm!=='0')link(root,'Regresar al mundo anterior','Conservas la bitácora de ambos mundos',()=>run('portal',-1),'↶');
 }
}
async function ride(i){
 if(locked)return;
 const route=state.routes[i];
 if(route.fee>state.credits){run('ride',i);return}
 locked=true;
 $('destination').textContent=route.destination;$('journey').hidden=false;
 $('panel').querySelectorAll('button').forEach(b=>b.disabled=true);
 for(const id of ['tabbus','tabmap','tablog'])$(id).disabled=true;
 await new Promise(r=>setTimeout(r,pref.matches?100:1150));
 locked=false;run('ride',i);$('journey').hidden=true;
}
$('tabmap').onclick=()=>go('mapa');
$('tabbus').onclick=()=>go('terminal',pos[0]);
$('tablog').onclick=()=>go('diario');
for(const k of ['tabmap','tabbus','tablog','mapmode'])$(k).disabled=true;
try{
 // Resolve from the page so the exact same build works on /jugar/... paths.
 const {dotnet}=await import(new URL('./runtime/_framework/dotnet.js',document.baseURI).href);
 const worker=await dotnet.withDiagnosticTracing(false).create();
 const exports=await worker.getAssemblyExports(worker.getConfig().mainAssemblyName);
 api=exports.Api||exports.Rutas.Api;
 let past='';try{past=localStorage.getItem(store)||''}catch{stateIssue=' El guardado local está desactivado.'}
 try{state=JSON.parse(api.Load(past))}catch{
  stateIssue=' No se pudo recuperar la partida anterior; no fue sobrescrita.';
  state=JSON.parse(api.Load(''));
 }
 $('mapmode').disabled=false;
 render();
}catch(e){$('notice').textContent='No cargó el motor del juego. Recarga la página para intentarlo de nuevo.';console.error(e)}
