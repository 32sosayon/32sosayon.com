# Monitor local de Dot32

Funciona en Linux con Python 3 y Node.js 24. Usa las copias locales de los repositorios que indiques, en el orden de la línea de comandos. No descarga código, inicia modelos ni instala servicios.

Desde la raíz de 32sosayon.com, con los dos proyectos de artistas en carpetas hermanas, ejecuta una medición así.

```sh
python3 tools/monitor-dot32.py . ../27gunssosa ../lafnn509
```

Si ya tienes un supervisor cada cinco minutos, usa ahí la medición única. Para mantener abierto el monitor por su cuenta, ejecuta el siguiente comando. Ctrl+C lo detiene. Un bloqueo por usuario impide dos instancias simultáneas.

```sh
python3 tools/monitor-dot32.py --continuo . ../27gunssosa ../lafnn509
```

Sin carpetas explícitas mide solo el proyecto del script. Cada línea JSON indica la hora Unix, CPU entre muestras (la primera usa 200 ms), RAM disponible, swap libre y espacio del volumen de estado en MiB. Las cifras corresponden al equipo donde corre el script. El archivo privado `$XDG_STATE_HOME/monitor-dot32/estado.json` conserva solo la última muestra, las marcas de consumo y los resultados de las versiones presentes. La ruta predeterminada parte de `~/.local/state`.

El monitor ejecuta en serie `node --test tests/dot150.test.cjs` en una carpeta temporal, con permisos de lectura limitados y sin heredar el entorno de credenciales. Ejecuta solo revisiones de confianza. Identifica el script que lee la suite, aunque existan tanto `ia32.js` como `conversar32.js`. Reutiliza el resultado por contenido, versión del monitor y ejecutable de Node. Un fallo de la misma versión sigue visible. La medición única devuelve 0 si todas las suites pasan, 1 si alguna falla o no se puede comprobar y 2 si el monitor ya está activo. Ningún código de salida concede autorización de gasto.

## Cuota opcional

`--cuotas /ruta/privada/medicion.json` lee un archivo local de hasta 64 KiB. Guárdalo fuera de Git y sin credenciales. El formato requiere `tarea` igual a `motor32-ia32` y un objeto `servicios`, con un objeto por servicio medido (por ejemplo `dot` o `chatgpt`). Cada servicio aporta los siguientes enteros no negativos.

| Campo | Significado |
| --- | --- |
| desde, hasta, medido | Segundos Unix de inicio, fin exclusivo y lectura |
| total, saldo | Cuota total del período y saldo real antes de reservas pendientes |
| usado | Consumo acumulado de esta tarea, incluidos reintentos, delegaciones y continuaciones |
| reservado | Costes pendientes de esta tarea aún sin descontar del saldo |
| coste_maximo | Coste máximo verificable de la operación prevista |

Usa las mismas unidades dentro de cada servicio. El margen es el menor entre el saldo y el 3 % entero de la cuota menos lo usado, descontando las reservas. No se suman saldos de distintos proveedores. Una lectura incompleta, futura, de más de cinco minutos o con consumo decreciente dentro del período queda sin verificar. Un proveedor ausente también se considera sin verificar. El monitor no puede validar la procedencia del archivo, reservar recursos ni autorizar llamadas. Si faltan datos fiables, omite el uso de modelos adicionales.

Para comprobar la instalación con datos sintéticos, ejecuta `python3 -B tests/test_monitor_dot32.py`. Las pruebas usan carpetas temporales y no modifican los proyectos.
