# Travesía 32: doce mundos con el mismo peso

Candidato estático, no publicado. Extiende la Travesía existente en una ruta propuesta separada: /jugar/travesia-pares32/. No reemplaza juegos, portada, sus motores, mapas ni guardados. El catálogo interactivo no inicia motores; al entrar usa un solo iframe del mismo sitio y conserva los tres portales internos existentes. Los demás juegos tienen el menú común de cruces y un enlace de reto que cambia cada hora.

Todos los juegos se emparejan con cada uno de los otros once en un ciclo de once horas. Se obtiene el bono al completar un reto real en ambos mundos, no al abrirlos. La preferencia ligera, mundos visitados y ecos se guardan localmente. Los retos anteriores mantienen su almacenamiento; el nuevo emparejamiento horario tiene una clave separada. No hay telemetría remota ni un modelo generativo: se conserva el arte/render de cada juego. El fotorrealismo con IA queda fuera de este candidato.

Verificado: doce URLs públicas 200; simetría de las once rotaciones; vista Android emulada sin desborde ni motor inicial; controles reales de Fractura recogen tres núcleos; transición a Bahía en mapa ligero; misión de Bahía realizada por controles; 38 ecos persistidos al recargar. No se han verificado todas las misiones del catálogo ni una GPU de teléfono físico. No publicar los ZIP originales de AI Studio sin poder revisarlos.

Prueba: node test.cjs con PLAYWRIGHT_MODULE y CHROME opcionales. base/ es una copia local de los HTML de producción y recursos reales de Fractura/Bahía según el mapeo de test.cjs; no se incluyen duplicados de esos binarios en Git.
