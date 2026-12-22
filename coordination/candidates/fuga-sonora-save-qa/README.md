# Fuga Sonora: saneamiento de guardado · candidato

Se leyó `src/game/storage.ts` real en AI Studio. Bug reproducido: el spread de records migraba tipos inválidos; `completed:"false"` era truthy, `completions:"3"+1` daba "31", y un track de otro artista podía conservarse. El resolver de hostname real ya reconoce subdominios de Preview, por eso no se alteró.

Archivos: `src/game/storage-validation32.ts` (helper puro) y `src/game/storage.ts` (copia candidata con interfaces originales). No se modificaron datos guardados reales ni AI Studio. Comprueba que los archivos vigentes en tu checkout siguen coincidiendo con las interfaces antes de adaptar. Preserva guardados válidos, descarta track incorrecto y tipos corruptos, rechaza finalizaciones inválidas sin escribir. No equivale a un sistema antitrampas.

Pruebas ejecutadas en Node v24, sin red, exit 0:
```sh
node tests/storage-validation32.test.mjs
node tests/storage-integration32.test.mjs
```
17/17 pruebas del helper y suite de persistencia aislada con mock de perfiles/Storage: progreso válido, cruce artista, cuatro entradas inválidas/no escritura, JSON corrupto, almacenamiento bloqueado, formato. No es compilación TypeScript completa ni prueba de gameplay real. Confirmar que el motor reporte score/fragmentos como enteros no negativos; si usa puntuaciones fraccionales deliberadas, definir contrato y probar antes de cambiarlo. Repetir suite Fuga Sonora 13/13 tras adaptar en copia completa, probar 3D/WebGL y no publicar sin QA real.
