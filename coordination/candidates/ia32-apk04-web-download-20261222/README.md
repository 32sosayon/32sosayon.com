# IA 32 Android 0.4 · descarga privada de prueba

`index.html` autocontenido; exactamente 25.190 bytes de IA32-Android-0.4-debug.apk
embebidos, SHA-256 `9b09dc5724635af6da308de7e8d42aa8369f3b2db724fe8ef555fc41514be3f3`.
El archivo contiene únicamente bytes de la compilación 0.4 indicada; no accede
a Drive/Library, APIs, cuentas, red ni archivos de usuario. WebCrypto comprueba
longitud y hash antes de activar el enlace de descarga Blob. No se descarga
ni inicia instalador sin un clic/activación voluntaria; la página informa
«Descarga solicitada», no que Android haya guardado o instalado el archivo.
Si no hay WebCrypto (p. ej. contexto web inseguro) o el hash no coincide,
se bloquea. CSP por hashes, sin endpoints; mantener HTML intacto o recalcular
los hashes al editar script/estilo. No hacer público este candidato sin decisión
del coordinador.

Alternativa web `href="../"` se refiere a la página IA32 si el HTML va en
su subruta de descarga. Antes de publicar, comprobar que apunta al IA32 web
real; ajustar sólo esa URL relativa si el montaje es distinto.
No usar una URL privada de Drive/Library como ubicación pública de descarga.
Para 0.5 preview futura, construir un candidato nuevo con APK/hash verificados
y etiqueta/package ID diferenciados, no cambiar los bytes detrás de 0.4.

Reproducir (desde la raíz del workspace):
`python3 ia32-apk04-web-download-20261222/generate.py`.
Requiere el APK 0.4 exacto en `ia32-apk04-delivery/`; aborta si SHA distinto.
Pruebas: `node --test ia32-apk04-web-download-20261222/download.test.mjs`.
5 casos reales Node: bytes/Blob hash exacto, CSP/script sin red, click antes
de verificación bloqueado y click válido permitido, corrupción bloqueada,
WebCrypto ausente bloqueado. DOM simulado; sin Android ni navegador real
(Chromium del entorno carece de binario; no se instaló nada).

Advertencia de beta/firma debug: si Android rechaza actualización por firma,
cancelar, **no desinstalar** la app anterior con notas sin respaldar.
Los datos de una app o APK paralela no migran automáticamente. No se incluye
motor de inferencia, conexión al Acer, instalación automática ni permisos.
