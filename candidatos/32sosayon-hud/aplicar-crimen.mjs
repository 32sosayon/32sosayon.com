// Candidato de regresiones del juego ficticio, no producción.
// Base pública comprobada SHA256 070a1b5586d738ed04a633ce6e3fab70ee7280261f609463bb5770be2a397561.
// Siete pruebas con las APIs originales y Three/DOM simulados: doble cobro, acción caducada,
// save de auto corrupto, perfiles poseídos, ocupación, cooldown/vida, choque sin NaN.
// Aplicar: node aplicar-crimen.mjs ruta/crimen.js ruta/candidato.js
// Protege la fuente y aborta si Claude la cambió.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const [input,out]=process.argv.slice(2);
if(!input||!out||resolve(input)===resolve(out)) throw new Error('Usa entrada y candidato distintos');
const bytes=readFileSync(input);
if(createHash('sha256').update(bytes).digest('hex')!=='070a1b5586d738ed04a633ce6e3fab70ee7280261f609463bb5770be2a397561')throw new Error('Base distinta: revisa cambios de Claude');
let source=bytes.toString('utf8');
const cambios=[
  [
    "Object.assign(E, JSON.parse(localStorage.getItem('vida32') || '{}'))",
    "const saved = JSON.parse(localStorage.getItem('vida32') || '{}'); if (saved && typeof saved === 'object') { if (Number.isFinite(saved.plata) && saved.plata >= 0) E.plata = saved.plata; if (Number.isSafeInteger(saved.balas) && saved.balas >= 0) E.balas = saved.balas; if (Array.isArray(saved.armas)) E.armas = [...new Set(['Puños', ...saved.armas.filter(a => ['Pistola','Subfusil','Escopeta'].includes(a))])]; if (Array.isArray(saved.autos)) E.autos = [...new Set([0,...saved.autos.filter(i => Number.isInteger(i) && i >= 1 && i <= 4)])]; if (E.autos.includes(saved.auto)) E.auto = saved.auto; }"
  ],
  [
    "x: x / l * v * .55, z: z / l * v * .55",
    "x: l > 1e-6 ? x / l * v * .55 : 0, z: l > 1e-6 ? z / l * v * .55 : 0"
  ],
  [
    "if (preso) return; sal -= n;",
    "if (preso || !Number.isFinite(n) || n <= 0) return; sal = Math.max(0, sal - n);"
  ],
  [
    "if (i < E.armas.length) sel = i;",
    "if (Number.isInteger(i) && i >= 0 && i < E.armas.length) sel = i;"
  ],
  [
    "elige(i) { E.auto = i; guarda(); arregla(); viste() }",
    "elige(i) { if (!Number.isInteger(i) || !AUT[i] || !E.autos.includes(i)) return false; E.auto = i; guarda(); arregla(); viste(); return true }"
  ],
  [
    "usar: () => { const c = vida.color(q); C.pos.set(q.x, 0, q.z);",
    "usar: () => { if (!act || preso || J.enAuto || q.gol || hip(q.x - J.pos.x, q.z - J.pos.z) >= 3 || J.pos.distanceTo(C.pos) <= 3.4) return false; const c = vida.color(q); C.pos.set(q.x, 0, q.z);"
  ],
  [
    "usar: () => { q.rob = 1;",
    "usar: () => { if (!act || preso || J.enAuto || q.rob || !q.seg || q.pol || q.caido || hip(q.x - J.pos.x,q.z - J.pos.z) >= 2) return false; q.rob = 1;"
  ],
  [
    "usar: () => { rob.set(k, 1);",
    "usar: () => { if (!act || preso || J.enAuto || rob.has(k) || real.abierto !== a || !real.bajoTecho(J.pos) || hip(J.pos.x-l[0],J.pos.z-l[2]) > 1.7) return false; rob.set(k, 1);"
  ]
];
for(const [old,next] of cambios){
 if(source.split(old).length!==2)throw new Error('Cambio no unívoco');
 source=source.replace(old,next);
}
writeFileSync(out,source,{flag:'wx'});
console.log('Candidato generado sin modificar el original');
