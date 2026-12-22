# Unity-first: importador QA de tres GLB conocidos, sin paquete

En una copia de trabajo Unity, colocar Motor32GlbLodImporter.cs en Assets/Editor y Motor32VertexColorUnlit.shader en Assets. Esperar compilación y validar shader (ShaderLab unlit, sin garantía URP/HDRP ni prueba GPU). Menú manual Tools → Motor32 → QA → Import reviewed GLB LODs (new assets). Seleccionar carpeta con mesh.glb, lod-1200-compact.glb y lod-400-compact.glb, copiados de modelado-real-resultado y modelado-lod-real-local; no usar lod-120 ni intermedios. El candidato no duplica esos archivos.

Valida los tres hashes antes de crear assets; cada lote crea carpeta única en Assets y no sustituye assets existentes. La jerarquía editorial temporal se prepara en una escena de vista previa, se guarda como prefab y se limpia. No inserta el prefab en la escena activa ni corre al abrir Unity. Si falta shader, está marcado no compatible o falla la verificación, se detiene; una excepción durante la escritura elimina exclusivamente la nueva carpeta de ese intento.

Solo lee POSITION, COLOR_0 lineal e índices, comprueba límites y finitud, conserva triángulos, refleja Z y revierte winding. Si eliges normales recalculadas son para QA y el shader unlit no las usa; no recuperan normales originales. No se inventa UV, PBR o texturas.

Tamaño LODGroup = dos veces el radio de la esfera de caja original. Altura de pantalla inicial derivada de 10 m/20 m a FOV vertical 60°, culling al bajar de .001. No equivale a distancia exacta: depende de cámara, LOD bias, escala del prefab. JSON registra SHA, radio, niveles y error máximo bidireccional muestreado ≈0,01465/0,02832 metros GLB (sin escala física calibrada ni cota exacta). Validar visualmente escala, winding, color, transición y pipeline.

Prueba independiente: python3 -m unittest -q. Solo se probaron Python/NumPy y los archivos reales, no compilación C#, shader ni Unity Editor. Si el proyecto no admite la API de escenas de vista previa, adaptar antes de usar.
