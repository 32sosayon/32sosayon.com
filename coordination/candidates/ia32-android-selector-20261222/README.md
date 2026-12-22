# IA32 Android: selector offline (candidato)
Módulo JS portátil que se puede integrar en un WebView empaquetado. No es
una APK ni trae WebView, motor nativo, pesos, permisos, instalación, descargas
o red. No tiene acceso a Android por sí mismo. La rama coordination/live-dev
fue revisada por el árbol público GitHub no truncado: no aparecieron rutas APK,
Gradle o Android de IA32 (sí una captura de otro proyecto). Esto no descarta
un proyecto privado o una copia en otro entorno.

La app nativa debe suministrar `ActivityManager.MemoryInfo` fresco:
`availMem`, `totalMem`, `threshold`, `lowMemory` (en bytes salvo el último).
Solo se habilitan artefactos locales verificados y compatibles con el adaptador
real. Distintos formatos, contextos, resolución, modo y proyector necesitan
perfiles separados; cambie o invalide el perfil al cambiar configuración.
El pico de RAM incremental debe medirse en esa combinación y dispositivo;
el APK y los pesos no indican RAM. El candidato reserva el mayor entre
512 MiB, el umbral Android y 15% de RAM total como regla conservadora,
no como garantía ni medición. Sin telemetría o perfil no recomienda cargar.
Una preferencia no anula esta regla. Para visión debe verificarse también
el componente visual del formato local; no hay sustitución silenciosa por texto.

El motor nativo debe llamar a singleEngine antes de cualquier carga, compartir
la misma instancia y soltarla solo al confirmar descarga nativa completa.
Es una guarda local dentro de un coordinador, no limita otros procesos.
Desde el lado nativo se debe revalidar artefacto, telemetría y tamaño de entrada
justo antes de cargar. Las pruebas usan cifras sintéticas y no comparan modelos.

`node --test selector.test.mjs`. No se compiló APK ni se probó un teléfono.
