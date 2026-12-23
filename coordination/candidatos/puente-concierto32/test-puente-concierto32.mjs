import assert from 'node:assert/strict'
import {crearPuenteConcierto32} from './concierto-puente32.mjs'
let permit=true, starts=0, stops=0
const c=crearPuenteConcierto32({puedeEmpezar:()=>permit})
assert.equal(c.listo,false);assert.equal(c.activo,false);assert.equal(c.proximo(),null);assert.deepEqual(c.programa,[]);assert.equal(c.pistas(),false);assert.equal((await c.empezar()).ok,false);assert.equal(c.registrar({}),false)
const p={listo:false,activo:false,programa:[['Fixture — no canción real',32],['',12],null],proximo(){return 123},pistas(){return false},empezar(){starts++;this.activo=true;return {ok:true}},terminar(){stops++;this.activo=false;return true}}
assert(c.registrar(p));assert.equal((await c.empezar()).ok,false);p.listo=true;assert(c.listo);assert.equal(c.proximo(),123);assert.deepEqual(c.programa,[['Fixture — no canción real',32]]);assert.equal(c.pistas(),false)
permit=false;assert.equal((await c.empezar()).ok,false);permit=true;assert.equal((await c.empezar()).ok,true);assert.equal(starts,1);assert(c.activo);assert.equal((await c.empezar()).ya,true);assert(!c.retirar());p.listo=false;assert(!c.listo&&c.activo);assert((await c.terminar()).ok);assert.equal(stops,1);assert(!c.activo);assert((await c.terminar()).ya);assert(c.retirar())
const f={...p,listo:true,activo:false,empezar(){return {ok:true}}};assert(c.registrar(f));assert.equal((await c.empezar()).ok,false);assert(!c.activo)
let resolve,signal;const late={...p,listo:true,activo:false,empezar(s){signal=s.signal;return new Promise(r=>resolve=r)},terminar(){this.activo=false;return true}};assert(c.registrar(late));const start=c.empezar();await Promise.resolve();assert(signal&&!signal.aborted);assert.equal((await c.empezar()).ok,false);const end=c.terminar();assert(signal.aborted);late.activo=true;resolve({ok:true});assert.equal((await start).ok,false);assert((await end).ok);assert(!c.activo&&!c.ocupado);assert(c.retirar())
console.log('PUENTE_CONCIERTO32 fixture contractual PASS; NO evento, música, escena ni proveedor real.')
