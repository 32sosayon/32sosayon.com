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

| Estado | Fecha | Responsable | Evidencia y siguiente paso |
| --- | --- | --- | --- |
| **Probado: panel web y exportación en Chrome móvil emulado** | 2026-12-18 20:44 UTC | Dot | [Captura de QA](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/coordination/preview/Pulso32-Medicion-SwiftShader-QA.png) y [pruebas de medición](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/tests/perf-probe.test.mjs). SwiftShader solo valida el recorrido, no la GPU física ni el parón. |
| **Pendiente: contraste del CLI en Ollama real (Debian)** | 2026-12-18 20:44 UTC | Dot; Zyon habilita acceso al equipo | [Pruebas del CLI](https://github.com/32sosayon/32sosayon.com/blob/cdd280ebfe47680e35f5260314bcac999c277fa6/tools/test_ia32_canonical.py). El contrato pasó con sustitutos. Falta un pedido real en el equipo y registrar motor, estado y latencia sin prompt ni credenciales. |
| **Pendiente: CLI → Colab real, dos turnos** | 2026-12-18 20:44 UTC | Dot; Zyon habilita la sesión privada | [Evidencia sintética](https://github.com/32sosayon/32sosayon.com/blob/cdd280ebfe47680e35f5260314bcac999c277fa6/coordination/ia32-history-smoke.json) y [sondeo explícito](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/tools/probe_colab_two_turns.py). El sustituto recibió el segundo POST incluso con 503; falta repetir en Colab real en modo explícito y guardar commit, resultado de los turnos y tiempos, sin URL privada, token ni historial. |
| **Pendiente: diagnóstico del parón de 18 s en Intel UHD** | 2026-12-18 20:44 UTC | Dot revisa; Zyon adjunta la traza | [Medición web de referencia](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/src/perf-probe.js), que no sustituye el archivo original. La traza GPU no está disponible para revisión independiente y no se enlaza una ruta local. Tras recibirla en privado, alinear el hueco con los eventos por hilo antes de atribuir una causa. |
| **Pausado: despliegue, fusión y rama de instrumentación** | 2026-12-18 20:44 UTC | Dot | [Alcance del trabajo en coordinación](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/coordination/web-ia32-perf-handoff.md). No se autorizó desplegar ni crear otra rama. Dejar `main`, `godot-sync` y producción intactos. |
