const CLIP32_MAX_BYTES=30*1024*1024, CLIP32_MAX_SEG=30,CLIP32_MAX_LADO=1920,CLIP32_MAX_PIX=1920*1080;
export function validarClip32(file,autorizado){
 return autorizado===true&&file&&["video/mp4","video/webm","video/ogg"].includes(file.type)&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=CLIP32_MAX_BYTES;
}
export function medidasClip32(w,h,d){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>CLIP32_MAX_LADO||h>CLIP32_MAX_LADO||w*h>CLIP32_MAX_PIX||!Number.isFinite(d)||d<=0||d>CLIP32_MAX_SEG)return null;
 const k=Math.min(1,512/Math.max(w,h));
 return {w:Math.max(1,Math.round(w*k)),h:Math.max(1,Math.round(h*k)),duracion:d};
}
export function recetaFotograma32(im,segundo){
 const {width:w,height:h,data:a}=im||{};
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>512||h>512||!a||a.length!==w*h*4||!Number.isFinite(segundo)||segundo<0||segundo>CLIP32_MAX_SEG)return null;
 const paso=Math.max(1,Math.ceil(Math.sqrt(w*h/4096))),sum=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
 for(let y=0;y<h;y+=paso)for(let x=0;x<w;x+=paso){
  const k=(y*w+x)*4,b=Math.min(2,Math.floor(y/h*3)),s=sum[b];
  for(let j=0;j<3;j++){const v=a[k+j];if(!Number.isFinite(v)||v<0||v>255)return null;s[j]+=v;}s[3]++;
 }
 const global=[0,0,0,0];for(const s of sum)for(let j=0;j<4;j++)global[j]+=s[j];
 const rgb=s=>s.slice(0,3).map(v=>Math.round(v/s[3]));
 const paleta=sum.map(s=>{const v=rgb(s[3]?s:global);return "#"+v.map(q=>q.toString(16).padStart(2,"0")).join("")});
 const [r,g,b]=rgb(global),luz=Math.round(.2126*r+.7152*g+.0722*b);
 return {schema:"pulso.clip-escena.v1",modo:"diorama-local-2d",ancho:w,alto:h,segundo:Math.round(segundo*1000)/1000,paleta,luz,geometria:"fondo plano y suelo inventado; no reconstrucción ni IA"};
}
export function montarClip32(host,{onScene}={}){
 const doc=host?.ownerDocument;if(!doc?.createElement||!host?.appendChild)return null;
 const win=doc.defaultView; if(!win?.URL?.createObjectURL)return null;
 const n=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
 const caja=n("section"),check=n("input"),label=n("label"),archivo=n("input"),zona=n("div"),leyenda=n("label"),tiempo=n("input"),capturar=n("button","Elegir fotograma"),entrar=n("button","Abrir diorama local"),borrar=n("button","Quitar clip"),estado=n("p"),canvas=n("canvas"),salida=n("pre");
 check.type="checkbox";label.appendChild(check);label.appendChild(n("span","Tengo autorización para usar este clip; no se sube a internet."));
 archivo.type="file";archivo.accept="video/mp4,video/webm,video/ogg";archivo.disabled=true;tiempo.type="range";tiempo.min="0";tiempo.max="0";tiempo.step=".01";tiempo.disabled=true;leyenda.textContent="Tiempo del fotograma";leyenda.appendChild(tiempo);
 for(const b of [capturar,entrar,borrar])b.type="button";capturar.disabled=entrar.disabled=true;
 estado.setAttribute("role","status");canvas.style.maxWidth="100%";
 for(const el of [n("h3","Clip a escena local"),n("p","Hasta 30 MiB/30 segundos, 1080p máximo. Crea una escena plana inspirada en el fotograma; no genera un mundo 3D."),label,archivo,zona,leyenda,capturar,canvas,entrar,borrar,estado,salida])caja.appendChild(el);
 host.appendChild(caja);let video=null,url=null,medidas=null,receta=null,cerrado=false,cerrarEscena=null;
 function cerrarVista(){const f=cerrarEscena;cerrarEscena=null;if(typeof f==='function')try{f()}catch{}}
 function limpiar(){cerrarVista();const v=video;video=null;medidas=receta=null;capturar.disabled=entrar.disabled=tiempo.disabled=true;salida.textContent="";canvas.width=canvas.height=1;
  if(v){v.onloadedmetadata=v.onloadeddata=v.onseeked=v.onerror=null;try{v.pause();v.removeAttribute("src");v.load();}catch{}v.remove();}
  if(url){win.URL.revokeObjectURL(url);url=null;}archivo.value="";
 }
 function cargar(file){
  limpiar();if(cerrado||!validarClip32(file,check.checked)){estado.textContent="Clip no autorizado o incompatible.";return false;}
  const v=n("video");video=v;v.muted=true;v.playsInline=true;v.preload="metadata";v.controls=true;v.style.maxWidth="100%";
  function listo(){if(video===v&&medidas)capturar.disabled=v.seeking||v.readyState<2;}
  v.onloadedmetadata=()=>{if(video!==v)return;medidas=medidasClip32(v.videoWidth,v.videoHeight,v.duration);if(!medidas){limpiar();estado.textContent="Duración o resolución excedida.";return;}tiempo.max=String(medidas.duracion);tiempo.value="0";tiempo.disabled=false;estado.textContent="Elige un momento del clip." ;listo();};
  v.onloadeddata=v.onseeked=listo;
  v.onerror=()=>{if(video===v){limpiar();estado.textContent="El navegador no pudo decodificar este clip.";}}
  try{url=win.URL.createObjectURL(file);v.src=url;zona.appendChild(v);v.load();}catch{limpiar();estado.textContent="No se pudo abrir el clip.";return false;}
  return true;
 }
 function capturarFrame(){const v=video;if(!v||!medidas||!check.checked||v.seeking||v.readyState<2)return null;
  cerrarVista();try{v.pause();canvas.width=medidas.w;canvas.height=medidas.h;const ctx=canvas.getContext("2d");ctx.drawImage(v,0,0,medidas.w,medidas.h);receta=recetaFotograma32(ctx.getImageData(0,0,medidas.w,medidas.h),v.currentTime);if(!receta)throw Error("frame");}
  catch{receta=null;entrar.disabled=true;estado.textContent="No se pudo leer el fotograma.";return null;}
  salida.textContent=JSON.stringify(receta,null,2);entrar.disabled=typeof onScene!=="function";estado.textContent="Fotograma local listo; no es reconstrucción 3D.";return receta;
 }
 check.onchange=()=>{archivo.disabled=!check.checked;if(!check.checked){limpiar();estado.textContent="Autorización retirada; clip eliminado de la vista."}};
 archivo.onchange=()=>cargar(archivo.files?.[0]);
 tiempo.oninput=()=>{if(!video||!medidas)return;capturar.disabled=true;try{video.pause();video.currentTime=Math.min(Math.max(0,medidas.duracion-.001),Math.max(0,+tiempo.value));}catch{estado.textContent="No se pudo buscar ese momento.";}if(!video.seeking&&video.readyState>=2)capturar.disabled=false;};
 capturar.onclick=capturarFrame;entrar.onclick=()=>{if(receta&&check.checked&&typeof onScene==='function'){cerrarVista();try{const copia=n('canvas');copia.width=canvas.width;copia.height=canvas.height;copia.getContext('2d').drawImage(canvas,0,0);const cerrar=onScene(JSON.parse(JSON.stringify(receta)),copia);if(typeof cerrar!=='function')throw Error('falta cierre seguro');cerrarEscena=cerrar;}catch{estado.textContent='Vista no disponible; no se pudo conectar al juego.';}}};
 borrar.onclick=()=>{limpiar();estado.textContent="Clip quitado."};
 const salir=()=>{if(cerrado)return;cerrado=true;limpiar();win.removeEventListener?.("pagehide",salir);caja.remove();};win.addEventListener?.("pagehide",salir);
 return {cargar,capturar:capturarFrame,salir};
}
export function dioramaClip32(T,receta,canvas){
 if(receta?.schema!=="pulso.clip-escena.v1"||receta.modo!=="diorama-local-2d"||receta.ancho!==canvas?.width||receta.alto!==canvas?.height||!Number.isInteger(canvas.width)||!Number.isInteger(canvas.height)||canvas.width<1||canvas.height<1||canvas.width>512||canvas.height>512||!Array.isArray(receta.paleta)||receta.paleta.length!==3||!receta.paleta.every(x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x)))return null;
 const S=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,40),k=6/Math.max(canvas.width,canvas.height),h=canvas.height*k;
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map:tx}),geo=new T.PlaneGeometry(canvas.width*k,h),foto=new T.Mesh(geo,mat);foto.position.set(0,h/2+.15,-3);S.add(foto);
 const gm=new T.PlaneGeometry(12,14),mm=new T.MeshBasicMaterial({color:receta.paleta[2]}),suelo=new T.Mesh(gm,mm);suelo.rotation.x=-Math.PI/2;S.add(suelo);S.background=new T.Color(receta.paleta[0]);
 let cerrado=false;const cl=(v,a,b)=>Math.min(b,Math.max(a,v));cam.position.set(0,1.8,6);cam.lookAt(0,h/2+.15,-3);
 return {S,cam,mover(dx,dz){if(cerrado||!Number.isFinite(dx)||!Number.isFinite(dz))return false;cam.position.x=cl(cam.position.x+dx,-2.5,2.5);cam.position.z=cl(cam.position.z+dz,.8,6.5);cam.lookAt(0,h/2+.15,-3);return true;},
 resize(aspect){if(cerrado||!Number.isFinite(aspect)||aspect<=0)return false;cam.aspect=aspect;cam.updateProjectionMatrix();return true;},
 liberar(){if(cerrado)return;cerrado=true;foto.removeFromParent();suelo.removeFromParent();geo.dispose();gm.dispose();mat.dispose();mm.dispose();tx.dispose();}};
}
