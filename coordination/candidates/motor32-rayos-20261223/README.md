# Candidato: rayos de sol para el motor común Motor32 (23 dic 2026)

Estado: candidato, no publicado. Sin despliegue. Para coordination/candidates/ en 32sosayon/32sosayon.com.

Qué hace: en el modo real del juego (CFG.real), cuando miras hacia el sol, suma rayos de luz que bajan entre los edificios.
Usa el color y la profundidad que el juego ya dibuja (rt.texture y rt.depthTexture), a media resolución, 40 muestras.
Se apaga solo si el sol queda detrás de la cámara, fuera de la pantalla o es de noche (color del sol de cielo.js muy bajo).

Base: 32sosayon/32sosayon.com main 7a8ef7ff61791c27f993442c5dfdb847aaeae362, juego/juego.js blob 0f8727b16df434c11267afb1569c98af81965c88.
El motor común es el mismo en las tres ediciones, así que el mismo cambio sirve para 32SOSAYON, 27gunssosa y LaFnn509 (cada una conserva su escenario).

Archivos
- juego/rayos32.mjs: módulo nuevo (sin red ni archivos).
- juego.js.patch: 7 cambios pequeños en juego/juego.js (import, creación, uniforms tR y rk, talla, paso en dibuja, suma en la imagen final).
- prueba.html: prueba aislada con three r170 del repo (render target multimuestra con textura de profundidad, igual que el juego).
- capturas/rayos-con.png y rayos-sin.png.

Cómo aplicarlo
  git checkout -b candidato/rayos32 coordination/live-dev   (o sobre main en la revisión indicada)
  cp juego/rayos32.mjs juego/ && git apply --3way juego.js.patch   (desde la raíz del repo)
Si juego.js cambió desde la base, aplicar a mano: son 7 líneas con anclas únicas.

Para correr prueba.html: copiarla junto a juego/ (usa ./lib/three.module.min.js y ./rayos32.mjs) y servir por HTTP.

Probado
- Sintaxis de ambos archivos (node --check).
- prueba.html en WebKit con WebGL por software: los rayos se ven al mirar al sol, sin errores de WebGL (gl=0), y desaparecen con ?rayos=0.
No probado
- Dentro del juego completo, ni en GPU real, Android o PS4.
