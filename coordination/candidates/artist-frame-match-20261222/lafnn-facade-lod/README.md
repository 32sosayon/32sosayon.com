# LaFnn — LOD1 estático de fachadas lejanas

Este candidato no sustituye el GLB de máxima fidelidad `lafnn-batched.glb`. Solo reduce los ocho bloques de viviendas lejanas con materiales de enlucido sin texturas (9, 13 y 14). Se parte de los dos GLB fuente de SHA fijada; `facade_lod.py` utiliza el parser/Writer existente de `lafnn-static-batches-local/batch_glb.py`.

## Reproducir

Desde esta carpeta, ejecutar `OPENBLAS_NUM_THREADS=1 python facade_lod.py` con NumPy, SciPy y Pillow ya disponibles. Escribirá únicamente `lafnn-facade-lod1.glb` y `qa-facade-lod1.json`. La generación falla antes de aceptar el archivo si no conserva las costuras UV, las caras centrales, la geometría protegida o los umbrales. No descarga nada. El original queda intacto.

El hull usa solo vértices originales de las caras centrales y todos los vértices de aristas de costura UV. Restaura exactamente los triángulos centrales y replica los UV de cada lado de las costuras orientadas; los nuevos triángulos conservan los UV de sus vértices fuente, con normales planas en los bevel simplificados. No se mezclan lados de las costuras. Hay interpolación nueva dentro de caras de bevel modificadas; no se afirma identidad total del sombreado.

## Resultado medido

- 8 fachadas: 1504 → 912 triángulos; reducción 39,36%. Escena completa: 29.916 → 29.324, 592 menos (1,98%).
- 272 aristas de costura UV exactas en ambos lados; 96 caras amplias (triángulos) exactas en UV/normales. Las 28 mallas distintas de los 3 grupos candidatos conservan todos sus atributos/índices exactos, incluido espejo 1.708 tri y espejo+interior 2.272 tri.
- La cámara, las luces y las definiciones de material no cambian.
- Máximo error bilateral de superficie muestreado: 0,004025 m (unidades de la escena, no escaneo físico ni cota Hausdorff continua).
- Proyección binaria de fachadas reflejadas en plano frontal de vidrio del espejo: IoU 99,8107% a 1280×720, 216 píxeles distintos. Directamente no son visibles porque están detrás de cámara. Cuatro proyecciones ortográficas, peor IoU 99,823%. Proyección binaria sin sombreado, oclusiones completas ni render de espejo.
- GLB 2.137.604 → 2.123.300 bytes. SHA candidato: `8041da0c3db3e8041fa2ceb4b9e0f2054c4cfeaf11fc67ce7e1f027c6ca3111d`.

Se conservaron todos los detalles de ventanas y entradas. Se inspeccionó otro grupo de ventanas lejanas; sus triángulos ultrapequeños no nulos hacen fallar la guarda del simplificador. No se debilitó ese umbral ni se hizo una eliminación ciega.

Esto no mide FPS, luces/materiales en Unity ni fotorrealismo. No activar LOD por distancia hasta verificar su aparición en el reflejo y hacer una comparación visual real. Mantener disponible el original; el umbral deberá basarse en error proyectado y no solo en distancia global.
