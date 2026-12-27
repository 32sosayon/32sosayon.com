// node --test tests/aviso-directo32.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../juego/juego.js', import.meta.url), 'utf8')
const start = source.indexOf('const pulso32=')
const end = source.indexOf('const conciertoTelefono32=', start)
assert.ok(start >= 0 && end > start, 'Revisar límites del bloque de concierto')
const day = 86400000
const session = 960000
const epoch = 20000 * day

function tab(storage = new Map()) {
  const state = {
    cargado:true, modo:'juego', SUP:false, enEsp:false, sube:false,
    bajando:false, cargaMapa32:false, mar32:{}, instancia32:null,
    sis:{}, J:{alt:0}, enabled:true, notices:0, reads:0, time:0,
    performance:{now:()=>state.time},
    Date:{now:()=>epoch + state.time},
    document:{
      title:'Prueba32', hidden:false,
      getElementById:id=>id === 'avisosEscena32' ? {checked:state.enabled} : null
    },
    localStorage:{
      getItem(key){ state.reads++; return storage.get(key) ?? null },
      setItem(key,value){ storage.set(key,value) }
    },
    aviso(){ state.notices++ }
  }
  const check = runInNewContext(source.slice(start,end) + '\navisoDirecto32', state)
  state.tick = ms => { state.time = ms; check() }
  return state
}

test('recupera el aviso en la misma sesión al estar visible y autorizado',()=>{
  const a = tab()
  a.document.hidden = true
  a.tick(0)
  a.document.hidden = false
  a.enabled = false
  a.tick(1000)
  assert.equal(a.reads,0)
  assert.equal(a.notices,0)
  a.enabled = true
  a.tick(2000)
  assert.equal(a.notices,1)
})

test('dos pestañas escalonadas respetan el vencimiento y releen al vencer',()=>{
  const shared = new Map()
  const a = tab(shared), b = tab(shared)
  a.tick(0)
  b.tick(1000)
  for (const t of [session, day-1000]) { a.tick(t); b.tick(t) }
  assert.equal(a.reads+b.reads,2)
  assert.equal(a.notices+b.notices,1)
  b.tick(day)
  a.tick(day)
  assert.equal(b.notices,1)
  assert.equal(a.notices,1)
  assert.equal(a.reads+b.reads,4)
})

test('si falla la escritura espera hasta la sesión siguiente',()=>{
  const a = tab()
  const save = a.localStorage.setItem
  a.localStorage.setItem = ()=>{ throw Error('quota') }
  a.tick(0)
  a.localStorage.setItem = save
  a.tick(session-1000)
  assert.equal(a.notices,0)
  assert.equal(a.reads,1)
  a.tick(session)
  assert.equal(a.notices,1)
})
