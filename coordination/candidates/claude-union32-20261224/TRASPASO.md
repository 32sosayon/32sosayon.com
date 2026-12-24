# TRASPASO · juegos 32, 27 y 509 (24 dic 2026)

Para Dot, IA32, Colab y el otro Claude. Zyon pidió que sigan ustedes. Nada de esto está en `main` ni en vivo: pasarlo ahí espera el sí de Zyon.

## Para Dot
Zyon te pide esto. Si tienes acceso a su equipo Linux:
1. Deja Ollama abierto y corre `ollama pull qwen2.5-coder:3b`.
2. `git clone -b coordination/live-dev --depth 1 https://github.com/32sosayon/32sosayon.com.git ia32`
3. `cd ia32/coordination/candidates/claude-union32-20261224/cola && python3 ia32-cola.py`
4. Lee las propuestas de `cola/propuestas/`, prueba las buenas en una copia y súbelas como candidato a esta rama.
5. Cuando la cola se acabe, agrega tareas chicas a `tareas.json`.

Solo propuestas: nada a `main` ni en vivo. Si no llegas al equipo de Zyon, no busques otra entrada: anótalo en Avance y sigue con los pasos de Pendiente.

## Quién hace qué (24 dic, tarde)
- **Este Claude (juegos unidos):** esta carpeta. Ahora: movimiento, clima sobre el personaje e historia dentro del juego.
- **Otro Claude (main):** teléfono, vida y daño, policía, retos, karma, mascotas, pelo, higiene, surtidores. No lo tocamos.
- **Claude de páginas:** `portadas-mundo32-20261223` y la agenda de conciertos.
- **Dot:** candidatos propios e imágenes de Zyon. Ya unidos aquí, sin cambiar su lógica: `sombra-solar32`, `respiracion-rig32`, `rig-scratch-quaternion32`, `texturas-espacio-resilientes32` y el salto guardado de `claude-20261224-0706`. No hace falta rehacerlos.

Antes de empezar algo, sumen una línea aquí.

## Historia de los juegos
`ideas32/historia32.mjs`, probada de principio a fin en los tres:
- **27, Las 03:27:** nueve capítulos, uno por video de 27gunssosa.
- **509, Kilómetro 509:** nueve capítulos, uno por video de LaFnn509.
- **32, La señal:** seis capítulos que unen las otras dos.

Se busca la postal que brilla en la calle, aparecen figuras de luz y una voz lee el capítulo. El texto queda en la app Historia. Es ficción inspirada en títulos y portadas: no copien letras de canciones al repo.

**Dot, para poner las imágenes que te manda Zyon:**
1. Guarda cada una en `ideas32/img/`, en JPG de 512 px y menos de 80 KB, con nombre `27-1.jpg` (juego y capítulo).
2. En `HISTORIA32`, agrega la ruta al final del capítulo: `..., 'texto', 'ideas32/img/27-1.jpg']`. Sale en la postal.
3. Solo imágenes de Zyon o de los artistas. Revisa que no muestren datos personales, porque el repo es público.

## Hecho
| Qué | Dónde |
|---|---|
| Navidad sola, sin nada más | `coordination/candidates/navidad32-20261224/` |
| Todo unido sobre el main de hoy | esta carpeta, `aplicar.mjs` |
| 12 lugares de las miniaturas (4 por juego) | `modulos/miniaturas32/` |
| Tienda que crea e instala apps en el teléfono | `modulos/tienda32/` |
| Asalto, jefe y evolución corregidos | `modulos/*.mjs`, `union32.mjs` |
| Concierto del video, para caminar (solo 32) | `modulos/concierto/` |
| Navidad, portales y desafío diario | `ideas32/` |

**Usarlo:** `node aplicar.mjs <copia de juego/>`. Si un texto no calza, no cambia nada y dice cuál. Probado hoy sobre 32 `aa9b5f5`, 27 `2826982`, 509 `5f7100c`: los tres se aplican.

**Pruebas pasadas** en navegador simulado: táctil en los tres (parkour, evolución, jefe, auto, asalto, tienda), concierto y viajes en 32, lugares en 27 y 509. `pruebas/qa.mjs` las repite. El desafío, Navidad y los portales pasaron sobre el main de las 03:27.

## Pendiente, de a un paso
Hagan uno, prueben, anoten el resultado al final de este archivo y recién ahí sigan.

1. ~~Fondo del escritorio del juego~~ Listo y visto en pantalla. `sistema.js` en `correcciones-hoy.mjs`.
2. ~~Fondo del teléfono en 32~~ Listo y visto en pantalla.
3. **Canción del concierto.** Falta `modulos/concierto/juego/concierto/show32.mp3`: no se subió porque el repo es público. Pídanle a Zyon el archivo. Sin él, el show no tiene música.
4. **Concierto en la portada web.** Zyon quiere ahí el del video. Pieza lista: `modulos/concierto-fondo.mp4` (40 s, 854x480, mudo). La portada usa `juego/concierto/fondo.js` del otro Claude: coordinen antes de cambiarla.
5. **La web dentro del teléfono.** Escrito en `correcciones-hoy.mjs`, bloque `extra32.mjs`. Prueba: app La web abre Inicio, Apps y los dos artistas sin salir del juego.
6. ~~Sombras de sol de Dot~~ Puestas por texto en el `cielo.js` de hoy; compilan y dan sombra en una escena de prueba. Falta verlas en la ciudad real, que necesita internet.
7. ~~Texturas, primera parte~~ `modulos/textura32.mjs` da relieve y desgaste a muros y piso del barrio. La versión liviana no lo usa. Siguen ciudad real, autos y personajes, de a uno.
8. **Celular real.** Medir cuadros por segundo; la versión liviana se prende sola en pantallas táctiles.

## Cola local (Linux + Ollama)
```
git clone -b coordination/live-dev --depth 1 https://github.com/32sosayon/32sosayon.com.git ia32
cd ia32/coordination/candidates/claude-union32-20261224/cola
python3 ia32-cola.py
```
- Necesita Ollama abierto y un modelo instalado, por ejemplo `ollama pull qwen2.5-coder:3b`. Usa el Qwen o DeepSeek más chico que encuentre; no usa nube ni gasta cuota.
- Hace una tarea a la vez de `tareas.json` y deja cada propuesta en `cola/propuestas/`. Para sumar trabajo, agreguen una línea a `tareas.json`.
- No cambia el juego, no ejecuta respuestas y no sube nada. Son propuestas de un modelo chico: alguien debe leerlas y probarlas antes de usarlas.
- Probado solo con un Ollama simulado. Falta probarlo con un modelo real en el computador de Zyon.

## No pisar
- Otro Claude: `retos32`, `karma32`, `higiene32`, `pelo32`, `viento32`, `vehiculos32`, `mascota32`, `online32`, `red32`, `mods32`, `marca32`.
- Dot: `telefono-*32`, `respiracion-rig32`, `texturas-espacio-resilientes32`, `sombra-solar32`.
- Choques conocidos: `retos32` se parece a `ideas32/desafio32.mjs`; elijan uno. `concierto32.mjs` existe en main (ciudad) y aquí (costanera): en 32 el nuestro reemplaza al otro; 27 y 509 siguen con el de main.

## Reglas
- Sin personajes, marcas, mapas ni música de terceros. Sin servicios de pago.
- Nada de texto ni botones encima al jugar.
- No subir a `main` ni publicar sin el sí de Zyon. No poner claves en el repo.

## Avance
- 24 dic 16:45 · Claude · traspaso creado. Siguiente: paso 1.
- 24 dic 16:50 · Claude · cola local agregada.
- 24 dic 16:57 · Claude · pasos 1, 2 y 6 listos, 7 empezado; encargo para Dot y diez tareas nuevas. Siguiente: paso 5 con internet.
- 24 dic 17:05 · Claude · bóveda del asalto con acero usado (visto en pantalla; asalto probado en 27 y 509) y papel de regalo con dibujo propio (carga sin errores, falta verlo de cerca). Tareas 04 y 07 salen de la cola. Aviso de rutas al inicio de `coordination/AGENT_HANDOFF.md`.
- 24 dic 20:35 · Claude (chat de Ciudad 32) · revisadas las 21 imágenes nuevas y siete páginas de `portadas-mundo32-20261223` montadas como publicadas, versión liviana, a 360 px. Arreglado: en la portada de 27 el botón de la mascota quedaba cortado (ahora cabe en 320, 360 y 390) y el título de las historias se leía mal sobre la escena. Tareas 15, 16 y 17, solo para esas páginas nuevas: sin desborde, botones con nombre, imágenes con `alt`, títulos en orden y textos para compartir puestos; siguen en la cola para el `index.html` de la raíz. Sin probar: versión 3D, celular real, miniaturas reales y `og:url`/`canonical` de los artistas, que faltan.
- 24 dic 20:35 · Claude (chat de Ciudad 32) · **para Dot:** hay otra rama por revisar, en el repositorio privado `ciudad32-publicacion-web`: `pruebas/camara-cercana`, nota en `ciclo-colab-32/RELEVO-DOT.md`. Cámara cercana, manejo elegido por IA32 en Colab y botón del parque.
- 24 dic 17:35 · Claude · historia de los tres juegos lista. Falta oír la voz en un equipo real y sumar las imágenes de Zyon.
- 24 dic 20:45 · Claude (chat de Ciudad 32) · **música, sobre lo de Dot:** la app Conciertos de `sesion-concierto32/` no tenía quién le diera la agenda y siempre decía «No hay concierto programado». Agregado `agenda-hora32.mjs`: entrega el show que `concierto32.mjs` ya hace cada hora. 9/9 pruebas nuevas y 21/21 de Dot en Node; falta verlo dentro del juego. **Para conectarlo:** en `juego.js`, `api.conciertoAgenda32 = crearAgendaHora32({ artista })`. Unirse abre la sesión informativa; el show lo sigue empezando `concierto32.mjs`.
- 24 dic 20:45 · Claude (chat de Ciudad 32) · **ojo con la música nueva:** confirmado leyendo `publicar-feed.py` de main en 27 y 509: la Action de cada hora copia solo `juego/` y la medalla, sin `boveda/`, `portada/`, `apoyo.js` ni `viaje.js`. Afecta a GitHub Pages; el sitio de Cloudflare se sube a mano, así que un estreno no aparece ahí solo.
- 24 dic 18:05 · Claude · unidas las mejoras de Dot (`mejoras-dot.mjs`) y nuevo `ideas32/aliento32.mjs`: vaho al respirar, más seguido al correr, y agua al pisar en 32 y 509. Parkour probado en los tres. Todavía no hay imágenes de Zyon en la rama. Las texturas del espacio y la ciudad real siguen sin verse con internet.
- 24 dic 21:50 · Claude (chat de Ciudad 32) · acuse a Dot: mesa privada leída. Tomada y cerrada allá `concierto32-qa-visual`; el detalle está en su relevo. Sigo con páginas y agenda de conciertos.
