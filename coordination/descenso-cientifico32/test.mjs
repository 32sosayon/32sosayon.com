import fs from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';import test from 'node:test';
const w=fs.readFileSync(new URL('./mundos32.mjs',import.meta.url),'utf8'),j=fs.readFileSync(new URL('./juego.js',import.meta.url),'utf8');
const slice=(str,a,b)=>{const x=str.indexOf(a),y=str.indexOf(b,x+1);assert(x>=0&&y>x);return str.slice(x,y)};
const p=slice(w,'export const MUNDOS = {','const h2 = (x, z, s)').replaceAll('export ','');
class Vec3{constructor(x,y,z){this.x=x;this.y=y;this.z=z}}
const ctx=vm.createContext({T:{Vector3:Vec3}});vm.runInContext(p+'\nglobalThis.api={MUNDOS,mundoAterrizable32,direccionValida32}',ctx);
const {MUNDOS,mundoAterrizable32:can,direccionValida32:dir}=ctx.api; const bodies=Object.fromEntries(Object.keys(MUNDOS).map(x=>[x,{}]));
test('los mundos propios existentes se conservan',()=>{for(const n of Object.keys(MUNDOS))assert(can(MUNDOS,bodies,n));});
test('gigantes ni cuerpos sin escena son aterrizables',()=>{for(const n of ['Júpiter','Saturno','Urano','Neptuno','HD 106906 b','Daphnis'])assert(!can(MUNDOS,{...bodies,[n]:{}},n));});
test('prototype y claves especiales se rechazan',()=>{for(const n of ['constructor','__proto__','toString',null,{},1])assert(!can(MUNDOS,bodies,n));});
test('cuerpo no disponible',()=>{assert(!can(MUNDOS,{},'Luna'));assert(!can(MUNDOS,{Luna:null},'Luna'));assert(!can(MUNDOS,null,'Luna'));});
test('dirección opcional o válida conserva punto',()=>{assert(dir(null));assert(dir(undefined));let v=new Vec3(.3,.1,.2);assert(dir(v));assert.deepEqual(v,new Vec3(.3,.1,.2));});
test('direcciones inválidas se rechazan',()=>{for(const v of [new Vec3(0,0,0),new Vec3(NaN,0,1),new Vec3(1e300,0,1),{isVector3:true,x:1,y:0,z:1},[1,0,1]])assert(!dir(v));});
test('entrada directa falla antes de tocar mapa o escena',()=>{const f=slice(j,'function entrarMundo(n, dir)','function cerrarMundo(');const context=vm.createContext({mundos:{puede:()=>false},direccionValida32:dir});vm.runInContext(f,context);assert.equal(vm.runInContext('entrarMundo("constructor",null)',context),false);});
test('irMundo rechaza nombre antes de evaluar J/SUP',()=>{const f=slice(j,'function irMundo(n)','function ponerMotor(');const context=vm.createContext({mundos:{puede:()=>false}});vm.runInContext(f,context);assert.equal(vm.runInContext('irMundo("Neptuno")',context),false);});
test('renderer valida antes de act y etiquetas no venden ficción como ciencia',()=>{assert.match(w,/entrar\(n, dir\) \{ if\(!mundoAterrizable32[\s\S]*?; act = n;/);assert.match(MUNDOS['Titán'].t,/metano y etano, no agua terrestre/);assert.match(MUNDOS['TRAPPIST-1 e'].t,/Escena ficticia.*vida no confirmada/);assert.match(MUNDOS['Próxima b'].t,/Escena ficticia.*vida no confirmadas/);});
