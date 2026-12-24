import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const s=readFileSync(process.argv[2]||'juego/sistema.js','utf8')
const el=(tag,props)=>({tag,...props,style:{},children:[],append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},setAttribute(){}})
const q=el('main')
vm.runInNewContext(s.slice(s.indexOf('function relatos32'),s.indexOf('function estudio32'))+';relatos32(q)',{q,el,matchMedia:()=>({matches:true}),texto:textContent=>el('p',{textContent}),boton:(textContent,onclick)=>el('button',{textContent,onclick})})
for(const [i,c] of [1,0,1,0].entries()){
 q.children[2+i].onclick()
 const acciones=q.children[3]
 acciones.children[0].onclick()
 acciones.children[1-c].onclick()
 assert.match(q.children[2].textContent,/vuelve a empezar/)
 acciones.children[c].onclick()
 assert.equal(acciones.children[0].textContent,'Cerrar capítulo')
 acciones.children[0].onclick()
 assert.ok(q.children[0].textContent.endsWith((i+1)+'/4'))
}
