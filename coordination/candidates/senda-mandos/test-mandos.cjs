const {test}=require('node:test');
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('Senda-Mandos-Revision.html','utf8');
function input(){
 const buttons={};const vmc=vm.createContext({
  document:{querySelectorAll(){return ['KeyW','KeyA','Space'].map(key=>buttons[key]={dataset:{key},setPointerCapture(){},addEventListener(name,fn){this[name]=fn;}});}}
 });
 const start=src.indexOf('const held=(()=>{'), stop=src.indexOf('let jumpQueued',start);
 const handStart=src.indexOf("for(const b of document.querySelectorAll('[data-key]')){"),handEnd=src.indexOf("window.addEventListener('blur',()=>{held.clear()",handStart);
 vm.runInContext(src.slice(start,stop)+"let jumpQueued=false;\n"+src.slice(handStart,handEnd)+";globalThis.h=held;",vmc);
 return {h:vmc.h,buttons};
}
test('releasing one Android pointer keeps the other on same direction',()=>{
 const {h,buttons}=input();const b=buttons.KeyW;b.pointerdown({pointerId:23});b.pointerdown({pointerId:24});
 b.lostpointercapture({pointerId:23});assert.equal(h.has('KeyW'),true);
 b.pointercancel({pointerId:24});assert.equal(h.has('KeyW'),false);
});
test('keyboard and touch release their keys independently',()=>{
 const {h,buttons}=input();h.add('KeyW');buttons.KeyW.pointerdown({pointerId:35});
 buttons.KeyW.pointerup({pointerId:35});assert.equal(h.has('KeyW'),true);
 buttons.KeyW.pointerdown({pointerId:36});h.delete('KeyW');assert.equal(h.has('KeyW'),true);
 buttons.KeyW.lostpointercapture({pointerId:36});assert.equal(h.has('KeyW'),false);
});
test('cancel of old pointer must not stop different direction',()=>{
 const {h,buttons}=input();
 buttons.KeyA.pointerdown({pointerId:15});buttons.KeyW.pointerdown({pointerId:16});buttons.KeyA.pointercancel({pointerId:15});
 assert.equal(h.has('KeyA'),false);assert.equal(h.has('KeyW'),true);
 h.clear();assert.equal(h.has('KeyW'),false);
});
