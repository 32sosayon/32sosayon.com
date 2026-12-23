# Parque Juan Pablo II · paquete de la copia de prueba (rondas 13 a 18, 17 dic 2026)

Qué trae
- prueba32-juego/: la carpeta completa de 32sosayon.com/prueba32/juego/ tal como quedaría.
  - index.php: lee Ciudad 32 Atlas (/jugar/ciudad32-77e0f10007c78719.html) sin cambiarlo, le aplica la receta y entrega la escena parchada. Desde el 17 dic /jugar/index.html abre otro juego (Senda Abisal).
  - receta-1..4.txt: el parche (45 cambios + 3 opcionales). Reemplazan las 4 que hay hoy en el servidor.
- laboratorio-realismo/: escena aparte para desarrollar y medir el realismo, con capturas antes y después.
- parque-real/: borde real del parque (OpenStreetMap, consulta 2026-12-06), plano del sector y notas.
- herramientas/: realismo32.py (el parche en Python), saturno32.js, post32.js y dmt32.js (los lee realismo32.py), hacer_receta.py (arma la receta) y el puente IA32.

Escena base: es /jugar/ciudad32-77e0f10007c78719.html del sitio (5,8 MB). No va dentro del zip: el index.php la lee en vivo y no se modifica.

Qué cambia en el parque (sin tocar el trazado)
- Suelo con pasto fino, tierra gastada y piedrecillas, hecho en la tarjeta gráfica (sin texturas nuevas).
- Oclusión ambiental suave junto a las construcciones que tocan el parque.
- Sombras en un cuadro de 128 m que no tiemblan; niebla que empieza a 120 m.
- Suelo de toda la ciudad sin repetición visible: manchas de polvo, tierra y pasto seco según la posición.
- Órbita 32: Saturno con anillos en el cielo, al noreste y bajo, siempre a la misma distancia de la cámara (no se acerca al caminar). No tapa edificios cercanos.
- Postproceso nuevo: sombra de contacto en bases de muros, cordones y árboles; resplandor de ventanas y faroles; bordes suavizados. Se apaga solo si el equipo va lento; ?post=0 lo quita.
- Volante y cámara sin tirones. Exposición fija en 1,08.
- Rayos de sol entre edificios (luz volumétrica) cuando miras hacia el sol; se apagan solos de noche o si el equipo va lento.
- Modo DMT 32 (reemplaza al modo viaje, que se quitó entero): la ciudad misma cambia. Cruzas puertas de geometría sagrada que aparecen sobre la calle y bajas de profundidad 0 a 10: las paredes y calles muestran un patrón fractal y una retícula hexagonal que respiran, los edificios ondulan, el mundo se curva hacia arriba y gira en espiral, y en 10 se abre 25 s el hiperespacio (cielo calculado con templo fractal y seres). Si dejas de cruzar, vuelves despacio a la realidad. Arriba al centro: profundidad, fase y récord, con botón para volver. Teclas: Y prende/apaga, U zumbido binaural suave. ?dmt=0 lo quita. Sin destellos; con "reducir movimiento" no gira.

Cómo probarlo
1. Subir el contenido de prueba32-juego/ a public_html/prueba32/juego/ (reemplaza las 4 recetas).
2. Abrir https://32sosayon.com/prueba32/juego/?diag=1 : debe decir 45 cambios y 3 opcionales.
3. Abrir https://32sosayon.com/prueba32/juego/ y entrar a Avenida Juanita; el parque queda al oeste.
Probado en WebKit con WebGL por software (capturas en laboratorio-realismo/capturas/dmt-*.png y rayos-*.png) y paridad PHP = Python. Sin medir en tarjeta gráfica real.

Ver BITACORA-GIT.md: commits listos para la rama ia32-auto.
