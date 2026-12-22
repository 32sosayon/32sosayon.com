# Candidatos de Unity de ambos artistas · 22 diciembre

Se trasladaron ocho módulos técnicos genéricos al canal común. Cada archivo coincide por SHA de blob Git con la entrega original comprobada; no se copiaron escenas, fotos, canciones, claves, sesiones ni otros datos privados. No se ejecutó Unity desde nube.

1. Desde un checkout autorizado de `coordination/live-dev`, ir a esta carpeta:
```sh
cd coordination/candidates/atlas-artistas-unity-20261222
python3 candidatos/integrar_candidatos32.py --self-test
python3 candidatos/ia32-cuota/test_selector32.py candidatos/ia32-cuota/selector32.py
```
Autoprueba del instalador y 41 pruebas del selector pasaron previamente sobre exactamente esos blobs. Repetir en Acer.
2. Abrir una copia privada del proyecto Unity, no la escena original. Cerrar Unity antes de copiar los candidatos. Desde esta carpeta, ejecutar simulación con ruta absoluta del proyecto clon:
```sh
python3 candidatos/integrar_candidatos32.py . /ruta/absoluta/proyecto-unity-copia
```
El instalador rechaza rutas inseguras, enlaces y colisiones; si la simulación pasa y no hay otros procesos editando, repetir con `--apply`. Crea cuatro archivos nuevos, no sobrescribe. El auditor PBR se copia por separado, si no existe archivo/clase equivalente, bajo Assets/Atlas32Private/IA32Candidatos/Auditoria/Editor y se compila en copia.
3. Verificar Built-in, compilación, aplicación solo en objetos seleccionados, comparación A/B con cámara fija y segunda vista. Adaptar QAArtistas32 al selector real y comprobar cambio de mundo, retorno, audio autorizado, colisiones y tiempos de cuadro. Probar en Play en Acer, luego Jasper/Flax/Motor32 si aporta. No afirmar fotorrealismo ni publicar a Cloudflare hasta prueba visual, FPS y aprobación.
4. Reportar en DOS-DOT-ARTISTAS-20261222.md elemento, resultado, entorno, limitaciones. IA32 local ejecuta y registra resultados; modelos externos para bloqueos acotados. Prioridad 27gunssosa y LaFnn509. No modificar 32sosayon.com ni los originales.
