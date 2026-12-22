"""Create a standalone private/offline APK download page from the exact approved 0.4 bytes."""
from pathlib import Path
import base64, hashlib
root=Path(__file__).resolve().parent
apk=root.parent/'ia32-apk04-delivery'/'IA32-Android-0.4-debug.apk'
expected='9b09dc5724635af6da308de7e8d42aa8369f3b2db724fe8ef555fc41514be3f3'
data=apk.read_bytes()
assert hashlib.sha256(data).hexdigest()==expected, 'APK no coincide con hash aprobado'
encoded=base64.b64encode(data).decode('ascii')
js=f"""'use strict';
const expected='{expected}';
const length={len(data)};
const payload='{encoded}';
const button=document.getElementById('download-apk');
const status=document.getElementById('download-status');
let verified=false;
button.addEventListener('click',event=>{{
 if(!verified){{event.preventDefault();return}}
 status.textContent='Descarga solicitada. Abre el archivo desde Descargas si termina correctamente. No se instala automáticamente.';
}});
async function prepare(){{
 try{{
  if(!globalThis.crypto?.subtle||typeof URL.createObjectURL!=='function')throw new Error('verificación no disponible');
  const raw=atob(payload), bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  if(bytes.byteLength!==length)throw new Error('tamaño');
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
  if(hex!==expected)throw new Error('hash');
  const blob=new Blob([bytes],{{type:'application/vnd.android.package-archive'}});
  button.href=URL.createObjectURL(blob);
  button.setAttribute('aria-disabled','false');
  button.tabIndex=0;
  verified=true;
  status.textContent='APK 0.4 de prueba verificado por SHA-256. La descarga sólo empieza al pulsar el botón.';
 }}catch{{
  verified=false;button.removeAttribute('href');button.setAttribute('aria-disabled','true');button.tabIndex=-1;
  status.textContent='No se pudo verificar este APK. No se descargará. Puedes continuar en IA32 web.';
 }}
}}
prepare();"""
css="""*{box-sizing:border-box}body{margin:0;background:#101920;color:#f0f5fa;font:1rem system-ui,sans-serif;line-height:1.6}
main{max-width:40rem;margin:auto;padding:1.25rem}h1{font-size:1.7rem;line-height:1.2}p{margin:0.75rem 0}
a{color:#a6deff}#download-apk{display:block;padding:0.9rem 1.1rem;min-height:48px;background:#76e4bc;color:#071e18;font-weight:700;text-align:center;text-decoration:none;border-radius:0.7rem}
#download-apk[aria-disabled=true]{background:#40505a;color:#dae2e7;cursor:not-allowed}
#download-apk:focus-visible,a:focus-visible{outline:3px solid #fbe18f;outline-offset:4px}
code{overflow-wrap:anywhere;user-select:all;font-size:0.8rem}.badge{display:inline-block;background:#4b3820;color:#fff2ce;border-radius:0.5rem;padding:0.15rem 0.6rem}
.note{border-left:3px solid #fbe18f;padding-left:1rem}"""
hash64=lambda s:base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
csp=f"default-src 'none'; script-src 'sha256-{hash64(js)}'; style-src 'sha256-{hash64(css)}'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
html=f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<title>IA 32 · Descargar Android</title><style>{css}</style></head>
<body><main>
<span class="badge">BETA · APK debug</span><h1>IA 32 para Android</h1>
<p>Versión 0.4 de prueba · Android 9 o posterior (API 28) · {len(data):,} bytes.</p>
<p>Interfaz experimental: notas y encargos locales, selector GGUF y estado de recursos. No ejecuta modelos ni controla el Acer todavía.</p>
<a id="download-apk" role="button" aria-disabled="true" tabindex="-1" download="IA32-Android-0.4-debug.apk">Descargar APK 0.4</a>
<p id="download-status" role="status" aria-live="polite">Comprobando bytes del APK…</p>
<noscript>JavaScript es necesario aquí para verificar el archivo; no se iniciará una descarga sin esa comprobación.</noscript>
<p>SHA-256 del archivo: <code>{expected}</code></p>
<p class="note"><strong>Antes de instalar:</strong> esta APK utiliza una firma debug. Si Android informa una firma incompatible, cancela. No desinstales tu versión instalada si tiene notas sin respaldo. Esta versión no copia ni recupera automáticamente datos de otra aplicación.</p>
<p>La descarga no instala nada: revisa el archivo y decide tú si quieres abrirlo. No cambies los ajustes de seguridad si no deseas instalar fuera de tu tienda.</p>
<p><a id="web-option" href="../">Continuar en IA32 web</a> · sin instalar.</p>
</main><script>{js}</script></body></html>"""
(root/'index.html').write_text(html,encoding='utf-8')
print(len(data),expected,'HTML',hashlib.sha256(html.encode()).hexdigest())
