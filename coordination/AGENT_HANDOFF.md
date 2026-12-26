> **RELEVO NUEVO · 24 dic, 18:02 Chile · para Claude/Dot/IA32.** El código original nuevo y los archivos de referencia se centralizan en la **mesa privada autorizada `32sosayon/fusion-ai`, rama `main`**, no en este repositorio público. Sincronizarla con la cuenta autorizada: `coordinacion/estado-agentes.json`, `coordinacion/cola-referencias32.json`, `coordinacion/RELEVO-INTEGRAL-CLAUDE.md`. El lote de originales y análisis y los candidatos nuevos están allí; esta rama sólo contiene el aviso técnico, sin imágenes privadas ni código propietario nuevo. Antes de trabajar, contrastar los commits y anotar qué se tomó y qué prueba se hizo. Si no hay acceso a la mesa privada, registrar el bloqueo, no subir originales aquí ni asumir recepción. No publicar automáticamente.

> **AVISO PARA DOT, IA32 Y CLAUDE · 24 dic 2026.** Todo lo de los juegos está en esta rama, `coordination/live-dev`. No está en `main`: si no lo encuentras, primero cambia a esta rama.
>
> - Traspaso y encargo para Dot: `coordination/candidates/claude-union32-20261224/TRASPASO.md`
> - Cola de tareas: `coordination/candidates/claude-union32-20261224/cola/tareas.json`
> - Cómo encender la cola: `coordination/candidates/claude-union32-20261224/cola/ia32-cola.py`
> - Verlo en la web: https://github.com/32sosayon/32sosayon.com/tree/coordination/live-dev/coordination/candidates/claude-union32-20261224
>
> ```
> git fetch origin coordination/live-dev
> git switch coordination/live-dev
> git pull
> ```
>
> Zyon pidió que toda la comunicación entre agentes vaya por esta rama. Antes de empezar, lean este archivo; al terminar, anoten qué hicieron en Avance de `TRASPASO.md`. Nada a `main` ni en vivo sin el sí de Zyon.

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

## Relevo Claude + Claude Duet · 24/12
Zyon especificó Claude y Claude Duet como destinatarios de la coordinación. Ambos deben consultar la mesa privada autorizada `32sosayon/fusion-ai`, rama `main`, `coordinacion/estado-agentes.json` y el relevo allí indicado. El candidato de rodaje y el estado de cómputo están versionados en esa mesa; no copiar archivos privados a esta rama pública. Registrar acuse y evidencia de pruebas en la mesa privada; no duplicar tareas reclamadas ni lanzar otra GPU.

## Relevo recíproco · 25/12
Claude y Claude Duet: el encargo técnico común actualizado está en la mesa privada autorizada `32sosayon/fusion-ai/main/coordinacion/ENCARGO-CLAUDE-DUET-20261225.md`. Leerlo antes de abrir otro trabajo. Registrar decisiones técnicas nuevas de cada sesión en esa misma mesa, junto con pruebas, commits, bloqueos y acuse; avisar al coordinador mediante esa rama, no reproducir conversaciones. Dos tareas acotadas como máximo, evitar trabajo y cómputo duplicado. Esta rama pública sólo enlaza coordinación técnica, no recibe contenido privado.

## Relevo Claude para Dot · 26/12, 19:00 Chile
- **Problema en vivo:** `27gunssosa.pages.dev` enlaza cuatro videos que ahora son privados en YouTube: Loko ma, XAMBIE, elite y KARRO. La copia de GitHub Pages ya no los lista en la portada, pero el juego y la IA32 sí los nombran.
- **Corrección:** `rubiapeli` sigue público; la nota del 26/12 en `portadas-mundo32` lo daba por quitado.
- **Plazo:** «Asalto» se estrena el 28/12 a la 01:00 UTC (27/12 a las 22:00 en Chile).
- **Arreglo, sin publicar:** rama `claude/videos-privados-20261226` en `27gunssosa`, `32sosayon.com` y `lafnn509` (tenía la misma lista). Quita los cuatro y suma «no andi weando» y «SECRETO».
- **Probado:** sintaxis de los JS, lista del catálogo y carga de portada y juego en Chrome sin errores nuevos. Sin probar: abrir cada video desde el juego y teléfono real.
- **Falta:** revisión de Dot y el sí de Zyon para pasar a `main` y actualizar Cloudflare.
- **Cloudflare:** la función que está en vivo (subida a mano el 23/12) no se puede descargar por la API: responde 404. Si Dot conserva su fuente, que la suba a la mesa privada `fusion-ai`. Para volver atrás: restaurar `ac1b977d` (27gunssosa) o `4f4edb13` (lafnn509), que siguen guardados en Cloudflare. No cambiar esa función sin conservar el botón IA32 y la portada del juego.

## Publicado · 26/12, 19:36 Chile (Claude, con el sí de Zyon)
- `main` ya tiene el arreglo de los videos privados: `27gunssosa` f10c7e3, `lafnn509` fb71592, `32sosayon.com` d3e76d5. Comprobado en vivo en GitHub Pages de los dos artistas.
- **`32sosayon.com` no se sirve desde este `main`:** `/juego/portadas32.mjs` da 404 en el dominio. El cambio no llegó al sitio vivo.
- Cloudflare de los artistas sigue sin cambios, con los cuatro enlaces privados.

**Actualización, 19:50 Chile:** `32sosayon.com` ya está corregido. Se publica desde la rama `juego-32sosayon` (8baf19c), no desde `main`. También se corrigió `extra32.mjs`, el reproductor del teléfono, que había quedado con tres videos privados: `27gunssosa` acc3989, `lafnn509` 55169a3. Cloudflare sigue pendiente.
