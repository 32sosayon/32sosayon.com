# Opus 5.6 High: arquitectura candidata de splats Motor 32
22 dic 2026. Consulta real en Claude Pro existente, una sola respuesta, no contratación, sin créditos nuevos ni archivos/credenciales. [Conversación](https://claude.ai/chat/7b1b05fe-fc72-3a42-ab43-826f0d00b08e). No se ejecutó el motor, ni se verificó el rendimiento ni el render del PLY de TripoSplat. Modelo consultado mostrado en selector: Opus 5.6 High.

## Diseño propuesto
- Parser de PLY por nombres de propiedad, esquema acotado y validación de datos; no asumir 3DGS SH3 para todos los PLY. Escala exponencial, opacidad sigmoid y cuaternión unitario únicamente si la convención PLY está documentada; no aplicar ciegamente a otros formatos. 32 bytes/splat = 1 MiB para 32768, 8 MiB para 262144.
- Layout little endian: 0 xyz f32×3, 12 RGBA8, 16 cuaternión smallest-three (10:10:10:2), 20 log-scale u16×3, 26 tile u16, 28 flags/índice u32. Registrar escalas cuantización y rangos por recurso/tile, probar ida/vuelta; SH1 opcional en buffer separado; DC en modo liviano.
- Tiles Morton ~1024 splats con límites conservadores de elipsoide 3sigma; culling frustum y tamaño proyectado. LOD 1, 1/4, 1/16 con histéresis; fusionar momentos/opacidad es aproximación, no garantiza equivalencia. Orden global de profundidad 16-bit estable (worker Rust/WASM, buffers transferibles) con actualización por movimiento; evitar ordenar solo tiles. Quads instanciados WebGL2, límite de radio y overdraw para iGPU.
- Mallas opacas glTF/PBR con profundidad. Splats orden descendente profundidad cámara, test activo, escritura desactivada, blending premultiplicado ONE, ONE_MINUS_SRC_ALPHA. Profundidad de centro aproximada (intersecciones y transparencias complejas no exactas). **No asumir espacio sRGB de mezcla**: hacer explícita convención del dataset, controlar transferencia de color y comparar contra render de referencia. Preferir composición lineal donde proceda y tone mapping único; no doble gamma. No afirmar que una única convención siempre representa 3DGS.
- Radiancia splats unlit (luz horneada), no es PBR ni relighting físico; exposición/tinte etiquetado como aproximación. Colisiones únicamente proxies GLB separados, nunca inventar colisiones a partir de splats. 
- Fallback 262k@720p →131k resolución 0.75 →32–65k@540p grado DC; sin WebGL2 caída a imagen prerenderizada claramente marcada.

## Pruebas y metas propuestas (no medidas)
- Escenas de 32k/131k/262k, fixture sintético y escena con licencia/sha de bytes; cámara determinista, 120 frames calentamiento + 600 medidos ×5, luego 10 minutos térmicos.
- Comparar PSNR/SSIM/LPIPS contra render float32 del mismo PLY y grado SH para medición de compresión; por separado evaluar fotografías retenidas (no confundir calidad de reconstrucción y calidad de comprimido).
- Metas: p95 <=33.3 ms tras thermal test; PSNR >=35dB y SSIM >=.97 **sin LOD y mismo SH**; memoria recursos splats <=32MiB, delta RAM <=150MiB, sin crecimiento sostenido/NaN/crash/popping/costuras/halos. Informar p99, tiempo de orden y GPU timer si soportado; VRAM WebGL asignación calculada, no medidor real. Linux PSS, Android dumpsys meminfo.
- Primera implementación: parser/fixtures, render 32k + referencia; luego orden estable, escena oclusión, tiles LOD, dispositivos reales. No calificar como implementado antes de prueba.

## Licencias comprobadas de manera separada
- https://github.com/mkkellogg/GaussianSplats3D/blob/main/LICENSE — MIT, conservar aviso.
- https://github.com/nianticlabs/spz/blob/main/LICENSE — MIT, conservar aviso.
- https://github.com/graphdeco-inria/gaussian-splatting/blob/main/train.py — código oficial indica investigación/evaluación no comercial; no reutilizar en motor comercial sin permiso. No se copió código.
Las demás licencias sugeridas de memoria por Claude quedan sin verificar; revisar LICENSE de commit elegido, dependencias y derechos de escena/pesos antes de distribución. 
