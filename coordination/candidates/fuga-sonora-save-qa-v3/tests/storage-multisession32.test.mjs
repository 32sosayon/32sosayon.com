import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profiles = {
  '27guns':{storageKey:'fuga_sonora_profile_27guns_v2',tracks:{
    azoteas:{id:'27g_lok_siente'},tunel:{id:'27g_rubiapeli'},panoramico:{id:'27g_peloxo'}}},
  lafnn509:{storageKey:'fuga_sonora_profile_lafnn509_v2',tracks:{
    azoteas:{id:'lf_una23'},tunel:{id:'lf_como_esa_vez'},panoramico:{id:'lf_pensandote'}}}
};
// The exact key/track contract observed in original profiles.ts, not the full original app.
const keyG=profiles['27guns'].storageKey, keyL=profiles.lafnn509.storageKey;
const phase=process.argv[2];
if(!phase){
  const dir=mkdtempSync(join(tmpdir(),'fuga32-'));
  try{
    for(const name of ['initial','reload','foreign','corrupt','recovery','verify']){
      const r=spawnSync(process.execPath,['--experimental-webstorage',
        '--localstorage-file='+join(dir,'store'),fileURLToPath(import.meta.url),name],{encoding:'utf8'});
      assert.equal(r.status,0,r.stdout+r.stderr);
      console.log(r.stdout.trim());
    }
    console.log('6/6 separate Node processes completed with file-backed native Web Storage');
  } finally {rmSync(dir,{recursive:true,force:true});}
} else {
  const url=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
  const code=name=>stripTypeScriptTypes(readFileSync(new URL('../src/game/'+name,import.meta.url),'utf8'));
  const mock=url('const profiles='+JSON.stringify(profiles)+';export function getProfileById(id){return profiles[id]}');
  const helper=url(code('storage-validation32.ts'));
  const store=globalThis.localStorage;
  assert(store && typeof store.getItem==='function');
  // Match the game's real browser call path where storage is omitted.
  globalThis.window={localStorage:store};
  const m=await import(url(code('storage.ts').replace("'./profiles'",JSON.stringify(mock))
    .replace("'./storage-validation32'",JSON.stringify(helper))));
  const read=id=>m.loadSaveData(id);
  const finish=(save,course,time,fragments,score)=>{
    const track=profiles[save.profileId].tracks[course].id;
    return m.recordCourseCompletion(save,course,time,fragments,score,track).updated;
  };
  const initialG=()=>{
    assert.equal(read('27guns').qualityPref,'alta');
    assert.equal(read('27guns').records.azoteas.bestScore,3200);
    assert.equal(read('27guns').records.azoteas.bestFragments,10);
    assert.equal(read('27guns').records.tunel.unlockedTrackId,'27g_rubiapeli');
  };
  const initialL=()=>{
    assert.equal(read('lafnn509').qualityPref,'baja');
    assert.equal(read('lafnn509').records.panoramico.bestScore,2100);
    assert.equal(read('lafnn509').records.panoramico.unlockedTrackId,'lf_pensandote');
    assert.equal(read('lafnn509').records.azoteas.completed,false);
  };
  switch(phase){
    case 'initial':{
      assert.deepEqual(read('27guns'),m.createDefaultSave('27guns'));
      assert.deepEqual(read('lafnn509'),m.createDefaultSave('lafnn509'));
      let a=finish(read('27guns'),'azoteas',18500,10,3200);
      a=finish(a,'tunel',20000,6,2000);
      m.updateQualityPref(a,'alta');
      const b=finish(read('lafnn509'),'panoramico',65000,7,2100);
      m.updateQualityPref(b,'baja'); initialG(); initialL(); break;
    }
    case 'reload':{
      initialG(); initialL();
      const a=finish(read('27guns'),'azoteas',17000,8,2700);
      assert.equal(a.records.azoteas.bestTimeMs,17000);
      assert.equal(a.records.azoteas.bestFragments,10);
      assert.equal(a.records.azoteas.bestScore,3200);
      assert.equal(a.records.azoteas.completions,2);
      initialL(); break;
    }
    case 'foreign':{
      initialG();initialL();
      const a=store.getItem(keyG), b=store.getItem(keyL);
      // Raw cross-copy into both keys must not import completions, scores or settings.
      store.setItem(keyG,b);store.setItem(keyL,a);
      assert.deepEqual(read('27guns'),m.createDefaultSave('27guns'));
      assert.deepEqual(read('lafnn509'),m.createDefaultSave('lafnn509'));
      assert.equal(store.getItem(keyG),b);assert.equal(store.getItem(keyL),a);
      store.setItem(keyG,a);store.setItem(keyL,b);break;
    }
    case 'corrupt':{
      initialG();initialL(); const a=store.getItem(keyG),b=store.getItem(keyL);
      for(const raw of ['{broken','null','42','[]','"string"',JSON.stringify({profileId:null})]){
        store.setItem(keyG,raw);
        assert.deepEqual(read('27guns'),m.createDefaultSave('27guns'));
        assert.equal(store.getItem(keyG),raw);assert.equal(store.getItem(keyL),b);
      }
      store.setItem(keyG,a);
      const denied={setItem(){throw new Error('quota denied')}};
      const save=read('27guns');
      const tentative=m.recordCourseCompletion(save,'azoteas',15000,10,3500,'27g_lok_siente',denied);
      assert(tentative.newRecord);
      assert.equal(store.getItem(keyG),a);assert.equal(store.getItem(keyL),b);
      // Corruption on disk in one record; next session recovers while preserving valid records.
      const parsed=JSON.parse(a);parsed.records.azoteas.bestTimeMs=-1;
      parsed.records.azoteas.unlockedTrackId='lf_una23';
      store.setItem(keyG,JSON.stringify(parsed));break;
    }
    case 'recovery':{
      initialL();
      const a=read('27guns');
      assert.equal(a.records.azoteas.completed,false);
      assert.equal(a.records.azoteas.unlockedTrackId,null);
      assert.equal(a.records.azoteas.bestScore,3200);
      assert.equal(a.records.tunel.completed,true);
      const recovered=finish(a,'azoteas',16000,9,3300);
      assert.equal(recovered.records.azoteas.unlockedTrackId,'27g_lok_siente');
      assert.equal(recovered.records.azoteas.bestScore,3300);
      assert.equal(recovered.records.azoteas.bestFragments,10);
      assert.equal(recovered.records.tunel.completed,true);
      // A previous schema without identity metadata may still be read. Restore actual payload.
      const raw=store.getItem(keyG);
      const legacy=JSON.parse(raw);delete legacy.profileId;
      store.setItem(keyG,JSON.stringify(legacy));
      assert.deepEqual(read('27guns'),recovered);store.setItem(keyG,raw);break;
    }
    case 'verify':{
      initialL();
      const a=read('27guns');
      assert.equal(a.records.azoteas.completed,true);
      assert.equal(a.records.azoteas.bestTimeMs,16000);
      assert.equal(a.records.azoteas.bestScore,3300);
      assert.equal(a.records.azoteas.completions,3);
      assert.equal(a.records.tunel.unlockedTrackId,'27g_rubiapeli');
      assert.equal(a.audioEnabled,false);assert.equal(read('lafnn509').audioEnabled,false);
      break;
    }
    default: throw Error('unknown test phase');
  }
  console.log('OK',phase);
}
