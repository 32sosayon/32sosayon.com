# Bitácora para la rama ia32-auto (lista para subir cuando exista el repo)

Cada bloque es un commit. Rutas relativas a la raíz del repo: juego/ = este paquete.

## r13 · parque: suelo real, oclusión y cámara estable
- Pasto, tierra gastada y piedrecillas en la tarjeta gráfica (sin texturas nuevas); oclusión suave junto a 32 construcciones.
- Sombras ±64 m estables; niebla desde 120 m; volante y cámara suavizados (se reinician al reaparecer).
- Prueba: paridad PHP = Python (41 cambios); simulación de volante y cámara.

## r14 · ciudad: suelo sin repetición visible
- Manchas grandes de polvo, tierra y pasto seco según la posición real; rugosidad variable.
- Prueba: paridad PHP = Python (42 cambios).

## r15 · cielo: Órbita 32 con Saturno
- Integra saturno32.js (módulo aparte, sin red) dentro del script principal; el hash CSP se recalcula solo.
- La cámara del juego ve hasta 230 m: Saturno va a ~197 m con tamaño a escala (7,3° aparentes, igual que a 1800 m); borde lejano del anillo 225,5 m < 230.
- Sigue a la cámara cada cuadro; si falla, el juego sigue y marca data-saturno32="error".
- Prueba: simulación con three.js mínimo (posición, límites, sin red) y paridad PHP = Python (44 cambios, idéntico).
- Sin probar en pantalla: aquí no hay navegador para capturas ni FPS.

## r16 · laboratorio de realismo y postproceso post32
- Nuevo laboratorio-realismo/: calle tipo Ciudad 32 con la misma luz, niebla, cámara y three.js r159; capturas antes/después de día y de noche.
- post32.js: oclusión de contacto con pase propio de normal y distancia, resplandor de luces fuertes, bordes suavizados, viñeta y grano suaves; se autoapaga si va lento.
- En el juego: 2 cambios (definición junto a la exposición; el render principal pasa por post32 con respaldo al render normal). ?post=0 lo apaga.
- Prueba: WebKit con WebGL2 por software (capturas y ms por cuadro), bucle parchado con InstancedMesh y sombras sin errores, paridad PHP = Python (46 cambios, idéntico).
- Sin medir en tarjeta gráfica real.

## r17 · modo viaje psicodélico y nueva base del juego
- viaje32.js (módulo aparte, sin red): esferas de luz en la calle para recoger, combo hasta x9, récord guardado en el navegador, entidades de geometría que flotan, y "Brecha 32" con siete seguidas (15 s a fondo). Teclas Y (prende/apaga) y U (intensidad). ?viaje=0 lo quita.
- post32.js: etapa de viaje (caleidoscopio, onda lenta, separación de color hacia los bordes, tono que respira). Todo cambia a menos de 1 Hz; con "reducir movimiento" parte suave y sin caleidoscopio.
- Base: /jugar/index.html ahora abre "Senda Abisal: Órbitas". La copia de prueba lee Ciudad 32 Atlas en /jugar/ciudad32-77e0f10007c78719.html. La versión de Ciudad 32 de las rondas anteriores ya no está en el servidor.
- Anclas flexibles para esa versión: sombra (768 fija), exposición (se fija en 1,08) y arranque en "Detalle alto" con visual renovado.
- Prueba: 45 anclas revisadas una a una en el archivo del servidor (solo lectura); paridad PHP = Python (45 cambios + 3 opcionales, idéntico); prueba en WebKit con el código exacto de la receta: esferas aparecen en la calle y se recogen (630 pts en 240 cuadros), Brecha y postproceso activos.
- Sin medir en tarjeta gráfica real; en WebGL por software el post se autoapaga la oclusión (va a ~52 ms por cuadro).

Archivos: juego/herramientas/{realismo32.py,saturno32.js,post32.js,viaje32.js,hacer_receta.py}, juego/laboratorio-realismo/, juego/prueba32-juego/receta-1..4.txt
Nada de esto está en el sitio en vivo ni subido a Hostinger.

## r18 · modo DMT 32 (reemplaza al modo viaje) y rayos de sol
- Se quita entero el modo viaje de r17 (viaje32.js, esferas, caleidoscopio). Respaldo fuera del paquete, en descartado-r17/.
- dmt32.js (módulo aparte, sin red): parcha los materiales del juego por dentro (encadena los parches anteriores). En las paredes y calles aparece un patrón fractal y una retícula hexagonal en coordenadas del mundo; los edificios respiran; el mundo se curva hacia arriba y gira en espiral alrededor de la cámara. Las piezas grandes (suelo, calles) se parten en triángulos de 10 m como máximo para curvarse bien (copia propia, la original no se toca).
- Juego: puertas de geometría sagrada (hexagrama y anillo) sobre la calle, ubicadas con cerca(); cada una baja un nivel (0 a 10, fases Realidad → Hiperespacio). Sin cruzar en 14 s se sube de vuelta. En 10: 25 s de hiperespacio (cúpula calculada con templo fractal y seres). Récord en el navegador. Zumbido binaural suave opcional.
- Teclas Y (prende/apaga) y U (sonido). ?dmt=0 lo quita. Todo cambia a menos de 1 Hz; con "reducir movimiento" no gira y se mueve menos.
- post32.js: rayos de sol volumétricos entre edificios (pase a media resolución desde el sol en pantalla); sin caleidoscopio; la oclusión se salta mientras el mundo está curvo. Autoapagado: oclusión, luego rayos, luego todo.
- Prueba: laboratorio (profundidad 0, 5, 8, 10 y rayos con sol de frente) y código exacto de la receta en WebKit con WebGL por software: conduciendo por la calle se cruzan las puertas solas (profundidad 3 en 240 cuadros), Umbral forzado sin errores, ~60 ms por cuadro. Paridad PHP = Python (45 cambios + 3 opcionales, idéntico).
- Límite conocido: la sombra del sol no se curva con el mundo (quedan manchas de sombra desplazadas en profundidad alta). Sin medir en tarjeta gráfica real.

Archivos: juego/herramientas/{realismo32.py,saturno32.js,post32.js,dmt32.js,hacer_receta.py}, juego/laboratorio-realismo/, juego/prueba32-juego/receta-1..4.txt
Nada de esto está en el sitio en vivo ni subido a Hostinger.
