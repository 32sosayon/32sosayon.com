// Governor WebGL candidato 21 checks; no FPS medido, no DLSS/Nanite real.
// Bases juego 6acd4a599d417d7c96651cc277a010ac2fb7b342 real d4bdbb39947bd1a89e21044bfcdca41f463281a8.
// Hook: importar governor/escala/decoration/medidor. Reemplazar q heurístico y talla() con esta escala,
// medir tiempo GPU usando EXT_disjoint_timer_query_webgl2 asíncrono, R.info.render.triangles tras render principal,
// marcar solo meshes InstancedMesh de árboles/vegetación; mantener edificios, hitboxes y sectores. Actualizar decoración cada .25s.
// Cap píxeles Auto 2.07MP y Máxima 8.29MP, q 1.. .55. No resolver latencia RAF como si fuera GPU. 
const Q=[1,.9,.8,.7,.6,.55], F=[1,.8,.6,.35];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const p75=a=>{const q=[...a].sort((x,y)=>x-y);return q[Math.floor((q.length-1)*.75)]};
export function gobernador32({objetivo=33.3,ventana=30}={}){
 let nivel=0,qi=0,m=[],g=[],lento=0,rapido=0,enfriar=0,contexto=null;
 const result=(accion='mantener',extra={})=>({accion,q:Q[qi],nivel,...extra});
 function reset(nuevo,full=false){m=[];g=[];lento=rapido=enfriar=0;contexto=nuevo;if(full){nivel=0;qi=0}return result('reiniciar')}
 function paso({ms,gpuMs,triangulos,reducibles,clave='',activo=true,manual=false}={}){
  if(!activo||manual)return reset(clave,manual);
  if(contexto!==clave)return reset(clave);
  if(!Number.isFinite(ms)||ms<4||ms>250)return reset(clave);
  m.push(ms);
  if(Number.isFinite(gpuMs)&&gpuMs>0&&gpuMs<=250)g.push(gpuMs);
  if(m.length<ventana)return result();
  const cuadro=p75(m),gpu=g.length>=Math.max(3,Math.floor(ventana/5))?p75(g):null;
  m=[];g=[];
  lento=cuadro>objetivo*1.12?lento+1:0;
  rapido=cuadro<objetivo*.72&&gpu!==null&&gpu<objetivo*.72?rapido+1:0;
  if(enfriar>0){enfriar--;return result('mantener',{cuadro,gpu})}
  if(lento>=2){
   if(nivel<3&&Number.isFinite(triangulos)&&triangulos>0&&
      Number.isFinite(reducibles)&&reducibles>=Math.max(500,triangulos*.02)){nivel++;lento=rapido=0;enfriar=2;return result('menosDecoracion',{cuadro,gpu})}
   if(qi<Q.length-1&&gpu!==null&&gpu>objetivo*.9){qi++;lento=rapido=0;enfriar=2;return result('menosResolucion',{cuadro,gpu})}
  }
  if(rapido>=6&&(nivel>0||qi>0)){if(nivel>0)nivel--;else qi--;lento=rapido=0;enfriar=3;return result('recuperar',{cuadro,gpu})}
  return result('mantener',{cuadro,gpu});
 }
 return {paso,reset,estado:()=>result()};
}
export function escalaRender32(w,h,dpr,q,real,manual,maxDimension=4096){
 if(![w,h,dpr,q,maxDimension].every(Number.isFinite)||w<=0||h<=0||dpr<=0||maxDimension<=0)return .55;
 const pixels=manual?8294400:2073600;
 return Math.min(Math.min(dpr,real?(manual?2:1.75):1.5)*(manual?1:clamp(q,.55,1)),maxDimension/Math.max(w,h),Math.sqrt(pixels/(w*h)));
}
export function marcaDecoracion32(m){
 if(m?.isInstancedMesh&&Number.isInteger(m.count)&&m.count>=0){
  const geo=m.geometry,n=geo?.index?.count??geo?.attributes?.position?.count??0,range=geo?.drawRange?.count;
  const tris=Math.floor(Math.max(0,Math.min(n,Number.isFinite(range)?range:n))/3);
  m.userData.lodDecoracion32={total:m.count,tris};
 }
 return m;
}
export function decoracion32(celdas,p,nivel=0){
 const i=clamp(Math.floor(Number.isFinite(nivel)?nivel:0),0,F.length-1);let tris=0,base=0,reducibles=0;
 if(!celdas?.values||!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return {tris,base,reducibles};
 for(const c of celdas.values()){
  if(!c?.o||!Number.isFinite(c.x)||!Number.isFinite(c.z))continue;
  const d=Math.max(0,Math.hypot(p.x-c.x,p.z-c.z)-Math.SQRT2*48),a=clamp((d-192)/180,0,1);
  for(const m of c.o.children){
   const k=m.userData?.lodDecoracion32;
   if(!k)continue;
   const count=j=>Math.ceil(k.total*(1-a*(1-F[j])));
   m.count=count(i);
   base+=k.total*k.tris;tris+=m.count*k.tris;
   reducibles+=(m.count-count(Math.min(i+1,F.length-1)))*k.tris;
  }
 }
 return {tris,base,reducibles};
}
export function medidorGpu32(gl){
 const ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
 let q=null,dentro=false,contador=0;
 function reset(){if(!q)return;try{if(dentro)gl.endQuery(ext.TIME_ELAPSED_EXT)}catch{};try{gl.deleteQuery(q)}catch{};q=null;dentro=false}
 return {disponible:!!ext,reset,leer(){
  if(!ext||!q||dentro)return null;
  try{
   if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))return null;
   const ms=gl.getParameter(ext.GPU_DISJOINT_EXT)?null:gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
   reset();return Number.isFinite(ms)&&ms>0?ms:null;
  }catch{reset();return null}
 },comenzar(){
  if(!ext||q||(++contador%3))return false;
  try{q=gl.createQuery();if(!q)return false;gl.beginQuery(ext.TIME_ELAPSED_EXT,q);dentro=true;return true}catch{reset();return false}
 },terminar(){if(!dentro)return;try{gl.endQuery(ext.TIME_ELAPSED_EXT);dentro=false}catch{reset()}}
 };
}
