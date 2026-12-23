// HUD compacto 32SOSAYON · candidato aislado, no modificar producción.
// Base juego.js SHA256 8b560d0e8104caa93dacac557c986b03c0fe60fa22a5f545917b8c8f18a6f854.
// Integración: import { crearHud32 } from './hud32.js'; const hud32=crearHud32();
// En bucle(t) después de dibuja(): hud32.paso(t, REAL && cargado && modo === 'juego' && !enEsp && !sis?.abierto, crimen, plano);
// Añadir HUD32_CSS al CSS del juego. No ocultar el HUD legado completo; conserva dinero, auto y arma.
// 15 aserciones VM del candidato; falta prueba visual/WebGL en el juego real. Sin lógica de daño ni persecución duplicada.
export function estadoHud32(c) {
  if (!c || !Number.isFinite(c.sal) || !Number.isFinite(c.est)) return null;
  const vida=Math.round(Math.max(0,Math.min(100,c.sal)));
  const estrellas=Math.floor(Math.max(0,Math.min(5,c.est)));
  const estado=c.preso>0?'Detenido':!estrellas?'Sin búsqueda':c.pol?.length||c.pat?.length?'Persecución':'En búsqueda';
  return {vida,estrellas,estado};
}
export function crearHud32(doc=document){
  const anterior=doc.getElementById('m32-hud');
  if(anterior?.hud32)return anterior.hud32;
  const s=doc.createElement('section');
  s.id='m32-hud';s.setAttribute('aria-label','Estado de la partida');s.hidden=true;
  s.innerHTML='<canvas width="560" height="560" aria-label="Minimapa de calles"></canvas><div class="m32-hudinfo"><div data-estado role="status"></div><div data-nivel></div><label>Vida <progress max="100" value="100"></progress><span data-vida></span></label></div>';
  const canvas=s.querySelector('canvas'),msg=s.querySelector('[data-estado]'),st=s.querySelector('[data-nivel]'),bar=s.querySelector('progress'),life=s.querySelector('[data-vida]');
  doc.body.append(s);
  let last=-Infinity,estado='',vidas=-1,nivel=-1,mapa=true;
  function paso(t,visible,c,plano){
    const v=visible?estadoHud32(c):null;
    if(!v){s.hidden=true;return false}
    const reaparece=s.hidden;s.hidden=false;
    if(v.vida!==vidas){vidas=v.vida;bar.value=vidas;life.textContent=vidas+'%'}
    if(v.estrellas!==nivel){nivel=v.estrellas;st.textContent='★'.repeat(nivel)+'☆'.repeat(5-nivel);st.setAttribute('aria-label',nivel+' de 5 estrellas')}
    if(v.estado!==estado){estado=v.estado;msg.textContent=estado}
    if(mapa&&(reaparece||t-last>=180)){last=t;try{plano(canvas)}catch{mapa=false;canvas.hidden=true}}
    return true;
  }
  return s.hud32={paso};
}
export const HUD32_CSS=`#m32-hud{position:fixed;z-index:3;left:max(12px,env(safe-area-inset-left));bottom:calc(12px + env(safe-area-inset-bottom));width:clamp(110px,28vw,144px);max-height:55dvh;overflow:hidden;background:#101820e8;border:1px solid #bdc8d888;border-radius:12px;color:#fff;font:600 12px/1.3 system-ui;pointer-events:none}#m32-hud canvas{position:static!important;inset:auto!important;display:block;width:100%!important;height:auto!important;aspect-ratio:1}#m32-hud .m32-hudinfo{padding:5px 8px}#m32-hud [data-nivel]{color:#ffd47d}#m32-hud label{display:flex;align-items:center;gap:4px}#m32-hud progress{width:44%;accent-color:#8be0ab}@media(pointer:coarse){#m32-hud{bottom:calc(150px + env(safe-area-inset-bottom))}}@media(pointer:coarse) and (max-height:400px){#m32-hud{width:100px;bottom:calc(80px + env(safe-area-inset-bottom))}#m32-hud canvas{max-height:60px;object-fit:contain}}`;
