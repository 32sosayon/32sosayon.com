# Candidato: Senda Abisal · soltar toque/teclado por separado

**Estado: revisión; sin despliegue.** No reemplaza la ruta de juego ni cambia mapa, materiales, cámara, portales o partidas.

- **Base:** HTML de https://32sosayon.com/jugar/ (Senda Abisal), SHA-256 6e5812418c852d33c45a451e214f6952966b1597ad9fb41875895705381a8cb3.
- **Fallo reproducido:** mantén W, toca Avanzar y levanta el dedo sin levantar W. La dirección se soltaba, porque la pérdida del puntero borraba la misma tecla de un conjunto compartido.
- **Cambio:** separar teclado y cada puntero. Soltar o cancelar uno no libera los otros; salir de la pestaña sí libera todo. El cambio está limitado al mando de superficie.
- **Prueba real en Android emulado:** Chrome, modo compatible de Senda. En el original, W dejó de estar activa al levantar el toque; en el candidato siguió activa hasta soltar W. Tres pruebas automatizadas cubren dos dedos, teclado más toque y cancelar un puntero sin detener otra dirección.
- **Revisión:** solo aplicar el parche sobre una copia cuyo hash coincida con la base. No desplegar sin la autorización correspondiente.

[Captura del candidato con el modo compatible activo](Senda-Mando-Android-Probado.png)

- **WebGL (SwiftShader, no GPU física):** el candidato también pasó la prueba de soltar el toque sin soltar W en Chrome emulado. No es una prueba de rendimiento.
- **Repetir prueba unitaria:** aplica el parche a una copia llamada Senda-Mandos-Revision.html y ejecuta node --test test-mandos.cjs en su carpeta.
