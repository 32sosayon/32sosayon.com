import * as T from 'three';
import {generateHypercube,rotateNDInPlace,projectNDTo3D} from './ai-studio-portal.ts';
const colors={Costa:[0x3f6260,0x658f91,0x428e8c],Altiplano:[0x9a7156,0xbc9c82,0x773d45],Bosque:[0x405d47,0x698980,0x477d60],Salina:[0x84796a,0xa8aca1,0x648180],Cristal:[0x465d7b,0x7794bb,0x81edff],Turbera:[0x314f36,0x576c4e,0x84bf82],Ceniza:[0x5a373a,0x846065,0xe59a73],Aurora:[0x4a3e68,0x786d95,0xf5b6f2]};
export const pos=[[0,13],[-13,1],[13,-10],[0,-3],[-17,-13]];
export const sceneView=(host,map,failed)=>{
  let active, renderer, camera, scene,lamp, ambient, root, pawn, marker, accent, key, mode=map?'map':'3d',target=[0,17],current=target.slice(), lastState, first=true;
  const geom=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,0), cone=new T.ConeGeometry(1,1,6);
  const two=document.createElement('canvas'), xy=two.getContext('2d');
  let lux, dot, frame, topology, portalAnimating=false;
  const still=matchMedia("(prefers-reduced-motion:reduce)");
  try{
    if(!map)setup();
  }catch{mode='map'}
  function setup(){
    if(renderer)return;
    renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();switchMode('map');failed()});
    scene=new T.Scene();scene.background=new T.Color(0x252c45);scene.fog=new T.Fog(0x252c45,70,180);
    camera=new T.OrthographicCamera(-25,25,20,-20,.12,270);camera.position.set(38,45,56);camera.lookAt(0,0,0);
    ambient=new T.HemisphereLight(0xf3d8b7,0x4b5e72,1.65);scene.add(ambient);
    lamp=new T.DirectionalLight(0xffc08b,2.8);lamp.position.set(-15,26,-14);scene.add(lamp);
    accent=new T.DirectionalLight(0x7dc2bc,1.25);accent.position.set(31,8,13);scene.add(accent);
    dot=new T.MeshBasicMaterial({color:0xfee098});
    lux=new T.MeshStandardMaterial({color:0xeca36b,emissive:0xc2863e,emissiveIntensity:.6,roughness:.67});
  }
  function mount(){host.replaceChildren(mode==='3d'?renderer.domElement:two);resize()}
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    if(mode==='3d'){
      renderer.setSize(w,h,false);
      const basis=w<h*1.24?25:22, aspect=w/h;
      camera.top=basis/Math.min(1,aspect);camera.bottom=-camera.top;camera.right=camera.top*aspect;camera.left=-camera.right;camera.updateProjectionMatrix();
    } else {const ratio=Math.min(devicePixelRatio,2);two.width=w*ratio;two.height=h*ratio}
    if(active)draw();
  }
  new ResizeObserver(resize).observe(host);
  function switchMode(m){
    if(m==='3d')try{setup();if(renderer.getContext().isContextLost())m='map'}catch{m='map'}
    mode=m;mount();if(lastState)show(lastState,true);return mode;
  }
  function mat(color,params={}){return new T.MeshStandardMaterial({color,roughness:.84,...params})}
  function batch(geo,m,items){
    if(!items.length)return;
    const group=new T.InstancedMesh(geo,m,items.length),a=new T.Object3D();
    items.forEach(([x,y,z,w,h,d,rot],i)=>{a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(0,rot||0,0);a.updateMatrix();group.setMatrixAt(i,a.matrix)});
    root.add(group)
  }
  function fresh(s){
    if(frame){frame.geometry.dispose();frame.material.dispose();frame=null;}
    if(root){scene.remove(root);const materials=new Set();root.traverse(o=>{if(o.material&&o.material!==dot&&o.material!==lux&&o!==frame)materials.add(o.material);if(o.isInstancedMesh)o.dispose()});for(const m of materials)m.dispose()}
    root=new T.Group();scene.add(root);
    const c=colors[s.climate]||colors.Costa;
    const dark=mat(0x191e26),stone=mat(0x668786),soil=mat(c[0]),rock=mat(c[1]),leaves=mat(c[2]),
      stucco=mat(s.vault?0x394c61:0xb5a392),roofs=mat(0x283543),wood=mat(0x544d53),amber=mat(0xe4a264);
    const dist=s.scenery;
    const lane=[], structures=[], tops=[], glow=[], cliffs=[], pines=[], posts=[], frames=[], pale=[];
    if(s.vault){
      batch(geom,soil,[[0,-1,0,38,2,42]]);batch(geom,dark,[[16,3,0,2,6,39],[-16,3,0,2,6,39],[0,3,-18,32,6,2]]);
      for(let i=-4;i<=4;i++){structures.push([i*3,.6,-8,2.2,1.2,3]);glow.push([i*3,1.95,-8,.2,1,.2]);frames.push([i*3,.25,5,1.5,.4,1.5])}
      pale.push([0,.27,0,5,.54,5]);for(let k=0;k<10;k++)lane.push([0,.02,-16+k*3,8,.15,2.84]);
      topology=generateHypercube(s.portalDim);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(topology.edges.length*6),3));
      frame=new T.LineSegments(g,new T.LineBasicMaterial({color:s.portalDim===4?0x74ffee:s.portalDim===5?0xff8bbb:0xbfa5ff}));
      frame.position.set(0,3.25,0);frame.frustumCulled=false;root.add(frame);
      projectPortal(1300);
      if(!still.matches&&!portalAnimating){portalAnimating=true;requestAnimationFrame(portalFrame);}
    }else{
      const crystal=s.climate==='Cristal', wet=s.climate==='Turbera', cinder=s.climate==='Ceniza', aurora=s.climate==='Aurora';
      if(crystal) {
        // Three separated shelves connected by amber bridges.
        batch(geom,soil,[[0,-1.7,0,17,3.4,57],[-19.75,-2.2,-1,16.5,4.4,54],[19.75,-1.3,1,16.5,2.6,54]]);
        batch(geom,rock,[[0,-4,0,15,1.4,53],[-19.75,-5.1,-1,14,1.5,49],[19.75,-3.2,1,14,1.3,50]]);
        pale.push([-10,0,-4,4,.3,6],[10,0,-4,4,.3,6]);
      } else if(wet) {
        batch(geom,soil,[[0,-1.17,0,57,2.34,58]]);
        batch(geom,rock,[[-27,.09,1,4,.06,44],[27,.09,-1,4,.06,44],[0,.08,-26,45,.06,4]]);
      } else if(cinder) {
        batch(geom,soil,[[0,-1.9,-2,56,3.8,53]]);
        batch(geom,rock,[[0,-3.8,0,58,2.0,59],[0,-5.1,0,62,1.3,61]]);
        for(let i=-8;i<=8;i++)glow.push([i*3.3,-.28,26+Math.sin(i)*1.1,3.7,.12,.78]);
      } else if(aurora) {
        batch(geom,soil,[[0,-1.6,0,56,3.2,57]]);batch(ball,rock,[[0,-4,0,30,4,30],[-26,-6,-13,4,2,4],[29,-3,13,5,2,4]]);
      } else {
        batch(geom,soil,[[0,-1.7,0,57,3.4,58]]);
        batch(geom,rock,[[0,-4.2,0,58,2.0,59],[0,-5.2,0,61,1.3,61]]);
      }
      if(s.realm!=='0'){
        for(let i=0;i<12;i++){
          const d=dist[i],x=d%42-21,z=(d>>>9)%47-23;
          if(s.climate==='Cristal')pines.push([Math.sign(x||1)*24,2.8,z,1.1,6+(d%7)*.58,1.1,(d%10)*.65]);
          if(s.climate==='Turbera')lane.push([Math.sign(x||1)*22,.12,z,8,.1,4]);
          if(s.climate==='Ceniza')glow.push([x,.12,Math.sign(z||1)*26,3.2,.07,.35]);
          if(s.climate==='Aurora')pale.push([Math.sign(x||1)*25,3.4+(d%4)*1.25,z,2.7,.24,4,(d%7)*.43]);
        }
      }
      lane.push([0,.04,0,7,.08,55],[0,.075,-4,51,.07,5.7],[-16,.04,5,4.2,.08,35],[13,.04,-7,4.2,.08,29]);
      for(let i=-6;i<=6;i++)pale.push([0,.11,i*3.6,.15,.04,1.65]);
      for(let j=0;j<17;j++){
        const side=j%2?-1:1;let x=side*(7+(dist[j]%16));const z=-20+Math.floor(j/2)*5.6+(side>0?1:-.7);
        if(crystal&&Math.abs(x)<15)x=side*15;
        if(Math.abs(z+4)<4||pos.some(p=>Math.hypot(x-p[0],z-p[1])<4.5))continue;
        const h=1.5+(dist[j+12]%17)*.19,w=3.5+(dist[j+7]%8)*.27;
        structures.push([x,h/2,z,w,h,3.6]);tops.push([x,h+.30,z,w+.5,.6,4.1]);
        for(let q=-1;q<=1;q++)glow.push([x+q*.94,h*.50,z+1.82,.43,.40,.05]);
        frames.push([x,h*.43,z-1.82,1.2,1.07,.06]);
      }
      for(const [i,[x,z]] of pos.entries()){
        if(i!==3){structures.push([x,1.1,z-1.3,5.0,2.2,3]);tops.push([x,2.35,z-1.3,5.4,.3,3.34]);glow.push([x,1.6,z+.22,2.6,.32,.04]);}
        posts.push([x,.8,z+1.2,.16,1.66,.16]);glow.push([x,1.68,z+1.2,.34,.30,.34]);pale.push([x,.07,z+1,2.2,.12,2.2]);
      }
      structures.push([4,1.3,16,2.85,1.9,7]);pale.push([4,2.28,16,2.83,.26,6.82]);frames.push([4,1.60,19.53,2.40,.64,.05]);
      for(const sx of [-1,1])for(const zz of [13.9,17.8])cliffs.push([4+sx*1.43,.49,zz,.48,.51,.51]);
      for(let i=-2;i<=2;i++)for(const sx of [-1,1])glow.push([4+sx*1.44,1.63,16+i*.99,.04,.43,.65]);
      for(let i=0;i<68;i++){
        const n=dist[i];let x=(n%58)-29,z=((n>>>7)%57)-28;
        if(Math.abs(x)<22&&Math.abs(z)<17||Math.abs(x)<4||pos.some(p=>Math.hypot(x-p[0],z-p[1])<3))continue;
        if(i%3===0)cliffs.push([x,.4,z,1.1,.8,.95,(n%20)*.4]);
        else{const tall=2+(n%15)*.16;posts.push([x,.95,z,.20,1.9,.20]);pines.push([x,1.55+tall*.6,z,tall*.38,tall,tall*.38,(n%9)*.6])}
      }
      for(let i=-7;i<=7;i++){
        let h=2+dist[(i+7)*3]%5;
        cliffs.push([i*4,.3,-26,2.2,h,1.80,i]);
      }
    }
    batch(geom,stone,lane);batch(geom,stucco,structures);batch(geom,roofs,tops);batch(geom,lux,glow);
    batch(ball,wood,cliffs);batch(cone,leaves,pines);batch(geom,wood,posts);batch(geom,dark,frames);batch(geom,amber,pale);
    pawn=new T.Mesh(ball,dot);pawn.scale.set(.69,.85,.64);root.add(pawn);
  }
  function projectPortal(t) {
    if(!frame||!topology)return;
    const vertices=topology.vertices.map(v=>{
      const p=v.slice();
      rotateNDInPlace(p,0,3,t*.00045);
      rotateNDInPlace(p,1,p.length-1,t*.00031+.35);
      return projectNDTo3D(p,4.8);
    });
    const b=frame.geometry.getAttribute('position');
    topology.edges.forEach(([i,j],k)=>{ const v=vertices[i],w=vertices[j];
      b.setXYZ(2*k,v[0]*1.55,v[1]*1.55,v[2]*1.55);
      b.setXYZ(2*k+1,w[0]*1.55,w[1]*1.55,w[2]*1.55);
    });
    b.needsUpdate=true;
  }
  function portalFrame(t){if(!lastState?.vault||mode!=='3d'||still.matches||document.hidden||!frame){portalAnimating=false;return;}
    projectPortal(t);draw();requestAnimationFrame(portalFrame);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lastState?.vault&&mode==='3d'&&!still.matches&&!portalAnimating){portalAnimating=true;requestAnimationFrame(portalFrame);}});
  function tint(s){
    if(!scene)return;
    const night=s.vault||s.phase==='Noche';
    scene.background.setHex(s.vault?0x111928:night?0x152236:s.phase==='Día'?0x758c97:0x5c5d76);
    scene.fog.color.copy(scene.background);ambient.intensity=night?1.02:1.65;lamp.intensity=night?.70:2.75;
    lamp.color.setHex(night?0x879edb:0xffc48c);lux.emissiveIntensity=night?1.25:.61;
  }
  function draw(){
    if(!lastState)return;
    if(mode==='3d'){if(!root)return;pawn.position.set(current[0],.95,current[1]);renderer.render(scene,camera)}else{
      const w=two.width,h=two.height,c=xy;if(!c)return;
      const scale=Math.min(w/62,h/52), b=lastState.vault;
      c.setTransform(1,0,0,1,0,0);c.fillStyle=b?'#101924':'#273844';c.fillRect(0,0,w,h);
      c.setTransform(scale,0,0,scale,w/2,h/2);c.fillStyle=b?'#203044':'#'+(colors[lastState.climate]?.[0]||0x465e59).toString(16).padStart(6,'0');c.fillRect(-28,-23,56,46);
      c.fillStyle='#8a9991';c.fillRect(-2.7,-22,5.4,44);c.fillRect(-25,-5,50,3.4);
      c.font='1.4px sans-serif';c.textAlign='center';c.textBaseline='middle';
      for(const [i,[x,z]] of (b?[[0,-8]]:pos).entries()){c.fillStyle='#172830';c.fillRect(x-4,z-1.5,8,3);c.fillStyle='#e9d5a3';c.fillText(b?'Señal':['Terminal','Taller','Archivo','Plaza','Depósito'][i],x,z)}
      c.fillStyle='#ffde98';c.beginPath();c.arc(current[0],current[1],.85,0,Math.PI*2);c.fill();
    }
  }
  function animate(){
    const dx=target[0]-current[0],dz=target[1]-current[1];
    if(Math.abs(dx)+Math.abs(dz)>.03&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      current[0]+=dx*.134;current[1]+=dz*.134;draw();requestAnimationFrame(animate);
    }else{current=target.slice();draw();active=false}
  }
  function show(s,force=false){
    lastState=s;const k=s.realm+'@'+s.sector+(s.vault?'vault':'village');
    if(force||k!==key){if(mode==='3d')fresh(s);current=target=s.vault?[0,8]:[0,17];key=k}
    tint(s);draw();
  }
  function walk(to){target=to.slice();if(!active){active=true;requestAnimationFrame(animate)}}
  mount();return {show,walk,switchMode,mode:()=>mode};
};
