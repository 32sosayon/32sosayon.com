const assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME, args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const url=process.env.GAME||'http://127.0.0.1:8914';
 const errors=[];
 const desk=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});
 const p=await desk.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.getByRole('button',{name:'Explorar la bahía',exact:true}).click();
 await p.screenshot({path:'Bahia-Viva-3D.jpg',quality:87});
 await p.getByRole('button',{name:'Mi mundo'}).click();
 await p.getByRole('checkbox').check();
 await p.locator('#prompt').fill('Fotos en la costa con lluvia');
 await p.getByRole('button',{name:'Crear ruta'}).click();
 await p.getByText('Encuadra una postal').waitFor();
 assert.match(await p.locator('#district').textContent(),/COSTA/);
 await p.getByRole('button',{name:'Mi mundo'}).click();
 assert.equal(await p.locator('#weather').inputValue(),'rain');
 await p.getByRole('button',{name:'Cerrar',exact:true}).click();
 await p.reload();await p.getByRole('button',{name:'Mi mundo'}).click();
 assert.equal(await p.getByRole('checkbox').isChecked(),true);
 await p.getByRole('button',{name:'Borrar perfil'}).click();
 assert.equal(await p.evaluate(()=>localStorage.getItem('bahia-viva32-profile-v1')),null);
 assert.deepEqual(errors,[]);
 const mbo=await b.newContext({...devices['Pixel 7'],acceptDownloads:true});
 const m=await mbo.newPage();m.on('pageerror',e=>errors.push(e.message));await m.goto(url+'/?modo=mapa');
 await m.getByRole('button',{name:'Explorar con mapa 2D'}).tap();
 await m.screenshot({path:'Bahia-Viva-Android-Mapa.jpg',quality:86});
 const box=await m.getByRole('button',{name:'Avanzar'}).boundingBox();const client=await mbo.newCDPSession(m);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+20,y:box.y+20}]});
 try{await m.getByText('En la zona', {exact:false}).waitFor({timeout:12000});}finally{await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
 await m.getByRole('button',{name:'Registrar señal'}).tap();
 await m.getByText('Ruta completada').waitFor();
 assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
 assert.deepEqual(errors,[]);
 const {blank,generate,record}=await import('./routes.mjs');
 const f=blank();record(f,'foto');assert.equal(f.scores.foto,0);f.enabled=true;record(f,'foto');
 assert.equal(generate('','gold',f,2).kind,'foto');
 assert.equal(generate('restaurar jardines en el muelle','night',f,2).kind,'restaurar');
 assert.equal(generate('fotos de noche','rain',f,2).climate,'night');
 console.log('PASS WebGL, Android mapa, movimiento táctil, misión, rutas, perfil y borrado');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
