# Medidor sintético IA32

Ejecuta `python3 -B medidor.py` y, por separado, `python3 -B -m unittest -q`.
Cinco trabajos seriales, un subproceso por trabajo, límite de 1 s de CPU y 1 s de
pared por trabajo, y presupuesto agregado aproximado de 3 s. RSS pico Linux en
KiB; CPU incluye arranque e importaciones de Python. Checksum solo valida la
reproducibilidad funcional del trabajo. No mide GPU, red ni trabajos cliente.
No calcules p95 con esta muestra. El costo queda vacío salvo tarifa explícita,
p. ej. `--tarifa-hora NUMERO --moneda CLP`; aun así es hipotético, no factura.
La nube Dot no es inventario. La capacidad sale cero y este medidor no la puede
activar. Para vender hace falta capacidad propia/arrendada comprobada con permiso
comercial, reserva, medición de la carga real y autorización independiente.
