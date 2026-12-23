import c from '@sparticuz/chromium';import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';
const T={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg',json:'application/json'};
const serve=(dir,p)=>http.createServer((q,r)=>{let f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[f.split('.').pop()]||'application/octet-stream'});r.end(b||'')})}).on('error',()=>{}).listen(p,'127.0.0.1');
serve('/home/user/sitio',8041);serve('/home/user/nuevo',8042);serve('/home/user/art0',8043);serve('/home/user/art',8044);
const base=c.args.filter(a=>!/webgl|swiftshader|use-gl|use-angle/.test(a));
const gl=[...base,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],nogl=[...base,'--disable-gpu','--disable-3d-apis'];
const exe=await c.executablePath();const O='/home/user/qa/out/';fs.mkdirSync(O,{recursive:true});
const YT=`window.YT={PlayerState:{PLAYING:1},Player:function(id,o){window.__yt=o.events;this.mute=this.unMute=this.playVideo=this.pauseVideo=this.loadVideoById=()=>{};this.isMuted=()=>true;setTimeout(()=>o.events.onReady(),50)}};onYouTubeIframeAPIReady();`;
const svg=(t,a)=>`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="${a}"/><text x="20" y="140" fill="#fff" font-size="22">${t}</text></svg>`;
async function ver(b,url,out,w,h,{full,antes}={}){
 const x=await b.newContext({viewport:{width:w,height:h},isMobile:w<800,hasTouch:w<800,locale:'es-CL'});const g=await x.newPage(),err=[],pet=[];
 g.on('pageerror',e=>err.push(e.message.slice(0,140)));g.on('request',r=>pet.push(r.url()));
 await x.route(u=>u.hostname!=='127.0.0.1',r=>{const u=r.request().url();if(/iframe_api/.test(u))return r.fulfill({contentType:'text/javascript',body:YT});if(/ytimg|googleusercontent/.test(u))return r.fulfill({contentType:'image/svg+xml',body:svg('miniatura','#573058')});if(/embed/.test(u))return r.fulfill({contentType:'text/html',body:'<body style="background:#111;color:#ccc">video'});return r.abort()});
 await g.goto(url,{waitUntil:'load'});await g.waitForTimeout(2500);const extra=antes?await antes(g,pet):'';
 await g.screenshot({path:O+out+'.png',fullPage:!!full});
 const d=await g.evaluate(()=>({desborde:document.documentElement.scrollWidth-innerWidth,chicos:[...document.querySelectorAll('a,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.height<24}).length}));
 console.log(out,JSON.stringify(d),'errores:',err.length?err:0,extra||'');await x.close();return pet}
const A=await chromium.launch({executablePath:exe,args:gl}),N=await chromium.launch({executablePath:exe,args:nogl});
const which=process.argv[2]||'todo';
for(const [n,p] of [['antes',8041],['despues',8042]])for(const [t,w,h] of [['pc',1366,768],['cel',390,844]]){
 if(/todo|inicio/.test(which)){for(const [m,b] of [['gl',A],['singl',N]]){const pet=await ver(b,`http://127.0.0.1:${p}/`,`inicio-${m}-${t}-${n}`,w,h);if(m=='singl'&&t=='pc')console.log('  pide fondo de 2 MB:',pet.some(u=>/fondo-realista/.test(u)))}}
 if(/todo|cat/.test(which)){await ver(N,`http://127.0.0.1:${p}/apps-32/`,`catalogo-${t}-${n}`,w,h,{antes:async g=>{await g.fill('#buscar','neon');const a=await g.locator('.game:visible').count();await g.click('#limpiar');await g.click('[data-kind=juego]');const b=await g.locator('.game:visible').count();await g.click('[data-kind=todo]');return `busca neon=${a} juegos=${b}`}});}
 if(/todo|port/.test(which))await ver(N,`http://127.0.0.1:${p}/portada-32sosayon-ia.html`,`portada-${t}-${n}`,w,h,{full:true});
}
if(/todo|art/.test(which))for(const [n,p] of [['antes',8043],['despues',8044]])for(const r of ['27gunssosa','lafnn509'])for(const [t,w,h] of [['pc',1366,768],['cel',390,844]]){
 await ver(N,`http://127.0.0.1:${p}/${r}/`,`${r}-${t}-${n}`,w,h,{full:true});
 if(t=='cel')await ver(N,`http://127.0.0.1:${p}/${r}/`,`${r}-error-${n}`,w,h,{antes:async g=>{await g.evaluate(()=>__yt?.onError({data:150}));const v=await g.locator('.sinvideo32').count();await g.locator('.clip').nth(1).click();const v2=await g.locator('.sinvideo32').count();const h1=await g.textContent('h1');await g.evaluate(()=>{__yt?.onError({data:150});scrollTo(0,0)});return `aviso=${v} tras elegir otro=${v2} titulo=${h1}`}});
}
await A.close();await N.close();process.exit(0);
