# Rutas del Umbral · edición web

Comparte `World.cs` con el proyecto Unity vecino. El núcleo C# se compila a WebAssembly; Three.js dibuja un pueblo low-poly 3D y un mapa 2D opcional. **No es una exportación del renderizador de Unity.** Se conserva la semilla, bus, horarios, encargos, confianza, pistas y decisión persistente de la bóveda. Mandos: botones tocables para visitar lugares y actuar. No usa cuentas, servicios de IA ni bibliotecas externas en ejecución. Hay un respaldo 2D con `?modo=mapa`.

## Compilar

.NET 8 con `dotnet workload install wasm-tools`; después `dotnet publish dotnet/RutasWasm.csproj -c Release`. Copiar `dotnet/bin/Release/net8.0/browser-wasm/AppBundle/_framework` a `site/runtime/`; conservar `dotnet.native.js.symbols` (el manifiesto del runtime lo usa). Copiar licencias de .NET SDK y Three.js al build. `npm install && npm run web`. Servir `site/` por HTTP/HTTPS, con MIME de WASM `application/wasm` y, para integridad de archivos, no minificar/reordenar los JS o Wasm desde el hosting/CDN. El ZIP precompilado se puede descomprimir y servir directamente, no abrir con `file://`.

`CHROME=/ruta/a/chrome-headless-shell node pruebas.cjs` con el servidor en `http://127.0.0.1:8916/` (o indicar `GAME_URL`). Se probó en Chromium 3D con GPU por software y Android Pixel 7 emulado en 2D. Secuencia: bus ida y vuelta, confianza, pistas, dial, resolución, guardado tras recargar, encargo táctil, sin desbordes laterales ni errores JS. No se probó con un teléfono físico.

## Subida acotada

Crear solo `public_html/jugar/rutas-del-umbral32/` después de comprobar que no existe. Subir exclusivamente la compilación y sus avisos de licencia y comprobar desde la URL pública que se puede entrar y jugar. Para el acceso en la portada, añadir una tarjeta en Explorar 32 solo con respaldo, comparación de la versión vigente y sin sobrescribir cambios ajenos. No fusionar main, reemplazar el sitio ni modificar el monitor de los dos juegos de AI Studio. Capturas solo del juego en ejecución.
