// Datos y estado de progresión ficticia. Sin escena, ataques, armas, cambios TR ni entidad real.
const F=Object.freeze,cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const perfiles=F({
 '27':F({nombre:'Cadencia Verde',mentor:'La Custodia del Pulso',hitos:F(['27.control','27.ritmo','27.encuentro']),formas:F([F({nombre:'Pulso Verde',vel:1.08,salto:1.1,grav:1,ritmo:1.08,drena:7,duracion:9}),F({nombre:'Faro de Medianoche',vel:1.14,salto:1.16,grav:1,ritmo:1.15,drena:9,duracion:10})]),visual:F({colores:F(['#43ff9b','#e9cd56']),particulas:36,estilo:'estela verde breve, neón nocturno'})}),
 '509':F({nombre:'Eco Carmesí',mentor:'La Guardiana de la Lluvia',hitos:F(['509.control','509.corriente','509.encuentro']),formas:F([F({nombre:'Eco Rojo',vel:1.12,salto:1.08,grav:.93,ritmo:1,drena:10,duracion:8}),F({nombre:'Marea Escarlata',vel:1.22,salto:1.18,grav:.82,ritmo:1,drena:13,duracion:8})]),visual:F({colores:F(['#ff345c','#722132']),particulas:32,estilo:'aura corta roja, reflejo húmedo no cegador'})}),
 '32':F({nombre:'Marea Astral',mentor:'El Cartógrafo del Horizonte',hitos:F(['32.control','32.resonancia','32.encuentro']),formas:F([F({nombre:'Resonancia Costera',vel:1.1,salto:1.15,grav:1,ritmo:1.04,drena:8,duracion:9}),F({nombre:'Órbita de Pulso',vel:1.15,salto:1.25,grav:.9,ritmo:1.06,drena:10,duracion:10})]),visual:F({colores:F(['#49e5d5','#b7a7ff']),particulas:40,estilo:'escala onírica sólo visual; retorno mismo mundo'})})
});
export const perfilesEvolucion32=perfiles;
const normal=F({vel:1,salto:1,grav:1,ritmo:1});
export function crearEvolucion32({artista,storage,validarHito=()=>false,permitir=()=>false}={}){
 const id=String(artista),p=Object.hasOwn(perfiles,id)?perfiles[id]:null;if(!p)throw RangeError('edición desconocida');
 const key='motor32.evolucion.v1.'+id;let log=[],energia=100,activo=false,restante=0,espera=0;
 try{const r=JSON.parse(storage?.getItem(key)||'{}');if(Array.isArray(r.hitos))for(const h of p.hitos){if(!r.hitos.includes(h))break;log.push(h)}if(Number.isFinite(r.energia))energia=cl(r.energia,0,100)}catch{}
 const nivel=()=>log.length===3?2:log.length>=2?1:0;
 const forma=()=>p.formas[nivel()-1]||null;
 const guarda=()=>{try{storage?.setItem(key,JSON.stringify({hitos:log,energia:Math.round(energia*100)/100}))}catch{}};
 const permitido=()=>{try{return permitir()===true}catch{return false}};
 const salir=()=>{if(!activo)return false;activo=false;restante=0;espera=8;guarda();return true};
 return {
  perfil:p,get estado(){return {artista:id,hitos:log.slice(),nivel:nivel(),energia,activo,restante,espera}},bono(){const f=activo?forma():null;return f?{vel:f.vel,salto:f.salto,grav:f.grav,ritmo:f.ritmo}:normal},
  aprender(h,evidencia){if(activo||h!==p.hitos[log.length])return false;try{if(validarHito(h,evidencia)!==true)return false}catch{return false}log.push(h);guarda();return true},
  activar(){const f=forma();if(activo||!f||energia<25||espera>0||!permitido())return false;activo=true;restante=f.duracion;return true},
  desactivar:salir,guardar:guarda,
  paso(dt,{jugando=false,descanso=false}={}){if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);if(activo&&!permitido()){salir();return}if(!jugando)return;
   if(activo){const f=forma();energia=Math.max(0,energia-f.drena*dt);restante=Math.max(0,restante-dt);if(energia<=1e-6||restante<=1e-6)salir()}else{espera=Math.max(0,espera-dt);if(descanso)energia=Math.min(100,energia+6*dt)}
  }
 }
}
