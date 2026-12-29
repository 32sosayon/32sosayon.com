import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {preparar,servidor} from './buzon32.mjs'
import {onRequest} from '../functions/api/pedidos32.js'
const leer=nombre=>readFileSync(new URL('../'+nombre,import.meta.url),'utf8')
const ia=leer('ia32.js'),ctx={URL}
runInNewContext(ia.slice(ia.indexOf('const llano ='),ia.indexOf('function montarHerramientas32'))+
 ';this.check=diagnosticoDot32();this.oferta=ofertaDot32;',ctx)
console.log(ctx.check)
assert.match(ctx.check,/7 de 7/)
for(const [t,id] of Object.entries({'/cotizar ChatGPT32':'ia','cotizar Ada32':'motor','presupuesto página':'web','patrocinio':'marca','servicios música':'artista','/cotizar una app':'apps','añadir tarea de cotizar':null}))assert.equal(ctx.oferta(t),id)
for(const [ruta,fragmento] of [['index.html','desde=inicio'],['juego/index.html','desde=juego'],['juego/encuentro32.html','desde=orbita'],['chat32.html','ia32.js?v=ventas32'],['ia32.js','id="cotizaDot32"']])assert.ok(leer(ruta).includes(fragmento))
const db=new DatabaseSync(':memory:')
const env={PEDIDOS32:preparar(db)}
const server=servidor(env)
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port,api=base+'/api/pedidos32'
const dato={folio:crypto.randomUUID(),idea:'Quiero crear un juego',email:'prueba@example.invalid',acepto:true,origen:'chat',servicio:'ia',plazo:'mes'}
const post=(cambios={},origin=base)=>fetch(api,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...dato,...cambios})})
const get=async()=>await(await fetch(api)).json()
try{
 assert.equal((await fetch(base+'/ops/pedidos32.sql')).status,404)
 assert.equal((await fetch(base+'/buzon.sqlite')).status,404)
 assert.match(await (await fetch(base+'/?servicio=marca')).text(),/Cotiza tu proyecto/)
 assert.deepEqual(await get(),{buzon:true,pago:null})
 const request=new Request(api)
 assert.deepEqual(await(await onRequest({request,env:{}})).json(),{buzon:false,pago:null})
 assert.equal((await onRequest({request:new Request(api,{method:'POST'}),env:{}})).status,503)
 for(const url of ['https://mpago.la.mal.example/x','https://mpago.la/@otro','http://mpago.la/test','https://mpago.la/test?next=abc','https://mpago.la@mal.example/test']){
  env.APORTE32=url;assert.equal((await get()).pago,null)
 }
 env.APORTE32='https://mpago.la/SoloPrueba'
 assert.equal((await get()).pago,env.APORTE32)
 delete env.APORTE32
 assert.equal((await post({},'https://otro.example')).status,403)
 for(const x of [{acepto:false},{extra:'historial'},{email:'x@x'},{email:'x@@x.cl'},{idea:'corta'},{idea:'A'.repeat(601)},{folio:'x'},{origen:'x'},{servicio:'x'},{plazo:'x'}])assert.equal((await post(x)).status,400)
 assert.equal((await post({idea:'A'.repeat(5000)})).status,413)
 for(const res of await Promise.all([post(),post(),post()]))assert.deepEqual(await res.json(),{guardado:true,folio:dato.folio})
 assert.equal(db.prepare('SELECT count(*) AS n FROM pedidos32').get().n,1)
 assert.equal((await post({idea:'Otra solicitud'})).status,409)
 for(let i=0;i<4;i++)assert.equal((await post({folio:crypto.randomUUID()})).status,200)
 assert.equal((await post({folio:crypto.randomUUID(),email:dato.email.toUpperCase()})).status,409)
 assert.equal((await post()).status,200)
 assert.deepEqual(await get(),{buzon:true,pago:null})
 console.log('OK · seis rutas de Dot32, cuatro accesos, buzón HTTP, consentimiento, límites, duplicados y enlaces.')
}finally{server.close();db.close()}
// Simular la espera sin cargar un modelo ni consumir recursos externos.
const control=runInNewContext(ia.slice(ia.indexOf('function crearControlIA32('),ia.indexOf('function esComandoDot32('))+';crearControlIA32')
let w,id=0,alarmas=new Map(),recibidos=[],borradores=[]
const c=control({artista:'32sosayon',crearWorker:()=>w={postMessage(){},terminate(){this.fin=true}},permitir:()=>true,
 actualizar(){},responder:t=>recibidos.push(t),recuperar:t=>borradores.push(t),
 programar(fn,ms){alarmas.set(++id,{fn,ms});return id},cancelar:i=>alarmas.delete(i)})
assert.ok(c.enviar('mensaje anterior'));w.onmessage({data:{answer:'respuesta'}})
assert.ok(c.enviar('tarea detenida'))
const limite=id,anterior=w.onmessage
for(let i=0;i<100;i++)w.onmessage({data:{status:'esperando'}})
assert.equal(id,limite);assert.equal(alarmas.get(limite).ms,180000)
alarmas.get(limite).fn()
assert.ok(w.fin&&c.estado().puedeEnviar&&c.estado().hayHistorial)
assert.ok(c.preparar());assert.ok(c.enviar('en cola'));assert.ok(c.pausar());assert.ok(c.rescatar())
assert.ok(!c.rescatar());assert.ok(c.enviar('pregunta nueva'))
anterior({data:{answer:'tardía'}})
w.onmessage({data:{answer:'nueva'}})
assert.deepEqual(recibidos,['respuesta','nueva'])
assert.deepEqual(borradores,['tarea detenida','en cola'])
console.log('OK · SkyDev32 recuperó la cola, conservó el historial y descartó la respuesta tardía.')
