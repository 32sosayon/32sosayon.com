let model
self.onmessage=async({data:{t,artist,history}})=>{
 try{
 if(!model){
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2')
 env.allowLocalModels=false
 env.useBrowserCache=true
 env.backends.onnx.wasm.numThreads=1
 // Cada archivo progresa por separado. Renovar el plazo de IA32 en
 // conexiones lentas solo si llegaron más datos dentro del mismo porcentaje.
 const avances=new Map()
 model=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{device:'wasm',dtype:'q4',progress_callback:p=>{
 if(p.status!=='progress'||!Number.isFinite(p.progress))return
 const porcentaje=Math.round(p.progress), ahora=performance.now()
 const anterior=avances.get(p.file)
 if(anterior&&porcentaje===anterior.porcentaje){
  const crece=p.loaded>anterior.bytes||p.progress>anterior.valor
  if(!crece||ahora-anterior.hora<30000)return
 }
 avances.set(p.file,{porcentaje,hora:ahora,bytes:p.loaded,valor:p.progress})
 postMessage({status:p.file+' · '+porcentaje+'%'})
 }})
 }
 if(!t)return postMessage({answer:''})
 const messages=[{role:'system',content:'Eres IA 32 en la página de '+artist+'. Conversa en español sobre cualquier tema. Responde breve. No inventes noticias ni fechas.'},...history,{role:'user',content:t}]
 const [out]=await model(messages,{max_new_tokens:100,do_sample:false})
 postMessage({answer:out.generated_text.at(-1).content})
 }catch{postMessage({error:true})}
}