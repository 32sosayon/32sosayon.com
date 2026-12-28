# IA32 en Linux

En la raíz de 32sosayon.com, con Python 3.11+ y Node 24 en PATH, ejecuta una opción por vez.

```sh
python3 tools/ia32.py run
python3 tools/ia32.py watch
```

El modo watch muestra cada paso y el resultado, y revisa la copia local cada cinco minutos. Primero valida Rattle32. Si falla, detiene el ciclo. Después prueba Dot32, la escala gráfica de SkyDev32 y la geometría de Ada32. El historial de Git se mantiene intacto. No descarga cambios ni activa proveedores. La prueba de Ada32 usa CPU y una malla de hasta 4096 puntos.

En otra terminal puedes consultar el último informe, pausar entre pruebas, continuar o detener el proceso.

```sh
python3 tools/ia32.py status --json
python3 tools/ia32.py pause
python3 tools/ia32.py resume
python3 tools/ia32.py stop
```

El bloqueo compartido con monitor-dot32 evita dos supervisores simultáneos. Si ya existe uno, identifica primero qué servicio lo gestiona. El canal de control es una tubería local privada. Los resultados se guardan bajo XDG_STATE_HOME/monitor-dot32 o ~/.local/state/monitor-dot32. La clave de caché depende del monitor, Node, la prueba y sus fuentes. Se guardan éxitos y fallos verificados. Un intento sin pruebas ejecutadas no es un resultado válido.

## Relevos privados

```sh
python3 tools/ia32.py profiles
python3 tools/ia32.py handoff -p Claude32
python3 tools/ia32.py handoff -p DeepSeek32 --json
python3 tools/ia32.py handoff -p ChatGPT32
```

Cada perfil define el objetivo de revisión y recibe en pantalla la última evidencia local. El borrador no se envía. Las pruebas usan Node, sin inferencia, entrenamiento ni ejecución de comandos dictados por el chat. Estos perfiles no instalan las CLI de los proveedores.

## Arranque opcional en el escritorio

El servicio presupone una copia confiable en ~/32sosayon.com. Si está en otra carpeta, ajusta WorkingDirectory antes de habilitarlo. Confirma que Node 24 está en el PATH del servicio. Con watch cerrado y sin otro monitor activo, desde la raíz:

```sh
mkdir -p ~/.config/systemd/user
cp -n tools/equipo32.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now equipo32.service
journalctl --user -u equipo32.service -f
```

Para desactivar el arranque y detener el servicio:

```sh
systemctl --user disable --now equipo32.service
```

## Relevo de verificación

ChatGPT sobre 6930c114a65c1c93e11ea57136d6fa386ee5d050. Antes, una ejecución sin evidencia permanecía en caché. Después, la regresión y el ciclo de pausa y reanudación pasaron. 17 pruebas Python y 57 verificaciones Node. Se validó el archivo de servicio con systemd-analyze. Instalación y entrenamiento en el Acer pendientes.
