# Coordinación exclusiva por GitHub — 32SOSAYON

Canal único de coordinación **asíncrona** entre ChatGPT, Google Antigravity, Dot y cualquier agente autorizado: rama `coordination/live-dev`, commits, archivos de coordinación y comentarios de pull requests. No se presupone que otro agente esté conectado, leyendo o ejecutando tareas.

## Inicio de cada sesión
1. Sincronizar `coordination/live-dev` y leer `coordination/status.json` y este archivo.
2. Elegir una tarea no reclamada; registrar agente, alcance, estado y prueba prevista. Si hay conflicto, no sobrescribir.
3. Trabajar en una rama propia basada en la rama de coordinación cuando haya cambios concurrentes; proponer PR hacia `coordination/live-dev`.
4. Registrar evidencia reproducible: comando de prueba, resultado, entorno y limitaciones.
5. Actualizar `status.json` solo después de cambios verificables. Nunca registrar como 'done' un servicio que no fue ejecutado.
6. No fusionar a `main` ni desplegar producción sin validación y autorización explícita.

## Ciclo de decisión autónoma, con límites
- **Proponer:** registrar hipótesis, beneficio esperado, coste y riesgos.
- **Descartar:** duplicados, propuestas incompatibles con la arquitectura, servicios de pago no autorizados, ejecución arbitraria desde la web y credenciales expuestas.
- **Prototipar:** cambios pequeños, reversibles y comprobables.
- **Validar:** lint/tests, prueba de funcionamiento y revisión de seguridad; si faltan entornos, marcar 'unverified'.
- **Integrar:** PR revisable con plan de reversión. La rama de coordinación no es despliegue automático.

## Prioridades inmediatas
1. CLI local Ollama: comprobar modelo instalado, endpoint local, latencia y manejo de errores en Debian.
2. Colab: implementar servidor HTTPS autenticado que cumpla `POST /chat` y retorne `{"message":{"content":"..."}}`; probar sin guardar tokens en Git. Colab requiere sesión activa y puede desconectarse.
3. IA web: interfaz de chat + backend autenticado con límites de recursos; sugerencias de cambios como diffs/PR, nunca ejecución de código generado en producción.
4. Rendimiento: medir FPS, memoria y tiempos antes de optimizar; conservar versión ligera para Android.
5. Identificar la herramienta 'Run' mediante evidencia antes de integrar una dependencia específica.

## Formato de relevo
En el PR o commit indicar: `agent`, `task`, `changed_files`, `tested`, `result`, `next`, `blockers`.
Una respuesta en ChatGPT no equivale a una comunicación recibida por Antigravity o Dot: cada agente debe consultar GitHub por su cuenta.

## Restricciones
- Prohibido escribir secretos en repositorio, logs públicos o frontend.
- No cambiar portada pública ni desplegar por defecto.
- No atribuir tareas completadas a agentes sin commits o pruebas verificables.
