import {readFileSync,writeFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const index=read('index.html'),cfg=read('juego/index.html').match(/<script>window.CFG=([\s\S]*?)<\/script>/)[1]
const CFG=vm.runInNewContext('('+cfg+')')
const juego=read('juego/juego.js')
const iniciar=Function('location','LUG','CFG','NUM',juego.slice(juego.indexOf('function inicioDirecto32'),juego.indexOf('function partir(l)'))+';return inicioDirecto32')
const location={search:''}, options=[...index.match(/<select id="destino32">([\s\S]*?)<\/select>/)[1].matchAll(/value="(\w+)"/g)].map(x=>x[1])
assert.equal(options.length,4)
for(const opt of [...options,'__proto__','matas','']){
 location.search='?inicio32='+opt
 const go=iniciar(location,CFG.lugares,CFG,CFG.num)
 assert.equal(go(),CFG.lugares[options.includes(opt)?opt:'muelle'])
 assert.equal(go(true),CFG.lugares.muelle)
 assert.equal(iniciar(location,CFG.lugares,CFG,'27')(),CFG.lugares.muelle)
}
const calls=[],events={},draws=[]
let data,frame,change,playing=true,draw2D=0
const dummy=()=>{},c2=new Proxy({fillRect(){draw2D++},createRadialGradient(){return {addColorStop:dummy}}},{get:(o,k)=>o[k]??dummy})
const gl=new Proxy({TRIANGLES:4,POINTS:0,getProgramParameter:()=>true,isContextLost:()=>false,
 bufferData:(target,arr)=>{data=arr;calls.push(arr.length)},drawArrays:(m,a,n)=>draws.push([m,n])},{get:(o,k)=>o[k]??dummy})
const sky={getContext:()=>gl,setAttribute:dummy,addEventListener:(n,cb)=>events[n]=cb,remove:dummy}
const ctx={innerWidth:960,innerHeight:540,devicePixelRatio:1,matchMedia:()=>({matches:false}),
 MutationObserver:class {observe(){}},requestAnimationFrame:cb=>{frame=cb;return 1},cancelAnimationFrame:()=>frame=null,addEventListener:dummy,Event:class{constructor(type){this.type=type}}}
const dom={'#cosmos32':{getContext:()=>c2,after:dummy},'#overlay':{classList:{contains:()=>!playing},addEventListener:dummy},'#motion32':{},destino32:{value:'muelle',addEventListener:(n,cb)=>change=cb},entrar32:{}}
ctx.window=ctx;ctx.document={getElementById:id=>dom[id],querySelector:k=>dom[k]||null,createElement:()=>sky,addEventListener:(n,cb)=>events[n]=cb,dispatchEvent:e=>events[e.type]()}
vm.runInNewContext(read('cielo32.js'),ctx)
vm.runInNewContext(read('portal32.js'),ctx)
assert.deepEqual(draws,[[4,3],[0,6080]])
assert.equal(data.length,6080*8)
assert.ok(data.every(Number.isFinite))
for(const opt of options){dom.destino32.value=opt;change();assert.equal(dom.entrar32.href,'./juego/?inicio32='+opt)}
for(let i=1;i<=60;i++)frame(i*16.66)
assert.equal(calls.length,1)
dom['#motion32'].onclick();assert.equal(frame,null)
events.webglcontextlost();assert.ok(draw2D>=6080)
ctx.document.hidden=true;events.visibilitychange();assert.equal(frame,null)
if(process.argv.includes('--datos'))writeFileSync('vertices.bin',data)
console.log('OK · 4 destinos, artistas, foto, entrada inválida, WebGL2, pausa, pérdida de contexto y Canvas2D')
import {luces32,recorrido32} from './juego/ruta-luces32.mjs'
assert.ok(index.includes('inicio32=muelle&amp;ruta32=luces'))
const recorrido=recorrido32()
const campos=juego.slice(juego.indexOf('function resolverCajas32'),juego.indexOf('function choca(p,r,camara)'))
const verificar=Function('cl',campos+';return resolverCajas32')((v,a,b)=>Math.min(b,Math.max(a,v)))
let [x,z]=CFG.lugares.muelle.j,ms=0
for(const [destX,destZ] of luces32){
 const objetivo=recorrido.tramo+1
 const n=Math.ceil(Math.hypot(destX-x,destZ-z)/.09)
 for(let i=1;i<=n;i++){
  const p={x:x+(destX-x)*i/n,z:z+(destZ-z)*i/n}
  const ref={...p}
  verificar(p,.38,false,CFG.cajas)
  assert.deepEqual(p,ref)
  recorrido.paso(ms+=1000/60,p.x,p.z,true)
 }
 x=destX;z=destZ
 assert.equal(recorrido.tramo,objetivo)
}
assert.ok(recorrido.segundos>8&&recorrido.segundos<14)
assert.equal(recorrido.paso(ms+100,x,z,true),false)
const test=recorrido32()
assert.equal(test.paso(1,...luces32[2],true),false)
assert.equal(test.paso(2,...luces32[0],true),true)
test.paso(3,...luces32[0],false)
test.paso(40003,...luces32[0],true)
assert.equal(test.segundos,0)
test.paso(40100,...luces32[1],true)
assert.equal(test.tramo,0)
console.log('OK · 4 aros sin colisiones en las cajas del mapa, orden, pausa, fin y reinicio por salto de posición')
