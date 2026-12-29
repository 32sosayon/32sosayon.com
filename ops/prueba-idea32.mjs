import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const js=readFileSync(new URL('../idea32-worker.js',import.meta.url),'utf8')
let result
const ctx={self:{postMessage:r=>result=r},performance}
runInNewContext(js,ctx)
for(const [idea,tema] of [['bahía','Isla'],['carrera','Valle'],['concierto','Anfiteatro']]){
 ctx.self.onmessage({data:{idea}})
 assert.equal(result.motor,'CPU');assert.equal(result.tema,tema)
 const items=result.mejores
 assert.equal(new Set(items.map(v=>v.numero)).size,3)
 for(const v of items){
  assert.equal(v.alturas.length,48)
  assert(v.alturas.every(row=>row.length===48&&row.every(x=>x>=0&&x<=15)))
 }
 ctx.self.onmessage({data:{idea,cpu:true}})
 assert.deepEqual(result.mejores,items)
}
console.log('Idea32 · 3 temas, resultados reproducibles y respaldo CPU correctos.')
