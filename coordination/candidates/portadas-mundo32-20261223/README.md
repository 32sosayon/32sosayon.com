# Portadas nuevas: tres lugares de una misma noche (candidato, sin publicar)

Zyon pidió el 23-12-2026 páginas "completamente mejor a como jamás uno pensaría". Eso reemplaza, solo para estas portadas, la regla de no rediseñar de `REALISMO-PRIORIDAD-20261223.md`. No cambia ningún juego ni el concierto: solo los enlaza.

| Página | Idea | Cómo se usa |
|---|---|---|
| 32sosayon.com | Un puerto nocturno en 3D | Bajar mueve la cámara: escenario (jugar), cine (videos), taller (crear), faro (Pulso), vecinos (artistas) |
| LaFnn509 | Un viaje en auto bajo la lluvia | Cada video es un cartel de la ruta; el motel tiene los tres juegos |
| 27gunssosa | Una radio en una bencinera a las 03:27 | El dial sintoniza los videos en la pantalla del techo; entre estaciones hay estática |

`comun/mundo32.js` dibuja las tres escenas en WebGL2, sin librerías ni servicios externos.

## Para Dot y el otro Claude (24 dic 2026, tarde)
Zyon pidió seguir sin pisarnos. Nada de esto está en `main` ni en vivo.

**Nuestro, listo para tomar**
- Artistas: `artistas/integrar_generador.py REPO` sobre el main de hoy (27 `2826982`, 509 `5f7100c`). Agrega `boveda/` (sala 3D con los 9 videos y medalla), `afiche/` (afiche con el nombre de la persona) y luces de Navidad del 1 dic al 6 ene. No toca `juego/`.
- 32: `sitio32/` (portada) e `interiores-32/`: catálogo, taller, Mesa, Director, 33 formatos, Estudio, `hoy/` (juego, video y lugar del día) y `orbe/salto/` (usa su `salto32.js` sin cambios).

**De ustedes, usado sin cambios:** `apoyo.js`, `viaje.js`, `sitio.json`, `admin.html`, mascota y videoclip del juego.

**Choque por decidir (lo elige Zyon):** `main` ya tiene portada de radio en 27 y fanzine en 509 (`portada/`, `arriba32.mjs`). Integrar esto las reemplaza por la bencinera y la ruta en 3D. Para conservar las suyas, tomen solo `boveda/`, `afiche/` y sus archivos `*32.js`/`*32.css`.

**Ojo:** el `publicar-feed.py` de main copia solo `juego/` y la medalla. Al correr la Action quedan fuera `portada/`, `arriba32.mjs`, `apoyo.js`, `viaje.js`, `sitio.json`, `admin.html`, `boveda/` y `ruta-fn/`. Nuestro integrador lo corrige para lo que usa.

**Historias (24 dic, 17:30):** `historia/` en cada artista (27 por horas, 509 por kilómetros) e `interiores-32/vecinos/` con las cuatro canciones que comparten. Salen de portadas, títulos y créditos, con las descripciones de `artist-game-cores-20261222/catalog-world-art.json` y la lista de `artist-crossover-20261222`. Son cuentos inventados: no afirman hechos de su vida ni citan letras. Los textos están en `CAPITULOS` de `artistas/pagina32.py`; un video nuevo no aparece hasta escribirle una línea ahí. **Para Dot:** faltan las letras; pedirlas a los artistas, no sacarlas de subtítulos automáticos.

Portada: por ahora seguimos con las escenas 3D; Zyon puede cambiarlo.

**Pendiente, de a un paso:** 1) celular real; 2) `orbe/salto/` con Panoramax real; 3) enlazar `hoy/` con el desafío del juego. Al terminar uno, anótenlo aquí.

## Instalar
- **32sosayon.com:** respaldar el `index.html` en vivo y copiar `sitio32/` completo a `public_html`. El escritorio Pulso actual queda en `/pulso/` (copia con los arreglos de `../paginas32-20261223`). `/#chat-monito` y `/#chat-perrito` se redirigen ahí. Para volver atrás: reponer el `index.html` respaldado.
- **Artistas:** `artistas/integrar_generador.py REPO` conecta la página al generador, que además guarda las miniaturas junto al sitio. El sitio en vivo está en Cloudflare y se sube a mano: subir la carpeta que produce `publicar-feed.py`. **Revisar antes** que `juego/`, `boveda/` y `ruta-fn/` del repositorio sean los mismos que están en vivo.

## Versión liviana y peso
Sin WebGL2, con ahorro de datos, red 2G/3G, 2 GB de memoria o menos, dos núcleos o menos, o con `?liviana`, se muestran imágenes fijas en vez de la escena. Hay un enlace "Versión liviana" al final de cada página y `?completa` la fuerza en 3D. En un equipo lento la escena baja sola su resolución y, si no alcanza, pasa a imágenes.

KB al abrir en un celular de 390x844 (texto contado con gzip, sin servicios externos):

| Página | Completa | Liviana |
|---|---|---|
| 32sosayon.com | 431 | 98 |
| 27gunssosa | 114 | 87 |
| LaFnn509 | 212 | 128 |

Los de artistas subirán con las miniaturas reales: 27gunssosa abre una y LaFnn509 dos. Medido con recortes provisorios.

Sin JavaScript los enlaces funcionan. Con movimiento reducido la cámara no se desliza.

`auto32.js` es el auto propio (carrocería curva, vidrios, llantas); cada artista cambia color, luces y alerón.

## Probado
Chromium sin pantalla, celular emulado 390x844 y PC 1366x768, dibujando por software:
- Menús, abrir y cerrar videos, lista de canciones, enlaces compartidos, dial con teclado, clic y arrastre, enlace antiguo al chat, Pulso en su carpeta.
- Sin WebGL, sin JavaScript y con movimiento reducido.
- Generador de ambos artistas con YouTube simulado caído (usa el catálogo guardado).
- Sin errores de JavaScript ni desborde horizontal.

## No probado
Teléfono o tarjeta gráfica reales (fluidez), Safari, Firefox, lector de pantalla, videos reales de YouTube, consulta real a YouTube desde el generador y descarga real de miniaturas.

El generador baja la miniatura más grande que YouTube tenga (hasta 1280x720) para las pantallas y una de 320x180 para listas y versión liviana. En las capturas hay recortes provisorios porque este entorno no llega a YouTube.
Letras: New Rocker, Barlow Condensed y Unbounded, con licencia SIL Open Font (`f/OFL.txt`).

## 26 de diciembre: videos al día
`main` de los tres repos no cambió desde el 24. Cambiaron los canales, así que:
- Muestras e historias usan la lista actual de cada canal. En 27gunssosa ya no están rubiapeli, Loko ma, XAMBIE, elite ni KARRO.
- El generador quita los videos cuya miniatura responde 404. Una caída de red no quita nada.
- Los `#hashtag` ya no salen en los títulos.

Probado: generador sobre `main` de hoy con YouTube simulado (incluye un video borrado) y páginas a 390 y 1366 px, sin errores ni desborde. Sin probar: teléfono real y miniaturas reales de YouTube. No se tocó `main` ni nada en vivo.

### Nada de lo que hay en vivo se pierde
Comparado con los dos sitios vivos el 26-12: juego, videos, shorts, comunidad, SoundCloud, medalla 3D y descarga, compartir, canal, Amazon Music, bóveda y Ruta FN siguen. Faltaba el botón IA32 en ambos y ya está, con una línea que carga `juego/pagina32.mjs` sin cambiarlo. Va arriba a la derecha para no tapar controles (en LaFnn509 de escritorio, abajo).
Para el dueño de `juego/`: la guía aún nombra videos que ya no están en 27gunssosa (KARRO, Loko ma, XAMBIE, elite, rubiapeli).
