# Motor32 · mapa, render y automatización propia (23 dic 2026)
Objetivo: globo con relieve, zoom por teselas, navegación de coordenadas preservada al entrar, misiones por zona e interiores generados/cargados por proximidad. Mantener identidad 32SOSAYON / 27gunssosa / LaFnn509. No vender un planeta escaneado cuando un lugar sólo tiene geometría aproximada.

## Referencias oficiales, no dependencias obligatorias
- [Nanite, UE 5.9](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine): geometría virtualizada, detalle según pantalla y clusters. Requiere capacidades modernas; no afirmar Nanite nativo en WebGL/PS4.
- [World Partition](https://dev.epicgames.com/documentation/unreal-engine/world-partition-in-unreal-engine): celdas espaciales que entran/salen según la posición; capas e HLOD.
- [PCG](https://dev.epicgames.com/documentation/en-us/unreal-engine/procedural-content-generation-framework-in-unreal-engine) y [PCG en World Partition](https://dev.epicgames.com/documentation/unreal-engine/using-pcg-with-world-partition-in-unreal-engine): poblar biomas/interiores por reglas deterministas, no duplicar miles de actores.
- [PCG GPU](https://dev.epicgames.com/documentation/unreal-engine/using-pcg-with-gpu-processing-in-unreal-engine): cómputo paralelo para tareas compatibles; preparar en CPU si la GPU/navegador no lo permite.
- [Lumen](https://dev.epicgames.com/documentation/unreal-engine/lumen-global-illumination-and-reflections-in-unreal-engine) y [City Sample](https://dev.epicgames.com/documentation/en-us/unreal-engine/city-sample-project-unreal-engine-demonstration): iluminación, reflejo y ciudad procedural; adoptar lightmaps, sondas y reflejos acotados como aproximación ligera.
- [Road to UE6](https://www.unrealengine.com/news/the-road-to-ue-6) (objetivo Early Access fines 2027; desarrollo, no versión final): Scene Graph, Verse, interoperabilidad y MCP para modelos diversos. No dependemos de promesas ni copiamos componentes.
- [Unity 6.7 LTS](https://unity.com/blog/unity-6.7-lts-is-now-available): Surface Cache GI, compresión neuronal de texturas y CLI. [Unity 7 roadmap](https://unity.com/news/unity-7-roadmap-revealed-at-unite-seoul): próximos avances de iluminación y flujos.
- [Unity GPU optimization](https://unity.com/how-to/gpu-optimization) y [LOD](https://docs.unity.com/en-us/engine/6000.7/manual/analysis/graphics-performance-profiling/lod/level-of-detail): instancing, culling y detalle de pantalla. [Sentis](https://docs.unity.com/en-us/engine/6000.6/manual/packages-list/packages-all/pack-safe/com-unity-ai-inference): inferencia local, cuantizar/dividir por frames; usar modelos sólo donde funcionen de verdad.

## Traducción para Motor32
1. Sector/quad-tree geográfico, límites de memoria, datos de altura de licencia verificada, LOD por error en pixeles y culling antes del draw. Mantener coordenadas, fuente y calidad/geometría real o aproximada por tesela.
2. Mismo índice de sectores sirve al globo, HUD y mapa de misiones. Zoom, selección en suelo, capas de interior; cuando no hay geometría de un lugar, error o aproximación explícita, nunca afirmar Street View real.
3. Interiores por puerta/planta/ID estable. Exterior refleja profundidad y carga módulos reales sólo cerca; escaleras/ascensores y rutas válidas con colisión, nav de NPC y persistencia de objetos. Separar datos y representación; preservar entradas existentes.
4. Geometría: agrupar y cullar mallas, LOD estático precalculado conservando silueta UV/material. Instancias de vegetación/coche/props. PBR texture atlases/mips y baked lightmaps + luces dinámicas presupuestadas; sombras y reflejo cerca. No llamar RTX/Nanite real a aproximaciones.
5. IA32 como coordinador de recetas de escena, pruebas y revisión con Qwen/DeepSeek/Mistral/Claude/Gemini/Astra existentes. Contrato de datos común, propuestas no ejecutadas automáticamente sin validación. CPU lógica/streaming, GPU render sólo si disponible; cero gastos nuevos.
6. Medir frame-time p50/p95, memoria, draw calls, tris de mundo antes del postprocess, captura de canvas, pruebas de control y colisiones. Geometría original WebGL1 32 redujo culling en vista de muelle 64.644→4.912 con diferencia máxima 5 píxeles/230.400 (EGL) y prueba Chromium real; no PS4 física. Full classic WebGL2 3/3, ~260–366k tris juego: siguiente foco de optimización.

## Implementación incremental
- Primero navegación/descenso exacto y rollback, mapa/HUD con misiones locales. Validar 3 destinos y falla de datos.
- Luego streaming por sectores + presupuesto de celdas, sin alterar colisiones. Comparar capturas del original de 3 artistas.
- Luego un interior con puertas, muebles y NPC (prueba entrar/salir y persistir); sólo después multiplicar.
- Unity validación de arte/import y materiales cuando se pueda ejecutar realmente; exportar datos abiertos a Motor32 final. No afirmar ejecución Unity por una prueba de browser.

## Generación de mallas asistida (revisión 23 dic 2026)
- [TripoSR](https://github.com/VAST-AI-Research/TripoSR): fuente/pesos MIT; reconstrucción objeto desde una imagen, no escaneo exacto. El README estima ~6 GB VRAM configuración por defecto; no descargar ni iniciar Colab tarifado sin permiso.
- [TRELLIS](https://github.com/microsoft/TRELLIS): código y modelos mayoritariamente MIT, representaciones 3D incluidas mallas y gaussianas; dependencias CUDA. Comprobar licencias de subcomponentes (y permiso de imagen) antes de redistribuir. No contar como ejecutado.
- [Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2): geometría/texturizado separado, licencia del modelo no comercial en esta versión; no usar para el producto monetizado sin licencia compatible, revisar versión exacta.
- [Meshy](https://docs.meshy.ai/en): imagen/texto, remallado y exportación GLB. APIs consumen créditos ([tarifas](https://www.meshy.ai/api)); no activar ni contratar. Su salida es un activo de autoría, no una dependencia de ejecución del juego.
Malla propia: imagen autorizada -> geometría aproximada -> limpiar/topología/colisiones -> baking de normales/albedo y LOD -> GLB compacto -> medir silueta/material/VRAM y juego real. Blender/Unity sirven para elaborar/validar, el resultado final Motor32. No usar activos sin permiso comercial claro. Enviar a IA32 una receta de trabajo reproducible y a Claude sólo información pública autorizada. No afirmar generación ejecutada ni fotorrealismo de una captura aislada.
