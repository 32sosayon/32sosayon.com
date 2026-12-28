# Gemini32 en la terminal privada

Elige un diagnóstico en una copia local de la rama. Requiere Linux, Python 3.11+ y Node 24. No inicia un servidor, no graba audio y no invoca modelos.

```sh
python3 tools/gemini32.py --local 'Gemini32 diagnóstico'
python3 tools/gemini32.py --local 'Gemini32 probar motor'
```

Dot32 comprueba el panel y la orden `/diagnostico`. SkyDev comprueba la adaptación de resolución con tiempos sintéticos. Ambos perfiles ejecutan pruebas con Node aislado. El recibo de la terminal indica el ejecutor, la prueba, el resultado y si se reutilizó. La versión identifica los archivos probados, el monitor y el ejecutable. El SHA de Git se consulta por separado con `git rev-parse HEAD`.

## Entrada opcional desde el teléfono

Si [Gemini Live](https://support.google.com/gemini/answer/15274899?hl=es) permite crear tareas en tu cuenta, conecta Google Tasks y usa tu lista predeterminada privada. Con el receptor activo di «Crea en Google Tasks una tarea llamada Gemini 32 probar motor». Comprueba el título en Tasks. También acepta «Gemini 32 diagnóstico». Tasks es el intermediario. El receptor no puede identificar quién dictó el título ni devolver audio a Live. El resultado queda en la terminal.

El supervisor local debe suministrar dos archivos privados en `~/.local/state/gemini32/` (directorio 0700, archivos 0600 del mismo usuario, fuera de Git). Sin ambos se omite la consulta.

* `autorizacion.json` contiene `access_token` OAuth temporal de la cuenta del usuario, `expira` en segundos Unix y `scope` exactamente `https://www.googleapis.com/auth/tasks.readonly`. El supervisor debe verificar la concesión real. [Autorización de escritorio de Google](https://developers.google.com/workspace/tasks/quickstart/python). No guarda claves de renovación ni pide claves en el chat.
* `cuota.json` sigue el formato del monitor con `tarea` igual a `motor32-ia32` y la entrada `servicios.google_tasks`. Requiere `desde`, `hasta`, `medido` en segundos Unix, `total` del período, `usado` acumulado de la tarea, `reservado`, `saldo` y `coste_maximo` de una consulta en la misma unidad entera. El supervisor debe acreditar gratuidad y medir todas las ejecuciones. No rellenar con estimaciones. La reserva persiste incluso tras un error. Cada GET exige una medición posterior que incluya la reserva anterior, con antigüedad máxima de cinco minutos y dentro del 3 %. No borres el registro para reiniciar el consumo.

```sh
python3 tools/gemini32.py --vivo
```

La terminal acepta `pausa`, `reanudar` y `detener` entre operaciones. Al reanudar, solo toma tareas pendientes actualizadas desde la reanudación. Revisa como máximo una vez cada 30 segundos. Lee [una página de la lista predeterminada](https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/list) y procesa una orden por turno. Si la página está incompleta, se detiene. Nunca marca ni edita tareas. Los títulos de la página se filtran en memoria. Guarda únicamente huellas de identificadores atendidos, resultados y control de cuota. Para otra ejecución crea una tarea nueva. El bloqueo local evita dos receptores simultáneos.

## Relevo del 28 de diciembre

ChatGPT sobre `45b3cff3f66ae175d2a7c8ff2ae5ea73059bf88a`. El ejecutor buscaba siempre la prueba Dot32 al recibir archivos del motor. La regresión pasó de fallo sin ejecución verificada a 9/9 del motor. Dot32 se mantuvo en 34/34. Reproducir con `python3 -B -m unittest discover -s tests -p 'test_*.py'`. Datos de tareas sintéticos y Node real. Pendiente verificar OAuth, cuota, recepción del teléfono y Android físico. Sin despliegue.
