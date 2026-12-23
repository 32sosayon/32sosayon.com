// Candidato NPC ventana, 21 checks simulados. Requiere 3 archivos coherentes; nunca copiar parcial.
// Uso: node aplicar-peatones32.mjs ruta/juego ruta/candidato; copiar peatones32.mjs desde carpeta de candidato a destino.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import{createHash}from'node:crypto';import{resolve,join}from'node:path';import{fileURLToPath}from'node:url';
const [src,dst]=process.argv.slice(2);if(!src||!dst||resolve(src)===resolve(dst))throw Error('Usa carpeta distinta');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const module=readFileSync(fileURLToPath(new URL('./peatones32.mjs',import.meta.url)));if(blob(module)!=='191de028aa39e6f2937f13d768881831463d1f97')throw Error('Módulo distinto');
const base={'real.js':'d4bdbb39947bd1a89e21044bfcdca41f463281a8','vida.js':'246cef06e9809b2d6e451cfa32fefe3ebe465ccd'};
const cambios={
  "real.js": [
    [
      "const V = (x, y, z) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x)), PISO = 3, CEL = 96, RAD = 430",
      "const V = (x, y, z) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x)), PISO = 3, CEL = 96, RAD = 430; const sueloPeaton32=crearTerrenoPeaton32(CEL)"
    ],
    [
      "g.add(o); gs.add(os); c.o = o; c.os = os }",
      "g.add(o); gs.add(os); c.o = o; c.os = os; sueloPeaton32.cargar(c) }"
    ],
    [
      "const soltar = c => { for (const o of [c.o, c.os])",
      "const soltar = c => { sueloPeaton32.quitar(c); for (const o of [c.o, c.os])"
    ],
    [
      "g, gs, choca, celdas, dentro, set vida(v)",
      "g, gs, choca, celdas, dentro, peatonLibre:(x,z)=>sueloPeaton32.libre(x,z,.34), set vida(v)"
    ],
    [
      "const arriba = ab && ab.f > 0 && adentro(J.pos)",
      "const arriba = ab && ab.f > 0 && Number.isFinite(p.y) && p.y>=ab.f*PISO-.2 && adentro(p)"
    ],
    [
      "if (ab && Math.abs(p.x - ab.B.cx) < 300) { for (const s of ab.seg)",
      "if (ab && (ab.f===0||arriba) && Math.abs(p.x - ab.B.cx) < 300) { for (const s of ab.seg)"
    ]
  ],
  "vida.js": [
    [
      "q.seg = az(l); q.sen = rn() < .5 ? 1 : -1; q.s = rn() * q.seg.L; const e = punto(q, q.lado * (q.seg[4] / 2 + 1.3), {}); if (Math.hypot(e.x - p.x, e.z - p.z) < 13) return; q.x = e.x; q.z = e.z; q.dir = Math.atan2(e.dx, e.dz)",
      "if(!colocarPeaton32(q,p,l,rn,punto,(x,z)=>real.peatonLibre(x,z))){q.seg=null;q.x=1e5;q.v=0}"
    ],
    [
      "continue } let vm = q.vm * (lluvia ? 1.5 : 1), miedo = 0;",
      "continue } if(!q.pol&&!real.peatonLibre(q.x,q.z)){q.seg=null;q.x=1e5;q.v=0;D.position.set(0,-50,0);D.scale.setScalar(.001);D.updateMatrix();q.t.o.setMatrixAt(q.i,D.matrix);continue} let vm = q.vm * (lluvia ? 1.5 : 1), miedo = 0;"
    ],
    [
      "const o = { x: q.x + Math.sin(q.dir) * q.v * dt, z: q.z + Math.cos(q.dir) * q.v * dt }; real.choca(o, .3); q.x = o.x; q.z = o.z; q.fuera = 1",
      "const m=avanzarPeaton32(q,Math.sin(q.dir)*q.v*dt,Math.cos(q.dir)*q.v*dt,(x,z)=>real.peatonLibre(x,z));if(m<.001)q.v=0;q.fuera=1"
    ],
    [
      "if (d > 14) { q.x = e.x; q.z = e.z } else if (d > .001) { q.x += dx / d * m; q.z += dz / d * m; if (q.v > .15) { const a = Math.atan2(dx, dz); q.dir += Math.atan2(Math.sin(a - q.dir), Math.cos(a - q.dir)) * Math.min(1, dt * 5) } }",
      "if(d>.001){const ox=q.x,oz=q.z,mov=avanzarPeaton32(q,dx/d*m,dz/d*m,(x,z)=>real.peatonLibre(x,z));if(mov>.002&&q.v>.15){const a=Math.atan2(q.x-ox,q.z-oz);q.dir+=Math.atan2(Math.sin(a-q.dir),Math.cos(a-q.dir))*Math.min(1,dt*5)}else if(mov<.002&&vm>.18)q.v=0;recuperarRuta32(q,dt,mov,m>.001&&vm>.18)}"
    ]
  ]
};
const prefix={'real.js':"import {crearTerrenoPeaton32} from './peatones32.mjs'\n",'vida.js':"import {colocarPeaton32,avanzarPeaton32,recuperarRuta32} from './peatones32.mjs'\n"};
const out=Object.entries(cambios).map(([f,r])=>{let b=readFileSync(join(src,f));if(blob(b)!==base[f])throw Error('Base distinta '+f);let s=b.toString('utf8');for(const[a,b]of r){if(s.split(a).length!==2)throw Error('Ancla no unívoca '+f);s=s.replace(a,b)}return[f,prefix[f]+s]});
mkdirSync(dst,{recursive:true});for(const[f,s]of out)writeFileSync(join(dst,f),s,{flag:'wx'});writeFileSync(join(dst,'peatones32.mjs'),module,{flag:'wx'});
