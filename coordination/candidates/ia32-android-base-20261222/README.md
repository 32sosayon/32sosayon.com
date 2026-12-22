# IA32 Offline: base Android nativa (candidato sin APK)
La Activity pide a Android la memoria por ActivityManager.MemoryInfo y la
envía a vista WebView local unidireccional. Incluye el selector exacto ya
probado, presenta texto/visión y distingue memoria baja de falta de modelos.
Sin permiso INTERNET, cámara, almacenamiento, cuentas o servicios. No hay
inferencia, instalación de pesos, descargas, un agente autónomo ni acciones.
El WebView solo sirve los tres archivos empaquetados por origen sintético
reservado, no concede acceso a archivos o contenido ni expone métodos nativos
a JS. Para usar un modelo faltan el backend local, artefacto validado y medir
RAM real antes de permitirlo; hoy ninguno se recomienda como disponible.
Verificación local: node --test tests/*.test.mjs y análisis
estático del manifiesto. No prueba Activity/App real ni compilación Android.
Requisitos de compilación futura: JDK 17, Android SDK Platform 35 y
Gradle 8.9 compatible con AGP 8.7.3; gradle :app:assembleDebug.
No se descargaron SDK, Gradle ni pesos y no se generó APK.
