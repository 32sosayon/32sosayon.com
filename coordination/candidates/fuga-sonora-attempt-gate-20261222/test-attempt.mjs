import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const folder='fuga-save-qa-v3/src/game/';
const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const src=n=>stripTypeScriptTypes(readFileSync(folder+n+'.ts','utf8'));
const helper=dataURL(src('storage-validation32'));
const profiles={'27guns':{storageKey:'fuga_sonora_profile_27guns_v2',tracks:{azoteas:{id:'27g_lok_siente'},tunel:{id:'27g_rubiapeli'},panoramico:{id:'27g_peloxo'}}},lafnn509:{storageKey:'fuga_sonora_profile_lafnn509_v2',tracks:{azoteas:{id:'lf_una23'},tunel:{id:'lf_como_esa_vez'},panoramico:{id:'lf_pensandote'}}}};
const mock=dataURL('const profiles='+JSON.stringify(profiles)+';export function getProfileById(id){return profiles[id]}');
const v3=await import(dataURL(src('storage').replace("'./profiles'",JSON.stringify(mock)).replace("'./storage-validation32'",JSON.stringify(helper))));
const map=new Map();let writes=0;
const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,v);writes++}};
const run=(save,course,track)=>v3.recordCourseCompletion(save,course,18500,4,1000,track,storage);
let g=v3.createDefaultSave('27guns');
g=run(g,'azoteas','27g_lok_siente').updated;
let l=v3.loadSaveData('lafnn509',storage);
assert.equal(run(l,'azoteas','27g_lok_siente').updated,l);
assert.equal(writes,1);console.log('OK V3: cross-artist callback rejected without writing');
g=v3.loadSaveData('27guns',storage);
const stale=run(g,'azoteas','27g_lok_siente');
assert.equal(stale.updated.records.azoteas.completions,2);
console.log('REPRODUCED V3 API: duplicated or delayed same-artist callback increments completions; run ID is absent from storage API');
map.clear();writes=0;
let activeProfile='27guns',state=v3.loadSaveData(activeProfile,storage),attempt=null,serial=0;
function selectArtist(profile){
  if(profile===activeProfile)return;
  attempt=null;activeProfile=profile;state=v3.loadSaveData(profile,storage);
}
function begin(course){
  attempt=Object.freeze({serial:++serial,profile:activeProfile,course});
  return attempt;
}
function finish(token,track){
  if(token!==attempt||token.profile!==activeProfile)return false;
  const next=run(state,token.course,track);
  if(next.updated===state)return false;
  state=next.updated;attempt=null;return true;
}
const first=begin('azoteas');assert(finish(first,'27g_lok_siente'));assert(!finish(first,'27g_lok_siente'));assert.equal(writes,1);
const old=begin('tunel');selectArtist('lafnn509');
assert.equal(state.records.azoteas.completed,false);assert(!finish(old,'27g_rubiapeli'));assert.equal(writes,1);
const lf=begin('azoteas');assert(!finish(lf,'27g_lok_siente'));assert(finish(lf,'lf_una23'));assert.equal(writes,2);
selectArtist('27guns');assert.equal(state.records.azoteas.unlockedTrackId,'27g_lok_siente');assert(!finish(old,'27g_rubiapeli'));assert.equal(writes,2);
const restart=begin('azoteas');const current=begin('azoteas');assert(!finish(restart,'27g_lok_siente'));assert(finish(current,'27g_lok_siente'));assert.equal(state.records.azoteas.completions,2);assert.equal(writes,3);
const active=begin('panoramico');selectArtist('27guns');assert(finish(active,'27g_peloxo'));assert.equal(writes,4);
selectArtist('lafnn509');assert.equal(state.records.azoteas.completions,1);assert.equal(state.records.panoramico.completed,false);
console.log('OK simulated adapter: duplicate, artist switch, delayed callback after switch back, wrong track/retry, superseded run, repeated same selection, profile restoration');
