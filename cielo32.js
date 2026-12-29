// Un búfer de vértices estático por sesión. Los uniformes mueven la cámara.
window.crearCielo32 = function (base,disk,stars) {
 const vista=document.createElement('canvas')
 const gl=vista.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false,powerPreference:'low-power'})
 if(!gl)return null
 const fondoVS=`#version 300 es
 void main(){
    vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(p*2.-1.,0.,1.);
 }`
 const fondoFS=`#version 300 es
 precision highp float;
 uniform vec4 marco;
 uniform vec3 giro;
 out vec4 color;
 void main(){
    vec2 p=(gl_FragCoord.xy-marco.xy)/marco.z;
    vec2 uv=mat2(.91309,-.40776,.40776,.91309)*p;
    vec2 a=vec2(uv.x,uv.y/giro.y);
    a/=max(.42,1.+.28*a.y);
    float r=length(a);
    float phi=atan(a.y,a.x+.000001)+giro.x+r*5.3;
    float dust=.5+.5*cos(4.*phi+sin(11.*r+phi)*.56);
    float glow=exp(-2.65*dot(p,p));
    vec3 sky=vec3(.017,.019,.055)+vec3(.094,.036,.174)*glow;
    vec3 gas=mix(vec3(.43,.16,.52),vec3(.085,.39,.63),smoothstep(.12,.85,r));
    sky+=gas*exp(-2.8*r*r)*(.16+.64*dust*dust);
    sky+=vec3(1.,.31,.075)*exp(-8.*r)+vec3(.94,.80,.48)*exp(-29.*r);
    float ring=abs(length(vec2(uv.x,uv.y/giro.y))-.19);
    sky+=vec3(.94,.76,.56)*(1.-smoothstep(.001,.001+1.5/marco.z,ring))*.63;
    color=vec4(sky,1.);
 }`
 const puntosVS=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 pos;
 layout(location=1) in vec4 tinta;
 uniform vec4 marco;
 uniform vec3 giro;
 uniform vec2 pantalla;
 out vec3 luz;
 void main(){
   vec2 xy;
   float f=1.;
   if(pos.z<-2.){
     xy=pos.xy*pantalla;
   }else{
     float c=cos(giro.x),s=sin(giro.x);
     vec2 u=mat2(c,s,-s,c)*pos.xy;
     f=1./(1.+.28*u.y);
     vec2 a=vec2(u.x,-u.y*giro.y-pos.z);
     xy=marco.xy+mat2(.91309,.40776,-.40776,.91309)*a*f*marco.z;
   }
   gl_Position=vec4(2.*xy/pantalla-1.,0.,1.);
   gl_PointSize=max(1.3,pos.w*f*marco.w*2.);
   luz=tinta.rgb*tinta.a*(.88+.12*sin(giro.z+float(gl_VertexID)));
 }`
 const puntosFS=`#version 300 es
 precision mediump float;
 in vec3 luz;
 out vec4 color;
 void main(){
   vec2 a=gl_PointCoord*2.-1.;
   float f=max(0.,1.-dot(a,a));
   color=vec4(luz*f*f,1.);
 }`
 function link(vs,fs){
   const p=gl.createProgram()
   for(const [tipo,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const s=gl.createShader(tipo)
     gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);gl.deleteShader(s)
   }
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Cielo32 sin programa WebGL2')
   return {p,marco:gl.getUniformLocation(p,'marco'),giro:gl.getUniformLocation(p,'giro'),pantalla:gl.getUniformLocation(p,'pantalla')}
 }
 const fondo=link(fondoVS,fondoFS),puntos=link(puntosVS,puntosFS)
 const programas=[fondo,puntos]
 const colores=[[1,.69,.41],[.74,.51,1],[.4,.88,1],[.63,.63,1],[1,1,1],[1,.94,.91]]
 const n=disk.length+stars.length,data=new Float32Array(n*8)
 let offset=0
 for(const [x,y,z,size,a,i] of disk){
   data.set([x,y,z,size,...colores[i],Math.min(1.4,a*2.3)],offset);offset+=8
 }
 for(const [x,y,size] of stars){
   data.set([x,1-y,-3,size,.85,.82,1,.62],offset);offset+=8
 }
 const buf=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 for(let i=0;i<2;i++){
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,16*i)
   gl.enableVertexAttribArray(i)
 }
 gl.blendFunc(gl.ONE,gl.ONE)
 vista.id='cieloGPU32';vista.setAttribute('aria-hidden','true')
 let perdido=false
 vista.addEventListener('webglcontextlost',()=>{
   perdido=true;vista.remove();base.hidden=false
   document.dispatchEvent(new Event('cielo32-fallback'))
 })
 base.after(vista);base.hidden=true
 return function dibujar(w,h,dpr,angle,mx,my){
   if(perdido||gl.isContextLost())return false
   const m=w<721,ratio=Math.min(dpr,Math.sqrt(1350000/(w*h)))
   const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio))
   if(vista.width!==W||vista.height!==H){vista.width=W;vista.height=H;gl.viewport(0,0,W,H)}
   const R=(m?w*.54:Math.min(w*.34,h*.53))*ratio
   const cx=W*(m?.60:.726)+mx*R*.035,cy=H*(m?.764:.589)-my*R*.035
   for(const p of programas){
     gl.useProgram(p.p);gl.uniform4f(p.marco,cx,cy,R,ratio)
     gl.uniform3f(p.giro,angle,.53+my*.04,angle*42.)
     if(p===fondo){
       gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3)
     }else{
       gl.enable(gl.BLEND);gl.uniform2f(p.pantalla,W,H);gl.drawArrays(gl.POINTS,0,n)
     }
   }
   return true
 }
}
