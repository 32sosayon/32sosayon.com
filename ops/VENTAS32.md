# Dot32 y SkyDev32 · Prueba privada

Si ChatGPT32 web se queda esperando, abre SkyDev, elige **Recuperar chat** y confirma. Se detiene la tarea pausada y se recupera la pregunta cuando el editor está vacío. El historial sigue en esa pestaña. Dot recibe el diagnóstico local. Cada carga o generación admite hasta 180 segundos aunque se repita el aviso de progreso.

Prueba `/cotizar juego` o `/cotizar web` en Dot32. El enlace solo lleva la categoría y el origen. El cliente escribe el encargo por separado. En modo estático puede copiar o compartir la solicitud con el destinatario que elija. El formulario no fija tarifas, procesa cobros ni otorga acceso de pago.

## Pruebas en Node 24

Desde la raíz del proyecto ejecuta `node ops/prueba-ventas32.mjs`. Usa una base temporal, un servidor local y un reloj simulado para la espera de Qwen.

Para ensayar la recepción ejecuta `node ops/buzon32.mjs` y abre http://127.0.0.1:8787 en el mismo equipo. Solo admite conexiones locales. Los pedidos de ensayo quedan en `~/.local/state/ventas32/buzon.sqlite`. Desde una segunda terminal privada puedes usar estos comandos.

```sh
node ops/buzon32.mjs --resumen
node ops/buzon32.mjs --listar
node ops/buzon32.mjs --estado FOLIO cotizado
```

Sustituye FOLIO por el identificador. Estados disponibles nuevo, cotizado, aceptado y cerrado. La lista contiene datos de contacto. Evita enviarla a Git o al chat.

## Para habilitar recepción remota

En el entorno de prueba de Pages configura una base D1 con el vínculo PEDIDOS32 y aplica ops/pedidos32.sql. La función functions/api/pedidos32.js sirve /api/pedidos32. Verifica en el mismo origen HTTPS que GET informe buzon activo y que un envío de ensayo con consentimiento genere un único folio. Consulta las solicitudes desde la consola privada de la base.

```sql
SELECT folio,servicio,idea,email,plazo,origen,datetime(creado,'unixepoch')
FROM pedidos32 WHERE estado='nuevo' ORDER BY creado DESC LIMIT 50;
```

El buzón carece de notificaciones automáticas. Hay límites de cinco solicitudes por correo y cien totales por hora. Antes de abrirlo al público define el acceso y la retención de los datos y añade protección contra automatización abusiva. La base local es independiente.

Solo si el titular ha comprobado el destinatario, configura APORTE32 con su enlace público de aporte de Mercado Pago. El filtro admite mpago.la y link.mercadopago.cl con una ruta simple y HTTPS. El formato no acredita titularidad. Sin enlace el botón permanece oculto. Nunca publiques credenciales.
