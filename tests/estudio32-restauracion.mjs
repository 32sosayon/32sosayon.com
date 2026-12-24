import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const src=readFileSync(process.argv[2]||'juego/sistema.js','utf8')
const window=new EventTarget(), document=new EventTarget(),tel={hidden:false}
const el=()=>({children:[],append(...c){this.children.push(...c)},replaceChildren(){this.children=[]}})
const q=el()
q.isConnected=true
let live=0, starts=0, disconnected=false
const env={q,window,document,tel,el,texto:el,boton:(name,click)=>({name,click}),
 localStorage:{getItem:()=>'Voz',setItem(){}},setTimeout,clearTimeout,
 MutationObserver:class{observe(){} disconnect(){disconnected=true}},
 navigator:{mediaDevices:{async getUserMedia(){
   live++
   let active=true
   return {getTracks:()=>[{stop(){if(active)live--;active=false}}]}
 }}},
 MediaRecorder:window.MediaRecorder=class{start(){starts++;this.state='recording'} stop(){this.state='inactive'}}
}
vm.runInNewContext(src.slice(src.indexOf('function estudio32('),src.indexOf('const APPS ='))+';estudio32(q)',env)
const record=()=>q.children.at(-1).children[0].click()
const leave=persisted=>window.dispatchEvent(Object.assign(new Event('pagehide'),{persisted}))
await record()
assert.equal(live,1)
leave(true)
assert.equal(live,0)
window.dispatchEvent(new Event('pageshow'))
await record()
assert.equal(starts,2,'Debe permitir grabar tras restaurar la página')
document.hidden=true
document.dispatchEvent(new Event('visibilitychange'))
assert.equal(live,0)
document.hidden=false
const pending=record()
leave(true)
await pending
assert.equal(live,0)
assert.equal(starts,2)
leave(false)
assert.ok(disconnected)
console.log('OK: restauración, privacidad, permiso tardío y cierre')
