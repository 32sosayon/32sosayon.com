// FX galaxia candidato 24 pruebas, no WebGL. Reduce 5000 a 1600/400 (reducido), reutiliza Points.
// Rebase sobre último juego.js; importar crearFxGalaxia32; sustituir SOLO revienta/pasoBum antiguos por instancia.
// Llamar bum32.paso(dt,enEsp) en bucle antes de dibuja, no nuevo RAF; texto Activar efecto cósmico.
// Referencias NASA: /universe/black-holes/anatomy/ y /mission/hubble/science/science-behind-the-discoveries/hubble-stellar-explosions/.
// Ficción visual; agujero negro no explota como estrella, no simula energía ni propulsión real.
const MAX_FX_GALAXIA32=1600;
function semillasGalaxia32(){
 const a=new Float32Array(MAX_FX_GALAXIA32*4);
 let s=0x9e3779b9;
 const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 for(let i=0;i<MAX_FX_GALAXIA32;i++){
  const y=2*rnd()-1,p=6.2831853*rnd(),r=Math.sqrt(1-y*y),o=i*4;
  a[o]=Math.cos(p)*r;a[o+1]=y;a[o+2]=Math.sin(p)*r;a[o+3]=rnd();
 }
 return a;
}
function tipoGalaxia32(n){return n==="Supernova"?"supernova":n==="Agujero negro"?"acrecion":"planeta";}
export function pintarGalaxia32(tipo,t,sem,pos,col,reducido=false){
 const cl=x=>Math.max(0,Math.min(1,x)),n=reducido?400:MAX_FX_GALAXIA32,d=tipo==="acrecion"?8:10;
 if(!Number.isFinite(t)||t<0||t>=d)return null;
 const u=cl(t/d),ease=1-(1-u)*(1-u),giro=reducido?0:u*1.6,cs=Math.cos(giro),sn=Math.sin(giro),
  op=cl(t/.8)*cl((1-u)/.28)*(reducido?.45:.80),
  flash=reducido?0:Math.max(0,1-u/.13)*.42;
 for(let i=0;i<n;i++){
  const o=i*4,j=i*3,x=sem[o],y=sem[o+1],z=sem[o+2],w=sem[o+3];
  let a,b,c,r,g,h;
  if(tipo==="acrecion"){
   if(i%5===0){const q=.3+.7*w; a=x*(.13+.20*ease);b=(i%2===0?1:-1)*(.8+4.8*ease)*q;c=z*.18;r=.27;g=.68;h=1;}
   else {const m=1.5+3.7*w*(.8+.2*ease),p=x*cs-z*sn,q=x*sn+z*cs;a=p*m;b=q*m*.18;c=y*.12;r=1;g=.42+.35*w;h=.17;}
  }else{
   const m=(tipo==="supernova"?.25+3.0*ease:.20+1.7*ease)*(.72+.28*w);
   a=x*m;b=y*m;c=z*m;r=1-.45*ease*w;g=.35+.56*ease;h=.15+.80*ease*w;
  }
  pos[j]=a;pos[j+1]=b;pos[j+2]=c;
  col[j]=Math.min(1.3,r+flash);col[j+1]=Math.min(1.3,g+flash*.7);col[j+2]=Math.min(1.3,h+flash*.5);
 }
 return {n,opacidad:op,size:reducido?1.8:2.7};
}
export function crearFxGalaxia32(T,esp,{preferencia}={}){
 let pool=null,evento=null;
 function obtener(){
  if(pool)return pool;
  const p=new Float32Array(MAX_FX_GALAXIA32*3),c=new Float32Array(MAX_FX_GALAXIA32*3),g=new T.BufferGeometry();
  g.setAttribute("position",new T.BufferAttribute(p,3));g.setAttribute("color",new T.BufferAttribute(c,3));
  const m=new T.Points(g,new T.PointsMaterial({vertexColors:true,color:0xffffff,size:2.7,sizeAttenuation:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  m.frustumCulled=false;m.visible=false;esp.S.add(m);return pool={p,c,m,sem:semillasGalaxia32()};
 }
 function cancelar(){
  if(!evento)return false;
  const e=evento;e.obj.m.visible=e.antesM;if(e.obj.lam)e.obj.lam.visible=e.antesL;
  if(pool)pool.m.visible=false;evento=null;return true;
 }
 function paso(dt,enEsp){
  if(!evento)return;
  const e=evento;
  if(!enEsp||esp.est.foco!==e.foco||esp.viajando()){cancelar();return;}
  if(!Number.isFinite(dt)||dt<0)return;
  e.t+=Math.min(.05,dt);
  const a=pintarGalaxia32(e.tipo,e.t,pool.sem,pool.p,pool.c,e.reducido);
  if(!a){cancelar();return;}
  if(e.tipo!=="acrecion"){e.obj.m.visible=false;if(e.obj.lam)e.obj.lam.visible=false;}
  const m=pool.m;m.position.copy(e.obj.g.position);m.scale.copy(e.obj.m.scale);
  m.quaternion.copy(esp.cam.quaternion);m.geometry.setDrawRange(0,a.n);
  m.geometry.attributes.position.needsUpdate=true;m.geometry.attributes.color.needsUpdate=true;
  m.material.opacity=a.opacidad;m.material.size=a.size;m.visible=true;
 }
 function activar(enEsp){
  if(!enEsp||evento||esp.viajando())return null;
  const foco=esp.est.foco,obj=esp.cuerpos[foco];if(!obj?.m||!obj?.g)return null;
  let reducido=false;try{reducido=preferencia?.()===true;}catch{}
  obtener();evento={foco,obj,t:0,tipo:tipoGalaxia32(foco),reducido,antesM:obj.m.visible,antesL:obj.lam?.visible};
  paso(0,true);
  return evento.tipo==="acrecion"?"Acreción y chorros: recreación ficticia; no explota el agujero negro.":evento.tipo==="supernova"?"Supernova: envoltura luminosa recreada; no simulación astronómica.":"Ruptura visual ficticia de "+foco+"; el cuerpo vuelve al terminar.";
 }
 function liberar(){cancelar();if(pool){pool.m.removeFromParent();pool.m.geometry.dispose();pool.m.material.dispose();pool=null;}}
 return {activar,paso,cancelar,liberar,get activo(){return !!evento}};
}
