# Rayos32 — revisión Dot (sin modificar candidato)

Base comprobada: juego 0f8727b; módulo `19ab152df377e4e583d93f77857063c34b8e5f52`, parche `6ccfe790714bd96b0753732cd4459cc1814defc2`. Aproximación radial screen-space, no simulación de volumen. El demo WebKit reportado no prueba el juego completo ni rendimiento físico/gpu.

Hallazgos: `uSo` también porta luna (.085,.105,.15), por lo que suma .12 + L.y no garantiza sol; profundidad .99995 puede confundir geometría lejana con cielo; clamp UV repite bordes. 40 muestras × 2 tex a media resolución son ~7.8M taps por frame a 720×540, ~41.5M a 1080p, más destino HalfFloat y un pase.

Sugerencia: gate efectivo modo real, día (`cielo.u.uDi.value>.08`), sin espacio/viaje/interior ni modo surreal, y sample final sólo cuando rk>0. Evitar acumulación en UV offscreen; máscara casi exactamente depth clear, probar oclusión con geometría distante. Perfil bajo apagado; probar 24 samples a 1/3 como variante separada, sin prometer FPS. Mantener el shader surreal original exacto. Compatibilidad clásica: añadir módulo al registro estático, no usar importmap como requisito. Verificar A/B en juego real con cámara fija, sol visible/ocluido, noche/interior, fuera de pantalla, lluvia/surreal, mismos datos de escena y GPU/tiempos medidos por separado. No tocar Atlas ni portada; no publicar sin prueba.
