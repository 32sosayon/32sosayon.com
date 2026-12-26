# Los sitios de Cloudflare siguen a GitHub solos
`_worker.js` hace que `27gunssosa.pages.dev` y `lafnn509.pages.dev` sirvan lo que GitHub Pages ya publica cada hora. Se sube una vez, con `__ARTISTA__` cambiado por `27gunssosa` o `lafnn509`. No usa claves ni otra cuenta. Si GitHub falla, sirve la copia subida al lado.

Probado: `node prueba.mjs`, 8 de 8 con red simulada. Sin probar en Cloudflare.

Antes de subirlo:
- El sitio vivo ya tiene una función propia (subida a mano el 23-12) y su fuente no está en los repos. Pone "27 Madrugada" al inicio, el botón IA32 y el último video. Este archivo la **reemplaza**. Las páginas nuevas ya conservan todo eso: el botón IA32 se carga desde `juego/pagina32.mjs`, que está en `main`. No subirlo sin las páginas nuevas, porque la versión actual de GitHub no trae el botón.
- Orden: primero las páginas nuevas en `main`, esperar que GitHub publique, luego este archivo. Para volver atrás, restaurar en Cloudflare el despliegue del 23-12.
- Publicar espera el sí de Zyon.
