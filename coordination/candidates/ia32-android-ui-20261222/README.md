# IA32 UI offline (candidato independiente)
Copia de la base de la actividad Android, no reemplaza la APK experimental.
Incluye chat como libreta local y encargos como borradores que se pueden
archivar, no como agentes ejecutores. Nunca se fabrican respuestas de IA.
El usuario elige conservar o no los datos al cerrar; el guardado es privado
de la app por origen WebView sintético, sin cifrado adicional. La Activity
solo habilita DOM Storage; no agrega permisos, cuentas, red, interfaces
nativas ni nuevos archivos servidos. Desactivar el guardado borra la copia
persistente pero conserva la sesión actual; borrar elimina ambas y desactiva
el guardado tras una confirmación explícita. Se informa si el SO no deja
guardar o borrar; no se promete borrado físico seguro.
Máximo 16 mensajes y 16 borradores con 600 caracteres por registro.
Verificación: node --test tests/*.test.mjs (selector, UI y persistencia
simulada). No compilado ni probado en Android. Integración futura debe
repinar tres archivos modificados (Activity, index.html, ui.mjs) e incluir
la prueba tests/local.test.mjs, manteniendo controles de la APK base.

Para reproducir sin duplicar la base: copiar `../ia32-android-base-20261222/` a un directorio temporal y superponer MainActivity.java, index.html, ui.mjs y tests/local.test.mjs de este parche en sus rutas. Ejecutar `node --test tests/*.test.mjs`. No es nueva APK.
