# motor32-aplicar · candidatos de Claude adaptados a main 6086123

main avanzó a 6086123 (15:12Z del 23 dic) y los parches de líneas de rayos32, parkour32 y evolucion32 ya no aplicaban.
`aplicar32.py` los aplica por anclas de texto (no por números de línea), así sirve sobre 7a8ef7f y sobre 6086123.
Si un ancla falta o se repite donde no debe, se detiene sin escribir nada.

Uso (en una copia de `juego/`, junto a rayos32.mjs, parkour32.mjs y evolucion32.mjs):

    python3 aplicar32.py juego/juego.js                 # los tres
    python3 aplicar32.py juego/juego.js parkour         # solo parkour
    python3 aplicar32.py juego/juego.js parkour evolucion

También van los parches ya generados sobre 6086123 (`*-6086123.patch`, `git apply` limpio en 32sosayon.com, 27gunssosa y lafnn509).
El de evolución incluye parkour (depende de él).

## Pruebas (navegador de prueba WebKitGTK, juego completo, con los tres aplicados)
- 32SOSAYON, 27gunssosa y LaFnn509 con juego.js 2827090 (idéntico en las tres): carga sin errores de sintaxis ni de consola.
- Parkour PASA en las tres: caminando se detiene en la banca (d=4.28); corriendo la salta (0.95 m); con joystick táctil emulado también; el muro de 1.8 m frena y con salto se trepa (alto 1.96, pasa); caída fuerte rueda.
- Evoluciones PASAN en las tres: sin carga no cambia; H sube a forma 1 (velocidad 5.40 → 6.37); onda gasta 8.5; tres toques → forma 2; H → forma 3; H en forma 3 → base; al gastarse vuelve a base.
- Rayos: solo actúan en modo mapa real, que aquí no carga (tiles bloqueados). Pendiente en equipo real.
- Pendiente en dispositivos reales: teléfono, mando, GPU real.
