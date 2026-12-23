import assert from 'node:assert/strict';
import {createSectorStreamer} from './original.mjs';
const fake='0'.repeat(40),geo=(bytes,triangles)=>({descriptorBlob:fake,binaryBlob:fake,bytes,triangles,verifiedBytes:true});
const door=(id,to,reverseId)=>({id,to,reverseId,at:[20,10],traversable:true,collisionVerified:true});
const mk=(id,bounds,links,resident)=>({id,bounds,geometry:geo(100,60),resident,links,lods:[{level:0,bytes:100,triangles:60},{level:1,bytes:40,triangles:24,geometry:geo(40,24),collisionVerified:true}]});
const fixture={geometryOrigin:'game-local',sectors:[mk('A',[0,0,20,20],[door('ab','B','ba')],true),mk('B',[20,0,40,20],[door('ba','A','ab')],false)]};
const makeAdapter=()=>{const all=new Set();let peak=0;return{get peak(){return peak},async load(s,l){const h={id:s.id,level:l.level};all.add(h);peak=Math.max(peak,all.size);return h},verify(){return true},swap(){return true},dispose(h){all.delete(h)},canCross(){return true}}};
const a=makeAdapter(),s=createSectorStreamer(fixture,a,{maxBytes:400,maxTriangles:300,maxActive:2,prefetchDistance:22,nearDistance:8});assert((await s.init('A',[5,10],{})).ok);assert((await s.update([19,10],{})).ok);assert.equal(a.peak,3);console.log('CONFIRMED original maxActive2 peak physical handles:',a.peak);
const b=makeAdapter(),t=createSectorStreamer(fixture,b,{maxBytes:200,maxTriangles:300,maxActive:3,prefetchDistance:22,nearDistance:8});await t.init('A',[5,10],{});assert(t.cross('ab',[20,10],{}).ok);const r=await t.update([20,10],{});assert(r.ok);assert.equal(r.active.find(x=>x.id==='B').level,1);console.log('CONFIRMED original succeeded while mandatory B remained LOD1');
