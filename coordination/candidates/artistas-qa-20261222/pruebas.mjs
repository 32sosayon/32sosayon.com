import fs from 'node:fs';
import vm from 'node:vm';
const argv=process.argv.slice(2), names=['27gunssosa','lafnn509'];
if(argv.length!==2)throw Error('Uso: node pruebas.mjs ruta/27/index.html ruta/fnn/index.html');
const files=argv[0]==='--json'?JSON.parse(argv[1]):Object.fromEntries(names.map((n,i)=>[n,fs.readFileSync(argv[i],'utf8')]));
class El {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.dataset={};this.attrs={};this.listeners={};this.children=[];this.hidden=false;this.isConnected=true;this.style={setProperty:(k,v)=>{this.attrs[k]=v}};this.textContent='';this.src=''}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,fn,options){(this.listeners[k]??=[]).push({fn,once:options?.once===true})}
 dispatch(k,event={}){for(const item of [...(this.listeners[k]||[])]){if(item.once)this.listeners[k]=this.listeners[k].filter(x=>x!==item);item.fn(event)}}
 replaceChildren(...children){for(const ch of this.children)ch.isConnected=false;this.children=children;for(const ch of children)ch.isConnected=this.isConnected}
 get firstElementChild(){return this.children[0]||null}
 getBoundingClientRect(){return {left:0,right:800,top:0,bottom:450,width:800,height:450}}
 scrollIntoView(){}
}
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&quot;','"');
function fixture(html,host,opt={}){
 const s=html.match(/<script>([\s\S]*?)<\/script>/)[1],nodes={},clips=[],scripts=[],calls=[],widgetCalls=[];
 const find=re=>html.match(re)?.[1];
 const selectors=['#player','.screen','h1','#now-kind','#player-status','#play-sound','#watch','#projection-note','#share-clip','#share-status','#ver-coleccionable','#estado-coleccionable','.visor3d'];
 if(html.includes('id="listen-soundcloud"'))selectors.push('#listen-soundcloud','#soundcloud-player');
 for(const sel of selectors)nodes[sel]=new El(sel==='#player'?'iframe':'div');
 nodes['#player'].src=decode(find(/<iframe id="player" src="([^"]+)"/));
 nodes['#player'].title=find(/<iframe id="player"[^>]* title="([^"]+)"/);
 nodes['.screen'].dataset.video=find(/class="screen" data-video="([^"]+)"/);
 nodes['.screen'].dataset.flat=find(/data-flat="([^"]*)"/);
 nodes.h1.textContent=find(/<h1>([^<]+)<\/h1>/);
 if(nodes['#listen-soundcloud'])nodes['#listen-soundcloud'].dataset.player=decode(find(/id="listen-soundcloud"[^>]* data-player="([^"]+)"/));
 for(const m of html.matchAll(/<a class="clip" data-clip="([^"]+)" data-title="([^"]+)" href="([^"]+)"([^>]*)>/g)){
  const el=new El('a');el.dataset.clip=m[1];el.dataset.title=m[2];el.href=m[3];
  if(m[4].includes('aria-current="true"'))el.attrs['aria-current']='true';clips.push(el);
 }
 const win=new El('window'), doc=new El('document');doc.querySelector=k=>nodes[k]??null;doc.querySelectorAll=k=>k==='[data-clip]'?clips:[];
 doc.createElement=k=>new El(k);doc.body=new El('body');doc.head={append:el=>scripts.push(el)};doc.hidden=!!opt.hidden;
 const loc={origin:host,href:host+'/'+(opt.hash??''),hash:opt.hash??''};let ev;
 const yt={PlayerState:{PLAYING:1},Player:class {constructor(_id,arg){ev=arg.events;} mute(){calls.push(['mute']);this.muted=true}unMute(){calls.push(['unMute']);this.muted=false}isMuted(){return this.muted}playVideo(){calls.push(['playVideo'])}pauseVideo(){calls.push(['pauseVideo'])}loadVideoById(x){calls.push(['loadVideoById',x])}}};
 const SC={Widget:Object.assign(function(a){widgetCalls.push(a);return{bind:()=>{},pause:()=>calls.push(['sc.pause'])}},{Events:{PLAY:'PLAY'}})};
 const nav={connection:{saveData:!!opt.saveData},clipboard:{writeText:async()=>{}}};
 vm.runInNewContext(s,{document:doc,window:win,location:loc,URL,URLSearchParams,navigator:nav,YT:yt,SC,matchMedia:()=>({matches:!!opt.reduced}),innerWidth:1024,innerHeight:768},{timeout:2000});
 const click=(el,mods={})=>{let prevented=false;el.dispatch('click',{button:0,preventDefault(){prevented=true},...mods});return prevented};
 return{nodes,clips,scripts,calls,widgetCalls,click,ready(){win.onYouTubeIframeAPIReady();ev.onReady()}};
}
function assert(ok,msg){if(!ok)throw Error(msg)}
const tests=[];
function run(n,fn){try{fn();tests.push({n,pass:true})}catch(e){tests.push({n,pass:false,why:String(e.message)})}}
for(const [repo,html] of Object.entries(files)){
 for(const host of ['https://32sosayon.github.io','https://'+repo+'.pages.dev']){
  run(repo+' inicial '+host,()=>{const t=fixture(html,host);assert(new URL(t.nodes['#player'].src).searchParams.get('origin')===host,'origin inicial incorrecto')});
  run(repo+' deep link '+host,()=>{const base=fixture(html,host),c=base.clips[2],t=fixture(html,host,{hash:'#v='+c.dataset.clip});assert(new URL(t.nodes['#player'].src).searchParams.get('origin')===host,'origin');assert(t.nodes['#player'].src.includes(c.dataset.clip),'id');assert(t.clips[2].attrs['aria-current']==='true'&&t.clips.filter(x=>x.attrs['aria-current']==='true').length===1,'aria');assert(t.nodes['#watch'].href===c.href,'enlace')});
  run(repo+' click pre-API '+host,()=>{const t=fixture(html,host),c=t.clips[3];assert(t.click(c),'no previno salida');const u=new URL(t.nodes['#player'].src);assert(u.href.includes(c.dataset.clip),'id');assert(u.searchParams.get('origin')===host,'origin');assert(u.searchParams.get('autoplay')==='1','autoplay');assert(t.nodes.h1.textContent===c.dataset.title,'título');assert(!t.click(t.clips[4],{ctrlKey:true}),'bloqueó Ctrl-click')});
 }
 run(repo+' click post-API',()=>{const t=fixture(html,'https://'+repo+'.pages.dev',{hidden:true}),c=t.clips[3];t.ready();t.click(c);assert(t.calls.some(x=>x[0]==='loadVideoById'&&x[1]===c.dataset.clip),'no cargó ID');assert(t.calls.some(x=>x[0]==='unMute'),'no activó sonido')});
 for(const flag of ['hidden','saveData','reduced'])run(repo+' no autoplay '+flag,()=>{const t=fixture(html,'https://'+repo+'.pages.dev',{[flag]:true});t.ready();assert(!t.calls.some(x=>x[0]==='playVideo'||x[0]==='loadVideoById'),'autoplay indebido')});
 run(repo+' IDs 9/9',()=>{const t=fixture(html,'https://prueba.invalid');assert(t.clips.length===9,'cantidad');for(const x of t.clips){assert(/^[A-Za-z0-9_-]{11}$/.test(x.dataset.clip),'ID');assert(x.href.endsWith(x.dataset.clip),'href')}});
}
const h=files['27gunssosa'],host='https://27gunssosa.pages.dev';
run('27 cierra SC pendiente al elegir YT',()=>{const t=fixture(h,host);t.click(t.nodes['#listen-soundcloud']);assert(t.nodes['#soundcloud-player'].firstElementChild,'SC no se creó');t.click(t.clips[3]);assert(t.nodes['#soundcloud-player'].children.length===0,'SC aún activo');assert(!t.nodes['#listen-soundcloud'].hidden,'botón no reaparece')});
run('27 cancela autoplay de YT pendiente al abrir SC',()=>{const t=fixture(h,host);t.click(t.clips[3]);t.click(t.nodes['#listen-soundcloud']);assert(new URL(t.nodes['#player'].src).searchParams.get('autoplay')!=='1','YT conserva autoplay')});
run('27 ignora callback SC tardío',()=>{const t=fixture(h,host);t.click(t.nodes['#listen-soundcloud']);const api=t.scripts.at(-1);t.click(t.clips[3]);api.onload();assert(t.widgetCalls.length===0,'widget fuera de selección')});
run('27 reabre un único iframe SC',()=>{const t=fixture(h,host);t.click(t.nodes['#listen-soundcloud']);const previous=t.nodes['#soundcloud-player'].firstElementChild;t.click(t.clips[3]);t.click(t.nodes['#listen-soundcloud']);assert(t.nodes['#soundcloud-player'].children.length===1&&t.nodes['#soundcloud-player'].firstElementChild!==previous,'SC no reabre')});
run('27 pausa YT listo al abrir SC',()=>{const t=fixture(h,host,{hidden:true});t.ready();t.click(t.nodes['#listen-soundcloud']);assert(t.calls.some(c=>c[0]==='pauseVideo'),'no pausa')});
for(const t of tests)console.log((t.pass?'OK ':'FALLO ')+t.n+(t.why?': '+t.why:''));
const passed=tests.filter(t=>t.pass).length;console.log(passed+'/'+tests.length+' (DOM y APIs simulados, sin red)');process.exitCode=passed===tests.length?0:1;
