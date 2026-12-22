import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import vm from "node:vm";
const html=readFileSync(process.argv[2] ?? new URL("index.html",import.meta.url),"utf8");
class El {
 constructor(){this.textContent="";this.attrs={};this.dataset={};this.handlers={};this.style={setProperty(){}};}
 addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
 emit(k,arg={}){for(const fn of this.handlers[k]??[])fn(arg);}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 scrollIntoView(){}
 getBoundingClientRect(){return {left:0,right:840,top:0,bottom:480,width:840,height:480};}
}
function fixture(opt={}) {
 const nodes=new Map(), win=new El(), doc=new El(), calls=[];
 let ev, player, constructors=0, active=opt.active, muted=!!opt.muted;
 const playerStates={PLAYING:1,PAUSED:2,ENDED:0,BUFFERING:3,CUEING:5,UNSTARTED:-1};
 for(const key of ["#player",".screen","h1","#now-kind","#player-status","#play-sound","#watch","#projection-note","#share-clip","#share-status"])nodes.set(key,new El());
 const n=k=>nodes.get(k);
 n("#player").src=html.match(/<iframe id="player" src="([^"]+)"/)[1].replaceAll("&amp;","&");
 n(".screen").dataset.video=html.match(/class="screen" data-video="([^"]+)"/)[1];
 n("h1").textContent=html.match(/<h1>([^<]+)/)[1];
 const clips=[...html.matchAll(/<a class="clip" data-clip="([^"]+)" data-title="([^"]+)" href="([^"]+)"/g)].map(m=>{
   const e=new El();e.dataset.clip=m[1];e.dataset.title=m[2];e.href=m[3];return e;
 });
 const YT={PlayerState:playerStates,Player:class {
  constructor(_id,o){ev=o.events;player=this;constructors++;}
  getVideoData(){return active ? {video_id:active} : {};}
  mute(){muted=true;calls.push(["mute"]);}
  unMute(){muted=false;calls.push(["unmute"]);}
  isMuted(){return muted;}
  playVideo(){calls.push(["play"]);}
  pauseVideo(){calls.push(["pause"]);}
  loadVideoById(id){calls.push(["load",id]);active=id;}
 }};
 doc.querySelector=k=>n(k)??null;
 doc.querySelectorAll=k=>k==="[data-clip]"?clips:[];
 doc.head={append(){}};doc.body=new El();doc.createElement=()=>new El();
 doc.hidden=!!opt.hidden;
 const origin=opt.origin??"https://lafnn509.pages.dev";
 const hash=opt.hash??"";
 const location={origin,hash,href:origin+"/"+hash};
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 vm.runInNewContext(script,{window:win,document:doc,URL,URLSearchParams,YT,navigator:{},
     location,innerWidth:1280,innerHeight:800,matchMedia:()=>({matches:!!opt.reduced})});
 const hit=e=>e.emit("click",{button:0,preventDefault(){}});
 function event(k,observed){if(observed!==undefined)active=observed;ev.onStateChange({data:playerStates[k],target:player});}
 return {n,clips,doc,calls,instances:()=>constructors,select:i=>hit(clips[i]),press:()=>hit(n("#play-sound")),
   hook:()=>win.onYouTubeIframeAPIReady(),ready:()=>ev.onReady({target:player}),event,
   error:(id,foreign=false)=>{active=id;ev.onError({target:foreign?{}:player});},
   blocked:()=>ev.onAutoplayBlocked({target:player}),
   shown:()=>{doc.hidden=false;doc.emit("visibilitychange");}};
}
test("pre-API click states loading until playback really starts",()=>{
 const f=fixture();
 f.press();
 assert.match(f.n("#player-status").textContent,/Preparando/);
 f.hook();f.ready();
 assert.ok(f.calls.some(c=>c[0]==="unmute"));
 f.event("PLAYING",f.clips[0].dataset.clip);
 assert.equal(f.n("#player-status").textContent,"Reproduciendo con sonido");
});
test("only latest pre-ready selection is applied to actual API player",()=>{
 const f=fixture({active:"6rE374t4N7A"});
 f.hook();f.select(1);f.select(3);f.ready();
 assert.deepEqual(f.calls,[["unmute"],["load",f.clips[3].dataset.clip]]);
 assert.equal(f.n("#watch").href,f.clips[3].href);
 assert.match(f.n("#player-status").textContent,/Preparando/);
});
test("hidden pre-ready action waits until visible and consumes once",()=>{
 const f=fixture({hidden:true,active:"6rE374t4N7A"});
 f.hook();f.select(2);f.ready();
 assert.equal(f.calls.length,0);
 f.shown();f.shown();
 assert.deepEqual(f.calls,[["unmute"],["load",f.clips[2].dataset.clip]]);
});
test("autoplay restriction offers another intentional user tap",()=>{
 const f=fixture({reduced:true});
 f.hook();f.ready();f.press();f.blocked();
 assert.match(f.n("#player-status").textContent,/navegador pide un toque/);
 assert.equal(f.n("#play-sound").textContent,"Reproducir con sonido");
 f.press();f.event("PLAYING",f.clips[0].dataset.clip);
 assert.equal(f.n("#player-status").textContent,"Reproduciendo con sonido");
});
test("unrequested autoplay remains silent and reduced motion doesn't autoplay",()=>{
 const a=fixture();a.hook();a.ready();
 assert.equal(a.calls[0][0],"mute");
 const b=fixture({reduced:true});b.hook();b.ready();
 assert.equal(b.calls.length,0);
});
test("late event for old clip can't tell user current selection is playing",()=>{
 const f=fixture({active:"6rE374t4N7A",reduced:true});f.hook();f.ready();f.select(3);
 f.event("PLAYING",f.clips[0].dataset.clip);
 assert.match(f.n("#player-status").textContent,/Preparando/);
 f.event("PLAYING",f.clips[3].dataset.clip);
 assert.equal(f.n("#player-status").textContent,"Reproduciendo con sonido");
 f.event("PAUSED",f.clips[3].dataset.clip);
 assert.equal(f.n("#player-status").textContent,"En pausa.");
});
test("production/deep-link embed origin follows actual host",()=>{
 for(const origin of ["https://lafnn509.pages.dev","https://32sosayon.github.io"]){
  const f=fixture({origin});assert.equal(new URL(f.n("#player").src).searchParams.get("origin"),origin);
  const clip=f.clips[2];
  const g=fixture({origin,hash:"#v="+clip.dataset.clip});
  assert.equal(new URL(g.n("#player").src).searchParams.get("origin"),origin);
  assert.equal(g.n("#watch").href,clip.href);
 }
});

test("click pauses confirmed audible playback and resumes without recuing",()=>{
 const f=fixture({reduced:true});
 f.hook();f.ready();f.press();f.event("PLAYING",f.clips[0].dataset.clip);
 assert.equal(f.n("#play-sound").textContent,"Pausar video");
 f.press();assert.deepEqual(f.calls.at(-1),["pause"]);
 assert.equal(f.n("#player-status").textContent,"Reproduciendo con sonido");
 f.event("PAUSED",f.clips[0].dataset.clip);
 f.press();assert.deepEqual(f.calls.at(-1),["play"]);
});
test("muted autoplay button enables sound, not pause",()=>{
 const f=fixture();
 f.hook();f.ready();f.event("PLAYING",f.clips[0].dataset.clip);
 assert.equal(f.n("#play-sound").textContent,"Activar sonido");
 f.press();assert.ok(f.calls.some(c=>c[0]==="unmute"));
 assert.ok(!f.calls.some(c=>c[0]==="pause"));
});

test("double API ready does not replace the iframe controller",()=>{
 const f=fixture({reduced:true});f.hook();f.ready();f.hook();
 assert.equal(f.instances(),1);
});
test("stale and foreign errors cannot overwrite the latest selection",()=>{
 const f=fixture({reduced:true});f.hook();f.ready();f.select(2);
 f.error(f.clips[0].dataset.clip);f.error(f.clips[2].dataset.clip,true);
 assert.match(f.n("#player-status").textContent,/Preparando/);
 f.event("PLAYING",f.clips[2].dataset.clip);
 assert.equal(f.n("#player-status").textContent,"Reproduciendo con sonido");
});
test("matching error offers a fresh load on retry",()=>{
 const f=fixture({reduced:true});f.hook();f.ready();f.select(2);
 f.error(f.clips[2].dataset.clip);
 assert.match(f.n("#player-status").textContent,/no se puede reproducir/);
 f.press();
 assert.deepEqual(f.calls.at(-1),["load",f.clips[2].dataset.clip]);
});
test("unknown clip playing cannot claim success",()=>{
 const f=fixture({reduced:true});f.hook();f.ready();f.select(2);
 f.event("PLAYING","");
 assert.match(f.n("#player-status").textContent,/Preparando/);
});
