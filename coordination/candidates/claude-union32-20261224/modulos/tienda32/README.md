# tienda32 · Apps y juegos del artista en el teléfono del juego

Candidato del 23 dic 2026. Nada publicado ni subido a GitHub.

**Qué hace.** Reemplaza la app "Biblioteca de juegos" del teléfono por "Apps y juegos": Para ti, Top, Crear y Mis apps. Lo que se crea se instala solo en el teléfono del juego y aparece en su pantalla de inicio. No toca el aparato real ni descarga código: una creación es una receta con valores de listas fijas (molde, canción, nombre, velocidad, si lleva foto).

| Archivo | Para qué |
|---|---|
| `algoritmo-tienda.json` | **El que edita Zyon.** Pesos del Top, qué canciones y moldes salen primero por artista, orden de la página. Va como `"tienda"` dentro de `mi-algoritmo.json` (los validadores de IA32 en JS y Python lo aceptan) |
| `juego/tienda32/algoritmo32.mjs` | Cuentas: puntaje, gustos, orden de la página, lectura de pedidos, códigos |
| `juego/tienda32/mundos32.mjs` | Escenarios de 16 canciones, personajes, portadas e iconos dibujados |
| `juego/tienda32/moldes32.mjs` | 7 moldes: pájaros que pescan, vuelo, carrera, ritmo, caja de ritmos, letrero, trivia |
| `juego/tienda32/tienda32.mjs` | Pantallas dentro del teléfono e instalación automática |
| `juego/tienda32/pagina-tienda32.mjs` | Secciones de la página que cambian con el usuario (marca `data-ia32-app`, igual que IA32) |
| `aplicar.mjs` | `node aplicar.mjs <carpeta juego> [mi-algoritmo.json]`. Cambia 9 trozos de `sistema.js` y 1 de `apps32.mjs`; si uno no calza, no toca nada |
| `pagina/` | Página de muestra y `armar.mjs` para la vista privada |
| `pruebas/` | `cuentas.mjs`, `uso.mjs`, `moldes.mjs`, `juego3d.mjs`, `hoja.mjs` |

**Base probada.** main del 23 dic de 32sosayon.com (afbd0b9), 27gunssosa (625af76) y lafnn509 (44a30d0): `sistema.js` y `apps32.mjs` son iguales en los tres.

**Top.** `tiempo 30 + vuelve 25 + gusta 25 + artista 15 + nuevo 5`. Solo entra lo que se abrió. Cada semana el uso viejo pesa 80 %, como en `uso.js`.

**Límites**
- Top y creaciones viven en cada navegador. Un Top común entre usuarios necesita servidor y revisión de lo que sube la gente. Mientras, las creaciones se pasan con un código (sin foto).
- Crear es elegir entre 7 moldes; si el pedido no calza, lo dice y propone el más cercano.
- La foto queda en el navegador y nunca va en el código.
- Los sonidos son sintéticos, no las canciones. `pulso` no es el BPM real de los temas.
- Sin probar en un celular real ni con GPU real.

**Al publicar** (falta el sí de Zyon): releer `sistema.js` y `apps32.mjs` vigentes, correr `aplicar.mjs` en cada edición, repetir `pruebas/`.
