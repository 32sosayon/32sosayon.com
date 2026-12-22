# Motor32 · Imagen a 3D, panel candidato
Ubicación propuesta: dentro de Director IA → Herramientas en 32sosayon, como panel opcional con sus estilos delimitados. Puede montarse el main y su módulo por separado en la copia de esa página, o abrir el candidato local. No se editó la página real ni se verificó identidad visual directa: la lectura HTTP de esa ruta agotó el tiempo. Servir por HTTP local, p. ej. `python3 -m http.server 8099 --bind 127.0.0.1`.

Normaliza la selección solo para previsualizar, no genera un GLB. El selector futuro está deshabilitado; no se envían imágenes, no hay inferencia, y el botón de guardar recupera los bytes del GLB que la persona eligió. La vista muestra una nube muestreada de vértices del primer fragmento en coordenadas locales, con giro manual: no reconstruye caras, escena, materiales o animación, ni sustituye al validador GLB completo. No se accede a archivos sin que el usuario los seleccione. Los recursos de esta página son locales.

Seis pruebas `node --test`, incluida la lectura del GLB local existente de 27gunssosa sin copiarlo ni cambiarlo. HTTP local de los cuatro recursos devuelve 200. Sin prueba visual de navegador/GPU, sin backend, permisos, API, costo o publicación.

Test portátil actualizado por coordinador: fixture GLB sintético de tres vértices generado en el propio test; no requiere copiar assets del artista. El pase previo con GLB real se conserva como evidencia local separada.
