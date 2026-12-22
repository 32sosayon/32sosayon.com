# IA32: adaptadores API
La función de módulo queda bloqueada por defecto. Un integrador de confianza puede
inyectar `Adapter(proofs=(Proof(provider, model, control, expires_at), ...)).invoke`,
solo después de verificar la configuración en la cuenta asociada con la credencial.
`expires_at` es epoch UTC, como máximo una hora; nunca aceptar pruebas, modelos,
destinos ni credenciales desde prompts o API pública. La biblioteca no puede
consultar el estado de facturación por sí misma. No usar suscripción de chat como
prueba de acceso API ni considerar exitoso un borrador como prueba de costo cero.
- Gemini Helium: [modelo](https://aistudio.google.com/docs/models/gemini-helium),
  [tarifa](https://aistudio.google.com/docs/pricing#gemini-helium),
  [REST generateContent](https://ai.google.dev/api/generate-content).
  Verificar proyecto sin facturación y disponibilidad de cuota gratuita antes de habilitar.
- OpenRouter: [Free Models Router](https://openrouter.ai/openrouter/free),
  [Gemma :free](https://openrouter.ai/google/gemma-3-27b-it%3Afree) y
  [max_price/fallbacks](https://openrouter.ai/docs/guides/routing/provider-selection#max-price).
  Usar una clave autorizada sin BYOK o fallbacks pagados, con control de no gasto
  verificado. No se solicitan modelos múltiples, extensiones, herramientas ni plugins.
  `zero_price_confirmed` solo indica el campo de costo numérico cero reportado
  en el recibo OpenRouter, no una auditoría del extracto de la cuenta.
- Qwen Model Studio: [Free Quota Only](https://www.alibabacloud.com/help/en/model-studio/new-free-quota),
  [API compatible](https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope.md).
  No activar sin comprobar región Singapur, Free Quota Only activo y saldo gratuito
  vigente del modelo literal qwen-max en la cuenta de la clave. No se aplica a Batch,
  ajustes, despliegues ni a otros productos. Agotamiento se rechaza, no hay fallback.
- DeepSeek, Kimi, Mistral, Anthropic y OpenAI directos: bloqueados; no se presume
  que sus APIs sean gratuitas. No existen transportes directos para ellos.

`python3 -B -m unittest -q test_api_adapters32`: 22 pruebas sin red ni credenciales reales.
El transporte HTTPS productivo exige proceso principal POSIX para imponer 16 s
totales; si no está disponible falla sin enviar. No se siguen redirecciones,
no se imprimen credenciales ni respuestas de error remotas y no hay reintentos.
