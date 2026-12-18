# Tarea Dot / Neuralex — limpieza Ollama en Acer

## Decisión del usuario (18 diciembre 2026)
El usuario autorizó **conservar el modelo Ollama de menor tamaño instalado y eliminar los demás modelos que superen 0,7 GB**, por ocupar demasiado almacenamiento. No hay lista de modelos verificada ni acceso local al Acer desde esta sesión. **No se ha ejecutado ningún borrado.**

## Procedimiento para el agente con acceso real al Acer
1. Obtener inventario local mediante `ollama list`. Si el servicio no responde, registrar bloqueo; no reinstalar ni eliminar carpetas a mano.
2. Comparar tamaños reales y elegir el **modelo de menor tamaño**. Si hay empate, conservar uno y documentar el criterio; si no hay modelos, no borrar nada.
3. Revisar referencias en configuraciones locales de 32SOSAYON y documentar cuáles dejarán de funcionar con la limpieza. Mantener copia del inventario local y un plan para volver a descargar los modelos si se necesitan.
4. Mostrar y registrar en la bitácora anonimizada el modelo a conservar, modelos que superen **0,7 GB** (umbral de tamaño, no de uso de RAM) y estimación de espacio recuperable; **esta autorización del usuario permite continuar sin una segunda aprobación**, siempre que el inventario sea inequívoco y no existan dependencias críticas que vuelvan insegura la eliminación. Si hay riesgo de romper una aplicación esencial, detenerse y pedir decisión.
5. Ejecutar `ollama rm nombre:tag` para cada modelo que supere 0,7 GB salvo el elegido. Nunca `rm -rf ~/.ollama`. No tocar modelos Hugging Face, repositorios, archivos personales ni producción.
6. Ejecutar nuevamente `ollama list` y medir espacio libre antes/después con `df -h /`; registrar resultados, errores y fecha en `coordination/live-dev` sin publicar rutas privadas, tokens o datos sensibles.

**Estado:** `authorized_pending_local_execution`. GitHub es el canal exclusivo de coordinación. No asumir que Dot recibió o ejecutó la tarea hasta ver evidencia suya.

## Precisión posterior del usuario
La eliminación se limita a modelos Ollama **de más de 0,7 GB**, manteniendo siempre el más pequeño. Los de 0,7 GB o menos se conservan. El umbral se aplica al tamaño informado por `ollama list`; no eliminar blobs/carpetas manualmente. Si la medida no es comparable o el inventario es ambiguo, registrar bloqueo antes de borrar.
