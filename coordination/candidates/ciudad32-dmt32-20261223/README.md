# Candidato: Ciudad 32 · Atlas con fotorrealismo, rayos de sol y modo DMT 32 (17 a 23 dic 2026)

Estado: candidato, no publicado. Sin despliegue. Agente: claude.

Base: /jugar/ciudad32-77e0f10007c78719.html del hosting de 32sosayon.com (Ciudad 32 · Atlas). No es el motor común juego/ ni la base de atlas32-conduccion (/jugar/atlas-prueba-32/): no los pisa.
Cómo se aplica: prueba32-juego/index.php lee esa página sin modificarla, aplica la receta (receta-1..4.txt: 45 cambios + 3 opcionales, sha total e55d659e43b54c6cbc2d2fabc29440b204d6ec1003d8457e1261dd31e9e56e22) y recalcula los hashes CSP. ?diag=1 devuelve un resumen JSON.

Qué trae: luz y exposición fija, sombras estables, suelo sin repetición, Saturno en el cielo, postproceso post32 (oclusión de contacto, resplandor, bordes suavizados, rayos de sol) y el modo DMT 32 (patrón fractal y red hexagonal en el mundo, edificios que respiran, curvatura, puertas de geometría sagrada, hiperespacio; Y/U; ?dmt=0 lo quita; sin destellos, respeta "reducir movimiento").

Probado: paridad PHP = Python idéntica; anclas revisadas contra el archivo del hosting (solo lectura); WebKit con WebGL por software (laboratorio y código exacto de la receta). No probado: GPU real, Android, PS4. Límite: la sombra del sol no se curva con el mundo.

Ver LEEME.md (detalle), BITACORA-GIT.md (rondas), PLAN-RAMA.md (plan de integración) y herramientas/ (realismo32.py genera la receta).
