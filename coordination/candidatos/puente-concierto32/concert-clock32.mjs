const KEYS=['lights','camera','scene'],PROFILES=['normal','reduced','low','low-reduced'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function immutable(v,depth=0){
  if(depth>10)throw new TypeError('cue data depth');
  if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v)))return v;
  if(Array.isArray(v)){if(v.length>128)throw new TypeError('cue array');return Object.freeze(v.map(x=>immutable(x,depth+1)))}
  if(v&&Object.getPrototypeOf(v)===Object.prototype){const out=Object.create(null);for(const [k,x] of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))throw new TypeError('cue key');out[k]=immutable(x,depth+1)}return Object.freeze(out)}
  throw new TypeError('cue data must be JSON');
}
const millis=t=>{if(!Number.isFinite(t)||t<0||t>86400)throw new RangeError('media seconds');return Math.floor(t*1000+1e-7)};
export function createConcertClock(timeline,{profile='normal'}={}){
  const {artist,song,cues}=timeline||{};
  if(typeof artist!=='string'||!artist.trim()||typeof song!=='string'||!song.trim()||!Array.isArray(cues)||cues.length>1024||!PROFILES.includes(profile))throw new TypeError('explicit concert timeline required');
  const ids=new Set();
  const list=cues.map((c,i)=>{
    if(!c||typeof c.id!=='string'||!c.id||ids.has(c.id)||!Number.isInteger(c.ms)||c.ms<0||c.ms>86400000||!KEYS.includes(c.channel)||!['state','event'].includes(c.kind)||!own(c,'value'))throw new TypeError('invalid/duplicate cue');
    ids.add(c.id);const data=immutable(c.value),variants=immutable(c.variants??{});
    if(JSON.stringify(data).length+JSON.stringify(variants).length>16384)throw new TypeError('cue size');
    return Object.freeze({id:c.id,ms:c.ms,channel:c.channel,kind:c.kind,value:data,variants,i});
  }).sort((a,b)=>a.ms-b.ms||a.i-b.i);
  const consumed=new Set();let position=0,frontier=-1,disposed=false,epoch=0;
  function choice(c){if(profile==='normal')return c.value;return own(c.variants,profile)?c.variants[profile]:null}
  function snapshot(ms=position){const state={lights:null,camera:null,scene:null};if(!disposed)for(const c of list){if(c.ms>ms)break;if(c.kind==='state')state[c.channel]=choice(c)}return Object.freeze(state)}
  function frame(events=[],cleared=false){return Object.freeze({artist,song,profile,epoch,ms:position,state:snapshot(),events:Object.freeze(events),cleared})}
  function seek(sec){if(disposed)return frame([],true);position=millis(sec);frontier=position;for(const c of list){if(c.ms>position)break;if(c.kind==='event')consumed.add(c.id)}return frame([],true)}
  function sample(sec,{playing=false}={}){
    if(disposed)return frame([],true);
    let next=millis(sec);
    if(next<position){if(position-next>5)return seek(sec);next=position}
    position=next;
    if(!playing)return frame();
    const events=[];
    for(const c of list){if(c.ms>position)break;if(c.kind!=='event'||c.ms<=frontier||consumed.has(c.id))continue;
      consumed.add(c.id);const value=choice(c);if(value!==null)events.push(Object.freeze({id:c.id,ms:c.ms,channel:c.channel,value}));
    }
    frontier=Math.max(frontier,position);return frame(events);
  }
  function restart(){if(disposed)return frame([],true);epoch++;position=0;frontier=-1;consumed.clear();return frame([],true)}
  function setProfile(p){if(!PROFILES.includes(p))throw new TypeError('profile');if(disposed)return frame([],true);profile=p;return frame([],true)}
  function dispose(){if(disposed)return frame([],true);disposed=true;consumed.clear();return frame([],true)}
  return Object.freeze({sample,seek,restart,setProfile,dispose,snapshot});
}
