# Fuga Sonora · QA V3 (candidato, no desplegado)

Parche incremental sobre `../fuga-sonora-save-qa-v2/`. No representa el código íntegro del juego ni sustituye una compilación de AI Studio.

## Cambios
- Al cargar, si la identidad explícita de un guardado no corresponde al perfil activo, se devuelve el estado inicial de ese perfil sin escribir ni importar avances/ajustes del otro.
- Se mantienen guardados antiguos sin metadato profileId y la validación independiente de pistas.
- Se mantienen los límites de fragmentos/puntuaciones y recuperación de QA V2.

## Reproducir verificación aislada
Copiar QA V2 a un directorio de pruebas, superponer los dos archivos de V3 conservando sus rutas, ejecutar en dicho directorio con Node 24:
```sh
node tests/storage-validation32.test.mjs
node tests/storage-integration32.test.mjs
node tests/storage-limits32.test.mjs
node tests/storage-multisession32.test.mjs
```

Resultados en Node v24.24.0: 17/17 pruebas del helper, integración aislada OK, 15/15 suites de límites, 6/6 procesos separados con Web Storage nativo persistente en archivo temporal. Las seis fases comprueban guardados iniciales, recarga, aislamiento al copiar JSON entre perfiles, corrupción/denegación de escritura, recuperación y nueva recarga. Los perfiles del test son fixtures del contrato de claves/IDs observado en el original, no una exportación completa. No hay WebGL, Unity ni navegador real en estas pruebas.

Original intacto; copia QA AI Studio continúa bloqueada en la carga del código según última comprobación. No se gastaron llamadas Gemini ni se desplegó. Pendiente: obtener la fuente completa, aplicar en la copia QA, ejecutar compilación/verificación propias del juego y probar guardado en navegador real.
