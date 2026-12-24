import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const src=readFileSync(process.argv[2]||'juego/juego.js','utf8')
const win=new EventTarget(),cv={},document=Object.assign(new EventTarget(),{pointerLockElement:cv})
const env=vm.createContext({document,cv,REAL:true,modo:'juego',sis:{abierto:false},crimen:{ataca(){}},addEventListener:win.addEventListener.bind(win)})
const lines=src.split('\n')
vm.runInContext(['let apu=0',lines.find(l=>l.startsWith('let tiro =')),lines.find(l=>l.startsWith("addEventListener('mousedown', e => { if (e.button === 2")).split("; addEventListener('contextmenu'")[0],src.match(/document\.addEventListener\('pointerlockchange',[\s\S]*?\n}\)/)?.[0]||''].join(';\n'),env)
function mouse(type,button){win.dispatchEvent(Object.assign(new Event('mouse'+type),{button}))}
function check(t,a){assert.equal(vm.runInContext('tiro',env),t);assert.equal(vm.runInContext('apu',env),a)}
mouse('down',0);mouse('down',2);check(true,1)
mouse('up',2);check(true,0)
mouse('down',2);mouse('up',0);check(false,1)
mouse('down',0);document.pointerLockElement=null
document.dispatchEvent(new Event('pointerlockchange'));check(false,0)
for(const target of [null,{},cv]){
 document.pointerLockElement=target
 env.sis.abierto=target===cv
 mouse('down',0);mouse('down',2);check(false,0)
}
