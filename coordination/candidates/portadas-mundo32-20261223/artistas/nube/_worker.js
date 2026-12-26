// Cloudflare Pages: sirve siempre lo último que GitHub publica cada hora.
// Si GitHub no responde, usa la copia subida junto a este archivo.
const SITIO = 'https://32sosayon.github.io/__ARTISTA__';
export default {
  async fetch(pedido, env) {
    if (pedido.method !== 'GET' && pedido.method !== 'HEAD') return new Response('Método no permitido', { status: 405, headers: { allow: 'GET, HEAD' } });
    const aqui = new URL(pedido.url), h = new Headers();
    for (const n of ['accept', 'if-none-match', 'if-modified-since', 'range']) { const v = pedido.headers.get(n); if (v) h.set(n, v); }
    try {
      const r = await fetch(SITIO + aqui.pathname, { method: pedido.method, headers: h, redirect: 'manual', cf: { cacheTtlByStatus: { '200-299': 300, '300-599': 0 } } });
      if (r.status >= 500 || r.status === 429) throw new Error('GitHub ' + r.status);
      const s = new Headers(r.headers), a = s.get('location');
      if (a) { const u = new URL(a, SITIO + aqui.pathname), base = new URL(SITIO); if (u.host !== base.host || !(u.pathname + '/').startsWith(base.pathname + '/')) throw new Error('Destino ajeno'); s.set('location', aqui.origin + (u.pathname.slice(base.pathname.length) || '/') + aqui.search); }
      s.set('x-content-type-options', 'nosniff');
      return new Response(r.body, { status: r.status, headers: s });
    } catch { return env.ASSETS.fetch(pedido); }
  }
};
