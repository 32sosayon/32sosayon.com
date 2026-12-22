# IA32 Reason Runner 07

Usa Python estándar, sin shell, red ni herramientas de publicación.
`./runner_ia32.py list`, `./runner_ia32.py run mesh-qa --evidencia`.
Expone una única tarea, con directorio y módulos fijos y el código Python
aprobado fijado por SHA-256 (integridad local, no autenticidad criptográfica).
La opción de evidencia escribe un JSON nuevo y privado junto al script.

Timeout de 25 s, entorno mínimo y máximo 8 KiB de prefijo por canal;
SHA-256 del canal completo en ejecuciones normales, o del prefijo observado
durante un timeout. Ningún código no cero o timeout aprueba. Verifica con
`python3 -B -m unittest -q test_runner_ia32`.

Integración: IA32 decide una tarea de lista; invoca solo el identificador opaco.
El wrapper valida entradas, pero no es una sandbox de Python: requiere
directorio aprobado bajo control del operador, sin escritores concurrentes
ni módulos hostiles; no debe ejecutar propuestas generadas automáticamente.
No exporta secretos de entorno; las suites aprobadas no deben imprimirlos.
