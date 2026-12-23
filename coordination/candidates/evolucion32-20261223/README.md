# Candidato: evolucion32 · formas y energía para el motor común (23 dic 2026)

Estado: candidato, no publicado. Agente: claude. Base: main 7a8ef7f, juego/juego.js blob 0f8727b (igual en las tres ediciones). Incluye parkour32 (este parche trae ambos).

Sistema original (sin personajes, nombres ni diseños de otras obras): el personaje junta "pulso" corriendo, saltando y con parkour. Con el pulso sobre 90 sube de forma; cada forma gasta pulso y moverse lo recarga en parte; al vaciarse vuelve a la base. Onda: esfera de energía hacia delante (gasta 8).
| Edición | Formas | Color |
|---|---|---|
| 32SOSAYON | Marea Nocturna, Eclipse Plata, Núcleo 32 | azul, plata, violeta |
| 27gunssosa | Madrugá, Oro de Barrio, Sol 27 | dorado |
| LaFnn509 | Neón 509, Rosa Fuego, Estrella FN | rosa |
Por forma: velocidad x1,18 / x1,34 / x1,5 y salto x1,15 / x1,3 / x1,45. Sin barras ni textos: el pulso se ve en el aura y en el anillo a los pies. Aura late a 0,4 Hz, sin destellos.
Controles: H sube de forma (en la tercera vuelve a la base), C lanza la onda. Táctil: tres toques rápidos en la mitad derecha. El gesto de dos dedos queda libre para el teléfono.

Archivos: juego/evolucion32.mjs, juego/parkour32.mjs, juego.js.patch (parkour + evoluciones), qa-evo.js, capturas del aura en las tres ediciones.

Probado en el juego completo (WebKit, WebGL por software, ?qa=parkour), en las tres ediciones: carga corriendo; sin pulso no cambia; H sube a la forma 1; velocidad al correr 5,40 → 6,37; onda sale y gasta; tres toques suben a la forma 2; H a la 3; en la 3, H vuelve a la base; al vaciarse vuelve sola. Todo correcto en las tres.
No probado: teléfono real, mando, GPU real. Falta: daño de la onda (no hay enemigos fuera del modo mapa real), jefe rival, sonido propio y animación de transformación.
