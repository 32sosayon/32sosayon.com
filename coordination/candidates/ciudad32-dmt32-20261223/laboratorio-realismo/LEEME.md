# Laboratorio de realismo · Ciudad 32 (16 dic 2026)

Escena aparte (calle tipo Ciudad 32, misma luz, niebla, cámara y three.js r159 que el juego) para desarrollar y medir efectos antes de llevarlos al juego.

Archivos
- index.html + escena-lab.js: la escena. Parámetros: ?modo=antes|despues|ao, &hora=noche, &w=&h=, &cuadros=N.
- post32.js: el postproceso (módulo aparte, sin red). Es el que entra al juego en la ronda 16.
- integracion.html: el bucle del juego ya parchado sobre una escena mínima con InstancedMesh y sombras.
- captura.py: captura con WebKitGTK bajo Xvfb (WebGL2 por software, llvmpipe).
- capturas/: día y noche, antes y después, la oclusión sola y la prueba de integración.

Qué hace post32
- Oclusión de contacto (tipo Alchemy) con un pase propio de normal y distancia a media resolución: oscurece bases de muros, cordones, árboles y autos; los planos limpios quedan sin bandas.
- Resplandor suave de luces fuertes (ventanas, faroles, sol en vidrio), cadena de 5 niveles.
- Bordes suavizados (el juego no tiene antialias), viñeta y grano muy suaves. Mismo ACES y exposición del juego.
- Se autoapaga por partes si el juego baja de ~22 cuadros por segundo. ?post=0 lo apaga.

Medido aquí (960x540, WebGL por software, no es una tarjeta gráfica real)
- Día: 30 a 35 ms por cuadro sin post, 53 a 58 ms con post.
- Noche: 37 a 42 ms sin post, 64 a 67 ms con post.
En una tarjeta gráfica el costo debería ser mucho menor, pero no está medido.

Hallazgo: en este WebGL por software la textura de profundidad sale con poca precisión (bandas). Por eso post32 no la usa y dibuja su propio pase de normal y distancia.
Límites: el follaje con recorte por transparencia cuenta como sólido para la oclusión; las fotos y la repetición del juego siguen sin post.

Ronda 18 (17 dic): ?dmt=0..10 fuerza la profundidad del modo DMT (11 = hiperespacio), ?sol=frente pone el sol bajo delante para ver los rayos, ?soloDomo=1 muestra solo la cúpula. integracion18.html corre el código exacto de la receta sobre una calle recta (?cuadros=N&forzar=N). El modo viaje de r17 se quitó.
