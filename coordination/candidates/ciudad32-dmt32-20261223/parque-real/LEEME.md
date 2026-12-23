# Parque Juan Pablo II · borde real (ronda 11)

- Parque: Parque Juan Pablo II, Bajos de Mena, Puente Alto (el del código: PUBLICO32 y paseoParque32).
- Fuente: los datos OpenStreetMap que el juego ya trae (zonasIncluidas32.juanita, vía OpenFreeMap/OpenMapTiles, consultados 2026-12-06). Licencia ODbL.
- Borde usado: este = Avenida Juanita; sur = La Lechería; norte = donde terminan Estación Sierra Nevada y las casas de Pasaje Estación Yumbel; oeste = límite del sector cargado (el parque sigue más allá).
- Superficie dentro del sector: unas 11 ha; Wikipedia da más de 13 ha, coherente con que siga al oeste.
- Cambio: CAMBIO 33 en realismo32.py (pasto con ese borde en el mundo abierto). Solo en /prueba32/juego/.
- Sin confirmar (no están en los datos abiertos a los que se llegó): caminos internos, árboles, bancas, rejas y posición de la estatua de 13 m. Overpass falló (servidores caídos); la API de OSM rechaza lectores automáticos.
- El paseo hecho a mano (?entrada=paseo-parque) sigue igual: su trazado interior no se puede confirmar con datos abiertos.

## Ronda 13 (16 dic 2026) · fotorrealismo del parque, sin cambiar el trazado
- Exposición: ya era fija (ACES 1.08); nada la cambia. Sin cambios.
- Suelo del parque hecho en la tarjeta gráfica: pasto fino, zonas de tierra gastada y piedrecillas de ~15 cm. Sin texturas nuevas que descargar.
- Oclusión ambiental suave (solo la luz del cielo) junto a las 4 construcciones que tocan el parque en los datos OSM.
- Sombras: cuadro de 128 m (antes 96); el paso de 12 m calza con los píxeles del mapa de sombra (2048, 1024 o 768), así no tiemblan.
- Niebla: empieza a 120 m (antes 90), termina igual en 205 m.
- Volante suave (~0,3 s) y cámara que sigue el rumbo con leve retraso (~0,2 s); se reinician al reaparecer.
- Pruebas: paridad PHP = Python (41 cambios), sintaxis y simulación del bucle en node. Sin GPU: falta verlo en pantalla.
- Receta lista en receta-r13/ (4 partes). No subida: espera el sí de Zyon.
- Ronda 14: suelo de toda la ciudad sin repetición visible (manchas grandes de polvo, tierra y pasto seco según la posición). 42 cambios; paridad PHP = Python. Receta en receta-r14/ (reemplaza a receta-r13/).
- Ronda 15: Órbita 32, Saturno con anillos en el cielo (saturno32.js integrado, ~197 m, dentro del alcance de la cámara). 44 cambios; paridad PHP = Python. Receta en receta-r15/ (reemplaza a receta-r14/).
- Ronda 16: postproceso post32 del laboratorio de realismo (oclusión de contacto, resplandor, bordes suaves). 46 cambios; paridad PHP = Python. Receta en receta-r16/ (reemplaza a receta-r15/).
- Ronda 17 (17 dic): modo viaje psicodélico (viaje32.js + etapa en post32.js); la copia de prueba ahora lee /jugar/ciudad32-77e0f10007c78719.html.
- Ronda 18 (17 dic): el modo viaje se quitó; entra el modo DMT 32 y rayos de sol. El parque y su trazado no cambian.
