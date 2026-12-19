Atlas 32: mandos de conducción, candidato no publicado.
Base pública /jugar/atlas-prueba-32/: SHA-256 96d529cbd2502cf2f0cb84bb25b24435143fc80c9cf30a35b4f8ed12c44b8ea2.
WebGL por software, Chrome escritorio y Pixel 7 emulado: teclado, teclado+táctil, dos dedos, cancelación. Antes se reproduce el corte. No probado en teléfono físico.
Conservar la política CSP: se cambió únicamente el hash del script editado en el HTML. Antes de publicar, revisar también cualquier CSP que envíe el servidor.

## Reproducción en copia aislada
1. Guarda la base verificada como mandos-hora48/atlas.html desde la raíz de prueba.
2. Copia la base a atlas-mando-23/index.html y aplica el parche desde atlas-mando-23 con patch -p1 < mando.patch.
3. Sirve la raíz de prueba en 127.0.0.1:8767 con python3 -m http.server 8767 --bind 127.0.0.1.
4. Con Playwright instalado, ejecuta node atlas-mando-23/test.cjs; CHROME y PLAYWRIGHT_MODULE son opcionales.
No hay publicación automática. La escena de conducción gana los mandos independientes de Senda Abisal sin cambiar su mapa o cámara.
