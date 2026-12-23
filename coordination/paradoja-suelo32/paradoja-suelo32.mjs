/* Visual opcional e independiente: arquitectura suspendida en el sueño ficticio 32.
   No copia imágenes, ni cambia cámara, suelo, colisiones, posición, guardado o mundo ordinario. */
const ROI=Object.freeze([-6.5,0,-22.8,6.5,16,-12]);
const CAP=6000,MAX_ONE=3000,MAX_MAT=8;
const inBox=(x,y,z)=>x>=ROI[0]&&x<=ROI[3]&&y>=ROI[1]&&y<=ROI[4]&&z>=ROI[2]&&z<=ROI[5];
function subset(o){
 const g=o.geometry,p=g?.attributes?.position,I=g?.index?.array;if(!p||!I||I.length%3||p.itemSize!==3)return null;
 const a=p.array,ids=[],v=i=>i*3;let area=0;
 for(let i=0;i<I.length;i+=3){
  const x=v(I[i]),y=v(I[i+1]),z=v(I[i+2]);if(![x,y,z].every(k=>inBox(a[k],a[k+1],a[k+2])))continue;
  const ax=a[y]-a[x],ay=a[y+1]-a[x+1],az=a[y+2]-a[x+2],bx=a[z]-a[x],by=a[z+1]-a[x+1],bz=a[z+2]-a[x+2],ar=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)*.5;
  if(!Number.isFinite(ar)||ar<1e-6)continue;area+=ar;ids.push(I[i],I[i+1],I[i+2]);
 }
 return ids.length?{o,ids,area,triangles:ids.length/3}:null
}
function geometry(T,q){
 const g=new T.BufferGeometry();
 for(const [name,old] of Object.entries(q.o.geometry.attributes)){
  if(!['position','normal','uv','uv1','color'].includes(name)||old.isInterleavedBufferAttribute)continue;
  const n=old.itemSize,A=new old.array.constructor(q.ids.length*n);
  for(let j=0;j<q.ids.length;j++)for(let k=0;k<n;k++)A[j*n+k]=old.array[q.ids[j]*n+k];
  g.setAttribute(name,new T.BufferAttribute(A,n,old.normalized));
 }
 g.computeBoundingBox();g.computeBoundingSphere();return g
}
export function crearParadojaSueno32({T,scene,muros,material,geometrias,ed='32',estado,enabled=false,reducedMotion=false,doble=false}={}){
 if(!enabled||ed!=='32'||estado?.escena?.ancla!=='juego'||!scene?.isScene||!muros?.isGroup||typeof material!=='function'||!(geometrias instanceof Set))return {ok:false,reason:'disabled-or-edition'};
 const identity=new T.Matrix4();muros.updateMatrixWorld(true);if(!muros.matrixWorld.equals(identity))return {ok:false,reason:'source-not-authored-static'};
 const ranked=muros.children.filter(o=>o.isMesh&&o.visible&&o.geometry&&o.matrixAutoUpdate===false&&o.matrixWorld.equals(identity)&&!Array.isArray(o.material)&&!o.material?.isShaderMaterial).map(subset).filter(Boolean).sort((a,b)=>b.area-a.area);
 let one=0,selected=[];for(const q of ranked.slice(0,MAX_MAT)){if(one+q.triangles>MAX_ONE)continue;selected.push(q);one+=q.triangles}
 if(selected.length<4||one<300)return {ok:false,reason:'insufficient-authored-volume'};
 const bounds=new T.Box3(),owned=[],center=new T.Vector3(),shell=[];
 try{
  for(const q of selected){const g=geometry(T,q);owned.push(g);bounds.union(g.boundingBox);const m=material(q.o.material);if(!m||m===q.o.material)throw Error('source-material-shared');shell.push({g,m})}
  const size=bounds.getSize(new T.Vector3());if(Math.min(size.x,size.y,size.z)<3)throw Error('not-a-volume');bounds.getCenter(center);
  const parent=new T.Group();parent.name='sueno32-paradoja-cielo';
  const transforms=[{x:-7,z:-27,rx:Math.PI*.83,ry:.15,rz:Math.PI*.19},...(doble&&one*2<=CAP?[{x:14,z:-32,rx:Math.PI*.76,ry:-.3,rz:-Math.PI*.31}]:[])];
  const worldBounds=[];
  for(const t of transforms){const pivot=new T.Group(),local=new T.Group();local.position.copy(center).multiplyScalar(-1);pivot.add(local);
    for(const q of shell)local.add(new T.Mesh(q.g,q.m));pivot.rotation.set(t.rx,t.ry,t.rz);pivot.position.set(t.x,0,t.z);pivot.updateMatrixWorld(true);
    let w=new T.Box3().setFromObject(pivot);pivot.position.y+=9.5-w.min.y; pivot.updateMatrixWorld(true);w=new T.Box3().setFromObject(pivot);
    if(w.min.y<9.499||w.max.y>38||w.min.z<-65||w.max.z>-8)throw Error('sky-volume-out-of-budget');
    worldBounds.push({min:w.min.toArray(),max:w.max.toArray()});parent.add(pivot)
  }
  owned.forEach(g=>geometrias.add(g));scene.add(parent);
  return {ok:true,parent,static:true,reducedMotion:!!reducedMotion,triangles:one*transforms.length,draws:selected.length*transforms.length,sourceTriangles:ranked.reduce((n,q)=>n+q.triangles,0),blocks:transforms.length,sourceBounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},worldBounds}
 }catch(e){for(const g of owned)g.dispose();return{ok:false,reason:String(e.message||e)}}
}

