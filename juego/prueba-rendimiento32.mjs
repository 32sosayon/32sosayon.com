import assert from 'node:assert/strict'
import {crearReflejo32} from './reflejo32.mjs'
import {crearFluidez32,probarFluidez32} from './fluidez32.mjs'
import {readFileSync} from 'node:fs'
for(const p of probarFluidez32())assert.ok(p.correcto,p.nombre)
const f=crearFluidez32()
for(let i=0;i<100;i++){
  assert.equal(f.paso(100,1,false,false,false,0,false),1)
  assert.equal(f.paso(100,1,false,false,true),1)
  assert.equal(f.paso(100,1,false,true,false),1)
}
assert.equal(f.captura(1,false).ms.length,0)
for(let i=0;i<10;i++)assert.equal(f.paso(50,1,false,false,false),i===9?.85:1)
assert.equal(f.extraDLS(),0)
f.paso(16,1,true,false,false,2)
assert.deepEqual(f.captura(1,true).ms,[16])
const source=readFileSync(new URL('./juego.js',import.meta.url),'utf8')
const fn=source.slice(source.indexOf('function espejar()'),source.indexOf('const TIN ='))
const v={x:0,y:0,z:0,set(){return this},applyQuaternion(){return this},copy(){return this},add(){return this},multiply(){return this}}
const cam={position:{x:0,y:0,z:0},quaternion:{x:0,y:0,z:0,w:1},fov:65,aspect:1,zoom:1}
let now=0,passes=0,fail=false
const R={clippingPlanes:[],getRenderTarget(){return 'original'},setRenderTarget(x){this.target=x},clear(){},render(){passes++;if(fail)throw Error('simulado')}}
const env={R,cam,S:{traverseVisible(){}},SUP:false,REAL:false,U:{uE:{value:1}},q:.7,AJ:{calidad:0},modo:'juego',cargaMapa32:false,cine:false,J:{},sube:false,sis:null,bajando:false,location:{hash:''},performance:{now:()=>now},reflejo32:crearReflejo32(),frenteE32:v,arribaE32:v,destinoE32:v,camE:{position:v,up:v,lookAt(){},updateProjectionMatrix(){},updateMatrixWorld(){}},matE:v,suelos:{visible:true},ocultarSombraE32(){},planosE32:[],espejo:{},ocultosE32:[]}
const draw=Function(...Object.keys(env),fn+';return espejar')(...Object.values(env))
for(let i=0;i<120;i++){now+=40;draw()}
assert.equal(passes,60)
function fresh(){const prev=passes;now+=40;draw();assert.equal(passes,prev+1)}
fresh();cam.position.x+=1;fresh();cam.fov++;fresh()
cam.quaternion.w=.98;cam.quaternion.y=Math.sqrt(1-.98**2);fresh()
now+=80;fresh();env.AJ.calidad=2;fresh();fresh()
env.AJ.calidad=0;env.J.enAuto=true;fresh();fresh()
env.J.enAuto=false;fail=true;assert.throws(fresh,/simulado/)
assert.equal(env.suelos.visible,true);assert.equal(R.target,'original')
fail=false;fresh()
console.log('OK · 5 perfiles, menú, pausa, carga, cámara, conducción, calidad fija y restauración tras error. 60 reflejos en 120 cuadros de prueba.')
const colision=source.slice(source.indexOf('function resolverCajas32'),source.indexOf('const alturaSuelo'))
const cl=(x,a,b)=>Math.min(b,Math.max(a,x))
const lista=[[0,0,2,2],[10,10,11,11,true]],objetos={cajas:[[30,30,31,31]]}
function motor(s){
  return Function('TR','SUP','REAL','coh','cl','caja','cosas',s+';return choca')({},false,false,null,cl,lista,objetos)
}
const choca=motor(colision)
for(const [x,z,camara,ex,ez] of [[1,1,false,-.5,1],[2.1,1,false,2.5,1],[10.5,10.5,true,10.5,10.5],[30.5,30.5,false,29.5,30.5],[90,20,false,60,20]]){
  const p={x,z};choca(p,.5,camara);assert.deepEqual(p,{x:ex,z:ez})
}
if(process.argv[2]){
  const base=readFileSync(process.argv[2],'utf8')
  const prev=motor(base.slice(base.indexOf('function choca(p, r, camara)'),base.indexOf('const alturaSuelo')))
  let seed=721
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*120-60
  for(let j=0;j<200;j++){
    const x=rand(),z=rand()
    ;(j%2?lista:objetos.cajas).push([x,z,x+3,z+4,!(j%5)])
  }
  const puntos=Array.from({length:10000},()=>({x:rand(),z:rand()}))
  const medir=fn=>{
    const copia=puntos.map(p=>({...p}))
    const t=performance.now()
    copia.forEach((p,i)=>fn(p,.2+(i%11)*.1,!!(i%2)))
    return [copia,performance.now()-t]
  }
  const [a]=medir(prev),[b]=medir(choca)
  assert.deepEqual(b,a)
  for(const fn of [prev,choca]){
    const ms=Array.from({length:5},()=>medir(fn)[1]).sort((a,b)=>a-b)
    console.log(fn===prev?'Anterior':'Actual',ms[2].toFixed(2),'ms / 10.000 consultas')
  }
}
