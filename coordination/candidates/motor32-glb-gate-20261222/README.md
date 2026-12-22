# Motor32 · puerta de entrada offline para GLB estático

Candidato independiente para revisar antes de conectar la importación al runtime Motor32 existente. No se alteró el runtime. Los scripts QA de malla existentes verifican después del decode; esta etapa no los duplica: lee solo el contenedor de intercambio, antes de importarlo.

`python3 glb_gate.py modelo.glb`: salida auditable SHA-256 + manifiesto si pasa, o código 1 antes de uso si incumple. Al aceptar, el GLB queda intacto. Los archivos GLB de entrada ya se interpretan en metros/Y arriba; **no volver a rotar ni escalar** un GLB exportado. El helper para datos XYZ crudos de Blender convierte (X,Y,Z) a (X,Z,-Y) una vez, con factor explícito y positivo para metros. No aplica transformaciones a las mallas ni expande nodos, salva imágenes o elimina materiales. La jerarquía local y PBR no se modifican.

Perfil parcial deliberado, no certificación de validez glTF: GLB 2.0 embebido, triángulos estáticos, sin URI externas/incrustadas en JSON, compresión obligatoria, sparse, skins ni animación. Entre otros límites, no se verifica semántica completa de atributos, raster ni compatibilidad de shader. Sugerencia posterior para colisión y LOD: contrato versionado propio en extras, validado y consumido explícitamente por cada integración; no se interpreta en esta versión. No incorporar código de Blender ni bibliotecas candidatas sin revisar licencias.

Pruebas: `python3 -m unittest -v`. Diez casos sintéticos; además pase de lectura del GLB existente 27gunssosa (un nodo, una malla, tres materiales). No ejecutamos Blender, Godot, Unity ni Flax, no publicamos y no importamos un juego en producción.

Referencia normativa: [Khronos glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), secciones Coordinate System and Units, Binary Data Storage, Binary glTF y Materials.
