const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});try{
 const p=await b.newPage({viewport:{width:800,height:450},acceptDownloads:true});let errores=[];p.on('pageerror',e=>errores.push(String(e).slice(0,300)));
 await p.route('**/*',r=>{const u=r.request().url();return !u.startsWith('http://127.0.0.1:8777/')||r.request().resourceType()==='media'||/\.(mp3|wav|ogg|flac|aac|m4a|opus)(\?|$)/i.test(u)?r.abort():r.continue()});
 await p.addInitScript(()=>localStorage.setItem('ajustes32',JSON.stringify({sonido:false,calidad:0,gotas:false})));
 await p.goto('http://127.0.0.1:8777/juego/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.listo===1||window.listo===-1,{},{timeout:45000});
 if(!await p.evaluate(()=>window.listo===1))throw Error('Motor no cargó');
 await p.keyboard.press('Escape');await p.locator('#video32-abrir').click({timeout:15000});
 await p.locator('#video32-iniciar').click();await p.locator('#video32-barra').waitFor({state:'visible',timeout:10000});
 const antes=await p.evaluate(()=>J.pos.toArray());await p.keyboard.down('w');await p.waitForFunction(()=>Number(document.getElementById('video32-barra').dataset.fotogramas)>=5,{},{timeout:25000});await p.keyboard.up('w');const despues=await p.evaluate(()=>J.pos.toArray());
 await p.locator('#video32-detener').click();await p.locator('#video32-descarga').waitFor({state:'visible',timeout:15000});
 const dp=p.waitForEvent('download',{timeout:15000});await p.locator('#video32-descarga').click();const dl=await dp;await dl.saveAs('/tmp/estudio32-gameplay.webm');
 const bytes=fs.statSync('/tmp/estudio32-gameplay.webm').size,desplazamiento=Math.hypot(...despues.map((x,i)=>x-antes[i]));let report={bytes,desplazamiento,errores,silencioso:true,estado:'captura real del canvas'};fs.writeFileSync('/tmp/estudio32-qa.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 if(bytes<1000||desplazamiento<.05||errores.length)process.exitCode=2;
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
