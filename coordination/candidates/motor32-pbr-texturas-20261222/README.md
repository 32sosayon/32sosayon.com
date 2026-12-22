# Motor32 · tres superficies PBR originales offline

`python3 texturas.py assets --size 256` (o 512) y `python3 -m unittest -q`. Solo Python + NumPy/Pillow ya disponibles. Semilla 3207, ruido periódico e interpolación cíclica. El borde de una baldosa continúa en su vecina sin repetir una fila de píxeles. Normal tangente generada por derivadas cíclicas de una textura que representa una baldosa de 2 m. La versión 256 es la predeterminada; 512 para primeros planos si el presupuesto lo permite. Las dos versiones incluyen 30 PNG en total y ocupan aproximadamente 1,9 MiB en disco, **no** en VRAM. SHA256SUMS referencia estos archivos concretos; una versión distinta de Pillow puede codificar los mismos píxeles con bytes diferentes.

- **calle27-humeda:** pavimento pardo neutro con poros, zonas ásperas y depósitos de agua simulados mediante color/rugosidad/relieve; sigue siendo dieléctrico.
- **concreto-metal:** cemento levemente manchado con tira de acero que cruza la junta horizontal de la baldosa; metal solo en dicha banda.
- **asfalto-nocturno:** asfalto gris sin iluminación pintada, desigualdad en humedad y rugosidad. Para los reflejos rojos, usar una luz roja de escena y una fuente de reflejo/probe compatible; la textura no produce reflejos ni sustituye iluminación. Para un equipo liviano, probar una sonda horneada y una luz principal antes de añadir reflejos dinámicos.

## Importar en Unity primero (URP/Lit)
- Proyecto lineal si ya se usa en la escena; no cambiar un proyecto existente sin medir el efecto. En Base Map, importar `basecolor` como sRGB y usar tinte blanco.
- Normal tangente: tipo **Normal map**, Wrap **Repeat**, mipmaps; probar con iluminación rasante y verificar orientación del canal verde sobre la malla real. Comenzar con intensidad de 0,35–0,7.
- Workflow **Metallic**. Importar `metallic-smoothness` con sRGB desactivado, Alpha Source = Input Texture Alpha, Alpha Is Transparency desactivado; asignar a Metallic y usar **Metallic Alpha** como origen de smoothness. A contiene 1 − roughness. R contiene metal. Este pack reserva G/B en cero y **no debe asignarse a Occlusion**. Los PNG separados roughness/metallic son mapas lineales para otros pipelines; no colocar roughness directamente en el slot smoothness.
- Repeat en mapas; verificar al menos una malla teselada 2×2 a un metro de cámara, prueba 256 primero. Evitar importar mapas redundantes al runtime si se usa el empaquetado.
- [Unity URP: empaquetado por canales](https://docs.unity3d.com/Manual/urp/shaders-in-universalrp-channel-packed-texture.html) y [ajustes de importación Default](https://docs.unity3d.com/Manual/texture-type-default.html). No se ejecutó Unity ni se midió GPU.

Código y mapas hechos desde cero, sin copiar miniaturas, artistas u otros activos. Pruebas: determinismo, tamaño, continuidad estadística del borde, longitud de normales, canales lineales y asfalto neutral, persistencia PNG. No publicación, instalación ni descarga de activos.
