# Cierre verificable de la siguiente revisión

**Rama: coordination/live-dev. Producción, main y godot-sync sin cambios por esta revisión.** Fecha de registro: 2026-12-18 UTC. Responsable de la revisión: Dot.

| Componente | Configuración | Ejecución y resultado obtenido | Evidencia futura necesaria |
| --- | --- | --- | --- |
| Senda Abisal | Candidato sobre el HTML vigente | [Parche, captura y nota comprobados en Git](https://github.com/32sosayon/32sosayon.com/blob/ad40cc3a5766123bbc13b90e4794baf925648aad/coordination/candidates/senda-mandos/senda-mandos-nota.md). Prueba Android **emulado**, compatible y WebGL por software. | Android físico. Repetir W + toque y suelta en ambos modos, apuntando el dispositivo y el commit. |
| Ollama del Acer | Se requiere que el servicio de loopback responda y que el modelo exista | Nube: conexión rechazada en 11434/11437. El sondeo devuelve fallo y no simula inferencia. Contrato verificado con sustitutos en pruebas unitarias. | Con el Acer disponible, ejecutar **probe_ollama_real.py**. Registrar el JSON sin prompts ni respuestas; no usar su tiempo como FPS. |
| Colab real | Sin URL activa verificada en la configuración compartida | No se ejecutó el sondeo real. [El sondeo existente](https://github.com/32sosayon/32sosayon.com/blob/cd14dc0ce30be8b19437e312daabb75c2670b3d5/tools/probe_colab_two_turns.py) envía dos turnos sintéticos explícitos sin registrar URL ni credenciales. | Ejecutar en cuaderno autorizado y adjuntar solo el resultado redactado. |
| Parón GPU | Falta el JSON original de Intel UHD; no publicar traza en Git | Se probó un analizador local con trazas sintéticas, incluyendo varias rutas de renderer y tareas anidadas. El parón real **no se analizó**. | Analizar el JSON original, contrastar la ventana y después decidir si amerita instrumentación adicional. |

## Comandos disponibles

    python3 -m unittest discover -s tools -p test_independent_validation.py -v
    python3 tools/probe_ollama_real.py --real --ollama-url http://127.0.0.1:11434 --modelo qwen2.5:0.5b
    python3 tools/inspect_chrome_gap.py /ruta/local/baseline-gpu-trace-f6ed8b1.json

Usar en Ollama un modelo que ya exista. El sondeo no instala Ollama, no descarga modelos, no reinicia servicios y no usa Colab como respaldo. El analizador no abre conexiones; si hay más de un renderer con callbacks, exige elegir uno explícitamente con --pid. El intervalo rAF no prueba el tiempo de presentación ni la causa. Los intervalos de tareas se unen por hilo y categoría para no sumar tareas anidadas como si fueran tiempo extra.
