// Buzón sin lectura pública. Los folios se generan antes del primer envío.
const responder=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const pagoPublico=s=>typeof s==='string'&&/^https:\/\/(?:mpago\.la|link\.mercadopago\.cl)\/[a-zA-Z0-9_-]{2,100}$/.test(s)?s:null
export async function onRequest({request,env}){
 const db=env.PEDIDOS32
 if(request.method==='GET'){
  let buzon=false
  if(db)try{await db.prepare('SELECT folio FROM pedidos32 LIMIT 0').all();buzon=true}catch{}
  return responder(200,{buzon,pago:pagoPublico(env.APORTE32)})
 }
 if(request.method!=='POST')return responder(405)
 if(!db)return responder(503)
 if(request.headers.get('origin')!==new URL(request.url).origin)return responder(403)
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return responder(415)
 const n=Number(request.headers.get('content-length')||0)
 if(n>4096)return responder(413)
 let d
 try{
  const reader=request.body.getReader(),data=new Uint8Array(4096)
  let i=0
  while(true){
   const {value,done}=await reader.read();if(done)break
   if(i+value.length>4096){await reader.cancel();return responder(413)}
   data.set(value,i);i+=value.length
  }
  d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,i)))
 }catch{return responder(400)}
 if(!d||Object.keys(d).sort().join()!=='acepto,email,folio,idea,origen,plazo,servicio'||d.acepto!==true||
    typeof d.folio!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(d.folio)||
    typeof d.email!=='string'||d.email.length>160||!/^\S+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(d.email)||d.email.split('@').length!==2||
    typeof d.idea!=='string'||d.idea.trim().length<10||d.idea.length>600||
    /[\x00-\x08\x0b-\x1f\x7f]/.test(d.idea+d.email)||
    !['chat','juego','orbita','inicio'].includes(d.origen)||
    !['ia','motor','web','apps','artista','marca'].includes(d.servicio)||
    !['flexible','semana','mes','trimestre'].includes(d.plazo))return responder(400)
 try{
  const args=[d.folio,d.servicio,d.idea,d.email,d.plazo,d.origen]
  // Una sentencia limita las solicitudes nuevas y admite reintentar con el mismo folio.
  await db.prepare(`INSERT INTO pedidos32(folio,servicio,idea,email,plazo,origen)
     SELECT ?,?,?,?,?,? WHERE
     (SELECT COUNT(*) FROM pedidos32 WHERE creado>=unixepoch()-3600)<100
     AND (SELECT COUNT(*) FROM pedidos32 WHERE email=? COLLATE NOCASE AND creado>=unixepoch()-3600)<5
     ON CONFLICT(folio) DO NOTHING`).bind(...args,d.email).run()
  const ok=await db.prepare('SELECT 1 AS ok FROM pedidos32 WHERE folio=? AND servicio=? AND idea=? AND email=? AND plazo=? AND origen=?').bind(...args).first()
  if(!ok)return responder(409)
  return responder(200,{guardado:true,folio:d.folio})
 }catch{return responder(503)}
}
