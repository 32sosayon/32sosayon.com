// Cada bloque de 48 filas del atlas corresponde a una propuesta de terreno.
'use strict'
const N=48,K=32,H=N*K
const vertex=`#version 300 es
void main(){
 vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
 gl_Position=vec4(p,0.,1.);
}`
const fragment=`#version 300 es
precision highp float;
uniform float seed,mode;
out vec4 color;
void main(){
 float x=(gl_FragCoord.x-24.)/23.5;
 float z=(mod(gl_FragCoord.y,48.)-24.)/23.5;
 float a=seed+floor(gl_FragCoord.y/48.)*2.4;
 float u=x+.16*sin(a),v=z+.15*cos(1.7*a);
 float r=sqrt(u*u+v*v);
 float curva=u+.25*sin(4.*v+a);
 float ruido=.055*sin(11.*u+a)*cos(8.*v-a)+.028*sin(22.*v+6.*u+a);
 float y;
 if(mode<.5)y=.78-.63*r+.10*sin(4.*u+a)+ruido;
 else if(mode<1.5)y=.13+.65*min(1.,abs(curva)*1.6)+ruido;
 else y=.19+.54*exp(-24.*(r-.66)*(r-.66))+.08*cos(6.*u+a)+ruido;
 float t=floor(clamp(y,0.,1.)*65535.+.5);
 color=vec4(floor(t/256.),mod(t,256.),0.,255.)/255.;
}`
function atlasGL(seed,mode){
 const gl=new OffscreenCanvas(N,H).getContext('webgl2',{antialias:false,depth:false,stencil:false,alpha:true})
 if(!gl||gl.drawingBufferHeight!==H||gl.drawingBufferWidth!==N)throw Error('WebGL2 no disponible')
 try{
  const program=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,source);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Shader')
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Programa')
  gl.useProgram(program)
  gl.uniform1f(gl.getUniformLocation(program,'seed'),seed)
  gl.uniform1f(gl.getUniformLocation(program,'mode'),mode)
  gl.disable(gl.DITHER);gl.viewport(0,0,N,H);gl.drawArrays(gl.TRIANGLES,0,3)
  const pixels=new Uint8Array(N*H*4)
  gl.readPixels(0,0,N,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Lectura')
  const out=new Uint16Array(N*H)
  for(let i=0;i<out.length;i++)out[i]=pixels[i*4]*256+pixels[i*4+1]
  if(out.every(v=>v===out[0]))throw Error('Sin relieve')
  return out
 }finally{gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
function atlasCPU(seed,mode){
 const out=new Uint16Array(N*H)
 const {sin,cos,min,max,hypot,abs,exp,round}=Math
 for(let k=0;k<K;k++){
  const a=seed+k*2.4,dx=.16*sin(a),dz=.15*cos(1.7*a)
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const u=(i-23.5)/23.5+dx,v=(j-23.5)/23.5+dz,r=hypot(u,v)
   const ruido=.055*sin(11*u+a)*cos(8*v-a)+.028*sin(22*v+6*u+a)
   const y=mode===0?.78-.63*r+.10*sin(4*u+a)+ruido:
    mode===1?.13+.65*min(1,abs(u+.25*sin(4*v+a))*1.6)+ruido:
    .19+.54*exp(-24*(r-.66)**2)+.08*cos(6*u+a)+ruido
   out[(k*N+j)*N+i]=round(max(0,min(1,y))*65535)
  }
 }
 return out
}
function elegir(atlas,mode){
 // Estimar terreno transitable por desnivel local. No sustituye un navmesh.
 const ranking=[]
 for(let k=0;k<K;k++){
  const mapa=atlas.subarray(k*N*N,(k+1)*N*N)
  let suaves=0,centro=0
  for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
   const p=j*N+i,y=mapa[p]
   const plano=Math.max(Math.abs(y-mapa[p-1]),Math.abs(y-mapa[p+1]),Math.abs(y-mapa[p-N]),Math.abs(y-mapa[p+N]))<.04*65535
   if(plano&&(mode!==0||y>.22*65535)){
    suaves++
    if(i>=18&&i<30&&j>=18&&j<30)centro++
   }
  }
  ranking.push({k,porcentaje:Math.round(100*suaves/(N-2)**2),valor:suaves+centro*4})
 }
 return ranking.sort((a,b)=>b.valor-a.valor||a.k-b.k).slice(0,3).map(({k,porcentaje})=>({
  numero:k+1,porcentaje,alturas:Array.from({length:N},(_,j)=>Array.from(atlas.subarray((k*N+j)*N,(k*N+j+1)*N),v=>Math.round(v*1500/65535)/100))
 }))
}
self.onmessage=({data})=>{
 const start=performance.now()
 const texto=String(data.idea).slice(0,140).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
 const mode=/concierto|escenario|arena|crater|volcan/.test(texto)?2:/valle|ruta|camino|carrera|rio|canon/.test(texto)?1:0
 let hash=0
 for(const c of texto)hash=(hash*31+c.charCodeAt(0))%65521
 const seed=hash/1024
 let atlas,motor='CPU'
 try{if(!data.cpu){atlas=atlasGL(seed,mode);motor='WebGL2'}}catch{}
 if(!atlas)atlas=atlasCPU(seed,mode)
 const mejores=elegir(atlas,mode)
 self.postMessage({motor,tema:['Isla','Valle','Anfiteatro'][mode],mejores,ms:Math.round(performance.now()-start)})
}
