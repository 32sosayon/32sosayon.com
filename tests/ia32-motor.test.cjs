const test=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const src=fs.readFileSync(path.join(__dirname,'../ia32-chat.js'),'utf8')
for(const modo of ['gpu','ausente','software','rechazo','bloqueo','errorCPU']){
 test(modo,async()=>{
  const eventos=[],cargas=[]
  let reloj=0
  const self={navigator:{gpu:{requestAdapter:async()=>{
   if(modo==='rechazo')throw Error()
   return modo==='ausente'||modo==='errorCPU'?null:{isFallbackAdapter:modo==='software'}
  }}}}
  const ctx={self,performance:{now:()=>reloj+=125},postMessage:m=>eventos.push(m),
   setTimeout:fn=>setTimeout(fn,5),clearTimeout}
  vm.runInNewContext(src,ctx)
  ctx.cargar=async device=>{
   cargas.push(device)
   const model=async()=>{
    if(modo==='errorCPU'||modo==='bloqueo'&&device==='webgpu')throw Error()
    return [{generated_text:[{content:'ok'}]}]
   }
   model.dispose=()=>new Promise(()=>{})
   return model
  }
  await self.onmessage({data:{t:'hola',artist:'32',history:[]}})
  const fin=eventos.at(-1)
  assert.deepEqual(cargas,modo==='bloqueo'?['webgpu','wasm']:[modo==='gpu'?'webgpu':'wasm'])
  if(modo==='errorCPU')return assert.equal(fin.error,true)
  assert.equal(fin.device,cargas.at(-1))
  assert.equal(fin.inferenceMs,125)
  assert.equal(fin.answer,'ok')
 })
}
