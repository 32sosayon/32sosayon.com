# Colmena IA32 + Jet
100 perfiles declarados, 10 áreas por 10 capacidades distintas. Son perfiles,
no 100 modelos/servicios. Un coordinador de confianza llama `schedule` con
tareas y situación actual, incluida autoridad sobre datos, evidencia de entrada,
recursos, proveedor y costo cero verificados fuera del scheduler. El módulo
no comprueba por red, no ejecuta herramientas ni cobra. Jet da sí, no o sin datos;
un estado no comprobado nunca se convierte en permiso.
Prioriza artistas sobre el sitio propio. Máximo un cupo Acer y dos cloud
(según recursos/proveedores distintos). Alta carga bloquea toda la tanda;
una conexión no comprobada bloquea su tier. No reusar una reserva anterior
sin informar sus tareas como `running`, o como `completed` con evidencia.
La clave combina objetivo, área/capacidad, revisión y hash de entrada, no el id
de presentación. Los fallos no se reejecutan automáticamente. Las dependencias
exigen un recibo aprobado con hash de evidencia. La salida conserva recibos
aportados y nunca los fabrica. Las reservas son deterministas dentro de una
tanda; para coordinar procesos o reinicios hay que persistir/serializar el
estado con el coordinador durable (este módulo no escribe ni adquiere locks).
`python3 colmena100.py perfiles` lista el catálogo.
`python3 colmena100.py demo` produce ejemplos sintéticos de tres reservas y una retención.
`python3 -B -m unittest -q test_colmena100` ejecuta las pruebas sin red.
