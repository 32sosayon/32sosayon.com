# 32SOSAYON · Ascensión DMT V2

Motor WebGL2 multipase reconstruido para una transición continua entre un entorno físicamente creíble y una experiencia DMT psicodélica extrema.

## Arquitectura

- **Pass 1 · escena física:** terreno procedural multiescala, océano Fresnel, espuma costera, atmósfera, nubes volumétricas, estrellas, agujero negro con lente gravitacional y entidades SDF orgánicas.
- **Pass 2 · postproceso cinematográfico:** exposición, ACES, bloom, aberración cromática, distorsión perceptual, grano, viñeta y color no lineal.
- **Historial temporal ping-pong:** rastros y persistencia visual aparecen gradualmente en estados DMT altos sin contaminar la realidad base.
- **Calidad adaptativa:** resolución interna, presupuesto de raymarch y textura 3D se ajustan a móvil/escritorio.
- **Puente Godot Forward+:** posición, cámara, FOV, impulso, resonancia, nivel DMT, galaxia y agujero negro se sincronizan con el proyecto de Godot.

## Controles

- **WASD / flechas:** desplazamiento y orientación.
- **Ratón o táctil:** mirar.
- **Clic / X:** disparo de plasma.
- **F / Pulso:** onda de resonancia.
- **Shift / Impulso:** aceleración.
- **P:** piloto automático.
- **M:** audio procedural.
- **Viaje:** regula la fuerza máxima de la transformación perceptual.
- **Calidad:** Auto, Rápida, Equilibrada, Alta o Ultra.

## Diseño visual

La escena no empieza como “neón psicodélico”. Primero conserva materiales, profundidad, bruma, agua, luz y contraste plausibles. La deformación espacial, el color iridiscente, las entidades y la persistencia temporal aumentan con altitud, resonancia, proximidad y eventos, de modo que el viaje se siente como una ruptura progresiva de la realidad.

## Estructura

```text
index.html
styles.css
src/
  main.js
  world.js
  adaptive.js
  audio.js
  bridge.js
  noise3d.js
  shaders/
    fullscreen.vert.glsl
    scene.frag.glsl
    post.frag.glsl
godot/
  project.godot
  scenes/Main.tscn
  scripts/CosmicWorldController.gd
  scripts/FrameSyncServer.gd
```
