(()=>{
 const canvas=document.querySelector('#cosmos32'),ctx=canvas?.getContext('2d')
 const overlay=document.querySelector('#overlay'),motion=document.querySelector('#motion32')
 document.querySelector('[data-chat32]')?.addEventListener('click',()=>document.dispatchEvent(new Event('ia32-open')))
 const destino=document.getElementById('destino32'),entrar=document.getElementById('entrar32')
 if(destino&&entrar){
   const enlazar=()=>{entrar.href='./juego/?inicio32='+encodeURIComponent(destino.value)}
   destino.addEventListener('change',enlazar)
   addEventListener('pageshow',enlazar);enlazar()
 }
 if(!ctx)return
 // Perfil de luminosidad calculado en Colab, Tesla T4. No requiere inferencia en el teléfono.
 const lum=[255,239,219,203,189,179,169,161,154,148,142,138,135,135,134,130,118,101,84,72,64,60,56,52,48,45,42,39,37,34,32,30]
 let seed=3207,raf=0,last=0,angle=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 // Dos planos de estrellas y una espiral de cuatro brazos, con proyección en perspectiva.
 const disk=Array.from({length:5400},(_,i)=>{
  const r=.015+random()**1.3,theta=i%4*Math.PI/2+r*5.3+(random()-.5)*(.37+random()**3*3)
  return [r*Math.cos(theta),r*Math.sin(theta),(random()+random()-1)*(.03+.08*(1-r)),random()**5*2+.45,lum[Math.min(31,Math.floor(r*32))]/255,i%6]
 })
 const stars=Array.from({length:680},()=>[random(),random(),random()**4*1.6+.4])
 let gpu=null,mx=0,my=0,tx=0,ty=0
 try{gpu=window.crearCielo32?.(canvas,disk,stars)}catch{canvas.hidden=false}
 overlay.addEventListener('pointermove',e=>{
   if(paused||!gpu||e.pointerType==='touch')return
   tx=2*e.clientX/innerWidth-1;ty=2*e.clientY/innerHeight-1
 },{passive:true})
 overlay.addEventListener('pointerleave',()=>{tx=ty=0})
 function paint(){
  const w=innerWidth,h=innerHeight,m=w<721,dpr=Math.min(devicePixelRatio||1,1.5,1800/Math.max(w,h))
  if(w<=0||h<=0)return
  if(gpu&&gpu(w,h,dpr,angle,mx,my))return
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
  ctx.fillStyle='#e6ddff99'
  for(const [x,y,s] of stars)ctx.fillRect(x*w,y*h,s,s)
  const R=m?w*.54:Math.min(w*.34,h*.53)
  ctx.save();ctx.translate(w*(m?.60:.726),h*(m?.236:.411));ctx.rotate(-.42)
  ctx.globalCompositeOperation='lighter'
  function glow(x,y,r,color){
   const g=ctx.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  glow(0,0,R*.86,'#552480');glow(-R*.4,0,R*.42,'#144278')
  const cs=Math.cos(angle),sn=Math.sin(angle),palette=['#ffb580','#b991ff','#79eaff','#aaaaff','#ffffff','#ffeeeb']
  for(const [x,y,z,size,alpha,i] of disk){
   const depth=y*cs+x*sn,f=1/(1+.28*depth)
   ctx.globalAlpha=Math.min(1,alpha*1.65);ctx.fillStyle=palette[i]
   ctx.fillRect((x*cs-y*sn)*R*f,(depth*.53+z)*R*f,size*f,size*f)
  }
  ctx.globalAlpha=1;glow(0,0,R*.24,'#f27a45');glow(0,0,R*.105,'#fff1b0')
  ctx.scale(1,.53);ctx.strokeStyle='#ffe9bf';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(0,0,.19*R,0,2*Math.PI);ctx.stroke()
  ctx.restore()
 }
 function frame(now){
  if(now-last>=(gpu?40:65)){
   mx+=(tx-mx)*.16;my+=(ty-my)*.16
   angle+=Math.min(now-last,100)*.000025;last=now;paint()
  }
  raf=requestAnimationFrame(frame)
 }
 function sync(){
  cancelAnimationFrame(raf);motion.textContent=paused?'Animar cielo':'Pausar cielo'
  if(document.hidden||overlay.classList.contains('hidden')||document.querySelector('dialog[open]'))return
  paint();if(!paused)raf=requestAnimationFrame(frame)
 }
 document.addEventListener('cielo32-fallback',()=>{gpu=null;sync()})
 motion.onclick=()=>{paused=!paused;sync()}
 addEventListener('resize',sync);document.addEventListener('visibilitychange',sync)
 new MutationObserver(sync).observe(overlay,{attributes:true,attributeFilter:['class']})
 document.addEventListener('sala32-change',sync);sync()
})()
