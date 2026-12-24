const ui=document.getElementById('biblioteca-privada32');
if(ui){
 const clave='32sosayon.apps.marcadas.v1', selector=ui.querySelector('select'), filas=ui.querySelector('[data-favoritas]'), estado=ui.querySelector('[role=status]');
 const urlOK=raw=>{try{const a=new URL(raw,location.href);return a.origin===location.origin&&/^\/(?:apps-32\/abrir\/|jugar\/|santiago-real-3d\/|orbe\/|voz-32\/|director-ia32\/|escritorio-cristal-)/.test(a.pathname)?a.pathname+a.search:''}catch{return ''}};
 const registrados=new Map();
 for(const ficha of document.querySelectorAll('li.game')){
  const titular=ficha.querySelector('strong')?.textContent.trim();
  for(const l of ficha.querySelectorAll('a[href]')){
   const url=urlOK(l.href);
   if(url&&!registrados.has(url))registrados.set(url,l.classList.contains('card')?titular:titular+' · '+l.textContent.trim());
  }
 }
 let elegidos=[];
 try{const v=JSON.parse(localStorage.getItem(clave)||'[]');if(Array.isArray(v))elegidos=[...new Set(v.filter(x=>registrados.has(x)))].slice(0,32)}catch{}
 for(const [url,nombre] of registrados)selector.add(new Option(nombre,url));
 const guardar=()=>{try{localStorage.setItem(clave,JSON.stringify(elegidos));return true}catch{return false}};
 function pintar(){
  filas.replaceChildren();
  if(!elegidos.length){const p=document.createElement('p');p.textContent='Todavía no guardas juegos ni apps.';filas.append(p);return}
  for(const url of elegidos){
   const row=document.createElement('div'),a=document.createElement('a'),b=document.createElement('button');
   a.href=url;a.textContent=registrados.get(url);
   b.type='button';b.textContent='Quitar';b.setAttribute('aria-label','Quitar '+a.textContent);
   b.onclick=()=>{elegidos=elegidos.filter(x=>x!==url);guardar();pintar();selector.focus();estado.textContent='Marcador quitado.';};
   row.append(a,b);filas.append(row);
  }
 }
 ui.querySelector('form').addEventListener('submit',e=>{
  e.preventDefault();const url=selector.value;
  if(!registrados.has(url))return;
  if(elegidos.includes(url)){estado.textContent='Ya está guardado.';return;}
  if(elegidos.length>=32){estado.textContent='Ya guardaste 32 accesos. Quita uno antes de seguir.';return;}
  elegidos.push(url);const ok=guardar();pintar();estado.textContent=ok?'Guardado en este navegador.':'Guardado durante esta visita. El navegador no permitió persistirlo.';
 });
 pintar();
}
