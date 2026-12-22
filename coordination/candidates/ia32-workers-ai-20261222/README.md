# IA32 · Workers AI (candidato privado)
Este candidato **no está desplegado**. Se probó localmente la entrada real
`worker.fetch` con storage y binding simulados: `node --test test_worker.mjs`.
Sin bibliotecas, credenciales, tokens REST, comandos remotos ni llamadas reales.

- Worker cerrado por defecto: `workers_dev:false`, `preview_urls:false`, sin rutas,
  sin observabilidad de aplicación y con `IA32_AI_ENABLED=0`. No agregar rutas,
  dominio público ni encabezados de «autorización» de cliente. La frontera real es
  la configuración Cloudflare: solo un **Worker confiable** debe enlazarlo por
  Service Binding. El host interno por sí solo no autentica.
- Modelo único: `@cf/qwen/qwen2.5-coder-32b-instruct` por `env.AI.run`, sin
  `tools`, REST, streams, modelo elegido por cliente ni fallback. Acepta únicamente
  esquemas sintéticos públicos de enteros (`sumar` y `malla`, máximo 512 B);
  no pueden entrar texto arbitrario, secretos ni datos de proyectos. Se verifica
  la aritmética por separado; la salida del modelo no se ejecuta.
- Tope propio: 24 tokens de salida solicitados, 5 reservas por día UTC y una
  llamada nativa simultánea para esta instalación. Un Durable Object SQLite
  estable reserva y bloquea antes de invocar. Los fallos conservan la reserva.
  Si la llamada se atasca no se inicia otra; si un reinicio deja candado, no se
  borra automáticamente: el operador debe comprobar que no haya llamada viva.
  Sin reintentos, sin alarma y sin captura de texto no verificado.
- Solo un operador autorizado puede comprobar el plan Workers Free de la cuenta
  conectada antes de activar. Atestación local: `IA32_ACCOUNT_CONTROL=workers_free_verified`
  y `IA32_VERIFIED_UNTIL` (epoch **milisegundos**, futuro ≤1 h), además de
  `IA32_AI_ENABLED=1`. Estas variables no demuestran tarifa por sí solas;
  ningún JSON del cliente puede establecerlas. No activar en plan Paid.
  La cuota de Cloudflare es compartida por cuenta; este contador no sabe lo
  consumido por otros Workers ni mide Neurons. Cloudflare documenta
  10.000 Neurons diarios con reinicio UTC y cargos sobre la franquicia en Workers
  Paid. La cuenta Free y su lectura del panel se informaron en el encargo, no se
  consultaron desde el código ni se comprobó una inferencia del modelo. La salida
  siempre deja costo monetario como `null`, nunca $0 comprobado.

## Forma de entregar una tarea, cuando exista el binding interno verificado
El Worker llamador debe usar su Service Binding privado, por ejemplo
`env.IA32_GATEWAY.fetch(new Request("https://ia32-workers-ai.internal/synthetic/run", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({version:1,scope:"public_synthetic",template:"sumar",a:17,b:28})}))`.
El candidato no incluye el Worker llamador, no reserva servicios reales y no
toca los otros routers. La ejecución real y comprobación de la configuración
siguen pendientes de autorización.

## Documentación oficial
- [Binding nativo de Workers AI](https://developers.cloudflare.com/workers-ai/configuration/bindings/)
- [Modelo Qwen 2.5 Coder](https://developers.cloudflare.com/workers-ai/models/qwen2.5-coder-32b-instruct/)
- [Cuota y precios Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Service Bindings y fetch interno](https://developers.cloudflare.com/workers/runtime-apis/fetch/)
- [Wrangler config: routes, workers_dev, preview_urls y binding](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Durable Objects SQLite en Workers Free](https://developers.cloudflare.com/durable-objects/platform/pricing/)
