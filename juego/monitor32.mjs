// Desde la raíz: node juego/monitor32.mjs [--una | --vivo]
import {createServer} from 'node:http'
import {watch} from 'node:fs'
const clients=new Set()
let event=''
function log(...args){
 const msg=new Date().toLocaleTimeString()+' · '+args.join(' ')
 console.log(msg)
 event='data: '+JSON.stringify(msg)+'\n\n'
 for(const client of clients)if(!client.write(event))client.destroy()
}
function panel(){
 const host='127.0.0.1:8732'
 const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(req.headers.host!==host || req.method!=='GET' || (req.headers.origin && req.headers.origin!=='http://'+host))return res.writeHead(403).end()
  if(req.url==='/eventos'){
   if(clients.size>=8)return res.writeHead(503).end()
   res.writeHead(200,{'Content-Type':'text/event-stream'})
   clients.add(res)
   res.on('close',()=>clients.delete(res))
   return res.write('retry: 3000\n\n'+event)
  }
  if(req.url!=='/')return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(`<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Motor32 · Pruebas</title>
<style>body{background:#091424;color:#eef6ff;margin:8vw auto;width:min(90%,780px);font:16px system-ui}small{color:#73efcd;letter-spacing:2px}li{padding:13px;border-bottom:1px solid #25354b}li:first-child{color:#73efcd;background:#112b35}ul{list-style:none;padding:0}</style>
<small>MOTOR 32 / LOCAL</small><h1>Pruebas en vivo</h1><p id="estado">Conectando…</p><ul></ul>
<script>const s=new EventSource('/eventos'),list=document.querySelector('ul'),statusEl=document.querySelector('#estado')
s.onopen=()=>statusEl.textContent='Conectado · Últimos 20 eventos'
s.onerror=()=>statusEl.textContent='Desconectado · Reintentando…'
s.onmessage=e=>{const item=document.createElement('li');item.textContent=JSON.parse(e.data);list.prepend(item);if(list.children.length>20)list.lastChild.remove()}</script></html>`)
 })
 server.on('error',e=>console.error('Panel no disponible',e.code))
 server.listen(8732,'127.0.0.1',()=>console.log('http://'+host))
}
import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {homedir} from 'node:os'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
let paused=false,last='',retryAt=0,delay=15000
function checkProcess(result){
 if(result.error || result.signal){
  retryAt=Date.now()+delay
  delay=Math.min(delay*2,120000)
  throw Error('Fallo temporal, se reintentará: '+(result.error?.message || result.signal))
 }
}
function check(){
 if(existsSync(homedir()+'/.config/parada32/active')){log('Parada32 activa');process.exit(0)}
 if(paused)return
 try{
  const files=['juego.js','cielo.js','clima.test.mjs']
  const sources=files.map(f=>readFileSync(new URL(f,import.meta.url),'utf8'))
  const id=createHash('sha256').update(sources.join('\0')).digest('hex').slice(0,12)
  if(last===id && (!retryAt || Date.now()<retryAt))return
  if(last!==id)delay=15000
  retryAt=0
  last=id
  log('Motor32 · revisión local',id)
  for(const [i,file] of files.entries()){
   log('Sintaxis',file)
   const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:sources[i],timeout:6000})
   checkProcess(r)
   if(r.status!==0)throw Error('Revisar '+file)
  }
  log('Prueba de clima · centro del tornado y audio')
  const r=spawnSync(process.execPath,['clima.test.mjs'],{cwd:new URL('.',import.meta.url),stdio:'inherit',timeout:8000})
  checkProcess(r)
  if(r.status!==0)throw Error('Falló clima')
  delay=15000
  log('Pruebas correctas · esperando cambios locales')
 }catch(e){log(e.message);if(once)process.exitCode=1}
}
const once=process.argv.includes('--una')
if(once)check();else setImmediate(check)
if(!once){
 if(process.argv.includes("--vivo"))panel()
 let timer
 try{watch(new URL(".",import.meta.url),(_,name)=>{
  if(name && !["juego.js","cielo.js","clima.test.mjs"].includes(name))return
  clearTimeout(timer);timer=setTimeout(check,350)
 }).on("error",()=>log("Solo revisión periódica"))}catch{log("Solo revisión periódica")}
 console.log('p pausa · r reanuda y verifica · q termina · confirmar con Enter')
 createInterface({input:process.stdin}).on('line',line=>{
  if(line==='q')process.exit(0)
  if(line==='p'){paused=true;log('En pausa')}
  if(line==='r'){paused=false;last='';check()}
 })
 setInterval(check,15000)
}

