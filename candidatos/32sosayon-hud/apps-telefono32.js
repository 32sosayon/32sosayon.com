// Candidato sistema del teléfono. Base sistema.js blob 9485efd2134b04c74702de548fa831876d03af84.
// 20 aserciones DOM simulado; falta comprobar iframe en navegador, audio/persistencia. Requiere CSP frame-src 'self' verificada.
// Código original a integrar sin tocar navegación de mapa/radio.
// Insertar antes de crearSistema(api):
export function destinoTelefono(modulo,origin,so='SOSAYON OS'){
  const u=new URL(modulo);
  if(u.origin!==origin||!/^https?:$/.test(u.protocol))return null;
  const m=u.pathname.match(/^(.*\/)(?:juego|jugar\/(?:32sosayon|27gunssosa|lafnn509))\/sistema\.js$/);
  if(!m)return null;
  const artistas=so==='27 OS'||so==='509 OS';
  return {url:new URL(m[1]+(artistas?'boveda/':'apps-32/'),u.origin).href,titulo:artistas?'Bóveda':'Aplicaciones 32'};
}
// En crearSistema antes de APPS: SVG.guia='<path d="M4 5h16v13H8l-4 3zM8 9h8M8 13h5"/>';
// Sustituir web y añadir guia vía siguiente fábrica; pasar dependencias del sistema existentes.
export function appsTelefono32({texto,boton,el,api,modulo,origin,SO,A}){
return {
 guia: { n: 'Guía local', c: '#305678', f(q) {
      const r=texto('Elige un tema. Esta guía funciona sin conexión y no usa un modelo de IA.', 'mut');
      r.setAttribute('role','status');
      q.append(texto('Ayuda del juego · sin envío de datos'),
        boton('Mapa y ciudades',()=>r.textContent='Abre Mapa y elige una ciudad. Espera a que carguen las calles; el mapa depende de teselas de red. Mi puerto o La ruta vuelve a tus lugares propios.'),
        boton('Controles',()=>r.textContent=api.tactil()?'En la partida, arrastra a la izquierda para caminar y a la derecha para mirar. Toca para usar un objeto cercano.':'En la partida, WASD para moverte, ratón para mirar, E para usar y T para el teléfono.'),
        boton('Qué explorar',()=>r.textContent=api.enReal()?'Sigue las calles y busca las entradas que el juego marque como interactivas.':'En tu zona inicial, busca el escenario y los objetos con un aviso de interacción.'),
        r);
    } },
    web: { n: 'Aplicaciones', c: '#2563eb', g: 1, f(q) {
      const d=destinoTelefono(modulo,origin,SO);
      if(!d)return q.append(texto('Esta instalación no tiene un catálogo local compatible.'));
      q.style.padding='8px';q.style.display='flex';q.style.flexDirection='column';q.style.gap='8px';
      const f=el('iframe',{title:d.titulo,referrerPolicy:'no-referrer',st:'flex:1;min-height:180px;width:100%;border:0;background:#171b24'});
      f.setAttribute('sandbox','allow-scripts');f.src=d.url;
      q.append(boton('Volver a partida',()=>A().cerrar()),f);
    } }
};
}
// En A.cerrar: const h=A.abierto; tel.hidden=true; if(act==='web')inicio(); pc?.remove();
// No permitir sandbox allow-same-origin, top nav, popups, ni enviar chat a terceros.
// La guía es local determinista. IA32 autenticada futura por mismo origen; no endpoint inventado.
