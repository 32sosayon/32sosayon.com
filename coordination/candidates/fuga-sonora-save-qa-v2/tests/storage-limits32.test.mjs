import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const url = src => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const src = name => stripTypeScriptTypes(readFileSync(new URL('../src/game/'+name, import.meta.url), 'utf8'));
const helper = url(src('storage-validation32.ts'));
const {limitesCurso32:L, puntuacionMaxima32:M, finalizacionValida32:V, sanearRegistro32:S} = await import(helper);
const profiles = {
  '27guns': {storageKey:'fuga_sonora_profile_27guns_v2',tracks:{
    azoteas:{id:'27g_lok_siente'},tunel:{id:'27g_rubiapeli'},panoramico:{id:'27g_peloxo'}}},
  lafnn509:{storageKey:'fuga_sonora_profile_lafnn509_v2',tracks:{
    azoteas:{id:'lf_una23'},tunel:{id:'lf_como_esa_vez'},panoramico:{id:'lf_pensandote'}}}
};
const mock = url('const profiles='+JSON.stringify(profiles)+';export function getProfileById(id){return profiles[id]}');
const sut = await import(url(src('storage.ts').replace("'./profiles'",JSON.stringify(mock)).replace("'./storage-validation32'",JSON.stringify(helper))));
const courseCases = [
  ['azoteas', 10, 2, 4510], ['tunel', 12, 2, 5010], ['panoramico', 14, 3, 5660]
];
let cases = 0;
function check(name, fn){fn();cases++; console.log('OK',name)}
for (const [course,fragmentLimit,checkpoints,scoreLimit] of courseCases){
  const track=profiles['27guns'].tracks[course].id;
  check(course+' route maxima',()=>{
    assert.deepEqual(L(course),{fragments:fragmentLimit,checkpoints});
    assert.equal(M(course,fragmentLimit,0),scoreLimit);
    assert.equal(V(0.5,fragmentLimit,scoreLimit,track,track,0,course),true);
    assert.equal(V(0.5,fragmentLimit,scoreLimit+1,track,track,0,course),false);
    assert.equal(V(0.5,fragmentLimit+1,scoreLimit,track,track,0,course),false);
    assert.equal(V(0.5,fragmentLimit,Number.MAX_SAFE_INTEGER,track,track,0,course),false);
  });
  check(course+' exact motor calculation, no false rejections',()=>{
    // Full parameter cross-product, including timer rounding thresholds and the score floor.
    for(const time of [0.5,1,27.7777,27.7778,94.999,95,95.001,95.4999,94972.2221,94972.2223,95000,95001,180000,3600000]){
      for(let fragments=0;fragments<=fragmentLimit;fragments++){
        for(let cp=0;cp<=checkpoints;cp++){
          for(const hits of [0,1,2,100]){
            const score=Math.max(100,fragments*250+cp*150+Math.max(0,Math.round((95-time/1000)*18))-hits*90);
            assert.equal(V(time,fragments,score,track,track,3,course),true);
          }
        }
        assert.equal(V(time,fragments,M(course,fragments,time)+1,track,track,3,course),false);
      }
    }
    assert.equal(V(180000,0,99,track,track,0,course),false);
  });
  check(course+' invalid aggregate fields separately',()=>{
    const valid={completed:true,bestTimeMs:12000,bestFragments:fragmentLimit,bestScore:scoreLimit,unlockedTrackId:track,completions:3};
    assert.deepEqual(S(valid,track,course),valid);
    assert.deepEqual(S({...valid,bestScore:scoreLimit+1},track,course),{...valid,bestScore:0});
    assert.deepEqual(S({...valid,bestFragments:fragmentLimit+1},track,course),{...valid,bestFragments:0});
    assert.deepEqual(S({...valid,bestFragments:Number.MAX_SAFE_INTEGER},track,course),{...valid,bestFragments:0});
  });
  for (const profileId of Object.keys(profiles)) {
    check(course+' '+profileId+' actual persistence contract',()=>{
      const map=new Map();
      const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
      const key=profiles[profileId].storageKey;
      const ownTrack=profiles[profileId].tracks[course].id;
      const s=sut.createDefaultSave(profileId);
      const elapsed=94972.2221; // actual score computed before rounding stored time.
      const score=M(course,fragmentLimit,elapsed);
      const result=sut.recordCourseCompletion(s,course,elapsed,fragmentLimit,score,ownTrack,store);
      assert(result.newRecord);
      assert.equal(result.updated.records[course].bestTimeMs,Math.round(elapsed));
      assert.deepEqual(sut.loadSaveData(profileId,store),result.updated);
      const previous=map.get(key);
      for(const args of [
        [elapsed,fragmentLimit,score+1,ownTrack],
        [elapsed,fragmentLimit+1,score,ownTrack],
        [elapsed,fragmentLimit,99,ownTrack],
        [elapsed,fragmentLimit,Number.MAX_SAFE_INTEGER,ownTrack],
        [elapsed,fragmentLimit,score,'other-artist-track']
      ]){
        const bad=sut.recordCourseCompletion(result.updated,course,...args,store);
        assert.equal(bad.updated,result.updated);assert.equal(bad.newRecord,false);
        assert.equal(map.get(key),previous);
      }
      const foreign=profileId==='27guns'?'lafnn509':'27guns';
      assert.deepEqual(sut.loadSaveData(foreign,store),sut.createDefaultSave(foreign));
      const parsed=JSON.parse(previous); parsed.records[course].bestFragments=fragmentLimit+1;
      map.set(key,JSON.stringify(parsed)); assert.equal(sut.loadSaveData(profileId,store).records[course].bestFragments,0);
      assert.equal(sut.loadSaveData(profileId,store).records[course].bestScore,score);
    });
  }
}
console.log(cases+'/'+cases+' suites de límites comprobadas');
