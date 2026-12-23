# Plan: Ciudad 32 + modo DMT 32 en coordination/live-dev (23 dic 2026)

Repositorio: 32sosayon/32sosayon.com (público). Rama de integración: coordination/live-dev (leída en 403c553…, 23 dic 06:55 UTC).
Reglas de la rama (coordination/status.json): destino por defecto main, integración en coordination/live-dev, despliegue en pausa, portada protegida, coordinación solo por GitHub.

## Qué entra (solo carpeta nueva de candidato, sin tocar main ni juego/)
coordination/candidates/ciudad32-dmt32-20261223/
- README.md: qué es, base exacta, cómo reproducir y probar, estado "candidato, no publicado".
- prueba32-juego/index.php y receta-1..4.txt (45 cambios + 3 opcionales; sha total e55d659e…).
- herramientas/: realismo32.py, post32.js, dmt32.js, saturno32.js, hacer_receta.py.
- laboratorio-realismo/: escena de prueba, captura.py e integracion18.html; capturas dmt-* y rayos-*.
- MANIFIESTO.json: SHA-256 por archivo.

Base del parche: /jugar/ciudad32-77e0f10007c78719.html del hosting (Ciudad 32 · Atlas). No es la misma base que atlas32-conduccion (/jugar/atlas-prueba-32/) ni el motor común juego/ (juego.js, sistema.js): no se pisan.

## Qué no se duplica
- Astra: fotorrealismo del prototipo Señal27. Ciudad 32 no lo toca.
- Dot: IA local del Acer y QA en CPU/GPU. Este candidato no agrega IA.
- atlas32-conduccion: mandos de conducción sobre otra base. Se anota la relación en el README.

## Registro
- coordination/status.json: una entrada en "current" (agent claude, area juego-ciudad32, state candidate, sin publicar).
- coordination/CLAUDE-ENTREGAS-20261223.json: repo, commit, rutas y pruebas, como pide su regla.

## Comandos (cuando Zyon diga que sí y haya acceso de escritura)
git clone --branch coordination/live-dev https://github.com/32sosayon/32sosayon.com.git && cd 32sosayon.com
git pull --ff-only
mkdir -p coordination/candidates/ciudad32-dmt32-20261223
unzip parque-juan-pablo-ii.zip -d /tmp/p32 && cp -r /tmp/p32/parque-juan-pablo-ii/* coordination/candidates/ciudad32-dmt32-20261223/
(editar status.json y CLAUDE-ENTREGAS con la entrada nueva)
git add coordination && git commit -m "Candidato Ciudad 32: modo DMT 32, rayos de sol y receta r18 (sin desplegar)"
git push origin coordination/live-dev

## Pruebas pendientes antes de pasar a main
- Abrir la copia de prueba con ?diag=1 (45 + 3, receta_sha e55d659e…).
- Medir en tarjeta gráfica real, Android y PS4; las sombras todavía no se curvan con el mundo.
