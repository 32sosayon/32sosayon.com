import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
const src=fs.readFileSync(new URL('./browser-explorador-v2.mjs',import.meta.url),'utf8');const p='const step=await p.evaluate(';const a=src.indexOf(p)+p.length,b=src.indexOf(',target);',a);assert(a>p.length&&b>a);
function simulate(from,target,mode='forward'){const [x,z]=from;const J={pos:{x,z,toArray(){return [this.x,0,this.z]}}},M32={mira:{y:0}};const avanza=()=>{if(mode==='blocked'||mode==='stop'&&J.pos.x>=30)return;let yaw=M32.mira.y+(mode==='lateral'?Math.PI/2:0);J.pos.x-=Math.sin(yaw)*.0875;J.pos.z-=Math.cos(yaw)*.0875;};const sandbox=vm.createContext({J,M32,avanza,target});return vm.runInContext('('+src.slice(a,b)+')(target)',sandbox)}
test('exact long route reaches target',()=>{const s=simulate([2,-7.5],[59.75,7.5]);assert(s.error<=.35);assert(s.samples.length>500);assert(s.maxStep<.6)});
test('static obstruction fails promptly',()=>{const s=simulate([0,0],[10,0],'blocked');assert.equal(s.reason,'stalled');assert.equal(s.samples.length,40);assert(s.error>.35)});
test('moving then blocked remains failure',()=>{const s=simulate([0,0],[60,0],'stop');assert.equal(s.reason,'stalled');assert(s.error>.35);assert(s.samples.length<500)});
test('already arrived',()=>{const s=simulate([1,2],[1,2]);assert.equal(s.reason,'arrival');assert.equal(s.samples.length,0)});
test('impossible long route bounded',()=>{const s=simulate([0,0],[500,0]);assert.equal(s.reason,'budget');assert.equal(s.samples.length,4000);assert(s.error>.35)});
test('lateral drift is not progress',()=>{const s=simulate([0,0],[10,0],'lateral');assert.equal(s.reason,'stalled');assert(s.error>.35)});
