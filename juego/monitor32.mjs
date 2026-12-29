// Desde la raíz: node juego/monitor32.mjs [--una]
import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {homedir} from 'node:os'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
const log=(...a)=>console.log(new Date().toLocaleTimeString(),...a)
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
check()
if(!once){
 log('p pausa · r reanuda y verifica · q termina · confirmar con Enter')
 createInterface({input:process.stdin}).on('line',line=>{
  if(line==='q')process.exit(0)
  if(line==='p'){paused=true;log('En pausa')}
  if(line==='r'){paused=false;last='';check()}
 })
 setInterval(check,15000)
}
