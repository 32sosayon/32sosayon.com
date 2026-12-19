# 32 Sosayón Almacenamiento · Debian

Abre una ventana nativa con Python 3 y Tkinter, sin dependencias de terceros. Descarga solo el archivo de Python (aprox. 13 KiB):

    python3 32SOSAYON_Almacenamiento.py

Pulsa **Analizar almacenamiento**. Mide disco raíz y, si es otro volumen, el hogar; tamaños de caché, papelera y Descargas/Downloads; y lista del Ollama local. No lee el contenido de archivos personales, no sigue enlaces en las rutas medidas, no inicia el motor, no instala componentes ni requiere sudo. Ollama solo se consulta a través de loopback, aunque esté configurado un destino remoto fuera de la app.

- Sin Tkinter, sin sesión gráfica o mediante SSH: añade **--texto** o **--json**. Si tu Ollama usa 11437, añade **--ollama-puerto 11437**. No hace falta instalar una biblioteca para el modo terminal.
- **Guardar informe local** crea un archivo nuevo, solo si lo eliges. Sin rutas personales, nombres de modelos ni tokens. Revisa antes de compartir: incluso el tamaño del disco puede ser sensible para ti. No manda nada a GitHub.
- Los tamaños medidos por du son de ocupación de archivos, no promesa de recuperar el mismo número. No sumes la caché total con sus subdirectorios. El escaneo superficial arranca en carpetas fijas, no inventaría todo el disco: Linux puede usar XDG personalizados que esta versión no enumera.

## Propuesta antes de limpiar

Primero revisar miniaturas o cachés de herramientas regenerables **solo si aparecen medidas, valen la pena y están en el volumen lleno**. La caché de pip se puede volver a descargar, pero eso puede importar si trabajas sin red. La papelera puede contener documentos recuperables: no vaciar en bloque. Descargas, proyectos, perfiles y modelos de Ollama/Hugging Face quedan fuera de la limpieza sugerida.

No hay botón de borrar, vaciar, desinstalar ni recuperar espacio automáticamente. Si quieres limpiar, elige después una categoría concreta y revisa qué perderías. Sin diagnóstico del Acer no se estiman ahorros para esa máquina.

## Verificación

    python3 -m unittest -v

Seis pruebas verifican tamaños, protección de rutas enlazadas, errores de lectura, respuesta local de Ollama, informe sin datos personales y guardado sin sobrescribir. El diagnóstico de terminal también se ejecutó en una copia Debian de prueba; no equivale a una lectura del Acer.
