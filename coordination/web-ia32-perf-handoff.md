# Coordinación · web, CLI y medición local

**Rama: coordination/live-dev. Sin desplegar ni fusionar.** No se cambian main, godot-sync ni la portada en producción. No se crea perf/instrumentacion. El parón de 18 s sigue sin validarse a partir del JSON original.

## Hecho
- **Renderer sin cambios de calidad:** agrega medición privada optativa en la copia web. Abre la escena y añade ?perf=1 a la URL. Después de dejarla cargar 15 s, pulsa Grabar. Las indicaciones marcan 5 s quieto, 10 s avanzando y 5 s girando. Exportar JSON descarga solo datos locales; no hay servicio de telemetría. El módulo no se solicita en la carga normal.
- **Mediciones independientes:** rAF es intervalo entre cuadros programados, no tiempo de GPU ni presentación física. cpuSimulationMs incluye simulación, audio y puente del juego; cpuDrawSubmitMs incluye preparar canvas/uniformes y enviar comandos. Ningún valor se presenta como tiempo de GPU. Se registra escala y tamaño internos para no mezclar corridas; la pestaña oculta corta la captura. Un intervalo que cruza el final de la ventana se anota aparte. No se registran teclas, posición, red, identificadores ni credenciales.
- **Integración IA web:** el modo sin red respeta la autoaplicación desactivada. El comando apagar el piloto no cae en la prueba antigua que confundía desactiva con activa. Las peticiones ambiguas o negadas no cambian el juego.
- **Colab:** tools/probe_colab_two_turns.py está preparado para un endpoint propio ya autorizado. Solo se ejecuta contra la sesión real con --real y configuración explícita. Envía dos turnos inventados y produce JSON de ruta, commit, latencia y éxito, no conversación, token ni URL. Un fallo de red no prueba recepción. En esta ejecución se probaron los contratos con sustitutos; no corrió una sesión real.

## Evidencia y siguientes decisiones

    node --test tests/perf-probe.test.mjs tests/ai-console-offline.test.cjs
    python3 -m unittest discover -s tools -p test_probe_colab_two_turns.py -v

No se hace gl.finish, consultas síncronas de GPU, reescritura de shaders ni ajustes automáticos nuevos. Antes de tocar el reflejo de nubes, revisar la traza Intel UHD original. Si hiciera falta medir GPU, empezar por temporizadores asíncronos sobre el draw realmente existente; nubes, agua y terreno son secciones del shader, no pases de GPU separados que se puedan cronometrar individualmente sin cambiar la escena.

El flujo mostró dos bloqueos en ventana móvil baja: el overlay de entrada no podía desplazarse y el panel cerrado de IA todavía interceptaba pulsaciones por su estilo display:grid. Se corrigieron sin alterar el juego ni su cámara. El modo de medición tampoco captura el puntero automáticamente al entrar, de modo que Grabar permanece accesible.

Chrome con móvil emulado (400×560, SwiftShader solo para QA): se comprobó que la carga normal no pide perf-probe.js, que Entrar es pulsable, que Grabar/Detener produce datos y que Exportar genera un JSON con gpuMs:null. No usar esa captura como línea base del Acer. El comando del sondeo real es python3 tools/probe_colab_two_turns.py --real con SOSAYON_COLAB_URL y SOSAYON_AGENT_TOKEN ya configurados en el entorno; comparte ruta /v1/chat con cli/32ai.py.

Captura de QA (emulación móvil y SwiftShader, no GPU real): [imagen](preview/Pulso32-Medicion-SwiftShader-QA.png).

## Registro de validación

La fecha indica **cuándo se registró el estado**, no cuándo se ejecutó una prueba. Las referencias de una fila pendiente son preparación o evidencia previa; no prueban una ejecución real. La evidencia futura queda **por adjuntar**, no se marca como obtenida.

| Componente | Estado registrado (UTC) | Responsable | Configuración | Ejecución | Resultado | Evidencia obtenida o plan | Evidencia futura |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Panel web y exportación | 2026-12-18 20:46 UTC | Dot | Chrome, móvil emulado 400×560, SwiftShader, `?perf=1` | **Ejecutada** en copia local | El panel permite entrar, grabar, detener y exportar. No mide GPU física. | [Captura de QA](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/coordination/preview/Pulso32-Medicion-SwiftShader-QA.png) y [pruebas del medidor](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/tests/perf-probe.test.mjs) | No aplica a esta prueba; la GPU real se registra aparte. |
| Contrato CLI e historial | 2026-12-18 20:46 UTC | Dot | Endpoint HTTP de prueba, dos turnos sintéticos | **Ejecutada** con sustitutos | Llegó el segundo POST con historial, incluso cuando el doble devolvió 503. No valida Colab real. | [Registro sintético](https://github.com/32sosayon/32sosayon.com/blob/cdd280ebfe47680e35f5260314bcac999c277fa6/coordination/ia32-history-smoke.json) y [pruebas del CLI](https://github.com/32sosayon/32sosayon.com/blob/cdd280ebfe47680e35f5260314bcac999c277fa6/tools/test_ia32_canonical.py) | No aplica a esta prueba; la sesión real tiene su propia fila. |
| CLI con Ollama real (Debian) | 2026-12-18 20:46 UTC | Dot; Zyon facilita acceso al equipo | Requiere el equipo conectado y Ollama/modelo local disponibles | **Pendiente**, no ejecutada contra el motor real | Sin resultado real | [Plan y pruebas del CLI](https://github.com/32sosayon/32sosayon.com/blob/cdd280ebfe47680e35f5260314bcac999c277fa6/tools/test_ia32_canonical.py), de alcance sintético | **Por adjuntar:** commit, motor, estado y latencia de un pedido de ensayo, sin prompt ni credenciales. |
| CLI → Colab real | 2026-12-18 20:46 UTC | Dot; Zyon habilita la sesión privada | Modo explícito y endpoint/token en el entorno; dos turnos sintéticos | **Pendiente**, no ejecutada contra Colab real | Sin resultado real | [Sondeo preparado](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/tools/probe_colab_two_turns.py), no es un informe de ejecución | **Por adjuntar:** commit, recepción y respuesta por turno, prueba de contexto y latencia; sin token, URL privada ni historial. |
| Parón de 18 s en Intel UHD | 2026-12-18 20:46 UTC | Dot revisa; Zyon adjunta la traza | Hace falta el JSON original de Chrome; no se publica ni se enlaza una ruta local | **Pendiente** de revisión independiente | Causa sin verificar | [Medición web de referencia](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/src/perf-probe.js), no sustituye la traza | **Por adjuntar en privado:** JSON original; registrar después cronología y eventos por hilo. |
| Despliegue, fusión y rama de instrumentación | 2026-12-18 20:46 UTC | Dot | Pausa de cambios fuera de `coordination/live-dev` | **No ejecutados** | Sin fusión, rama nueva ni despliegue por este trabajo | [Alcance de coordinación](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/coordination/web-ia32-perf-handoff.md) | No iniciar sin autorización; mantener `main`, `godot-sync` y producción intactos. |
