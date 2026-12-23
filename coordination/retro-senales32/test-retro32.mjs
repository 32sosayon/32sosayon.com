import assert from 'node:assert/strict';import fs from 'node:fs';import {eligibleSign32,retroFactor32,gainColor32,GLSL_RETRO32} from './retroreflective32.mjs';
const inv=JSON.parse(fs.readFileSync('inventario-senales.json'));const base={point:[0,0,0],normal:[0,0,1],lamp:[0,0,10],view:[0,0,10],beamDir:[0,0,-1],mask:1,night:1,intensity:1,visible:true};const f=(q={})=>retroFactor32({...base,...q});let n=0;function test(name,fn){fn();n++;console.log('PASS',name)}
test('real allowlists empty; every generic material excluded',()=>{for(const e of Object.values(inv.editions)){assert.deepEqual(e.verifiedSignTargets,[]);for(const m of e.materials)assert(!eligibleSign32({id:m,semantic:'traffic-sign-retro-face',authored:true,maskId:'x'},e.verifiedSignTargets))}});
test('only exact verified fixture ID/semantic/mask allowed',()=>{const s={id:'synthetic-only',semantic:'traffic-sign-retro-face',authored:true,maskId:'synthetic-mask'};const reg=[{...s,verified:true}];assert(eligibleSign32(s,reg));assert(!eligibleSign32({...s,id:'other'},reg));assert(!eligibleSign32({...s,semantic:'advert'},reg));assert(!eligibleSign32({...s,maskId:'wrong'},reg));assert(!eligibleSign32({...s,authored:false},reg))});
test('aligned face actual bounded positive',()=>{assert(f()>.3&&f()<.6)});
test('distance fade monotonically aligned',()=>{const q=[2,10,25,55,70,85,100].map(z=>f({lamp:[0,0,z],view:[0,0,z]}));assert(q.every((x,i)=>i===0||x<=q[i-1]));assert.equal(q.at(-1),0)});
test('behind face or observer no output',()=>{assert.equal(f({normal:[0,0,-1]}),0);assert.equal(f({view:[0,0,-10]}),0)});
test('headlamp aimed away zero',()=>assert.equal(f({beamDir:[0,0,1]}),0));
test('observation angle attenuates off-axis camera',()=>{assert(f({view:[.3,0,10]})<f());assert.equal(f({view:[5,0,10]}),0)});
test('entrance angle attenuates oblique face',()=>{assert(f({normal:[.866,0,.5]})<f());assert.equal(f({normal:[1,0,0]}),0)});
test('day, off, mask zero and unknown occlusion zero',()=>{for(const q of [{night:0},{intensity:0},{mask:0},{visible:false},{visible:undefined}])assert.equal(f(q),0)});
test('invalid vectors/scalars and singular distance finite zero',()=>{for(const q of [{point:[NaN,0,0]},{normal:[0,0,0]},{lamp:[0,0,0]},{view:[0,0,0]},{beamDir:[0,0,0]},{intensity:Infinity}])assert.equal(f(q),0)});
test('gain preserves original at zero and caps high inputs',()=>{assert.deepEqual(gainColor32([.2,.4,.6],0),[.2,.4,.6]);assert.deepEqual(gainColor32([.2,.4,.6],10),[.2*1.6,.4*1.6,.6*1.6]);assert(f({night:20,intensity:20,mask:20})<=.6)});
test('GLSL common subset constants match CPU profile; no compile claim',()=>{assert(GLSL_RETRO32.includes('0.2588190451')&&GLSL_RETRO32.includes('0.9902680687')&&GLSL_RETRO32.includes('d*d/144.0'));assert(!/texture\(|sampler|#version|isnan/.test(GLSL_RETRO32))});
console.log(n+'/12 deterministic math/eligibility checks PASS; no renderer, no actual signs modified.');
