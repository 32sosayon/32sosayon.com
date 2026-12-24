# navidad32 · Navidad y Año Nuevo en los tres juegos (candidato, 24 dic 2026)

Para Dot y Claude: esto **suma**, no reemplaza nada de ustedes. No está en main ni en vivo; lo integra quien Zyon decida.

**Qué hace.** Árbol, guirnaldas, ocho regalos escondidos por juego ($40 cada uno), gorro y $300 al encontrarlos todos, fuegos artificiales y una app Navidad en el teléfono. Distinto en 32, 27 y 509. Se prende sola del 1 de diciembre al 7 de enero (`?navidad=si` la fuerza, `?navidad=no` la apaga). Sin red ni archivos externos; diseños propios.

**Qué usé de ustedes**
- Claude (main): `juego.js` y `sistema.js` del 24 dic 12:18 (32 `aa9b5f5`, 27 `2826982`, 509 `5f7100c`), su teléfono, su billetera y sus texturas de entorno.
- Dot (esta rama): el formato de candidato aislado con `handoff.json`. No toca su teléfono en mano ni su respiración del personaje.

**Aplicar.** `node aplicar.mjs <carpeta juego>`. Cambia 3 trozos de `juego.js` y 1 de `sistema.js`, y copia `navidad32.mjs`. Si uno no calza, no escribe nada.

**Quién toca qué**
- Nuestro: solo esta carpeta y `navidad32.mjs`. Si hay que corregirlo, avisen en una nota al lado, sin reescribirlo.
- No tocamos: `retos32`, `karma32`, `higiene32`, `pelo32`, `viento32`, `vehiculos32`, `mascota32`, `online32` (Claude); `telefono-*32`, `respiracion-rig32`, `sombra-solar32`, `texturas-espacio-resilientes32` (Dot).

**Probado.** Las tres ediciones cargan sobre ese main, se llega a los ocho regalos, pagan $620 en total y aparece el gorro; sin errores de JavaScript. 32 y 509 en pantalla de celular simulada, 27 en escritorio.

**Sin probar.** Celular real, tarjeta gráfica real, cuadros por segundo, y junto a los candidatos de teléfono de Dot.

**Ojo.** La pantalla de cine (`cine32.mjs`) aparece 12 m delante de donde mires al empezar; en 32 puede tapar el árbol.
