const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const src=fs.readFileSync(require('node:path').join(__dirname,'../ia32.js'),'utf8')
const consulta=vm.runInNewContext(src.slice(src.indexOf('// Funciones locales adaptadas'),src.indexOf('function montarHerramientas32'))+';consultaDot32')
const lista={children:[{dataset:{id:'8'},querySelector:()=>({textContent:'Preparar música del concierto',checked:true})}]}
for(const [q,v] of [['/calcular 12 dividido por 3','Resultado · 4'],['/calcular 1,5 por 2','Resultado · 3'],['/calcular 2+3*4','Resultado · 14'],['/buscar musica','8. Preparar música del concierto · Completada'],['/buscar servidor','Sin coincidencias. Prueba otra palabra.'],['/hecha 8',null]]){
 test(q,()=>assert.equal(consulta(q,lista),v))
}
test('rechaza operaciones inválidas',()=>assert.match(consulta('/calcular 1/0',lista),/Prueba/))
