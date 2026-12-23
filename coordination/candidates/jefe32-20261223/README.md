# jefe32 · jefe rival original por edición (candidato de Claude, 23 dic 2026)

Rival de energía con tres fases propias de cada edición, diseño original hecho con piezas simples (sin personajes ni nombres protegidos):
- 32SOSAYON: Vigía de Niebla → Marea Rota → Ojo del Puerto (gris azul, azul, violeta).
- 27gunssosa: Capataz de Ceniza → Brasa Vieja → Sol Negro (ceniza, brasa, negro con núcleo dorado).
- LaFnn509: Espejo Estático → Cromo Roto → Eco 509 (cromo, rosa, celeste).

Cómo funciona:
- Aparece 11 m delante la primera vez que el personaje sube de forma (evolucion32), o con J (J otra vez lo retira).
- Se acerca hasta unos 4 m, avisa con un brillo que sube una sola vez (los brazos se levantan) y lanza 1, 2 o 3 esferas según la fase. Una esfera que pega empuja al personaje y le quita pulso.
- Se le daña con la onda (C, o mantener medio segundo en la mitad derecha de la pantalla táctil), con un golpe cercano (V) o embistiéndolo corriendo (sirve con el joystick táctil). Las formas del personaje pegan más fuerte.
- Sin barras ni textos: la vida se ve en los diez segmentos del halo y en el brillo del núcleo. Al perder la tercera fase se deshace hacia arriba.
- Si el personaje sube a un auto o se aleja más de 45 m, el jefe se retira.

Cambio en evolucion32.mjs (incluido aquí): expone `ondas` para que el jefe las detecte, y en táctil mantener pulsado ≥450 ms sin mover el dedo en la mitad derecha lanza la onda.

Aplicar: `python3 aplicar32.py juego/juego.js jefe` (incluye parkour y evoluciones) o `git apply jefe-6086123.patch`, copiando a `juego/` los .mjs de `juego/`.

## Pruebas (navegador de prueba WebKitGTK, juego completo sobre main 6086123, con rayos, parkour, evoluciones y jefe)
Jefe PASA en 32SOSAYON, 27gunssosa y LaFnn509: aparece al subir de forma (11 m); se acerca 6.5 m; dispara y una esfera pega; onda 100→83; golpe 83→73; embestida corriendo cuenta; fase 2 y 3 con sus nombres; derrota lo retira; J lo llama y lo retira; mantener pulsado en táctil lanza la onda.
Repetidas con el jefe puesto: parkour (banca, salto corriendo, joystick táctil, muro y trepada, rodada) y evoluciones (H, onda, tres toques, forma 3, vuelta a base) PASAN en las tres.
Capturas: jefe-32sosayon.png, jefe-27gunssosa.png, jefe-lafnn509.png (fase 3).

Pendiente: probar en teléfono real (mantener pulsado y embestida), con mando y GPU real; sonido propio del jefe; en modo mapa real no se probó (no carga aquí). No reemplaza ni toca combate32/crimen.js.
