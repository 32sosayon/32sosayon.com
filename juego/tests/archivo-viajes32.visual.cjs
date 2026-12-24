const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});try{
 const p=await browser.newPage({viewport:{width:800,height:450}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>{const u=r.request().url();return !u.startsWith('http://127.0.0.1:8777/')||r.request().resourceType()==='media'||/\.(mp3|wav|ogg|flac|aac|m4a|opus)(\?|$)/i.test(u)?r.abort():r.continue()});
 await p.addInitScript(()=>localStorage.setItem('ajustes32',JSON.stringify({sonido:false,calidad:0,gotas:false})));
 await p.goto('http://127.0.0.1:8777/juego/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.listo===1||window.listo===-1,{},{timeout:45000});
 if(!await p.evaluate(()=>window.listo===1))throw Error('Juego no inició');
 await p.keyboard.press('Escape');
 await p.locator('#viajes32-abrir').click({timeout:15000});
 await p.locator('#viajes32-destino').selectOption('40.758,-73.9855');await p.locator('#viajes32-medio').selectOption('taxi');await p.locator('#viajes32-ir').click();
 await p.waitForFunction(()=>document.querySelector('#viajes32-estado')?.textContent.includes('Fuera del alcance'),{},{timeout:10000});
 const viaje=await p.locator('#viajes32-estado').innerText();await p.locator('#viajes32-cerrar').click();
 await p.locator('#archivo32-abrir').click();const frame=p.frameLocator('#archivo32-contenido');
 await frame.locator('#q').fill('¿Qué es metafísica?');await frame.getByRole('button',{name:'Consultar',exact:true}).click();
 const titulo=await frame.locator('#titulo').innerText(),tipo=await frame.locator('#tipo').innerText();
 if(!titulo.includes('existir')||!tipo.includes('filosofia')||errors.length)throw Error(JSON.stringify({titulo,tipo,errors}));
 await p.locator('#archivo32-cerrar').click();
 console.log(JSON.stringify({viaje,titulo,tipo,errors,estado:'ui local aprobada; llegada geo real no ejecutada'}))
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
