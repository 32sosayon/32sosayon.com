// node --test tests/ia32-borrado.test.cjs
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=fs.readFileSync(require('node:path').join(__dirname,'../ia32.js'),'utf8')
const start=source.indexOf('function borrarConversacion32()')
const end=source.indexOf("document.addEventListener('visibilitychange'",start)
assert.ok(start>=0 && end>start)
const handler=new vm.Script(source.slice(start,end))
for(const activo of [true,false]) for(const aceptar of [false,true]){
 test(`Qwen ${activo?'activo':'inactivo'} · ${aceptar?'aceptar':'cancelar'}`,()=>{
  const eventos=[]
  const ui={stopIA32:{},q:{value:'borrador',focus(){eventos.push('foco')}},
   msg:{textContent:'aviso'},hilo32:{textContent:'conversación'}}
  handler.runInNewContext({
   $:id=>ui[id],
   control32:{estado:()=>({puedeDetener:activo}),detener:b=>eventos.push(['detener',b])},
   window:{confirm(aviso){
    assert.equal(aviso.includes('Detener Qwen'),activo)
    eventos.push('confirmar')
    return aceptar
   },speechSynthesis:{cancel:()=>eventos.push('silencio')}}
  })
  ui.stopIA32.onclick()
  assert.deepEqual(eventos,aceptar?['confirmar',['detener',true],'silencio','foco']:['confirmar'])
  assert.equal(ui.q.value,'borrador')
  assert.equal(ui.hilo32.textContent,aceptar?'':'conversación')
  assert.equal(ui.msg.textContent,aceptar?'':'aviso')
 })
}
