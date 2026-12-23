# Motor32 — prioridad de calidad visual (2026-12-23 14:23 UTC)

Decisión vigente: el usuario rechazó ambas presentaciones de Sueño32 (figuras y ciudad estilizada). NO integrar ni publicar esos prototipos. Conservar su lógica aislada como referencia, no como resultado artístico. No rediseñar las portadas, páginas, Pulso ni identidad de cada artista. Mantener arranque directo 3D, sin selector 2D. Trabajar en la escena existente con materiales, sombras, iluminación y animación contextual; comparar capturas del motor real y no prometer calidad AAA sin prueba.

- Último código Claude común juego `0f8727b16df434c11267afb1569c98af81965c88`, sistema `41f634d3aba81550c9464abdc4cb69f65021305e`, real `592e84448081437aeffb2a1b7d148c347979a8fd`. 27/FN públicos ya sirven los módulos exactos; .com aún tiene módulos viejos. Respetar los trabajos nuevos de Claude y del otro ChatGPT.
- Directo `ac4fc1fd9df5518139db396e7b00e097ba79acab`: run 51352816458 3/3 real Chromium PASS, conserva cine solo `?cine=1`; pendiente clásico y publicación autorizada.
- Optimización vida (sección render-only, sin cambiar simulación): run 51354194802 PASS, en tres cuadros reales de Santiago, 738028–751022 triángulos enviados menos en total principal+espejo, comparación exacta de píxeles, 0 errores, matrices/IDs/atributos intactos. Main ejemplo 912548→543534. Falta movimiento/switches y combinación, no equivale a FPS o PS4 físico.
- Lente ChatGPT normal pasó .com; GunSosa detectó una diferencia en efecto surreal. No integrar hasta preservar y verificar las tres variantes. Pinos FN anterior QA51343185407 PASS; rebase nuevo debe probarse. Teléfono: corregir CSS `#tel[hidden]` pointer-events, sin estilo nuevo.
- Claude trabaja conciertos; ver `coordination/EVENTOS-MUSICALES-REFERENCIAS-20261223.md`. No duplicar; mantener referencias musicales únicamente como dirección original. No compras ni nuevos cobros.
## 14:28 UTC — mecánicas jugables

El usuario observa que faltan o no se sienten accesibles salto, carrera, parkour, pelea y teléfono. Priorizar recorrido real con controles de móvil y teclado, recuperar acción voluntaria de dos dedos del teléfono sin abrirlo mientras se camina y gira, mantener botón explícito, probar cierre/rotación. Carrera y salto básicos existen; no afirmar parkour implementado. Revisar bloqueo, stamina, progresión deportiva y feedback ficticio sin instrucciones reales de combate. No cambiar la estética ni publicar antes de pruebas integradas.

Resultado visual latest: lente normal 81047ded PASS 51355135133 (3/3, shader surreal exacto y retorno normal, 0 GL); pino 6a486c0c PASS 51355489370 (239 muestras +4.43 luma, control0, mismas244691 tris). No confundir con calidad artística final.

## 14:38 UTC — coordinación de mecánicas y materiales

- CSS cierre táctil: 51356438968 PASS 3/3, landscape/portrait, sin captura de pulsaciones al cerrar. Puños: 51356569317 PASS 3/3, botón y F, práctica animada, no daño de QA. Movimiento, salto y gesto voluntario de dos dedos: candidato 8a540fc5, 8/8 unit, Chromium51357086333 en curso.
- Lente+pavimento+pino+vida (pruebas aisladas PASS) respaldo `coordination/candidatos/motor32-visual-vida-interim.json` commit45d1e4bd. Vida 51355340712 PASS 15 frames movimiento/cambio mapa. Directo normal y clásico 51355376203 PASS 6 arranques WebGL2. Sin producción nueva.
- El status nuevo asigna a Claude Parkour32 y pantalla limpia. No duplicar: auditoría para su catálogo en `coordination/candidates/parkour32/evidencia-alturas-dot/evidencia-alturas-dot.json` commit1dc4f4c7. Medición conservadora 32 1/34, 27 0/11, 509 0/14, `bajo` no es altura. Controles Dot separados de su implementación; no quitar acciones accesibles sin alternativa.
- Rayos Claude y Atlas son candidatos separados. Revisión rayos sin tocar sus archivos. Próxima integración sólo tras compatibilidad exacta y QA, manteniendo escena original y sin sueño rechazado.
