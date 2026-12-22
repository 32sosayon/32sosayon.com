# QA de artistas · 22 dic. 2026

Fuentes principales de ambos artistas (GitHub main) leídas sin modificarlas. Los candidatos son copias aisladas, no producción.
- 27gunssosa: base blob 765e921d4eefa970f3f114373edeb1d50fa089f0, candidato e07eac4992e18399e97565c0ea009b83a48e407e.
- LaFnn509: base blob bc835f2476b331910f4f8b5111afcbe07c055522, candidato 3c49c178af20b8b4dfe9afe26c2f30570978aafb.

**Prueba ejecutada real:** Node con DOM/API simulados sin red, originales 21/27 (exit 1), candidato 27/27 (exit 0); segunda ejecución independiente candidatos 27/27:
```
cd coordination/candidates/artistas-qa-20261222
node pruebas.mjs 27gunssosa/index.html lafnn509/index.html
```
En ambos, origin inicial de YouTube ahora toma location.origin. En 27gunssosa, quitar iframe SoundCloud al elegir YouTube, cancelar autoplay pendiente antes de abrir SoundCloud y descartar callbacks viejos; permitir reabrir un solo iframe. No cambiaron canciones ni enlaces Run Run (colaboración descrita). No se ha comprobado audio real ni layout móvil en navegador real. Se conservan assets originales de los repos fuente (GLB): 27gunssosa eef8053d65415549bed8b0ebb2ce00c0ff05aab1, LaFnn509 aafa04a9177fdfb401806476b346623e6c435adf. Los paquetes Preview se prepararon con index + GLB y hash verificado.

**Cloudflare:** ambos proyectos Pages confirmados, separados, sin conexión Git. Panel ofrece Preview y Production. Se seleccionó Preview, nombre qa-dot-20261222, pero autorización de carga de ZIP se canceló antes de transferir archivo. No se desplegó ni se tocó producción. Siguiente: autorizar subida al Preview, comprobar la versión y probar reproducción, cambio de selección, audio y móvil real. El Dot Acer puede recoger los candidatos de esta rama con su sesión autorizada; no crear ramas paralelas para coordinación ni desplegar a producción antes de QA.
