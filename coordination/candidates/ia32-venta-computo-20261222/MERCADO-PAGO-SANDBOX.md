# Mercado Pago Checkout Pro · candidato sin red

No es Mercado Libre Marketplace. No envía HTTP. La salida de preparar() es solo un fragmento confirmado de POST /v1/orders, con online/manual, total entero, referencia y UUID de idempotencia. No añade comprador, URLs ni ítems inventados. Hace falta confirmar en una futura aplicación de prueba esquema final, identidad y país de vendedor, campos condicionales y vinculación del ID que retorna la creación.

La ficha GET de prueba es explícitamente sintética. En una integración futura el servidor debe recuperar GET /v1/orders/{id} autenticado con cuenta sandbox autorizada y obtener la moneda de la cuenta de forma independiente, enlazar el ID asignado por API, revisar estados y reembolsos, y coordinar vigencia de Checkout con reserva real. Webhook y retorno de navegador solo serían pistas; para webhook real verificar firma según documentación y luego realizar GET autenticado. Una acreditación tardía, reembolso, contracargo o discrepancia se revisa, nunca activa un servicio aquí. Propuestas no cobran ni lanzan trabajo. Pendientes: ledger y reservas transaccionales persistentes, exclusión concurrente, conciliación verificada y pruebas sandbox de la API. No activar checkout real por este módulo.

Fuentes oficiales:
- https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/create-order?scope=prod
- https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro/create-order/post
- https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/payment-management/status/order-status
- https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/resources/notifications/webhooks
