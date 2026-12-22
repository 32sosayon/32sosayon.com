import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const helper=dataURL(stripTypeScriptTypes(readFileSync(new URL('../src/game/storage-validation32.ts',import.meta.url),'utf8')));
const src=readFileSync(new URL('../src/game/storage.ts',import.meta.url),'utf8');
const mock=dataURL("const data={'27guns':{storageKey:'qa-27',tracks:{azoteas:{id:'27g_lok_siente'},tunel:{id:'27g_rubiapeli'},panoramico:{id:'27g_peloxo'}}},lafnn509:{storageKey:'qa-lf',tracks:{azoteas:{id:'lf_una23'},tunel:{id:'lf_como_esa_vez'},panoramico:{id:'lf_pensandote'}}}};export function getProfileById(k){return data[k]}");
const sut=await import(dataURL(stripTypeScriptTypes(src).replace("'./profiles'",JSON.stringify(mock)).replace("'./storage-validation32'",JSON.stringify(helper))));
const map=new Map(), store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
const s=sut.createDefaultSave('27guns');
const ok=sut.recordCourseCompletion(s,'azoteas',18500.5,10,3200,'27g_lok_siente',store);
assert(ok.newRecord);assert.equal(ok.updated.records.azoteas.bestTimeMs,18501);assert.equal(sut.loadSaveData('27guns',store).records.azoteas.unlockedTrackId,'27g_lok_siente');
assert.equal(sut.loadSaveData('lafnn509',store).records.azoteas.completed,false);
const prior=map.get('qa-27');
for(const bad of [[-1,10,3200,'27g_lok_siente'],[18500,'10',3200,'27g_lok_siente'],[18500,10,NaN,'27g_lok_siente'],[18500,10,3200,'lf_una23']]){
 const v=sut.recordCourseCompletion(ok.updated,'azoteas',...bad,store);
 assert.equal(v.updated,ok.updated);assert.equal(v.newRecord,false);assert.equal(map.get('qa-27'),prior);
}
map.set('qa-27',JSON.stringify({profileId:'lafnn509',audioEnabled:true,qualityPref:'fake',records:{azoteas:{completed:'false',bestTimeMs:-2,bestFragments:'10',bestScore:-1,unlockedTrackId:'lf_una23',completions:'3'}}}));
const fixed=sut.loadSaveData('27guns',store);assert.equal(fixed.profileId,'27guns');assert.equal(fixed.audioEnabled,false);assert.equal(fixed.qualityPref,'auto');assert.deepEqual(fixed.records.azoteas,s.records.azoteas);
map.set('qa-27',"{malformed");assert.deepEqual(sut.loadSaveData('27guns',store),s);
const throwing={getItem(){throw Error('storage denied');},setItem(){throw Error('storage denied')}};
assert.deepEqual(sut.loadSaveData('27guns',throwing),s);assert.doesNotThrow(()=>sut.recordCourseCompletion(s,'azoteas',18500,10,3200,'27g_lok_siente',throwing));
assert.equal(sut.formatTimeMs(18500),'00:18.50');
console.log('Integración aislada: valid save, artista, 4 datos inválidos/no escritura, corrupción, JSON malformado, storage bloqueado, formato: OK');

