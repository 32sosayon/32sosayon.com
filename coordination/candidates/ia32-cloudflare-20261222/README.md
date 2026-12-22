# IA32: cola privada, candidato Cloudflare
Worker y base D1, no servidor Linux ni VM. No despliega, no asigna ni ejecuta trabajos, no necesita Acer para consultar un Worker desplegado. Si el agente no envía latido, aparece ausente o desactualizado; no se generan comandos. Una cola llena requiere una operación de mantenimiento deliberada fuera de la API. No envíes archivos, secretos o datos personales.

## Verificar localmente
Con Node 24+: `node --test worker.test.mjs`. Invoca el punto de entrada Fetch con Requests HTTP y SQLite real en memoria (mismo SQL, adaptador mínimo D1). Sin red. No valida propagación de D1, acceso Cloudflare o Cloudflare Free reales.

## Puesta en marcha futura (no realizada)
1. Verificar cuenta Workers Free y medidas de uso D1; no activar Workers Paid, proveedores adicionales ni facturación. Los límites documentados a confirmar antes del despliegue son 100.000 solicitudes/día Workers Free, 5 GB totales y 10 bases D1 Free; revisar también filas leídas/escritas por día. Frenar si el paso requiere cargo. Las cuotas de esta app no protegen la cuota de Worker frente a tráfico anónimo; aplicar Cloudflare Access antes de exponer la ruta.
2. Configurar una ruta HTTPS privada y protegerla con Access (usuario de operador, servicio de agente si procede); no habilitar workers.dev ni URLs de preview. Conservar la verificación bearer por rol además de Access. Mantener cerrada la ruta hasta verificar todas estas capas.
3. Crear D1 Free, aplicar schema.sql y descomentar el binding en una copia de wrangler.toml. Guardar dos tokens diferentes de alta entropía como secretos de Workers `OPERATOR_TOKEN` y `AGENT_TOKEN`; no ponerlos en HTML, URLs, logs, archivos Git ni mensajes. Mantener y rotar en un cliente móvil con almacén seguro, compaginado con una sesión Access. Sin cliente móvil seguro, no exponer la API; una navegador convencional no agrega ese bearer por sí solo.
4. Probar Access y 401 desde red ajena, 200 health mínimo, latido y cambio a stale, 201 seguido de 200 con la misma clave; después confirmar lectura en el teléfono. El punto /health no incluye estado privado.
