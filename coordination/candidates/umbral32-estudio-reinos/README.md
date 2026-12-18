# Estudio de Reinos · 32 Sosayón

Candidato independiente que acompaña [Umbral 32 de AI Studio](https://ai.studio/apps/f1266de0-a36e-46d2-9cd5-5a80510c4c87). No reemplaza Senda Abisal, Ciudad 32, GÉNESIS ni la portada. Abre `index.html` en un navegador; no necesita WebGL, instalación ni API. Al cargar no solicita cuentas, permisos, medios externos ni datos personales.

- **Reinos:** guía de ocho destinos y enlace directo al juego original.
- **Muse 32:** secuenciador propio de 16 pasos con tempo y audio sintetizado; se detiene al salir de la pestaña o al ocultar la página.
- **Postales:** renderer 2D determinista por reino, tres paletas y exportación PNG local.

## Evidencia y límites

El proyecto original abre en AI Studio. Su interfaz describe Avenida Juanita, Apex 32 GT-R y Apps 32; en el navegador de revisión abrió el respaldo 2D de ocho reinos. La exportación ZIP no llegó tras dos intentos. Su vista previa restringe el enmarcado al origen de Google, así que no se intenta saltar esa restricción. No se recuperó ni publicó la compilación 3D de esta revisión. No se comparten secretos, cámaras, servicios creativos ni sesiones de Google. Las herramientas de este candidato son nuevas, no una atribución de implementación a Gemini.

La prueba `node pruebas.cjs` requiere Playwright y Chromium. Verificó escritorio y toque en Pixel 7 emulado: los ocho reinos, ausencia de desbordamiento horizontal, render de paletas, descarga PNG, controles del secuenciador, inicio/parada y ausencia de excepciones JS. Capturas de la compilación ejecutada; no se validó en un Android físico ni se desplegó a producción.
