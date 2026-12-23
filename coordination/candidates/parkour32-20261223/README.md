# Candidato: parkour32 para el motor común (23 dic 2026)

Estado: candidato, no publicado. Agente: claude. Base: main 7a8ef7ff61791c27f993442c5dfdb847aaeae362, juego/juego.js blob 0f8727b16df434c11267afb1569c98af81965c88 (igual en 32SOSAYON, 27gunssosa y LaFnn509).

Qué hace:
- Saltar: al correr (Mayús en teclado, o empujar el control táctil al tope, que ya corre sin botón) contra un obstáculo bajo, el personaje lo pasa por encima en un arco de 0,4 a 0,75 s. Caminando, el obstáculo bloquea como cualquier caja.
- Trepar: saltando (Espacio, o deslizar hacia arriba en táctil) contra un muro de 1,3 a 2,2 m, sube y pasa al otro lado.
- Rodar: al caer fuerte mientras se mueve, rueda medio segundo y conserva el impulso.
Solo salta obstáculos con altura conocida entre 0,2 y 2,2 m (saltar hasta 1,3 m; trepar de 1,3 a 2,2 m): CFG.parkour = [[x1, z1, x2, z2, alto], ...] o parkour32.agregar([...]). Los muros de edificios no traen altura, así que nunca se saltan. Apagado en mapa real y en otros mundos.

Archivos: juego/parkour32.mjs (módulo nuevo) y juego.js.patch (4 cambios: import, creación, cajas de parkour en choca, paso antes del movimiento normal).
Aplicar: cp juego/parkour32.mjs <repo>/juego/ && git apply --3way juego.js.patch (desde la raíz del repo).
Prueba: ?qa=parkour expone window.__pk32 solo para pruebas.

Probado en el juego completo (WebKit, WebGL por software), en las tres ediciones, con qa-parkour.js (?qa=parkour): banco de 0,8 m y muro de 1,8 m en caminos libres del mapa.
| Edición | Caminando choca | Corriendo salta | Táctil (palanca al tope, eventos de puntero reales) | Muro: choca y trepa | Caída: rueda |
|---|---|---|---|---|---|
| 32SOSAYON | sí (4,28 m) | sí, 1 salto, 0,95 m | sí, 1 salto | sí / sí, 1,96 m | sí |
| 27gunssosa | sí | sí | sí | sí / sí | sí |
| LaFnn509 | sí | sí | sí | sí / sí | sí |
No probado: teléfono real, mando, GPU real, PS4. Falta: poner bancos, vallas y muros reales en cada mapa (CFG.parkour) y animación propia (hoy usa la del salto normal y la rodada es solo de movimiento).
