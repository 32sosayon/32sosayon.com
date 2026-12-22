import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {createAttemptGuard32} from './attempt-guard32.mjs';

// Same locally observed profiles contract as existing QA, not original profiles implementation.
const profiles={
  '27guns':{storageKey:'fuga_sonora_profile_27guns_v2',tracks:{
    azoteas:{id:'27g_lok_siente'},tunel:{id:'27g_rubiapeli'},panoramico:{id:'27g_peloxo'}}},
  'lafnn509':{storageKey:'fuga_sonora_profile_lafnn509_v2',tracks:{
    azoteas:{id:'lf_una23'},tunel:{id:'lf_como_esa_vez'},panoramico:{id:'lf_pensandote'}}}
};
const phase=process.argv[2];
if(!phase) {
  const folder=mkdtempSync(join(tmpdir(),'fuga32-guard-'));
  try {
    for (const name of ['write','reopen']) {
      const r=spawnSync(process.execPath,['--experimental-webstorage',
        '--localstorage-file='+join(folder,'store'),fileURLToPath(import.meta.url),name],{encoding:'utf8'});
      assert.equal(r.status,0,r.stdout+r.stderr);
      console.log(r.stdout.trim());
    }
    console.log('PASS guard and separate process reopen (native Node file-backed Web Storage)');
  } finally {rmSync(folder,{recursive:true,force:true});}
} else {
  const url=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
  const code=name=>stripTypeScriptTypes(readFileSync(new URL('../fuga-save-qa-v3/src/game/'+name,import.meta.url),'utf8'));
  const mock=url('const profiles='+JSON.stringify(profiles)+';export function getProfileById(id){return profiles[id]}');
  const helper=url(code('storage-validation32.ts'));
  const m=await import(url(code('storage.ts').replace("'./profiles'",JSON.stringify(mock))
    .replace("'./storage-validation32'",JSON.stringify(helper))));
  const store=globalThis.localStorage;
  assert(store && typeof store.getItem==='function');
  if(phase==='write') {
    // Baseline: candidate's existing API cannot distinguish identical callbacks.
    const baseline=m.createDefaultSave('27guns');
    function complete(save,track, storage=store) {
      return m.recordCourseCompletion(save,'azoteas',18000,4,1000,track,storage).updated;
    }
    let raw=complete(baseline,'27g_lok_siente');
    raw=complete(raw,'27g_lok_siente');
    assert.equal(raw.records.azoteas.completions,2);
    store.clear();

    // Candidate guard consumes token before write, including sync callback reentry.
    const guard=createAttemptGuard32('27guns');
    let save=m.loadSaveData('27guns',store), writes=0;
    const token=guard.begin('azoteas');
    function commit({profile,course}) {
      assert.equal(profile,save.profileId);
      const previous=save;
      const sink={setItem(key,value) {
        // A duplicate inside persistence must be rejected before it can write.
        assert.equal(guard.finish(token,commit),false);
        writes++;
        store.setItem(key,value);
      }};
      save=m.recordCourseCompletion(save,course,18000,4,1000,'27g_lok_siente',sink).updated;
      return save!==previous;
    }
    assert(guard.finish(token,commit));
    assert.equal(guard.finish(token,commit),false);
    assert.equal(writes,1);
    assert.equal(save.records.azoteas.completions,1);
    const stale=guard.begin('tunel');
    guard.selectProfile('lafnn509');
    assert.equal(guard.finish(stale,()=>{throw Error('stale callback wrote');}),false);
    const lf=guard.begin('azoteas');
    let l=m.loadSaveData('lafnn509',store);
    const rejected=guard.finish(lf,()=>{const next=complete(l,'27g_lok_siente');return next!==l;});
    assert.equal(rejected,false);
    assert(guard.finish(lf,()=>{const next=complete(l,'lf_una23');const accepted=next!==l;l=next;return accepted;}));
    assert.equal(l.records.azoteas.completions,1);
    guard.selectProfile('27guns');
    assert.equal(guard.finish(stale,()=>{throw Error('callback returned after switch');}),false);
    // Exceptions might follow a partially completed write: never automatically replay.
    const err=guard.begin('panoramico');
    assert.throws(()=>guard.finish(err,()=>{throw Error('test exception');}),/test exception/);
    assert.equal(guard.finish(err,()=>{throw Error('exception replay');}),false);
    console.log('OK baseline duplicated, candidate guard duplicate/reentry/cross-profile/retry/exception');
  } else if (phase==='reopen') {
    const g=m.loadSaveData('27guns',store), l=m.loadSaveData('lafnn509',store);
    assert.equal(g.records.azoteas.completions,1);
    assert.equal(l.records.azoteas.completions,1);
    assert.equal(g.records.azoteas.unlockedTrackId,'27g_lok_siente');
    assert.equal(l.records.azoteas.unlockedTrackId,'lf_una23');
    assert.equal(g.records.tunel.completed,false);
    assert.equal(g.records.panoramico.completed,false);
    assert.equal(l.records.tunel.completed,false);
    assert.equal(l.records.panoramico.completed,false);
    console.log('OK reload: exactly one completion per artist, correct unlocks');
  } else throw Error('invalid phase');
}
