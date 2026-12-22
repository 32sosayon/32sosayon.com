# Reserva simulada de cómputo propio

Módulo Node sin servicios externos, ni pasarela, redes, credenciales o datos personales. Cero cargos y capacidad cero por defecto. El precio CLP es solo ejemplo. Para pruebas se inyecta en el servidor capacidad sintética conocida; esto **no** cuenta ni mide infraestructura real. Nunca usar cuentas o créditos gratuitos de terceros como inventario.

Contrato: cotizar → solicitar con ID aleatorio → consultar / simular pago / cancelar. Al solicitar se comprueba y descuenta capacidad del inventario **del candidato** antes de responder. Repetir mismo ID no duplica; cambiar unidades con mismo ID da 409. Cancelar o vencer libera una vez; el pago simulado no cobra ni dispara ejecución. El número de registros se acota y un proceso nuevo pierde todo; no exponer a clientes.

Para operar de verdad: medir capacidad de recursos propios bajo carga y asignarla por franjas, sustituir Map por una transacción persistente con bloqueo/idempotencia, autenticar cada cliente y separar pedidos antes de exponer rutas. Probar control de concurrencia entre instancias, fallos y expiración. No se integró pago ni venta real. Pruebas: node --test.
