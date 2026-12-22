# IA32 Android 0.4 · copia/restore local de notas y borradores (candidato)

El almacenamiento original `ia32.local-work.v1` no tiene exportación. Una APK
debug con otro certificado **no se puede sobreinstalar** conservando sus datos.
No desinstalar la app anterior sin una copia verificada y no prometer rescate
retroactivo: si la firma anterior no permite esta actualización, primero copiar
los datos de esa app por su interfaz o mediante una vía autorizada legítima.
Este candidato funciona sólo cuando esta versión está instalada. No cambia ni
garantiza continuidad de la firma; los JSON son portables por diseño.

Overlay de `ia32-android-ui-20261222` + `ia32-android-resources-20261222`:
- Reemplazar index.html y ui.mjs por la copia aquí. selector.mjs es idéntico.
- MainActivity.java deriva del overlay de recursos. Añadir
  OfflineBackupController.java y BackupFileCodec.java. Conservar las clases
  NativeResourceStatus/NativeResourcePanel del overlay y GgufHeader de 0.3.
- Mantener manifiesto, CSP y allowlist originales, sin permisos nuevos. No se
  añadió JavascriptInterface, receptor, servicio, red ni nueva capacidad.
- Añadir pruebas nuevas a CI; no sustituir firma ni APK instalada en nombre del
  usuario; el candidato aún no está compilado con Android SDK.

## Transferencia explícita, no sincronización
**Exportar copia JSON** (botón nativo): obtiene el snapshot actual de la libreta
privada mediante una llamada fija a la página WebView local allowlisted, luego
abre ACTION_CREATE_DOCUMENT con EXTRA_LOCAL_ONLY solicitado, MIME
application/json y permiso temporal WRITE sólo para URI seleccionada. Escribe
un máximo de 128 KiB; éxito únicamente tras flush/close. Archivo de texto
legible, no cifrado, sin modelos, claves, ID locales, telemetría ni cuentas.
Elegir una ubicación privada local; los proveedores SAF son externos a IA32
y EXTRA_LOCAL_ONLY es una solicitud, no una garantía de que el proveedor nunca
use nube. No se inicia transferencia de IA32. Verificar el archivo antes de
borrar/desinstalar; error puede dejar copia parcial, no se borra automáticamente.

**Importar copia JSON**: ACTION_OPEN_DOCUMENT en modo local solicitado,
application/json; permiso temporal READ; máximo 128 KiB en bytes reales
independiente de metadato, UTF-8 estricto, lectura en hilo cancelable. No admite
rutas file:// ni persistencia de permiso. El JSON como string escapado es pasado
a una función fija de preview (no eval de contenido ni HTML). Si el documento
es inválido, grande, ambiguo o no cabe entero, no modifica la libreta.
El formato canónico exacto propio `ia32.offline-work.v1` (schema, chat, tasks)
rechaza claves duplicadas/extras y no ejecuta nada. Las notas y borradores
de la vista previa se muestran literalmente con textContent; se confirma abajo.

Restore es **aditivo**: no reemplaza registros ni activa Recordar por sí mismo.
IDs se reasignan para evitar colisión; archivar no implica ejecutar. Conserva
las multiplicidades y omite registros equivalentes ya presentes. Si cambia el
estado antes de confirmar, la preview caduca. Si no caben todas las adiciones
(16 notas + 16 borradores, hasta 600 unidades UTF-16 cada uno), se rechaza todo.
Con guardado habilitado exige que la copia persistente actual coincida con la
sesión; escribe antes de cambiar memoria, aborta si setItem falla. Sin opt-in
los registros importados quedan sólo en memoria hasta que el usuario active
Recordar. El formato no exporta ajustes de persistencia ni IDs.

## Resultado real local
- Node: `node --test tests/*.test.mjs` 38/38 (12 nuevos backup +26 regresiones).
- Java JVM puro BackupFileCodec: 5/5 con JDK21 (`java -m jdk.compiler/com.sun.tools.javac.Main`):
  Unicode/UTF8, límite exacto 128 KiB, exceso/multibyte, inválidos/vacío,
  cancelación/no-progreso.
- Parse-only sintáctico de 3 fuentes Java (MainActivity y 2 nuevas) 0 errores,
  no semántica SDK, no APK, no dispositivo.

Pendiente: compilar SDK Android en CI, verificar permiso y comportamiento SAF
en dispositivo local/Offline, interacción foco/layout, reimportar JSON
real entre dos instalaciones controladas con copia verificada (no desinstalar
la del usuario). Sin publicación, pagos, credenciales ni cambios a Acer.
