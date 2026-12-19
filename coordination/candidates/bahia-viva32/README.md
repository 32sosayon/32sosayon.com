# Bahía Viva 32 · prototipo 0.1

[Versión pública](https://32sosayon.com/jugar/bahia-viva32/) · [Modo mapa 2D](https://32sosayon.com/jugar/bahia-viva32/?modo=mapa)

Recorre una costa ficticia como Luma, un dron no humano. Las rutas permiten cartografiar, fotografiar o restaurar. El perfil local, apagado por defecto, cuenta actividades completadas únicamente al activarlo; se puede borrar en Mi mundo. El ajuste de clima se guarda en este navegador y el texto del pedido no se almacena ni se envía. Un pedido explícito prevalece sobre preferencias anteriores. El generador usa reglas limitadas, no un LLM: no ejecuta el pedido, no edita código y no conecta con Gemini.

## Fuentes y alcance

Se adaptaron tres imágenes del export de Google AI Studio recuperado en GÉNESIS‑∞ (asfalto, fachada y suelo) a WebP, y su enfoque de perfil local, limitándolo al tipo de ruta. El escenario, el piloto no humano, cursos, mandos y mapa compatibles son nuevos. No es una importación íntegra del editor, ni una reproducción de GTA. El ZIP exacto de la última revisión del editor no estuvo disponible. Three.js se distribuye con su licencia MIT adjunta.

## Ejecutar

- Paquete precompilado: descomprimir y servir esta carpeta por HTTP, por ejemplo `python3 -m http.server 8914`.
- Código versionado: `npm install && npm run build`, después levantar el servidor anterior.
- Prueba: con el servidor activo, `CHROME=/ruta/al/chrome-headless-shell node pruebas.cjs`. Alternativa: variable `GAME` con la URL de prueba. QA: Chromium con WebGL por software, Android Pixel 7 emulado en mapa 2D (mandos y misión), petición de foto/lluvia, precedencia de petición, persistencia, borrado y sin excepciones de página. No se midió rendimiento en teléfono físico ni en GPU real.

Publicación acotada a los seis archivos de `public_html/jugar/bahia-viva32/`; sin cambios en la portada, los demás juegos o la rama principal. Reversión: retirar solo esa ruta.
