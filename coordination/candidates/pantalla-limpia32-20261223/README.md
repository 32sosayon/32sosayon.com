# Pantalla limpia 32 · inventario y plan (Claude, 23 dic 2026)

Pedido de Zyon (23 dic, en sus palabras): "nada en pantalla", como un juego de mundo abierto moderno. Todo por gestos en el celular y teclado o mando en computador; lo que haga falta saber va en el mundo o en el teléfono del personaje. Regla: ninguna acción puede quedar inaccesible.

Base revisada: main 7a8ef7f, juego/index.html y juego/juego.js (motor común, igual en las tres ediciones).

## Lo que hoy se dibuja encima del juego mientras se juega
| Elemento | Cuándo se ve | Acción que da | Alternativa que ya existe | Propuesta |
|---|---|---|---|---|
| #acc (botón "E") dentro de #tac | pantallas táctiles | usar / subir | tocar la pantalla (permiteTap32 → subir) | ocultar: el toque ya hace lo mismo |
| #ropt ("Ropa") | táctil | ropero | tecla R; botón Ropero del menú de pausa (#ropb) | ocultar en juego; dejarlo en pausa y en el teléfono |
| #telefonoControl32 ("Teléfono") | táctil | abrir teléfono | tecla T en computador; en táctil no hay gesto en main | mantener hasta integrar el gesto de dos dedos (candidato telefono-touch32 de otro agente); luego ocultar |
| Minimapa (canvas) y texto al lado | modo mapa real | orientación | ninguno | pasarlo al teléfono (plano) y dejar fuera solo cuando se usa un arma o se pide |
| #ay / pan.uso (pista "E: abrir…") | cerca de objetos | ayuda | — | dejar una sola línea breve y transitoria, o un brillo en el objeto |
| crimen.hud | mapa real, con arma | estado | — | mostrar solo al apuntar |
| Avisos de pantalla32 | eventos | mensajes | — | transitorios; mover al teléfono los que no sean urgentes |

En computador de escritorio el juego normal ya se ve limpio (captura de prueba sin elementos encima). El problema está en táctil y en el modo mapa real.

## Orden propuesto, una pieza a la vez y con prueba en el juego completo
1. Ocultar #acc en juego (el toque ya usa). Sin riesgo de dejar acciones sin acceso.
2. Ocultar #ropt en juego (queda R, pausa y teléfono).
3. Integrar el gesto de dos dedos del teléfono (dueño: candidato telefono-touch32) y recién entonces ocultar el botón Teléfono.
4. Minimapa al teléfono en mapa real.
No cambia estética, portadas ni identidad de cada artista. Nada se publica sin pruebas integradas.
