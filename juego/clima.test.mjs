import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('./cielo.js',import.meta.url),'utf8').split('\n');
const tor={visible:true,position:{x:0,z:0}}, uT={k:{value:1}};
const wind=Function('tor','uT','return ({'+src.find(l=>l.includes('empuje(p) {'))+'}).empuje')(tor,uT);
const center=wind({x:0,z:0});
console.log('centro',center);
assert.ok(center.every((v,i)=>v===[0,0,1,1][i]));
assert.equal(wind({x:76,z:0}),null);
assert.ok(Math.abs(wind({x:1e-6,z:0})[1])<.00002);
assert.ok(Math.abs(wind({x:10,z:0})[1]-15*(1-10/75)**1.6)<1e-10);
tor.visible=false;
const tick=Function('dt','gl','gv','tor','A','dentro','e','lerp','fv','u',src.find(l=>l.includes('gl.gain.value = lerp')).trim().replace(/ },$/,''));
for(const hz of [20,30,60,120]){
 const a={gain:{value:0}},b={gain:{value:0}};
 for(let i=0;i<hz;i++)tick(1/hz,a,b,tor,{sonido:true},false,{ll:1,vi:10},(x,y,k)=>x+(y-x)*k,{frequency:{}},{uTi:{value:0}});
 for(const [v,target] of [[a,.05],[b,.04]])assert.ok(Math.abs(v.gain.value-target*(1-.95**60))<1e-10);
}
