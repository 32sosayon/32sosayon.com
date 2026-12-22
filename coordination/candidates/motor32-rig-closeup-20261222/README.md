# Motor32: contrato original de rig y contacto en primer plano

Fuentes primarias de Humanoit: [README](https://github.com/azakhary/humanoit), [guía del editor](https://github.com/azakhary/humanoit/blob/main/docs/editor.md) y [licencias por componentes](https://github.com/azakhary/humanoit/blob/main/LICENSES.md). Distingue GLB riggeado en pose de GLB neutral con clips seleccionados. La guía documenta control de segmentos y medidas de dedos, chequeos de contacto sin mover la malla y fijaciones de apoyo durante edición que no estiran huesos; estas fijaciones no se reproducen en un clip exportado. Para pie/pantorrilla describe elevación de talón y desplazamiento de carga: referencias para clips propios, no simulación que debamos portar.

El código y documentación propios de Humanoit y tres mapas Soft Porcelain v1 están declarados MIT, con aviso al copiar. El paquete de personaje, ropa, pelo, modelos y demás recursos no heredan automáticamente esa licencia. Aquí no se copió ningún código, mapa, rig, malla, clip, material o componente ajeno.

Implementación candidata con rig propio: canales L/R explícitos (muñeca, segmentos de dedo, tobillo, metatarso y punta), verificación de longitud de huesos y hasta 32 muestras de palma/suela en metros Y-up. Es una medición aproximada de proximidad/penetración, no IK, colisiones, dinámica ni anatomía. Umbral con histéresis para que el consumidor limite la actualización procedural a 20 Hz solamente cuando el miembro sea suficientemente grande y cercano; fuera de ello, clips «baked» sin esta evaluación. Si se usa detalle normal propio, restringirlo al primer plano. No se mide rendimiento ni se aplica realmente el límite al runtime.

Por artista, mantener separado el mapa de huesos y los clips/activos de cada avatar; sugerencias de prueba: mano de micrófono para 27gunssosa y apoyo del pie/cambio de peso para LaFnn509. No se verificó que tengan ya rigs compatibles. La puerta GLB estática anterior rechaza skins/animaciones intencionalmente; se necesita después un perfil de rig separado, no desactivar ese control.

Pruebas locales sin red: `node --test`. Sin render, motores, clonación, instalación o cambios de Git.
