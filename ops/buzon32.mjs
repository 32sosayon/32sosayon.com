// Servidor de prueba en loopback. La base vive fuera de la raíz web.
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {onRequest} from '../functions/api/pedidos32.js'

const leer=nombre=>readFileSync(new URL(nombre,import.meta.url),'utf8')
export function preparar(db){
 db.exec(leer('pedidos32.sql'))
 return {prepare(sql){
  const stmt=db.prepare(sql)
  const bind=(...args)=>({
   all:()=>stmt.all(...args),run:()=>stmt.run(...args),first:()=>stmt.get(...args)
  })
  return {...bind(),bind}
 }}
}

export function servidor(env){
 const html=leer('../servicios32.html').replace('id="volver"','id="volver" hidden')
 const archivos=new Map([['/',[html,'text/html']],['/servicios32.html',[html,'text/html']],
  ['/servicios32.js',[leer('../servicios32.js'),'text/javascript']]])
 const server=createServer(async(req,res)=>{
  try{
   const host='127.0.0.1:'+server.address().port
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
   if(req.headers.host!==host||!req.url.startsWith('/'))return res.writeHead(403).end()
   const url=new URL('http://'+host+req.url)
   if(url.pathname==='/api/pedidos32'){
    const init={method:req.method,headers:req.headers}
    if(req.method==='POST'){init.body=req;init.duplex='half'}
    const r=await onRequest({request:new Request(url,init),env})
    return res.writeHead(r.status,Object.fromEntries(r.headers)).end(await r.text())
   }
   if(req.method!=='GET'||!archivos.has(url.pathname))return res.writeHead(404).end()
   const [body,type]=archivos.get(url.pathname)
   res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body)
  }catch{res.writeHead(500).end()}
 })
 server.requestTimeout=15000
 return server
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 process.umask(0o077)
 const dir=join(homedir(),'.local','state','ventas32')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'buzon.sqlite'))
 const PEDIDOS32=preparar(db)
 const [op,folio,estado]=process.argv.slice(2)
 if(op==='--listar'){
  const filas=db.prepare('SELECT * FROM pedidos32 ORDER BY creado DESC LIMIT 100').all()
  console.log(JSON.stringify(filas,null,2))
 }else if(op==='--resumen'){
  console.table(db.prepare('SELECT servicio,origen,estado,count(*) AS solicitudes FROM pedidos32 GROUP BY servicio,origen,estado').all())
 }else if(op==='--estado'&&folio&&['nuevo','cotizado','aceptado','cerrado'].includes(estado)){
  const r=db.prepare('UPDATE pedidos32 SET estado=? WHERE folio=?').run(estado,folio)
  if(r.changes===0)throw Error('Folio desconocido')
  console.log('Estado actualizado.')
 }else if(!op){
  const s=servidor({PEDIDOS32,APORTE32:process.env.APORTE32})
  s.listen(8787,'127.0.0.1',()=>console.log('Buzón de prueba · http://127.0.0.1:8787'))
 }else throw Error('Usa --listar, --resumen o --estado FOLIO nuevo|cotizado|aceptado|cerrado')
 if(op)db.close()
}
