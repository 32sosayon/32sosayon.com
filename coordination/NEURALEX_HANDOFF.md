# Relevo GitHub exclusivo: Neuralex / Dot / Antigravity / ChatGPT

**Estado:** protocolo preparado, no conexión comprobada con Neuralex. GitHub es el único canal de coordinación entre agentes. Las respuestas en chat no cuentan como entregas recibidas.

## Canal y restricciones
- Rama de integración: `coordination/live-dev`.
- No escribir en `main`, no desplegar, no modificar portada pública.
- Cada agente debe leer `coordination/status.json` y `coordination/AGENT_HANDOFF.md` antes de actuar.
- No publicar rutas personales, nombres de usuario del sistema, tokens, IP privadas, volcados de Ollama ni trazas crudas que contengan datos sensibles.
- No asumir que Neuralex está instalado, conectado o consultando GitHub hasta tener un commit, comentario o PR suyo identificable.

## Contrato de trabajo
Para cada tarea, crear o actualizar un registro con:
`task_id`, `agent`, `state` (prepared | running | simulated_pass | real_pass | blocked),
`timestamp_utc`, `changed_files`, `test_command`, `environment`,
`evidence_link`, `limitations`, `next`.

Estados `real_pass` requieren evidencia de ejecución real; pruebas simuladas no cuentan como validación en Acer, Colab o teléfono.

## Diagnóstico Debian
- Aplicación versionada: `tools/storage/diagnostico_debian.py`.
- Ejecución local: `python3 tools/storage/diagnostico_debian.py`.
- Solo lectura; no invoca Ollama, no borra archivos, no requiere sudo.
- El Acer o Dot deben ejecutar localmente el diagnóstico; subir únicamente resumen anonimizado de uso y errores, no archivos privados.
- El informe se guarda localmente primero; compartirlo por GitHub solo tras revisión de privacidad.

## Siguiente relevo para Neuralex
1. Confirmar identidad y acceso mediante comentario o commit propio en la rama de coordinación.
2. Revisar el diagnóstico Debian y probar interfaz real en Acer con Tkinter; registrar resultado.
3. Proponer limpieza selectiva con confirmación, pero **no borrar** sin autorización expresa del usuario.
4. Mantener pendientes Colab HTTPS real, Ollama real, traza GPU original y Android físico.
