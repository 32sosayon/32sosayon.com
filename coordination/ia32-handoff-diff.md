# Handoff IA32: transporte y revisión de propuestas

**Estado: candidato probado localmente; no desplegar.** Los motores reales de Ollama en Debian y Colab HTTPS siguen sin confirmar.

- Los CLI de cli/32ai.py y tools/ia32_cli.py distinguen local, colab y auto, indica qué motor respondió y devuelve un estado distinto de cero si falla. Auto es local solamente, salvo que el operador pase --permitir-colab. En ese caso, un fallo de red o servicio puede enviar **solo el último pedido**, no el historial local. No reintenta por modelo inválido, errores de formato ni redirecciones. El CLI principal añade --plazo-local. Su comando dev encola sin hacer commit automático.
- Ollama usa loopback. Colab requiere HTTPS y token desde el entorno; no seguir redirecciones. No publicar credenciales, prompts ni trazas en la rama. Los milisegundos informados son del pedido completo, no latencia aislada del modelo.
- Una propuesta JSON exportada desde el estado inicial del taller privado puede convertirse en diff de coordination/preview/tema.json. Esa sección no está conectada a producción. Si el estado base cambió, se rechaza en lugar de aplicar encima.
- **Descartado:** ejecución de comandos devueltos por IA, escritura directa en el sitio, envío automático del historial, fusión forzada del PR y descarga automática de modelos en el Acer.

## Verificación local

    python3 -m unittest discover -s tools -p 'test_ia32*.py' -v
    python3 tools/ia32_preview_diff.py /ruta/propuesta-ia32.json > /tmp/ia32-propuesta.patch
    git apply --check /tmp/ia32-propuesta.patch

El comando genera un diff; no lo aplica. Caso de ensayo: cambiar únicamente acento e intensidad pasó git apply --check. Las 17 pruebas usan HTTP local de prueba, funciones simuladas para Colab y validación de diffs. No se lanzó ningún modelo.

## Siguiente paso medible

Probar primero una solicitud corta contra Ollama real con el modelo que ya esté instalado. Medir latencia fría y caliente antes de recomendar cargar un modelo más pesado en el Acer. Después validar HTTPS de Colab por separado, con secreto de sesión. Cuando esas dos rutas pasen, conectar la sección de vista previa a una copia del sitio y revisar el diff antes de integrarlo. Mantener intactos main, godot-sync y la portada.

### Prueba de historial Colab
Ejecutar el modo interactivo **una sola vez**: python cli/32ai.py --backend colab --verbose chat. Dos invocaciones independientes de run no comparten historial. En el primer turno, dar solo un identificador de ensayo inventado; en el segundo, pedirlo de vuelta. Registrar cumplimiento, ruta, versiones y tiempos, sin URL privada, token ni historial real.

Con un endpoint de prueba, la segunda petición llevó system, user, assistant, user y devolvió el dato del primer turno. Eso confirma el contrato del cliente, no el comportamiento de la sesión real de Colab. En auto se conserva la regla que estrictamente reserva el historial local al equipo propietario.

El smoke sintético adicional (python3 tools/ia32_history_smoke.py) registra recibo del POST, conteo de mensajes, estado HTTP y resultado de la comprobación, sin guardar prompts, respuestas ni tokens. Incluso con HTTP 503 en el turno 2, el doble local observó su POST con los cuatro mensajes. coordination/ia32-history-smoke.json contiene el resultado; la copia de prueba partió de 43e4971 y la huella del cliente identifica exactamente lo ejecutado. En un checkout de Git el comando también incluye el SHA del checkout. Para afirmar recepción en Colab real, correlacionar estos datos con el registro de la sesión real; un error de red por sí solo no confirma que el servidor haya recibido el pedido.
