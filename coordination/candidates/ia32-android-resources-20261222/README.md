# IA32 Android · Panel de recursos nativo (candidato de solo lectura)

Sobre los archivos candidato de APK 0.3 `ia32-android-gguf-20261222`.
Sustituir MainActivity.java por esta copia, añadir NativeResourceStatus.java y
NativeResourcePanel.java. Conservar GgufHeader.java, assets y manifiesto de 0.3.
No hay cambio de permisos, red, almacenamiento, selector GGUF ni inferencia.

## Contrato y estado honesto
El panel arranca siempre «Acer desconectado · sin puente autenticado» con
CPU/RAM/disco/carga/Unity desconocidos. No obtiene los recursos del Android para
hacerlos pasar por recursos del Acer. Se limita a mostrar una futura muestra
`ia32.resource.v1` (los 16 campos exactos de resource_control.mjs), sin botones
de control ni comandos. Solo un adaptador autenticado nativo de confianza y
en hilo UI podrá llamar los métodos package-private `bindVerifiedSource`,
`acceptVerifiedSnapshot`, `disconnectVerifiedSource`; no existe aún ese
adaptador. No añadir Intents/exported receivers, WebView bridge, parser de
archivo ni API abierta. Un futuro decodificador debe rechazar claves duplicadas,
conservar null y validar sesión/boot antes de llamar. El panel no autentica.

Rechaza campos/tipos incorrectos, enteros no seguros, valores de memoria
incoherentes, boot ajeno, replay y modo/cuota contradictorios. Lee únicamente
cuotas efectivas informadas; objetivo de política es distinto. Nunca interpreta
turbo_allowed como autorización ni envía solicitud. El reloj de pared
comprueba fecha de muestra y el monotónico controla su edad desde recepción,
ambos con límite de 15 s; un retroceso oculta la muestra. Si vence un lease,
la cuota actual vuelve a desconocida. Un temporizador local solo repinta el
panel conectado/visible y se remueve al pausar/destruir; desconectado no poll.
No hay datos persistidos ni acceso de Internet.

## Pruebas aisladas
Desde este directorio (Java 21; sin instalar JDK; módulo compiler existente):

```sh
out=$(mktemp -d)
java -m jdk.compiler/com.sun.tools.javac.Main -d "$out" \
 app/src/main/java/com/sosayon/ia32/NativeResourceStatus.java tests/NativeResourceStatusTest.java
java -cp "$out" com.sosayon.ia32.NativeResourceStatusTest
rm -rf "$out"
```

Resultado real: 10 grupos OK (offline, esquema, tipos, modo verificado,
antigüedad, boot/replay, inmutabilidad, expiración por reloj, turbo,
desconocidos). Se compiló la lógica Java pura y ejecutó JVM; no se compiló
NativeResourcePanel/MainActivity contra Android SDK, no APK, no teléfono.
La integración Android y transporte autenticado quedan pendientes.
