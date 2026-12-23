import assert from 'node:assert/strict';
import {crearEvolucion32,perfilesEvolucion32} from './evolucion32.mjs';
const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
assert.deepEqual(Object.keys(perfilesEvolucion32).sort(),['27','32','509']);
assert.throws(()=>crearEvolucion32({artista:'otro'}));
for(const id of ['27','509','32']){
 const p=perfilesEvolucion32[id];let modo=false,valid=false;
 const e=crearEvolucion32({artista:id,storage,permitir:()=>modo,validarHito:(h,v)=>valid&&v===h});
 assert.equal(e.estado.artista,id);assert.equal(e.estado.nivel,0);assert(!e.activar());assert(!e.aprender(p.hitos[1],p.hitos[1]));
 assert(!e.aprender(p.hitos[0],p.hitos[0]));valid=true;
 assert(e.aprender(p.hitos[0],p.hitos[0]));assert(!e.aprender(p.hitos[0],p.hitos[0]));assert(e.aprender(p.hitos[1],p.hitos[1]));assert.equal(e.estado.nivel,1);assert(!e.activar());
 modo=true;assert(e.activar());assert(e.bono().vel>1);const ene=e.estado.energia;const rem=e.estado.restante;e.paso(.05,{jugando:false});assert.equal(e.estado.energia,ene);assert.equal(e.estado.restante,rem);
 e.paso(.05,{jugando:true});assert(e.estado.energia<ene);assert(!e.aprender(p.hitos[2],p.hitos[2]));modo=false;e.paso(.05,{jugando:true});assert(!e.estado.activo);assert.deepEqual(e.bono(),{vel:1,salto:1,grav:1,ritmo:1});assert(e.estado.espera>0);
 modo=true;assert(e.aprender(p.hitos[2],p.hitos[2]));assert.equal(e.estado.nivel,2);assert(!e.activar());
 for(let i=0;i<100;i++)e.paso(.1,{jugando:true,descanso:true});assert(e.activar());e.guardar();const re=crearEvolucion32({artista:id,storage});assert.equal(re.estado.nivel,2);assert(!re.estado.activo);assert.deepEqual(re.bono(),{vel:1,salto:1,grav:1,ritmo:1});
}
assert.equal(m.size,3);m.set('motor32.evolucion.v1.27','malformado');assert.equal(crearEvolucion32({artista:'27',storage}).estado.nivel,0);assert.equal(crearEvolucion32({artista:'509',storage}).estado.nivel,2);
console.log('EVOLUCION32 PASS: 3 perfiles, hitos validados, cooldown, energía, guardado, pausa, cancelación y separación. Sin assets ni escena real.');
