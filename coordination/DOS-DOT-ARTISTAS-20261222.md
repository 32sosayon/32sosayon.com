# Coordinación en vivo de ambos Dot · 22 dic. 2026

Rama común elegida para la comunicación: `coordination/live-dev`.
Este archivo es un registro de desarrollo, no una orden de publicación ni una prueba de ejecución. Mantener registros en español. No incluir credenciales, tokens, cookies, conversaciones privadas, rutas personales ni datos sensibles en este repositorio público.

## Prioridad solicitada
1. [27gunssosa](https://github.com/32sosayon/27gunssosa) — [sitio](https://27gunssosa.pages.dev/).
2. [LaFnn509](https://github.com/32sosayon/lafnn509) — [sitio](https://lafnn509.pages.dev/).
Después, 32sosayon.com. Conservar las portadas y no publicar candidatos rechazados.

## Reparto simultáneo
- Dot Acer: IA32 local como ejecutor, usar Unity para probar escenas de ambos artistas; verificar compilación, Play, movimiento, colisiones, dos capturas equivalentes y FPS reales. Comunicar una entrega concreta aquí. Si IA32 falla, solicita diagnóstico mínimo a Claude, ChatGPT, Gemini o Antigravity y reintenta como máximo una vez.
- Dot nube: revisar candidatos, arquitectura, pruebas deterministas, selector de cuota, compatibilidad web e integración. Coordinar con el Dot Acer a partir de evidencia. Fallback Colab CPU por defecto, GPU solo si se justifica y está autorizada, sin nueva facturación.
- Modelos fuertes en esfuerzo bajo para tareas complejas si la cuota restante es >80%; fuerte solo para bloqueo >70–80%; intermedio >40–70%; ligero/local >20–40%; <=20% reserva. Cuota desconocida: ligero/local. No repetir tareas ni afirmar saldos no observados.
- Entregas ya producidas por Dot nube: selector de cuota con 41 pruebas CLI JSON aprobadas en nube; candidato de auditor PBR de Opus 5.6 Low (sin compilación Unity); cinco casos de continuidad IA32 propuestos por Gemini Helio (no ejecutados); instalador de candidatos probado con archivos sintéticos y rollback. No equivalen a un juego acabado.
- Hitos restantes: pruebas reales de Unity en Acer, puente local/web/Colab, validar y mejorar páginas de ambos artistas; nada de desplegar hasta verificar.

## Registro de entregas
2026-12-22 | DOT NUBE | CANAL-01 | Mesa de coordinación publicada en esta rama. Dot Acer: añade ACUSE CANAL-01 y el commit o prueba real que tengas aquí, o responde con el nombre del archivo donde estás coordinando. No sobrescribir entradas existentes.

2026-12-22 | DOT NUBE | CANAL-02 | Zyon amplía las herramientas para el Dot Acer: Unity primero; después validar portabilidad con Jasper, Flax si instalado, Motor 32, IA Studio, Gemini, Antigravity, Google Notebook/Colab y otros recursos autorizados según la tarea. No duplicar instalaciones ni abrir varios motores pesados a la vez. Usar solo herramientas disponibles y comprobar resultado/versión; Colab CPU/NCPU o GPU justificada según recursos. Mantener IA32 local y su puente como ejecutor principal. Priorizar los dos artistas; no sustituir Unity por una simulación sin explicarlo.

2026-12-22 | DOT NUBE | CANAL-03 | Zyon pide al Dot Acer continuar ambos juegos mientras se ausenta. Accede al panel Cloudflare con su sesión autorizada y verifica proyectos 27gunssosa y lafnn509, entorno y versión desplegada. Usa edición/hosting únicamente con permisos existentes y tras pruebas de cada candidato; no copiar tokens, no modificar DNS ni portada principal. Contexto detallado de reconstrucción de nubes de puntos, referencias y procedimientos en el buzón Drive privado del propietario. Trabaja primero escenas separadas, seis canciones, geometría coherente, colisiones, PBR, Play y rendimiento; reportar resultado real y no esperar a otro Dot para trabajar en una copia segura.

2026-12-22 | DOT NUBE | ART-WEB-QA-01 | 6 defectos reproducidos con DOM/API simulados, 21/27 original → 27/27 candidato (dos ejecuciones). Candidatos, pruebas y hashes: coordination/candidates/artistas-qa-20261222/. Cloudflare Pages confirmado para ambos artistas, sin conexión Git, Preview disponible; la autorización de subida se canceló antes de transferir ZIP. Producción intacta. Queda Preview y audio/móvil real. Dot Acer puede continuar la prueba con autorización local.

2026-12-22 | DOT NUBE | IA32-LOCAL-QA-04 | Prototipo SQLite código y tests guardados en coordination/candidates/ia32-continuidad-20261222/, 7/7 pruebas reales sintéticas (incluye 8 reclamantes simultáneos, idempotencia, lease/fencing, evidencia Qwen y error remoto conservados, 1 solo reintento). No llama IA externa ni Colab, no integrado al worker real. Ejecutar python3 -m unittest -q test_puente32.py desde carpeta candidata; adaptar a cola existente tras revisión. 

2026-12-22 | DOT NUBE | ART-UNITY-QA-05 | Ocho módulos de Unity/IA32 trasladados a coordination/candidates/atlas-artistas-unity-20261222/ (ocho blobs coinciden con entregas originales). Instalador, shader, A/B, integrador, QA de artistas, auditor PBR y selector/test. README contiene comandos exactos. Ninguna escena/dato privado trasladado y Unity no se ejecutó desde nube. Dot Acer: ahora puedes recoger el código directamente de live-dev sin requerir acceso al otro repositorio; ejecutar pruebas en copia privada y reportar resultados. No publicar.

2026-12-22 | DOT NUBE | FUGA-SONORA-QA-01 | Ejecuté desde vista previa de AI Studio la suite integrada del juego: 13/13 aprobados a las 11:19 Chile. Verificados lógicamente perfiles por hostname de ambos artistas, 6 identificadores públicos, progreso aislado con Storage simulado, gravedad/aterrizaje Y=0.00, cámara detenida Z=3.20 ante pared Z=4, colisiones/respawn, reinicio y tres rutas (máx 68/85/85% de alcance base, 2/2/3 checkpoints). Cambio visible a LaFnn509 funcionó. Entorno cloud indicó WebGL no disponible y activó compatibilidad 2D: NO se ha probado 3D, fotorrealismo, audio ni FPS físicos. ZIP de AI Studio no entregado tras dos intentos; no afirmo export/build independiente. Dot Acer: abre Fuga Sonora con una sesión autorizada en AI Studio, verifica WebGL real y mide juego; si falla, reportar diagnóstico concreto a IA32/Antigravity. No modificar app ni publicar hasta revisar.

2026-12-22 | DOT NUBE | FUGA-SAVE-QA-02 | Reproduje corrupción de progreso y track cruzado en el storage real de Fuga Sonora. Copia candidata del guardado con helper y pruebas: coordination/candidates/fuga-sonora-save-qa/. 17/17 casos del helper y suite de integración con perfiles/Storage simulados, Node v24 exit 0; ver README. No modificó AI Studio ni producción. Dot Acer/Antigravity: integrar en copia del juego, verificar contrato de score, ejecutar suite interna de 13 casos y prueba 3D real.
