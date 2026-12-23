# Páginas 32 · arreglos de portadas (candidato, sin publicar)

Correcciones sobre las páginas en vivo. No cambia la identidad de ningún artista, ni el juego, ni el concierto.

## 32sosayon.com: `aplicar_sitio.py ORIGEN DESTINO`
ORIGEN es una copia completa de `public_html`. Si un texto en vivo cambió, el script se detiene sin escribir.

| Página | Cambio |
|---|---|
| `index.html` (Pulso) | El fondo de respaldo traía dibujados un menú y un dock antiguos; ahora es Saturno limpio (28 KB). Ya no pide la imagen tapada de 2 MB. Monito y Perrito salen de detrás de la tarjeta. El botón de olas ya no tapa la opacidad en celular. La tarjeta muestra las caras. Título, descripción e icono. |
| `index.html` (escena) | El control de calidad contaba la pausa intencional de 120 ms como lentitud. Ahora la descuenta y el ancho máximo sube de 340 a 680. |
| `apps-32/`, `catalogo.html` | "Jugar aquí" queda sobre la imagen, sin huecos en la cuadrícula. Buscador sin la cifra equivocada. Dirección canónica propia. |
| `portada-32sosayon-ia.html` | "Jugar" lleva a juegos que se abren en el sitio, en vez de enlaces a GitHub. Sin notas de desarrollo. |

## 27gunssosa y LaFnn509: `mejoras32.mejorar(html, artista)`
`artista` es la configuración de `publicar-feed.py` (un diccionario con `name` y demás), no el nombre suelto.
El nombre ya no se parte ("LaFnn5 / 09"). Aviso con botón a YouTube si un video no se deja incrustar. Fechas en español. Botones más fáciles de tocar. YouTube se carga al acercarse al reproductor. Descripción y vista previa al compartir.

**Falta antes de publicar:** la página en vivo tiene una portada de juego que no está en estos repositorios. Hay que aplicar `mejorar` sobre el HTML que está en Cloudflare, no subir el del repositorio, o se perdería esa portada. El generador `publicar-feed.py` no se tocó.

## Probado (2026-12-23)
`prueba_paginas.mjs`, Chromium sin pantalla, celular emulado 390x844 y PC 1366x768, con y sin WebGL en Pulso. YouTube y sus miniaturas simulados. Las rutas de carpetas del script son las de la máquina de prueba.
- 0 errores de JavaScript y 0 desborde horizontal, antes y después.
- Buscador: "neon" da 2 y el filtro de juegos da 17, igual que antes.
- `catalogo.html`: abre sin errores y "neon" da 2.
- Enlaces internos de las cuatro páginas: comparados con los listados del hosting, no falta ninguna carpeta o archivo de los revisados. No se abrió cada juego.
- Fondo de 2 MB: antes se pedía, después no (PC sin WebGL).
- Aviso de video: aparece al fallar y se quita al elegir otro.
- El `index.html` de prueba se comparó por tamaño con el publicado: coincide salvo el salto de línea final.

## No probado
Teléfono real, GPU real (la nitidez y fluidez nuevas de Pulso), Safari, lector de pantalla, videos reales de YouTube y las páginas de artistas tal como están en Cloudflare.

## Volver atrás
Guardar los cuatro HTML antes de publicar y restaurarlos. `fondos32/saturno.webp` es un archivo nuevo.

Capturas antes/después en `capturas/` (izquierda antes, derecha después; "miniatura" y "video" son rellenos de la prueba).

## Imágenes vacías en la primera captura de la portada
No eran rutas malas. A la copia de prueba le faltaban `miniaturas/*.jpg` y `bahia-beta.svg`; ambas existen y se ven en el sitio. La imagen grande de 32SOSAYON sí estaba en la copia y usa carga diferida: lo más probable es que la captura saliera antes de pintarla, y no se repitió. Con los archivos completos, la portada recorrida entera da 0 imágenes rotas en celular emulado y PC, antes y después. Las miniaturas de las capturas nuevas son recortes tomados del sitio en vivo, por eso se ven menos nítidas.
