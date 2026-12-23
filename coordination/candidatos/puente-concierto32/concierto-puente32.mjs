// Contrato de colaboración: no contiene escena, música, timer ni montaje de concierto.
export function crearPuenteConcierto32({puedeEmpezar=()=>true}={}){
 let p=null,inicio=null,fin=null,aborto=null,cancelado=false;
 const ok=(mensaje,extra={})=>({ok:true,mensaje,...extra}),no=(mensaje,extra={})=>({ok:false,mensaje,...extra});
 const listo=()=>{try{return !!p&&(typeof p.listo==='function'?p.listo()===true:p.listo===true)}catch{return false}};
 const activo=()=>{try{return p?.activo===true}catch{return false}};
 const contrato=x=>!!x&&['proximo','pistas','empezar','terminar'].every(k=>typeof x[k]==='function')&&('listo'in x)&&('activo'in x)&&Array.isArray(x.programa);
 const mensaje=(r,d)=>typeof r?.mensaje==='string'&&r.mensaje.trim()?r.mensaje.slice(0,240):d;
 return {
  get listo(){return listo()},get activo(){return activo()},get ocupado(){return !!(inicio||fin)},
  registrar(x){if(inicio||fin||activo()||!contrato(x))return false;p=x;return true},
  retirar(){if(inicio||fin||activo())return false;p=null;return true},
  proximo(){if(!listo())return null;try{const t=p.proximo();return Number.isFinite(t)&&t>=0?t:null}catch{return null}},
  get programa(){if(!listo()&&!activo())return [];try{return p.programa.filter(a=>Array.isArray(a)&&typeof a[0]==='string'&&a[0].trim()).slice(0,32).map(a=>[a[0].slice(0,100),typeof a[1]==='string'?a[1].slice(0,40):Number.isFinite(a[1])?a[1]:null])}catch{return []}},
  pistas(){try{return (listo()||activo())&&p.pistas()===true}catch{return false}},
  empezar({origen='telefono'}={}){
   if(inicio||fin)return Promise.resolve(no('Concierto ocupado. Espera a que termine la transición.'));
   if(activo())return Promise.resolve(ok('El concierto ya está activo.',{ya:true}));
   if(!listo())return Promise.resolve(no('El concierto todavía no está disponible.'));
   try{if(puedeEmpezar()!==true)return Promise.resolve(no('Vuelve a un lugar disponible del juego antes de empezar.'))}catch{return Promise.resolve(no('No pude comprobar que sea posible comenzar.'))}
   cancelado=false;aborto=new AbortController();const proveedor=p;
   const tarea=Promise.resolve().then(()=>cancelado?false:proveedor.empezar({origen,signal:aborto.signal})).then(r=>cancelado?no('Inicio cancelado.',{cancelado:true}):r===false||r?.ok===false||!activo()?no(mensaje(r,'El concierto no llegó a activarse.')):ok(mensaje(r,'Concierto activo.'))).catch(()=>no(cancelado?'Inicio cancelado.':'No se pudo iniciar el concierto.'));
   inicio=tarea;tarea.finally(()=>{if(inicio===tarea)inicio=null});return tarea
  },
  terminar(){
   if(fin)return fin;if(!p)return Promise.resolve(no('El concierto todavía no está disponible.'));
   const anterior=inicio;if(anterior){cancelado=true;aborto?.abort()}
   const tarea=(async()=>{if(anterior)await anterior;if(!activo())return ok('No hay concierto activo.',{ya:true});try{const r=await p.terminar();return activo()?no(mensaje(r,'El concierto sigue activo; no se pudo cerrar.')):ok(mensaje(r,'Concierto terminado.'))}catch{return activo()?no('El concierto sigue activo; no se pudo cerrar.'):ok('Concierto terminado.')}})();
   fin=tarea;tarea.finally(()=>{if(fin===tarea)fin=null});return tarea
  }
 }
}
