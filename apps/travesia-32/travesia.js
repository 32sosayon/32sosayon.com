const WORLDS=Object.freeze([
 {id:'juanita',name:'Ciudad 32',signal:'Salida a la costa',href:'https://32sosayon.com/jugar/ciudad32/play/?autostart=1',light:true},
 {id:'vice',name:'Vice 32',signal:'Túnel a Juanita',href:'https://32sosayon.com/jugar/vice32/?autostart=1',light:true},
 {id:'atlas',name:'Atlas 32',signal:'Paso por Avenida Juanita',href:'https://32sosayon.com/jugar/atlas-prueba-32/'},
 {id:'umbral',name:'Umbral 32',signal:'Fractura del suelo',href:'https://32sosayon.com/jugar/umbral32-mapa/',light:true},
 {id:'voxel',name:'Mundo Voxel',signal:'Ascenso a las nubes',href:'https://32sosayon.com/jugar/umbral32-voxel/?autostart=1',light:true},
 {id:'ascension',name:'Sube el Pulso 360°',signal:'Hiper-Kaleido DMT',href:'../../',light:false},
 {id:'ofanim',name:'Universo Ofanim',signal:'Sendero abisal',href:'https://32sosayon.com/jugar/ofanim/?autostart=1',light:true},
 {id:'senda',name:'Senda Abisal',signal:'Regreso a la ciudad',href:'https://32sosayon.com/jugar/'},
 {id:'fractura',name:'Fractura Nocturna ∞',signal:'Núcleos de obsidiana',href:'../fractura-nocturna32/'},
 {id:'bahia',name:'Bahía Viva',signal:'Guardia del arrecife',href:'https://32sosayon.com/jugar/bahia-viva32/',light:'mapa'},
 {id:'genesis',name:'GÉNESIS‑∞',signal:'Señal de la arena',href:'https://32sosayon.com/jugar/genesis32/',light:true},
 {id:'costa',name:'Costa Apex',signal:'Cartografía de la costa',href:'https://32sosayon.com/jugar/costa-apex32/',light:true},
].map(Object.freeze));
const PHYSICAL=Object.freeze({vice:'atlas',voxel:'ascension',ascension:'ofanim'});
const findWorld=id=>WORLDS.find(w=>w.id===id)??null;
const worldIds=WORLDS.map(w=>w.id);
function partner(id,now=Date.now()){
 const i=worldIds.indexOf(id),n=worldIds.length-1;
 if(i<0)return null;
 const phase=((Math.floor(now/3600000)%n)+n)%n;
 const j=i===n?phase:i===phase?n:(2*phase-i+n*2)%n;
 return WORLDS[j];
}
const normalizeRecord=raw=>{
 if(!raw||typeof raw!=='object')raw={};
 let visited=Array.isArray(raw.visited)?[...new Set(raw.visited.filter(x=>typeof x==='string'&&findWorld(x)))]:[];
 let last=findWorld(raw.last)?.id??null;
 const seals=Array.isArray(raw.seals)?[...new Set(raw.seals.filter(x=>typeof x==='string'&&Object.hasOwn(PHYSICAL,x)))]:[];
 return {visited,last,seals,light:raw.light===true};
};
function addVisit(record,id){const data=normalizeRecord(record);if(!findWorld(id))return data;return {...data,last:id,visited:[...new Set([...data.visited,id])]};}
function worldURL(world,light,origin){
 if(!world||findWorld(world.id)!==world)throw new Error('Mundo fuera de la travesía');
 const url=new URL(world.href,origin);
 if(Object.hasOwn(PHYSICAL,world.id))url.searchParams.set('travesia','1');
 if(light&&world.light==='mapa')url.searchParams.set('modo','mapa');else if(light&&world.light)url.searchParams.set('webgl','off');
 return url;
}
const $=id=>document.getElementById(id), KEY='32.travesia.v1', read=()=>{try{return normalizeRecord(JSON.parse(localStorage.getItem(KEY)))}catch{return normalizeRecord()}};
let inWorld=false, shownPartner=null;
let record=read(),current=null,previous=null,requested=null,running=false,sequence=0,loaded=null,lastLight=null;
const nodes=$('escena'), motion=matchMedia('(prefers-reduced-motion: reduce)');
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
function write(){try{localStorage.setItem(KEY,JSON.stringify(record));}catch{}}
function route(world){return worldURL(world,record.light,location.origin).href;}
function setLocation(world,mode){
 if(mode==='none')return;
 const url=new URL(location.href);
 url.searchParams.set('mundo',world.id);
 if(record.light)url.searchParams.set('ligero','1');else url.searchParams.delete('ligero');
 if(location.href!==url.href)history[mode==='push'?'pushState':'replaceState']({mundo:world.id},'',url);
}
function setPanel(open){$('viaje').hidden=!open;$('opciones').setAttribute('aria-expanded',String(open))}
function renderControls(){
 const next=shownPartner=partner(current?.id), n=$('atajos');n.replaceChildren();
 $('nav-name').textContent=current?.signal??'Portal';
 $('nav-tgt').textContent=next?'Portal a '+next.name:'Elige un mundo';
 $('portal').disabled=running||!current;
 $('portal').classList.toggle('in-world',inWorld&&Boolean(current&&Object.hasOwn(PHYSICAL,current.id)));
 $('progreso').textContent='Mundos descubiertos: '+record.visited.length+' / '+WORLDS.length+' · Sellos '+record.seals.length+' / '+Object.keys(PHYSICAL).length;
 $('ligero').checked=record.light;
 for(const w of WORLDS){const li=document.createElement('li'),b=document.createElement('button');
  b.type='button';b.textContent=(record.visited.includes(w.id)?'✓ ':'○ ')+w.name;b.disabled=running||w===current;
  if(w===current)b.setAttribute('aria-current','step');
  b.addEventListener('click',()=>go(w,{mode:'push'}));li.append(b);n.append(li);
 }
}
function onGameKey(e){if(e.altKey&&e.code==='KeyP'&&!e.repeat){e.preventDefault();if(!running&&current)go(shownPartner,{mode:'push'});}if(e.code==='Escape'&&!$('viaje').hidden)setPanel(false);}
function ready(doc){
 if(!doc||doc.readyState!=='complete'||!doc.body)return false;
 const title=doc.title||'';
 if(/404|503|forbidden|not found|access denied/i.test(title))throw Error('El sitio devolvió una página de error.');
 if(doc.body.dataset.state==='playing' && !doc.querySelector('canvas,[data-render-mode^=fallback]'))return false;
 if(doc.querySelector('[data-render-mode],body[data-state],canvas,svg,a[href]')&&doc.body.innerText.trim().length>6)return true;
 return false;
}
function waitGame(frame,id){
 return new Promise((resolve,reject)=>{
  const start=performance.now();
  const tick=()=>{
   if(id!==sequence)return reject(Error('La transición fue reemplazada.'));
   try{
    const doc=frame.contentDocument;
    if(doc&&doc.URL!=='about:blank'&&ready(doc))return resolve(doc);
   }catch(e){return reject(e);}
   const elapsed=performance.now()-start;
   if(elapsed>17000)return reject(Error('Tardó demasiado. Puedes reintentar o abrir el juego por separado.'));
   if(elapsed>4500)$('estado-detalle').textContent='El juego aún se está cargando.';
   setTimeout(tick,140);
  };
  tick();
 });
}
async function go(world,{mode='push',force=false,physical=false}={}){
 if(!world||(running&&!force))return;
 if(world===current&&lastLight===record.light&&!force&&loaded)return;
 const id=++sequence, from=current;
 running=true;requested=world;
 $('selector-pares').hidden=true;setPanel(false);renderControls();
 $('problema').hidden=true;$('cargando').hidden=physical;
 if(physical) setTimeout(()=>{if(running&&id===sequence)$('cargando').hidden=false;},950);
 $('estado').textContent=from?'Cruzando a '+world.name+'…':'Entrando a '+world.name+'…';$('estado-detalle').textContent='';
 $('velo').classList.toggle('portal-efecto',physical);
 $('velo').classList.add('cruzando');
 if(from&&!motion.matches)await wait(165);
 if(id!==sequence)return;
 // Mount only one engine at a time. Never keep a hidden second WebGL context alive.
 if(loaded)try{const d=loaded.contentDocument; if(d?.pointerLockElement)d.exitPointerLock?.();}catch{}
 nodes.replaceChildren();
 const frame=document.createElement('iframe');
 frame.title=world.name;frame.allow='fullscreen; gamepad';frame.allowFullscreen=true;frame.src=route(world);
 loaded=frame;nodes.append(frame);
 try{
  const doc=await waitGame(frame,id);
  if(id!==sequence)return;
  doc.addEventListener('keydown',onGameKey);
  if(from&&from!==world)previous=from;
  inWorld=Boolean(doc.querySelector('canvas'))&&!/fallback/.test(doc.body.dataset.state||'')&&!doc.querySelector('[data-render-mode^=fallback]');
  current=world;lastLight=record.light;running=false;
  if(physical&&from&&!record.seals.includes(from.id))record={...record,seals:[...record.seals,from.id]};
  record=addVisit(record,world.id);write();setLocation(world,mode);renderControls();
  $('cargando').hidden=true;$('velo').classList.remove('cruzando');frame.focus({preventScroll:true});
 }catch(e){
  if(id!==sequence)return;
  loaded=null;nodes.replaceChildren();running=false;$('cargando').hidden=true;$('problema').hidden=false;
  $('error').textContent=world.name+': '+e.message;$('directo').href=route(world);$('volver').hidden=!from&&!previous;
  renderControls();$('portal').disabled=true;$('reintentar').focus();
 }
}
window.addEventListener('message',event=>{
 if(running||!current||event.origin!==location.origin||event.source!==loaded?.contentWindow)return;
 const data=event.data;
 if(!data||data.type!=='travesia32:portal'||data.source!==current.id||!Object.hasOwn(PHYSICAL,current.id)||data.destination!==PHYSICAL[current.id])return;
 go(findWorld(data.destination),{mode:'push',physical:true});
});
$('portal').addEventListener('click',()=>go(shownPartner));
$('opciones').addEventListener('click',()=>setPanel($('viaje').hidden));
$('reintentar').addEventListener('click',()=>go(requested,{mode:'replace',force:true}));
$('volver').addEventListener('click',()=>go(current??previous,{mode:'replace',force:true}));
$('ligero').addEventListener('change',()=>{record={...record,light:$('ligero').checked};write();go(current??requested,{mode:'replace',force:true});});
window.addEventListener('keydown',onGameKey);
function showWorlds(){
 ++sequence;
 if(loaded)try{const d=loaded.contentDocument;if(d?.pointerLockElement)d.exitPointerLock?.();}catch{}
 nodes.replaceChildren();loaded=null;current=null;requested=null;running=false;
 $('selector-pares').hidden=false;$('cargando').hidden=true;$('problema').hidden=true;
 $('velo').classList.remove('cruzando');$('eco-journal').hidden=true;
 $('eco-open').setAttribute('aria-expanded','false');setPanel(false);renderControls();
}
$('preferir-mapa').addEventListener('change',()=>{record={...record,light:$('preferir-mapa').checked};write();});
function loadAddress(){
 const q=new URLSearchParams(location.search), w=findWorld(q.get('mundo'));
 if(q.has('ligero'))record={...record,light:q.get('ligero')==='1'};
 $('preferir-mapa').checked=record.light;
 if(w)go(w,{mode:'none',force:true});else showWorlds();
}
for(const w of WORLDS){
 const b=document.createElement('button'),name=document.createElement('strong'),sub=document.createElement('small');
 b.type='button';b.className='ficha-par';b.dataset.world=w.id;name.textContent=w.name;sub.textContent=w.signal;
 b.append(name,sub);b.addEventListener('click',()=>go(w));$('pares').append(b);
}
$('todos-mundos').addEventListener('click',()=>{
 const u=new URL(location.href);u.searchParams.delete('mundo');history.pushState({},'',u);showWorlds();
 $('elige-pares').focus({preventScroll:true});
});
window.addEventListener('popstate',loadAddress);
loadAddress();

;(()=>{
const IDS=worldIds;
const m=(name,metric,goal,text,hint)=>({name,metric,goal,text,hint});
const TABLE={
 juanita:{
  map:[m('Ruta de distritos','distinct',2,'Abre % distritos distintos en el mapa.','Pulsa un distrito distinto de donde partiste.')],
  game:[m('Patrulla de Juanita','distance',34,'Recorre % m por Ciudad 32.','Usa la cruceta o WASD. Saltar instantáneamente a un distrito no suma.'),m('Rescate de ecos','score',1,'Aumenta % vez el puntaje del juego.','Sigue una misión del GPS o busca un eco para sumar puntaje.')],
 },
 vice:{
  map:[m('Ruta táctica','distance',48,'Conduce % m en el radar 2D.','Avanza o gira con las flechas del mapa hasta cubrir la distancia.')],
  game:[m('Pulso de motor','drive',4,'Mantén el auto en marcha % s.','Sube al Superauto y acelera en la avenida.'),m('Entrega de Vice','closer',36,'Acércate % m a la meta del GPS.','Sigue la meta amarilla del minimapa. Alejarte no suma.')],
 },
 atlas:{
  game:[m('En marcha por el Atlas','drive',3,'Conduce % s en el Atlas clásico.','Elige Juanita, entra al auto y acelera. Requiere el modo 3D.'),m('Tramo con impulso','fast',2,'Mantén al menos 20 km/h por % s.','Busca una avenida recta y mantén la aceleración.')],
 },
 umbral:{
  map:[m('Cartografía Umbral','distinct',2,'Marca % distritos distintos.','Pulsa un distrito distinto del inicial. No se repiten marcas.')],
  game:[m('Cartografía Umbral','distinct',2,'Elige % distritos distintos.','En el muelle o mapa, cambia de distrito para registrar la exploración.')],
 },
 voxel:{
  map:[m('Sonda de biomas','distance',28,'Desplázate % m por el radar.','Pulsa Norte o Sur; la señal registra lo que avanzas.')],
  game:[m('Exploración de bloques','distance',18,'Recorre % m a pie o en vuelo.','Mantén pulsada la flecha táctil o usa WASD.'),m('Defensa de la pradera','counter',1,'Derrota % criatura.','Acércate a una criatura y usa la acción principal del juego.')],
 },
 ascension:{
  map:[m('Cartografía galáctica','distinct',2,'Selecciona % reinos distintos.','Salta a Nubes Vivas o al Dominio de Entidades.'),m('Laboratorio de supernovas','counter',1,'Activa % supernova en el mapa.','Toca «Detonar Supernova»; se verifica el contador del mapa.')],
  game:[m('Onda interplanetaria','distinct',2,'Alcanza % reinos distintos.','Vuela o salta a otro reino; los ya registrados no repiten puntos.'),m('Resonancia estelar','counter',1,'Desata % supernova.','Usa Supernova o fractura un planeta para cambiar el contador.')],
 },
 ofanim:{
  map:[m('Cartografía de Ofanim','distinct',2,'Explora % reinos en el mapa de Ofanim.','Toca los números de dos reinos diferentes al inicial.')],
  game:[m('Cambio de frecuencia','distinct',2,'Activa % modos distintos del universo.','En la fila Juego, prueba Hiper-Carrera, Acción Cósmica o Trance DMT.'),m('Encuentro de entidades','secondary',2,'Explora % reinos distintos de Ofanim.','Salta a Mundos y Supernovas y Dominio de Entidades.')],
 },
 senda:{
  game:[m('Rastreador de Senda','distance',10,'Camina % m por Senda Abisal.','Usa WASD o el control de movimiento de Senda.'),m('Recolección de expedición','counter',2,'Recoge % recursos de Senda.','Acércate a ramas, fibra o piedras y toca Recoger o pulsa E.')],
 },
 fractura:{game:[m('Carga de Fractura','counter',3,'Recoge % núcleos.','Cambia de carril para alcanzar los núcleos turquesa.')]},
 bahia:{game:[m('Ruta del arrecife','flag',1,'Completa una ruta de Bahía Viva.','Acércate a tu objetivo y pulsa Actuar.')]},
 genesis:{game:[m('Eco de GÉNESIS','score',1,'Aumenta el puntaje % vez.','Completa un objetivo dentro de la arena.')]},
 costa:{
  map:[m('Cartografía Apex','distinct',2,'Marca % reinos distintos.','Explora destinos diferentes en el mapa.')],
  game:[m('Cartografía Apex','distinct',2,'Explora % reinos distintos.','Salta a otro reino desde el mapa del juego.')],
 },
};
const own=(o,k)=>Object.hasOwn(o,k);
const count=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,999999):0;
const numeric=n=>typeof n==='number'&&Number.isFinite(n);
function blank(raw){
 const x=raw&&typeof raw==='object'?raw:{};
 const stages={};
 for(const id of IDS)for(const mode of ['map','game']){
  const key=id+':'+mode; const z=own(x.stages??{},key)?x.stages[key]:null;
  if(z&&typeof z==='object')stages[key]={round:count(z.round),progress:numeric(z.progress)?Math.min(999999,Math.max(0,z.progress)):0,seen:Array.isArray(z.seen)?[...new Set(z.seen.filter(v=>typeof v==='string'&&/^[a-z0-9-]{1,25}$/.test(v)))].slice(0,24):[]};
 }
 return {points:count(x.points),completed:count(x.completed),convoys:count(x.convoys),chain:Array.isArray(x.chain)?[...new Set(x.chain.filter(i=>IDS.includes(i)))].slice(0,2):[],stages};
}
function objective(world,mode,raw){
 if(!own(TABLE,world)||!own(TABLE[world],mode))return null;
 const key=world+':'+mode, rec=blank(raw);
 const {round,progress,seen}=rec.stages[key]??{round:0,progress:0,seen:[]};
 const variants=TABLE[world][mode], item=variants[round%variants.length];
 const extra=Math.min(3,Math.floor(round/variants.length));
 const goal=item.goal+(item.metric==='flag'?0:item.metric==='distance'||item.metric==='closer'?extra*8:item.metric==='distinct'||item.metric==='secondary'?Math.min(extra,2):extra);
 const description=item.text.replace('%',String(goal)).replace(/Abre \d+ dos /,'Abre '+goal+' ');
 return {...item,key,mode,world,round,goal,description,progress:Math.min(progress,goal),seen};
}
function accept(raw,world,mode,previous,next,seconds){
 const record=blank(raw), o=objective(world,mode,record);
 if(!o||!previous||!next||!numeric(seconds)||seconds<=0||seconds>1.8)return {record,awarded:false};
 let add=0,seen=o.seen;
 if(o.metric==='distinct'||o.metric==='secondary'){
  const a=previous[o.metric],b=next[o.metric];
  if(typeof a==='string'&&typeof b==='string'&&/^[a-z0-9-]{1,25}$/.test(b)&&a!==b&&!seen.includes(b)){seen=[...seen,b];add=1;}
 }else if(o.metric==='flag'){
  if(previous.flag===false&&next.flag===true)add=1;
 }else if(o.metric==='distance'){
  if([previous.x,previous.z,next.x,next.z].every(numeric)){
    const d=Math.hypot(next.x-previous.x,next.z-previous.z);
    if(d>=.4&&d<=(world==='juanita'?32:world==='vice'?25:world==='voxel'?20:17))add=d;
  }
 }else if(o.metric==='drive'||o.metric==='fast'){
  const min=o.metric==='fast'?20:2;
  if(numeric(previous.speed)&&numeric(next.speed)&&previous.speed>=min&&next.speed>=min)add=Math.min(seconds,.75);
 }else if(o.metric==='closer'){
  if(numeric(previous.closer)&&numeric(next.closer))add=Math.min(8,Math.max(0,previous.closer-next.closer));
 }else{
  const a=previous[o.metric],b=next[o.metric];
  if(numeric(a)&&numeric(b)&&b>a)add=Math.min(3,b-a);
 }
 if(!add)return {record,awarded:false};
 const progress=o.progress+add;
 if(progress+.0001<o.goal){record.stages[o.key]={round:o.round,progress,seen};return {record,awarded:false,updated:true};}
 record.stages[o.key]={round:o.round+1,progress:0,seen:[]};
 record.completed+=1;record.points+=10;
 const visited=new Set([...record.chain,world]);
 let combo=false;
 if(visited.size>=3){record.points+=15;record.convoys++;record.chain=[];combo=true;}else record.chain=[...visited];
 return {record,awarded:true,combo,updated:true};
}

const CITIES=['Juanita','Tokio','Nueva York','París','Muelle','Andes','Giza','Feria'];
const REALMS=['Costa Húmeda','Metrópolis Cristal','Nubes Vivas','Umbral Perceptual','Mundos y Supernovas','Espacio DMT','Horizonte de Sucesos','Dominio de Entidades'];
const MODES=['open-world','hyper-race','supernova-strike','ai-sandbox','dmt-trance'];
const label=(s,list,prefix)=>{const i=list.findIndex(v=>s.includes(v));return i<0?null:prefix+i};
function readSample(world,doc){
 if(!doc?.body||doc.hidden)return null;
 const q=s=>doc.querySelector(s);
 const txt=s=>q(s)?.textContent?.trim()??'';
 const texts=(s,filter,n=160)=>[...doc.querySelectorAll(s)].slice(0,n).map(e=>e.textContent?.trim()??'').find(filter)??'';
 const state=doc.body.dataset.state;
 const fallback=!!q('[data-city-fallback],[data-render-mode^=fallback],[data-testid=cosmos-fallback-2d]');
 if(!fallback&&(state==='gameover'||state==='paused'||state==='title'))return null;
 const pos=(s,re)=>{const m=s.match(re);return m?{x:Number(m[1]),z:Number(m[2])}:{};};
 const num=(s,re)=>{const m=s.match(re);return m?Number(m[1]):null;};
 if(world==='juanita'){
  if(q('[data-city-fallback]'))return {mode:'map',distinct:label(txt('[data-city-fallback] article h2'),CITIES,'c')};
  const sc=txt('[data-testid="hud-score"]');if(!sc)return null;
  return {mode:'game',score:Number(sc),...pos(texts('span',s=>/^X:\s*-?\d+\s+Z:\s*-?\d+$/.test(s)),/X:\s*(-?\d+)\s+Z:\s*(-?\d+)/)};
 }
 if(world==='vice'){
   const t=texts('p,div',s=>/^Pos \(-?\d+,\s*-?\d+\) · Meta/.test(s));
   if(t)return {mode:'map',...pos(t,/Pos \((-?\d+),\s*(-?\d+)\)/)};
   const speedNode=[...doc.querySelectorAll('span')].find(el=>/^(NITRO )?KM\/H$/.test(el.textContent.trim()));
   if(!speedNode)return null;
   return {mode:'game',speed:Number(speedNode.previousElementSibling?.textContent),closer:num(texts('span',s=>/^Meta \d+\s*m$/.test(s)),/Meta (\d+)/)};
 }
 if(world==='atlas'){
   const speed=num(txt('#calle'),/(\d+(?:\.\d+)?)\s*km\/h/i);
   return speed===null?null:{mode:'game',speed};
 }
 if(world==='umbral'){
   const elem=q('[data-active-district]');
   const key=elem?.getAttribute('data-active-district')??'';
   return !elem?null:{mode:elem.querySelector('[data-testid="umbral-fallback-2d"]')?'map':'game',distinct:/^[a-z0-9-]{1,24}$/.test(key)?key:null};
 }
 if(world==='voxel'){
   const t=texts('div,p,span',s=>/^Bioma actual:[^()]{1,75}\(X -?\d+, Z -?\d+\)$/.test(s));
   if(t)return {mode:'map',...pos(t,/\(X (-?\d+), Z (-?\d+)\)/)};
   const t3=texts('div,span',s=>/^X -?\d+ · Y -?\d+ · Z -?\d+/.test(s),400);
   if(!t3&&!q('[data-testid="hud-defeated"]'))return null;
   return {mode:'game',counter:Number(txt('[data-testid="hud-defeated"]')),...pos(t3,/X (-?\d+) · Y -?\d+ · Z (-?\d+)/)};
 }
 if(world==='ascension'||world==='ofanim'||world==='costa'){
   const map=q('[data-testid="cosmos-fallback-2d"]')!==null;
   const realm=label(txt('h2'),REALMS,'r');
   const tally=map?num(texts('button',x=>/^Detonar Supernova \(\d+\)$/.test(x)),/\((\d+)\)/):num(texts('span',x=>/^Supernovas \d+$/.test(x)),/(\d+)$/);
   if(world!=='ofanim'||map)return {mode:map?'map':'game',distinct:realm,counter:tally};
   const gm=q('[data-gamemode][aria-pressed="true"]')?.getAttribute('data-gamemode');
   return {mode:'game',distinct:MODES.includes(gm)?gm:null,secondary:realm};
 }
 if(world==='fractura'){
   const value=num(txt('#cores'),/^(\d+)\/\d+$/);
   return value===null||q('#menu')?.hidden!==true?null:{mode:'game',counter:value};
 }
 if(world==='bahia'){
   const el=q('#mission'),goal=txt('#goal');
   return !el||el.hidden||!goal?null:{mode:'game',flag:goal==='Ruta completada'};
 }
 if(world==='genesis'){
   const val=txt('[data-testid="hud-score"]');
   return !/^\d+$/.test(val)?null:{mode:'game',score:Number(val)};
 }
 if(world==='senda'){
  const coords=pos(txt('#place'),/(-?\d+)\s*E\s*\/\s*(-?\d+)\s*N/);
  const inv=txt('#inv').match(/Ramas\s*(\d+)\s*·\s*Fibra\s*(\d+)\s*·\s*Piedra\s*(\d+)/i);
  if(!numeric(coords.x)&&!inv)return null;
  return {mode:'game',...coords,counter:inv?inv.slice(1).map(Number).reduce((a,b)=>a+b,0):null};
 }
 return null;
}
(()=>{
 const d=document,$id=x=>d.getElementById(x), journal=$id('eco-journal'),btn=$id('eco-open'),title=$id('eco-title'),bar=$id('eco-track'),desc=$id('eco-desc'),hint=$id('eco-hint'),countHUD=$id('eco-count'),status=$id('eco-status');
// UTC hour slots keep contracts consistent and impose constant storage.
const WORLD_IDS=IDS;
const ROUTE_BONUS=18;
const slotAt=now=>Math.floor(now/3600000);
function routeSheet(world,now) {
 const slot=slotAt(now), next=partner(world,now);
 if(!next)return null;
 return {slot,pair:[world,next.id],next:next.id,ends:(slot+1)*3600000};
}
function routesAt(raw,now) {
 const slot=slotAt(now);
 return {slot,seen:raw?.slot===slot&&Array.isArray(raw?.seen)?[...new Set(raw.seen.filter(x=>WORLD_IDS.includes(x)))]:[]};
}
function registerRoute(raw,world,now) {
 const state=routesAt(raw,now),sheet=routeSheet(world,now);
 if(!sheet||state.seen.includes(world))return {state,bonus:0};
 state.seen.push(world);
 return {state,bonus:state.seen.includes(sheet.next)?ROUTE_BONUS:0};
}

 const KEY='32.ecos.v1', ROUTE_KEY='32.travesia.rutas.v2';
 const routeName=$id('route-name'),routeHint=$id('route-hint'),routeClock=$id('route-clock'),routeGo=$id('route-go');
 let routeRaw=null;
 try{routeRaw=JSON.parse(localStorage.getItem(ROUTE_KEY));}catch{}
 function activeWorld(){return current?.id??new URL(location.href).searchParams.get('mundo')}
 function paintRoute() {
   if(journal.hidden)return;
   const now=Date.now(),id=activeWorld(),sheet=routeSheet(id,now);
   if(!sheet){routeGo.hidden=true;return;}
   const state=routesAt(routeRaw,now), done=state.seen.includes(id), other=state.seen.includes(sheet.next);
   const lo=findWorld(id).name, hi=findWorld(sheet.next).name;
   routeName.textContent=lo+' ↔ '+hi;
   const remain=Math.max(1,Math.ceil((sheet.ends-now)/60000));
   routeClock.textContent=(Number(done)+Number(other))+'/2 · '+remain+' min';
   routeHint.textContent=done&&other?'Ruta completada · +18 ecos de enlace':done?'Sello listo. Cruza al otro mundo y completa su reto.':other?'Sello del otro mundo listo. Completa el reto de este mundo.':'Completa un reto normal en cada mundo. Visitar no da sello.';
   routeGo.hidden=!(done&&!other);
   routeGo.textContent='Cruzar a '+hi;
 }
 routeGo.addEventListener('click',()=>{
   const id=activeWorld(),now=Date.now(),sheet=routeSheet(id,now),state=routesAt(routeRaw,now);
   if(!sheet||!state.seen.includes(id)||state.seen.includes(sheet.next)||running)return;
   journal.hidden=true;btn.setAttribute('aria-expanded','false');
   go(findWorld(sheet.next));
 });

 let rec, session, past, at, lastNotify=0, lastPersist=0, dirty=false, toastTimer=0,lastText='';
 try{rec=blank(JSON.parse(localStorage.getItem(KEY)));}catch{rec=blank();}
 function write(){if(!dirty)return;try{localStorage.setItem(KEY,JSON.stringify(rec));}catch{}dirty=false;lastPersist=performance.now()}
 function show(txt){countHUD.textContent=String(rec.points); if(txt!==lastText){status.textContent=txt;lastText=txt}}
 function notify(t){if(t!==lastNotify){$id('eco-toast').textContent=t;$id('eco-toast').hidden=false;lastNotify=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$id('eco-toast').hidden=true;lastNotify=0},3600);}}
 function render(m){countHUD.textContent=String(rec.points);$id('eco-total').textContent=rec.completed+' retos · '+rec.convoys+(rec.convoys===1?' travesía de 3 mundos':' travesías de 3 mundos');
   if(!m){title.textContent='Ecos de Travesía';desc.textContent='La señal se activa al empezar a jugar. Algunas rutas antiguas necesitan 3D.';bar.max=1;bar.value=0;$id('eco-meter').textContent='Buscando señal';return;}
   title.textContent=m.name;desc.textContent=m.description;hint.textContent=m.hint;bar.max=m.goal;bar.value=m.progress;
   $id('eco-meter').textContent=Math.floor(m.progress)+' / '+m.goal;
   if(!hint.hidden)hint.textContent=m.progress>0?m.hint+' Avance guardado en este navegador.':m.hint;
 }
 function sample(){
  if(d.hidden){past=null;return;}
  const f=$id('escena').querySelector('iframe');
  if(!f||!$id('cargando').hidden||!$id('problema').hidden){past=null;return;}
  const u=new URL(location.href),world=u.searchParams.get('mundo');
  if(!IDS.includes(world))return;
  let current;try{current=readSample(world,f.contentDocument)}catch{return;}
  const now=performance.now();
  if(!current){
   if(!journal.hidden)render(null);past=null;return;
  }
  const token=world+':'+current.mode;
  if(session?.f!==f||session?.token!==token){write();session={f,token};past=null;hint.hidden=true;render(objective(world,current.mode,rec));}
  if(past){
    const out=accept(rec,world,current.mode,past,current,(now-at)/1000);
    if(out.updated){
      rec=out.record;dirty=true;
      if(out.awarded){
       const result=registerRoute(routeRaw,world,Date.now());
       routeRaw=result.state;
       try{localStorage.setItem(ROUTE_KEY,JSON.stringify(routeRaw));}catch{}
       const amount=(out.combo?25:10)+result.bonus;
       rec.points=Math.min(999999,rec.points+result.bonus);
       write();paintRoute();
       show('Reto completado. +'+amount+' ecos.'+(result.bonus?' Enlace completado.':''));
       notify('+'+amount+' ecos · '+(result.bonus?'Ruta de dos mundos':out.combo?'Travesía de 3 mundos':'Reto completado'));
      }
      if(now-lastPersist>=1900)write();
      render(objective(world,current.mode,rec));
     }
   }
   past=current;at=now;
 }
 btn.addEventListener('click',()=>{const open=journal.hidden;journal.hidden=!open;btn.setAttribute('aria-expanded',String(open));if(open){sample();paintRoute();}});
 $id('eco-pulse').addEventListener('click',()=>{hint.hidden=!hint.hidden;if(!hint.hidden)show('Pista visible para el reto actual.');});
 window.addEventListener('pagehide',write);
 d.addEventListener('visibilitychange',()=>{past=null;if(d.hidden)write()});
 // Shared challenges only read narrow, same-origin UI signals. They never execute child text or add trusted commands.
 show('Ecos de Travesía listos.');setInterval(sample,410);setInterval(paintRoute,850);
})();

})();
