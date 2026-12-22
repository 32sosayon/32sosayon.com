# CLOUD-IA32-01 · candidato de cola durable

Python estándar. No instala Linux, no provisiona VM y no ejecuta directamente
ningún trabajo. El servidor escucha solo en 127.0.0.1 y admite únicamente
`mesh-qa`, sin argumentos ni shell. Las pruebas levantan un puerto de loopback
efímero. Para reproducir: `python3 -B -m unittest -v test_cloud_ia32`.

API JSON: GET /health sin credenciales (estado mínimo); GET /status y /jobs con
credencial cliente. POST /submit recibe exactamente task, mode e idempotency_key;
repetir misma clave y mismos valores devuelve el trabajo, cambiar valores da 409.
Los agentes Acer y nube, con credenciales distintas, hacen POST /heartbeat y
/claim con {}, y POST /complete con id, claim, result (ok/failed) y evidence
(SHA-256 local, sin contenido privado). /status considera desconectado tras 90 s
sin heartbeat. La preferencia inteligente es Acer presente, luego nube con
heartbeat; si no hay ambos espera; local nunca salta a nube ni al revés.

El agente autorizado debe ejecutar solo el runner revisado con el ID fijo
`mesh-qa`; ninguna instrucción viene de prompts o de la cola. No hay workers
configurados. Guarda la asignación y el reporte local para reintentar /complete;
el servidor no reclama nuevamente un trabajo iniciado por agente caído para
evitar doble ejecución. Requiere reconciliación manual al verificar que no corre.
Una evidencia reportada es de un trabajador autenticado, no atestación del servidor.

Para una VM Linux existente solo tras verificar coste/límites: usuario de servicio
sin privilegios, directorio 0700 persistente para SQLite y claves 0600. Tres claves
diferentes generadas localmente, via IA32_CLIENT_TOKEN_FILE, IA32_ACER_TOKEN_FILE,
IA32_CLOUD_TOKEN_FILE (o sus equivalentes sin _FILE). Iniciar bajo supervisión
`python3 -B cloud_ia32.py --db /ruta/privada/queue.sqlite --port 8471`.
Mantén puerto no público y usa una red privada autenticada con HTTPS hasta un
proxy que no registre Authorization, sin exponer directo el servicio, y validando
cuentas/dispositivos. El proxy de cliente debe conservar validación de origen y
reescribir Host a 127.0.0.1:8471; este candidato no sirve una página pública móvil.
El teléfono necesita app/cliente privado; el prototipo no instala uno, no inicia
Acer y no garantiza disponibilidad, cuota gratuita ni 24/7.
