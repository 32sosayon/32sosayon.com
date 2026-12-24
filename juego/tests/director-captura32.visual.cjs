const { chromium }=require('playwright');
const fs=require('node:fs');
(async()=>{
 await import('./director-exposicion32.test.mjs');
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
 try{
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));page.on('requestfailed',r=>requests.push(r.url().slice(0,150)));
 await page.route('**/*',route=>{const u=route.request().url(), type=route.request().resourceType();return !u.startsWith('http://127.0.0.1:8777/')||type==='media'||/\.(mp3|wav|ogg|flac|aac|m4a|opus)(\?|$)/i.test(u)?route.abort():route.continue()});
 await page.addInitScript(()=>{localStorage.setItem('ajustes32',JSON.stringify({sonido:false,calidad:0,gotas:false}));localStorage.setItem('motor32','1')});
 await page.goto('http://127.0.0.1:8777/juego/',{waitUntil:'domcontentloaded',timeout:20000});
 await page.waitForFunction(()=>window.listo===1||window.listo===-1,{},{timeout:40000});
 const ready=await page.evaluate(()=>({listo:window.listo,est:document.querySelector('#est')?.textContent,api:typeof window.M32?.capturaCine32}));
 if(ready.listo!==1)throw new Error(JSON.stringify({ready,errors,requests}));
 const data=await page.evaluate(()=>{let res=M32.capturaCine32({ancho:320,alto:180});let min=255,max=0,sum=0,prevSum=0;for(let i=0;i<res.rgba.length;i+=4){const v=(res.rgba[i]+res.rgba[i+1]+res.rgba[i+2])/3;min=Math.min(min,v);max=Math.max(max,v);sum+=v;prevSum+=(res.previewRGBA[i]+res.previewRGBA[i+1]+res.previewRGBA[i+2])/3}let canvas=document.createElement('canvas');canvas.width=res.ancho;canvas.height=res.alto;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(res.rgba),res.ancho,res.alto),0,0);const raw=canvas.toDataURL('image/png');canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(res.previewRGBA),res.ancho,res.alto),0,0);return {min,max,mean:sum/(res.ancho*res.alto),previewMean:prevSum/(res.ancho*res.alto),camera:res.camara,img:raw,previewImg:canvas.toDataURL('image/png'),bytes:res.rgba.length}});
 fs.writeFileSync('/tmp/director32-rgb.png',Buffer.from(data.img.split(',')[1],'base64'));delete data.img;fs.writeFileSync('/tmp/director32-preview.png',Buffer.from(data.previewImg.split(',')[1],'base64'));delete data.previewImg;
 const before=await page.evaluate(()=>J.pos.toArray());await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');const after=await page.evaluate(()=>J.pos.toArray());let second=await page.evaluate(()=>M32.capturaCine32({ancho:160,alto:90}).rgba.length);
 const report={ready,...data,before,after,desplazamiento:Math.hypot(...after.map((v,i)=>v-before[i])),second,errors,failedRequests:requests.slice(0,12)};
 console.log(JSON.stringify(report));fs.writeFileSync('/tmp/director32-qa.json',JSON.stringify(report,null,2));if(data.max-data.min<5||data.previewMean<=data.mean+5||second!==57600||errors.length||report.desplazamiento<0.02)process.exitCode=2;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
