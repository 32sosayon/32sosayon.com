import {createResourceController,mountResourcePanel} from './resource_control.mjs';
const assert=(v,msg)=>{if(!v)throw Error(msg)};
let t=1700000000000, requests=[], count=0;
const c=createResourceController({now:()=>t,makeId:()=>('request_'+(++count).toString().padStart(8,'0'))});
const fixture=(seq=1,patch={})=>({
 schema:'ia32.resource.v1',boot_id:'boot00001',seq,observed_at_ms:t,
 cpu_pct:40,mem_available_bytes:3e9,mem_total_bytes:6e9,disk_available_bytes:17e9,
 load_per_cpu:.4,unity_active:false,mode:'normal',quota_pct:40,desired_quota_pct:40,
 turbo_expires_at_ms:null,turbo_allowed:true,last_request_id:null,...patch
});
const connect=(send=x=>requests.push(x))=>c.connect({authenticated:true,boot_id:'boot00001',send});
const results=[];
function test(name,fn){fn();results.push(name)}
test('disconnected: reject telemetry and sends',()=>{assert(!c.receive(fixture()),'received offline');assert(!c.request('turbo')&&!c.request('normal'),'offline send')});
test('strict schema, key and type',()=>{
 connect();assert(!c.receive(fixture(1,{cpu_pct:'42'})),'coerced');
 assert(!c.receive(fixture(1,{extra:'x'})),'extra accepted');
 assert(!c.receive(fixture(1,{mode:'__proto__'})),'bad mode');
 assert(!c.receive(fixture(1,{mode:new String('normal')})),'boxed mode');
 assert(!c.receive(fixture(1,{mode:'normal',quota_pct:null})),'unverified');
 assert(!c.receive(fixture(1,{mem_available_bytes:7e9})),'memory mismatch');
});
test('boot and replay',()=>{
 assert(c.receive(fixture(1)),'valid rejected');
 assert(!c.receive(fixture(1,{cpu_pct:90})),'replay accepted');
 assert(c.state().snapshot.cpu_pct===40,'replay changed metrics');
 assert(!c.receive(fixture(2,{boot_id:'boot00002'}))&&!c.state().fresh,'foreign boot');
 assert(c.receive(fixture(2)),'recovery');
});
test('null metrics, unity and watchdog deny turbo',()=>{
 assert(c.receive(fixture(3,{cpu_pct:null}))&&!c.request('turbo'),'null');
 assert(c.receive(fixture(4,{unity_active:true}))&&!c.request('turbo'),'Unity');
 assert(c.receive(fixture(5,{turbo_allowed:false}))&&!c.request('turbo'),'watchdog');
 assert(c.receive(fixture(6,{cpu_pct:90}))&&!c.request('turbo'),'CPU');
 assert(c.receive(fixture(7,{load_per_cpu:1.2}))&&!c.request('turbo'),'load');
});
test('exact command and no optimistic acknowledgement',()=>{
 assert(c.receive(fixture(8))&&c.request('turbo'),'send');
 const x=requests.at(-1);assert(Object.keys(x).sort().join(',')==='boot_id,mode,request_id,schema,seq,ttl_s','extra command');
 assert(x.ttl_s===300&&x.mode==='turbo'&&x.seq===8,'command shape');
 assert(c.state().effectiveMode==='normal'&&c.state().pending,'optimism');
 assert(!c.request('turbo')&&!c.request('normal'),'pending duplicate');
 assert(c.receive(fixture(9,{last_request_id:'differentid'}))&&c.state().pending,'unrelated ACK');
 assert(c.receive(fixture(10,{last_request_id:x.request_id,mode:'turbo',quota_pct:80,desired_quota_pct:80,turbo_expires_at_ms:t+300000})),'confirmed');
 assert(c.state().effectiveMode==='turbo'&&!c.state().pending,'not confirmed');
});
test('expiry and explicit restoration',()=>{
 t+=301000;
 assert(!c.state().fresh&&!c.request('normal'),'stale normal');
 assert(c.receive(fixture(11,{mode:'turbo',quota_pct:80,desired_quota_pct:25,turbo_expires_at_ms:t-1000,turbo_allowed:false})),'expired fixture');
 assert(c.state().expired&&c.state().effectiveMode===null&&!c.request('turbo'),'expired mode');
 assert(c.request('normal')&&requests.at(-1).ttl_s===0,'restore');
});
test('disconnect keeps pending same boot; new boot resets',()=>{
 c.disconnect(); assert(!c.request('normal'),'offline command');
 connect();assert(!c.receive(fixture(11)),'reconnected replay');
 assert(c.receive(fixture(12))&&c.state().pending,'pending lost');
 const id=requests.at(-1).request_id;
 assert(c.receive(fixture(13,{last_request_id:id}))&&!c.state().pending,'receipt ignored');
 c.disconnect(); c.connect({authenticated:true,boot_id:'boot00002',send:x=>requests.push(x)});
 assert(c.receive(fixture(0,{boot_id:'boot00002'})),'new boot sequence');
});
test('timeout permits only intentional normal with newer state',()=>{
 assert(c.request('turbo'),'turbo');
 const old=requests.at(-1);
 t+=16000;
 assert(!c.request('normal')&&!c.request('turbo'),'stale send');
 assert(c.receive(fixture(1,{boot_id:'boot00002'})),'fresh sample');
 assert(c.state().timeout&&!c.request('turbo')&&c.request('normal'),'timeout guard');
 assert(requests.at(-1).seq>old.seq&&requests.at(-1).ttl_s===0,'normal override');
});
test('clock rollback disables sends',()=>{
 t-=5000; assert(!c.state().fresh&&!c.request('turbo')&&!c.request('normal'),'rollback');
});
test('DOM buttons and teardown',()=>{
 let timer,deleted=false;
 function element(tag){return {tag,children:[],disabled:false,attrs:{},textContent:'',
  setAttribute(k,v){this.attrs[k]=v},append(...x){this.children.push(...x)},
  addEventListener(k,v){this[k]=v},remove(){deleted=true}}}
 const root=element('root');root.ownerDocument={createElement:element};
 const state={connected:false,fresh:false,snapshot:null,canTurbo:false,canNormal:false};
 let requested=[];
 const ctl={state:()=>({...state}),request:m=>requested.push(m)};
 const oldSet=globalThis.setInterval,oldClear=globalThis.clearInterval;
 try {
 globalThis.setInterval=cb=>{timer=cb;return 1};globalThis.clearInterval=()=>{};
 const remove=mountResourcePanel(root,ctl); const panel=root.children[0];
 assert(panel.children[4].disabled&&panel.children[5].disabled,'offline buttons');
 state.connected=true;state.fresh=true;state.canTurbo=true;
 state.snapshot=fixture();timer();assert(!panel.children[4].disabled,'turbo not enabled');
 panel.children[4].click();assert(requested.join(',')==='turbo','wrong UI event');
 remove();assert(deleted,'panel not disposed');
 } finally { globalThis.setInterval=oldSet;globalThis.clearInterval=oldClear; }
 });
console.log('PASS',results.length,results);
