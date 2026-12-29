import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('juego.js',import.meta.url),'utf8')
const vector=Function('return '+src.match(/function vectorPal32[^]*?\n}/)[0])()
const v={}
for(const [x,y] of [[0,0],[2,1],[62,0],[62,62],[-70,-300],[NaN,9]]){
 vector(x,y,62,v)
 assert(Math.hypot(v.x,v.y)<=1.0000001)
 if(Math.hypot(x,y)<4)assert.equal(Math.hypot(v.x,v.y),0)
}
const steps=[]
const simulate=Function('paso','const TR={lento:1},enEsp=false,mar32={},cargaMapa32=false,cargado=true;return '+src.match(/function simular32[^]*?\n}/)[0])(dt=>steps.push(dt))
for(const hz of [10,20,30,60,120]){
 steps.length=0
 for(let i=0;i<hz;i++)simulate(1/hz)
 assert(Math.max(...steps)<.033334)
 assert(Math.abs(steps.reduce((a,b)=>a+b,0)-1)<1e-6)
}
console.log('OK táctil y tiempo 10–120 Hz')
