(()=>{
'use strict'
const catalogo=[
 ['ia','ChatGPT32','Instalación, configuración y capacitación en IA local para tu equipo.'],
 ['motor','Motor32 y Ada32','Escenas 3D, terrenos, optimización y prototipos de juegos.'],
 ['web','Web y automatización','Sitios para artistas y negocios, formularios e integraciones.'],
 ['apps','Apps y datos','Aplicaciones a medida, bases de datos y paneles de gestión.'],
 ['artista','Música y video','Grabación, producción musical, videoclips y experiencias para lanzamientos.'],
 ['marca','Patrocinio','Presencia de marca en conciertos virtuales o experiencias de juego.']
]
const el=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
let activo=null,disponible=false,enCurso=false,ultimo='',folio='',listo=false
const origen=['chat','juego','orbita','inicio'].includes(params.get('desde'))?params.get('desde'):'inicio'
function elegir(id){
 if(enCurso)return
 activo=catalogo.find(a=>a[0]===id)||catalogo[0]
 el('servicio').textContent=activo[1]
 el('detalle').textContent=activo[2]
 for(const b of el('opciones').children)b.setAttribute('aria-pressed',String(b.dataset.id===activo[0]))
 el('borrador').hidden=true
}
for(const [id,nombre,detalle] of catalogo){
 const b=document.createElement('button'),n=document.createElement('span'),txt=document.createElement('span'),d=document.createElement('small')
 b.type='button';b.dataset.id=id;n.textContent=String(el('opciones').children.length+1).padStart(2,'0')
 txt.textContent=nombre;d.textContent=detalle;txt.append(d);b.append(n,txt)
 b.onclick=()=>elegir(id);el('opciones').append(b)
}
elegir(params.get('servicio'))
if(location.protocol==='file:')el('volver').hidden=true
const status=t=>el('estado').textContent=t
function campos(){
 const idea=el('idea').value.trim()
 if(idea.length<10){status('Describe tu idea con al menos 10 caracteres.');el('idea').focus();return}
 return {servicio:activo[0],idea,plazo:el('plazo').value,origen}
}
function texto(){
 const d=campos()
 if(d)return ['Cotización · 32sosayon',activo[1],d.idea,'Plazo · '+el('plazo').selectedOptions[0].textContent].join('\n')
}
el('copiar').onclick=async()=>{
 const t=texto();if(!t)return
 try{await navigator.clipboard.writeText(t);status('Solicitud copiada. Falta compartirla.')}
 catch{el('borrador').hidden=false;el('borrador').value=t;el('borrador').select();status('Selecciona y copia la solicitud.')}
}
el('compartir').hidden=!navigator.share
el('compartir').onclick=async()=>{
 const t=texto();if(!t)return
 try{await navigator.share({text:t})}catch(e){if(e.name!=='AbortError')status('Prueba con Copiar solicitud.')}
}
function bloquear(si){
 for(const id of ['idea','plazo','correo','consentir','enviar'])el(id).disabled=si
 for(const b of el('opciones').children)b.disabled=si
}
async function api(opts={}){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),9000)
 try{
  const res=await fetch('./api/pedidos32',{cache:'no-store',credentials:'omit',...opts,signal:ctl.signal})
  if(!res.ok)throw Error('Servicio no disponible')
  return await res.json()
 }finally{clearTimeout(timer)}
}
el('formulario').onsubmit=async e=>{
 e.preventDefault()
 if(!disponible||enCurso||listo||!el('consentir').checked)return
 const d=campos();if(!d)return
 d.email=el('correo').value.trim();d.acepto=true
 const contenido=JSON.stringify(d)
 if(contenido!==ultimo){folio=crypto.randomUUID();ultimo=contenido}
 enCurso=true;bloquear(true);status('Guardando solicitud…')
 try{
  const r=await api({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...d,folio})})
  if(r.folio!==folio||r.guardado!==true)throw Error()
  listo=true;el('buzon').hidden=true;el('correo').value=''
  status('Solicitud recibida · '+folio+'. Guarda este folio. No se generó ningún cobro.')
  el('copiar').hidden=el('compartir').hidden=true
 }catch{status('Recepción sin confirmar. Reintenta sin cambiar los datos para conservar el folio.')}
 finally{enCurso=false;if(!listo)bloquear(false)}
}
async function conectar(){
 try{
  if(!/^https?:$/.test(location.protocol))throw Error()
  const datos=await api()
  if(datos.pago){
   const url=new URL(datos.pago)
   if(url.protocol==='https:'&&['mpago.la','link.mercadopago.cl'].includes(url.hostname)&&!url.username&&!url.password&&!url.port&&/^\/[a-zA-Z0-9_-]+$/.test(url.pathname)&&!url.search&&!url.hash){
    el('pago').href=url.href;el('aportes').hidden=false
   }
  }
  if(datos.buzon!==true||!globalThis.crypto?.randomUUID)throw Error()
  disponible=true;el('buzon').hidden=false
  el('correo').required=el('consentir').required=true;bloquear(false)
  status('El envío guarda la solicitud y tu correo en el buzón de 32sosayon.')
 }catch{status('El envío directo no está disponible. Puedes copiar o compartir la solicitud.')}
}
conectar()
})()
