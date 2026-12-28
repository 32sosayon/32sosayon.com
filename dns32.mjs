// Diagnóstico local de solo lectura. No solicita credenciales ni modifica registros.
import {Resolver} from 'node:dns/promises'
const resolver=new Resolver({timeout:2500,tries:2})
const domain='32sosayon.com'
const results=await Promise.all([domain,'www.'+domain].map(async host=>{
 const types=host===domain?['NS','A','AAAA','MX']:['CNAME','A','AAAA']
 const records=Object.fromEntries(await Promise.all(types.map(async type=>{
  try{return [type,await resolver.resolve(host,type)]}
  catch(e){return [type,{error:e.code}]}
 })))
 const address=['A','AAAA'].some(type=>Array.isArray(records[type])&&records[type].length>0)
 return {host,address,records}
}))
console.log(JSON.stringify({checkedAt:new Date().toISOString(),results},null,2))
if(results.some(r=>!r.address))process.exitCode=1
