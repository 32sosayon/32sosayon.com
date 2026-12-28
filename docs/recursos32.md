# Servidor32 y capacidad de cálculo

## Cola privada

El servidor de referencia es fusion-ai, revisión 0a7abdbb9a9b744d071ff230a4b7177f7dca365c, candidatos/servidor32-propio. No alojar una base de datos, credenciales o mensajes en la web pública.

1. Comprobar sin escribir con `python3 tools/cola32.py /ruta/privada/cola.sqlite3`.
2. Si las consultas recorren la tabla, disponer de una copia verificada y una ventana de mantenimiento antes de usar `--aplicar`. El índice añade coste de almacenamiento y de escritura. La herramienta evita crear otro si ya hay búsquedas indexadas y revierte si no puede verificarlas.
3. Volver a consultar el plan. Para retirar únicamente el índice creado en esta intervención, usar `DROP INDEX idx_servidor32_estado_v1` en la base correcta.

ChatGPT probó la cola en una copia local con 20.000 tareas terminadas y cuatro pendientes o activas. Los bloques completos de 100 instrucciones SQLite de dos consultas pasaron de 1400 a 0. No es una medida de solicitudes por segundo. Repetir con `python3 -B -m unittest discover -s tests -p test_cola32.py`.

## Diez opciones para evaluar

Son proveedores o servicios candidatos. Ningún nodo está asignado. No iniciar trabajos si se desconoce el coste máximo, la disponibilidad o la cuota acumulada. Usar datos sintéticos y una sola tarea. No enviar conversaciones ni secretos. Las sesiones de cuadernos y los ejecutores de pruebas no sustituyen a un servidor permanente.

| Servicio y documentación | Uso propuesto | Condición previa |
|---|---|---|
| [Colab](https://research.google.com/colaboratory/intl/es/faq.html) | Pruebas GPU o TPU | Verificar acelerador asignado, plan y cuota en cada sesión |
| [Kaggle Notebooks](https://www.kaggle.com/docs/notebooks) | Lotes de geometría y aprendizaje | Verificar identidad, acelerador y saldo |
| [Oracle Cloud](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm) | Servidor CPU privado | Confirmar capacidad, región, almacenamiento y elegibilidad gratuita |
| [Google Compute Engine](https://docs.cloud.google.com/free/docs/free-cloud-features) | Coordinación CPU ligera | Descartar si hay riesgo de facturación por disco, red o máquina |
| [Hugging Face Spaces](https://huggingface.co/docs/hub/spaces-overview) | Demostración con datos sintéticos | Revisar visibilidad y hardware |
| [GitHub Actions](https://docs.github.com/en/actions/concepts/billing-and-usage) | Regresión de código | Verificar minutos y privacidad del repositorio |
| [GitLab Runner](https://docs.gitlab.com/ci/runners/hosted_runners/linux/) | Pruebas de Linux | Revisar cuota y configuración del proyecto |
| [Azure Pipelines](https://learn.microsoft.com/en-us/azure/devops/pipelines/get-started/what-is-azure-pipelines) | Validar compilaciones | Confirmar trabajo gratuito habilitado |
| [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) | Entrega de respuestas públicas pequeñas | Verificar límites de CPU y solicitudes |
| [Streamlit Community Cloud](https://docs.streamlit.io/deploy/streamlit-community-cloud) | Panel de métricas sintéticas | Revisar acceso y recursos |
