# IA32 · Integración API
CLI local y **sin red por defecto**. Solo admite las plantillas públicas sintéticas
`sumar` y `malla` (enteros), no texto arbitrario, archivos ni prompts del modelo.
Ejemplo offline:

```sh
printf '%s\n' '{"scope":"public_synthetic","template":"sumar","a":20,"b":22,"requested_tokens":64,"external_budget":256}' | python3 -B api_integracion32.py
python3 -B -m unittest -q test_api_integracion32 test_api_free_router32 test_api_adapters32
```

`integrate(..., local=...)` prueba el motor local primero si se conecta un callback;
la CLI todavía no trae uno. Un verificador aritmético separado decide si la respuesta
es correcta, sin ejecutar texto, votar por mayoría, o activar herramientas.

## Solo para un operador con autorización de llamadas reales
No se configuró ni se realizó ninguna llamada real. Para habilitar manualmente:
`python3 -B api_integracion32.py --live --config /ruta/privada.json`.
El archivo debe ser regular, no enlace, del usuario actual y sin acceso a grupo/otros.
No hay plantilla de prueba autenticada: una persona autorizada verifica cuenta, clave,
condición sin cobro, saldo y vigencia **antes** de escribir el snapshot; las pruebas
automatizadas solo simulan ese paso. El programa no puede comprobar el panel por sí mismo.
Nunca alimentar estos campos desde el modelo, ni subir el archivo a Git.

Esquema exacto: objeto `version:1`, `accounts` lista de 1–3 cuentas. Cada fila:
`provider,model,control,authority,verified_at,expires_at,authorized,billing_disabled,
credential_sha256,remaining_output_tokens,minute_remaining,day_remaining`.
`authority` debe ser `operator_verified_account`; los tiempos son epoch UTC con
vigencia ≤1 hora. `control` y modelo exactos se toman de `CONFIG` de los adaptadores.
Usar la variable de entorno del proveedor (no argumento de CLI); el digest de esa clave
solo queda en el archivo privado de operador, nunca en evidencia. Para Qwen se exige
además `--enable-qwen` y Free Quota Only verificado por el operador.

Contabilidad conservadora local: hasta 5/min y 20/24h por proveedor, o menor saldo
declarado; cada intento reserva tokens antes de consultar y no reembolsa timeout.
Almacén SQLite privado en `~/.local/state/ia32-api32/`, independiente de la cuota del
panel y de otros clientes. Las 5/min y 20/día del proyecto Gemini verificado en panel
son un límite operativo, no evidencia de una llamada ni de credencial disponible.
OpenRouter requiere precio recibido numérico igual a cero, no un precio supuesto;
Gemini y Qwen reportan `unknown_free_protected` si el recibo no indica costo. La evidencia
no contiene credenciales, claves, pregunta ni respuesta; solo la propuesta validada se
devuelve aparte. No hay publicación, compras, proveedores pagos ni fallback pago.
