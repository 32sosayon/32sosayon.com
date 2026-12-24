const assert=require('node:assert/strict'),vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../ia32.js'),'utf8');
const code=source.slice(source.indexOf('function ia32Instalada()'),source.indexOf('// Preferencias de interacción locales'));
function run(nav,standalone=false){
 const el={textContent:'Instalar',disabled:false},events={},status={};const ctx={navigator:nav,matchMedia:()=>({matches:standalone}),$:()=>el,addEventListener:(n,f)=>events[n]=f,status,promptEvent:null};vm.createContext(ctx);vm.runInContext(code,ctx);return {el,events,status,ctx};
}
(async()=>{
 let r=run({userAgent:'iPhone',platform:'iPhone'});await r.el.onclick();assert.match(r.status.textContent,/Safari/);
 r=run({userAgent:'Linux',platform:'Linux'});await r.el.onclick();assert.match(r.status.textContent,/menú/);
 r=run({userAgent:'Android',platform:'Android'});let calls=0;r.events.beforeinstallprompt({preventDefault(){},prompt(){calls++;return Promise.resolve()},userChoice:Promise.resolve({outcome:'dismissed'})});await r.el.onclick();assert.equal(calls,1);assert.equal(r.el.disabled,false);assert.match(r.status.textContent,/cancelada/);await r.el.onclick();assert.equal(calls,1);
 r=run({userAgent:'Android'});r.events.appinstalled();assert.equal(r.el.disabled,true);assert.equal(r.el.textContent,'Instalada');
 r=run({userAgent:'Linux'},true);assert.equal(r.el.disabled,true);
 console.log('5/5: iOS, escritorio, cancelación/no repetición, instalación confirmada y modo standalone.');
})().catch(e=>{console.error(e);process.exit(1)});
