// Candidato de nave visible, 18 pruebas geometría/contrato, no WebGL. 15 tris visibles, 1 material, 1 draw.
// Importar en juego.js; tras crearEspacio: const naveVisual=montarNaveEspacial(T,esp.S,esp.cam).
// En dibuja() tras actualizar aspect/fov de esp.cam y antes de R.setRenderTarget:
// naveVisual.actualizar({visible:e&&modo==='espacio'&&!esp.bajar,id:hangar.nave.id,marcha:esp.est.viaje?Math.sin(Math.PI*Math.min(1,esp.est.viaje.t/7.5)):0});
// Silueta inicial anclada a cámara, falta acabado y pilotaje. No modifica físicas ni rutas.
const PERFIL=Object.freeze({observador:[.62,.83,.22,.16,0x67d8fa],sonda:[.52,1,.31,.24,0xfeb66b],salto:[1,.68,.26,.33,0xcb94ff]});
export function geometriaNave(id='observador'){
  const [w,l,c,h,acento]=PERFIL[id]||PERFIL.observador;
  const p=[],color=[];
  const n=[0,0,-l],a=[-.26*w,-.08,-.11],b=[.26*w,-.08,-.11],r=[0,h,.12],u=[0,-.16,.67*l],e=[0,.04,l*.67];
  const metal=0xaec8df,oscuro=0x416580;
  const tri=(x,y,z,col)=>{p.push(...x,...y,...z);for(let i=0;i<3;i++)color.push(((col>>16)&255)/255,((col>>8)&255)/255,(col&255)/255)};
  tri(n,a,r,metal);tri(n,r,b,metal);tri(n,b,u,oscuro);tri(n,u,a,oscuro);
  tri(r,a,e,acento);tri(r,e,b,acento);tri(a,u,e,oscuro);tri(b,e,u,oscuro);
  for(const s of [-1,1]){const k=[s*.18*w,0,-c],f=[s*w,-.02,.34*l],g=[s*.64*w,-.07,.62*l],j=[s*.20*w,.03,.35*l];tri(k,f,j,metal);tri(f,g,j,acento);tri(j,g,[s*.16*w,-.10,.58*l],oscuro)}
  tri([-.11*w,h*.92,.075],[.11*w,h*.92,.075],[0,h*.55,-.39*l],0x142e4d);
  return {pos:new Float32Array(p),color:new Float32Array(color),tris:p.length/9};
}
export function marcoNave(fov,aspect,marcha=0){
  if(!Number.isFinite(fov)||fov<=3||fov>=150||!Number.isFinite(aspect)||aspect<=0)return null;
  const d=.55,alto=d*Math.tan(fov*Math.PI/360),ancho=alto*aspect;
  const impulso=Number.isFinite(marcha)?Math.max(-1,Math.min(1,marcha)):0;
  return {x:0,y:-.56*alto,z:-d,escala:Math.min(alto*.24,ancho*.28),giro:impulso*.12};
}
export function montarNaveEspacial(T,S,cam){
  if(!cam.parent)S.add(cam);
  const raiz=new T.Group();cam.add(raiz);raiz.visible=false;
  const material=new T.MeshBasicMaterial({vertexColors:true,depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,toneMapped:false});
  const naves=new Map();
  for(const id of Object.keys(PERFIL)){
    const m=geometriaNave(id),g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(m.pos,3));g.setAttribute('color',new T.BufferAttribute(m.color,3));
    const casco=new T.Mesh(g,material);casco.rotation.x=-.42;casco.frustumCulled=false;casco.renderOrder=100;naves.set(id,casco);raiz.add(casco);
  }
  return {
    actualizar({visible,id='observador',marcha=0}={}){
      const f=visible?marcoNave(cam.fov,cam.aspect,marcha):null;
      raiz.visible=!!f;if(!f)return false;
      const actual=naves.get(id)||naves.get('observador');
      for(const n of naves.values())n.visible=n===actual;
      raiz.position.set(f.x,f.y,f.z);raiz.scale.setScalar(f.escala);raiz.rotation.z=f.giro;
      return true;
    },
    liberar(){raiz.removeFromParent();for(const n of naves.values())n.geometry.dispose();material.dispose()}
  };
}
