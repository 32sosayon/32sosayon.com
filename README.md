# Ascensión Cósmica — Experiencia Volumétrica 3D en Tiempo Real

Experiencia interactiva WebGL2 (raymarching en tiempo real sin dependencias externas) que te eleva desde un mar de nubes volumétricas iluminadas hacia mandalas de geometría sagrada, el espacio galáctico y un santuario habitado por entidades 3D SDF.

## Controles
- **W A S D**: Volar y desplazarse
- **Ratón** (clic en pantalla o arrastrar): Mirar en 360°
- **Espacio / C**: Elevarse / Descender
- **Shift**: Impulso hiperespacial
- **F**: Emitir pulso de resonancia (atrae orbes cercanos e ilumina el entorno)
- **1 · 2 · 3 · 4**: Saltar directamente entre las 4 dimensiones
- **P**: Activar/desactivar piloto automático
- **M**: Activar/desactivar audio procedural (Web Audio API)
- **H**: Ocultar/mostrar HUD

## Juego
`juego/`: **32SOSAYON**, juego web 3D propio de 32SOSAYON (publicado en 32sosayon.com/jugar/32sosayon/). Para Dot: configuración por juego en `window.CFG` de `juego/index.html`; motor común en `juego.js`, `cosas.js`, `espacio.js` y `real.js` (mundo real: edificios de OpenStreetMap por OpenFreeMap, leídos por `teselas.js`; interiores generados dentro de la planta real).
