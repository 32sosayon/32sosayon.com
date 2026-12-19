# Rutas del Umbral

Prototipo original 3D en Unity, inspirado en la estructura de Daggerfall: pueblos grandes de recorrer, encargos, rumores, reputación y secretos opcionales. No es un mod probado ni importa los mapas o archivos DOS de Bethesda. Daggerfall Unity es el [proyecto oficial de referencia](https://github.com/Interkarma/daggerfall-unity). Este proyecto no distribuye su código ni los recursos del juego original.

## Abrir en Unity

1. Descomprime y añade esta carpeta en Unity Hub. El proyecto está preparado para Unity 2022.3 LTS, pipeline 3D clásico, sin servicios remotos ni paquetes de terceros.
2. En el editor elige **Rutas del Umbral → Crear escena de juego**; luego pulsa **Play**.
3. **WASD o flechas**, ratón, **Shift** para correr, **E** para hablar/actuar, **J** para ver la bitácora y **Esc** para pausar. El prototipo tiene controles de escritorio; todavía no incluye controles táctiles ni APK.

## Qué puedes hacer

- Viajar en bus a cuatro sectores vecinos, con horarios, tarifa, tiempo de viaje y un encargo pagado si te quedas sin boletos. Solo se carga el pueblo actual y el mapa se genera por semilla a medida que se viaja, con coordenadas de precisión arbitraria, sin un borde fijo de juego. Cada bóveda resuelta abre un nuevo mundo; puedes regresar desde la bitácora.
- Los tres NPC tienen turnos y cambian dónde encontrarlos. Ayudar o pagar por información altera la confianza; volver a un pueblo conserva sus pistas, encargos y decisiones.
- Una entrada sin nombre requiere juntar testimonios o aprovechar el turno nocturno, y resolver un dial. La decisión dentro de la bóveda cambia reputación y, si restauras la señal, reduce el precio de los buses de ese pueblo.
- La partida se guarda localmente. No hay LLM ni chat remoto: el comportamiento de NPC usa reglas de horario, confianza y recuerdos en C#.

## Validación

`dotnet run --project CoreTests/CoreTests.csproj` prueba el mismo núcleo que se usa desde Unity sin iniciar el editor. La escena 3D y los controles aún necesitan validación en un editor Unity, no hay ejecutable ni captura en Unity. La edición web separada reutiliza el mismo núcleo y sí se ha probado en Chromium.
