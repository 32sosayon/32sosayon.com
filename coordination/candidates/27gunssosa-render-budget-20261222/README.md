# 27gunssosa: coste del coleccionable y tiempo de carga

Parche sobre el candidato timeout ya respaldado. Conserva su visor model-viewer, rotación manual, alternativa de descarga y reintento. Añade tiempo transcurrido en el dispositivo por intento y por fase si se puede distinguir, calculado localmente con performance.now(): importación (puede estar en caché), luego creación y carga del modelo hasta el evento. No mide descarga por separado, FPS ni GPU. No almacena ni transmite medidas.

Presupuesto de la pieza existente comprobado desde el binario: 141.124 bytes (138 KiB redondeados), 1.936 triángulos repartidos en 3 primitivas y sin entradas de imagen/textura. No se duplicó la malla ni se anuncia LOD: hay un solo GLB, se monta a petición, sin giro automático y con shadow-intensity 0 (política declarada al visor, no medida en GPU). Si se reemplaza el asset, regenerar las cifras y actualizar su prueba.

Pruebas: `node --test render-budget.test.mjs` y `node ../artistas-preview/pruebas.mjs index.html ../artistas-preview/lafnn509/index.html`. No se abrió un navegador real: Chromium solo tiene wrapper sin binario y no había Firefox/Chrome instalados. Sin sesión, producción, red de prueba ni push.
