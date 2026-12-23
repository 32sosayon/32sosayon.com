import assert from 'node:assert/strict';
import {createConcertClock} from './concert-clock32.mjs';
const t={artist:'Fixture original',song:'Pulso sintético de prueba',cues:[
{id:'l0',ms:0,channel:'lights',kind:'state',value:{level:.2},variants:{reduced:{level:.2},low:{level:.15},'low-reduced':{level:.15}}},
{id:'e0',ms:0,channel:'scene',kind:'event',value:{cue:'intro'}},
{id:'c1',ms:500,channel:'camera',kind:'state',value:{pose:'A'}},
{id:'e1',ms:1000,channel:'scene',kind:'event',value:{cue:'beat'},variants:{reduced:{cue:'soft'}}},
{id:'e2',ms:1000,channel:'lights',kind:'event',value:{cue:'accent'}},
{id:'l2',ms:1250,channel:'lights',kind:'state',value:{level:.7}},
{id:'e3',ms:2000,channel:'scene',kind:'event',value:{cue:'outro'}}]};
const c=createConcertClock(t),ids=f=>f.events.map(e=>e.id),play=s=>c.sample(s,{playing:true});
assert.equal(c.sample(0).state.lights.level,.2);assert.deepEqual(ids(c.sample(0)),[]);assert.deepEqual(ids(play(0)),['e0']);assert.deepEqual(ids(play(0)),[]);
assert.equal(play(.4999).state.camera,null);assert.equal(play(.5).state.camera.pose,'A');
assert.deepEqual(ids(play(.9999)),[]);assert.deepEqual(ids(play(1)),['e1','e2']);assert.deepEqual(ids(play(.998)),[]);assert.equal(play(.998).ms,1000);
assert.deepEqual(ids(c.sample(1.25,{playing:false})),[]);assert.equal(c.snapshot().lights.level,.7);assert.deepEqual(ids(play(1.25)),[]);
const back=c.seek(.4);assert(back.cleared);assert.deepEqual(ids(back),[]);assert.equal(c.snapshot().camera,null);assert.deepEqual(ids(play(1.2)),[]);
const forward=c.seek(2.2);assert(forward.cleared);assert.deepEqual(ids(forward),[]);assert.deepEqual(ids(play(2.2)),[]);assert.deepEqual(ids(c.seek(1.1)),[]);assert.deepEqual(ids(play(2.1)),[]);
const implicit=play(.2);assert(implicit.cleared&&implicit.ms===200);assert.deepEqual(ids(implicit),[]);assert.deepEqual(ids(play(2.1)),[]);
assert.equal(c.restart().cleared,true);assert.deepEqual(ids(play(2.1)),['e0','e1','e2','e3']);
c.restart();c.setProfile('low-reduced');assert.equal(play(0).state.lights.level,.15);assert.deepEqual(ids(play(1.2)),[]);assert.equal(c.snapshot().camera,null);
c.restart();c.setProfile('reduced');assert.deepEqual(play(1).events.map(e=>e.value.cue),['soft']);assert.deepEqual(ids(play(1)),[]);
assert.equal(c.dispose().cleared,true);assert.equal(c.dispose().state.lights,null);assert.deepEqual(ids(play(4)),[]);
assert.throws(()=>createConcertClock({...t,cues:[t.cues[0],t.cues[0]]}));assert.throws(()=>createConcertClock({...t,cues:[{...t.cues[0],ms:-1}]}));
const a=createConcertClock(t),b=createConcertClock(t);let x=[],y=[];for(let i=0;i<=2000;i+=7)x.push(...ids(a.sample(i/1000,{playing:true})));x.push(...ids(a.sample(2,{playing:true})));for(const sec of [0,.81,1.13,2])y.push(...ids(b.sample(sec,{playing:true})));assert.deepEqual(x,y);assert.deepEqual(a.snapshot(),b.snapshot());
const paused=createConcertClock(t);paused.sample(0,{playing:true});const no=paused.seek(1.1);assert(no.cleared);assert.deepEqual(ids(no),[]);assert.deepEqual(ids(paused.sample(1.1,{playing:false})),[]);assert.deepEqual(ids(paused.sample(1.2,{playing:true})),[]);assert.deepEqual(ids(paused.sample(2,{playing:true})),['e3']);
console.log('PASS: timeline, exact boundary/ties, duplicate/jitter, paused, seek back/forward, restart, profiles, dispose, invalid data, fine/coarse clocks');
