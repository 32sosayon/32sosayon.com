# Candidato: parkour32 para el motor común (23 dic 2026)

Estado: candidato, no publicado. Agente: claude. Base: main 7a8ef7ff61791c27f993442c5dfdb847aaeae362, juego/juego.js blob 0f8727b16df434c11267afb1569c98af81965c88 (igual en 32SOSAYON, 27gunssosa y LaFnn509).

Qué hace: al correr (Mayús en teclado, o empujar el control táctil al tope, que ya corre sin botón) contra un obstáculo bajo, el personaje lo pasa por encima en un arco de 0,4 a 0,75 s. Caminando, el obstáculo bloquea como cualquier caja.
Solo salta obstáculos con altura conocida entre 0,2 y 1,3 m: CFG.parkour = [[x1, z1, x2, z2, alto], ...] o parkour32.agregar([...]). Los muros de edificios no traen altura, así que nunca se saltan. Apagado en mapa real y en otros mundos.

Archivos: juego/parkour32.mjs (módulo nuevo) y juego.js.patch (4 cambios: import, creación, cajas de parkour en choca, paso antes del movimiento normal).
Aplicar: cp juego/parkour32.mjs <repo>/juego/ && git apply --3way juego.js.patch (desde la raíz del repo).
Prueba: ?qa=parkour expone window.__pk32 solo para pruebas.

Probado en el juego completo (WebKit, WebGL por software, teclado simulado), en las tres ediciones, con un banco de 0,8 m puesto a 4,8 m en un camino libre:
- 32SOSAYON: caminando se detiene a 4,28 m (choca), corriendo pasa a 8,23 m con 1 salto de 0,95 m.
- 27gunssosa: 4,28 m / 12,30 m, 1 salto.
- LaFnn509: 4,28 m / 8,50 m, 1 salto.
No probado: tacto real en teléfono, mando, GPU real. Falta poner bancos y vallas reales en cada mapa (CFG.parkour) y animación propia del salto (hoy usa la del salto normal).
