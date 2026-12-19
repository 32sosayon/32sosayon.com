# Unreal Engine 5 · Scaffold de importación y sincronización (32sosayon.com)

> **Estado real:** **no ejecutado en este equipo Linux** (`Unreal Engine` no está instalado; el host dispone de `2.2 GB` libres en disco y `7.6 GiB` de RAM, insuficiente para UE5). Este directorio sirve como **plantilla lista para usar** en una estación de trabajo con UE5.4/5.5 + GPU dedicada.

## Modelos 3D listos (exportados por Blender 5.3)
Reutiliza directamente los mismos `.glb` generados en `godot/assets/models/`:
- `godot/assets/models/monolith_32.glb`
- `godot/assets/models/portal_ring_32.glb`
- `godot/assets/models/titan_crystal_32.glb`

## Pasos en Unreal Engine 5
1. Abre un proyecto UE5 vacío (plantilla Games / Film, **Lumen + Nanite** activos).
2. Activa los plugins **Python Editor Script Plugin**, **Editor Scripting Utilities** y **WebSockets** (o WebSocket Networking).
3. En `Output Log` → `Python`, ejecuta `unreal/import_32sosayon_ue5.py` para importar los 3 `.glb` en `/Game/Sosayon32/Models/` y colocar el conjunto escénico base.
4. Conecta tu Blueprint / Subsystem al protocolo JSON de `godot/PROTOCOL.md` (`ws://127.0.0.1:8766`) para sincronizar `pos`, `yaw`, `pitch`, `roll`, `fov`, `resonance`, `galaxySeed` y `blackHoleEnergy` en tiempo real con `32sosayon.com`.
5. Para cinemáticas de alta resolución, añade un **Level Sequence** orbitando `Monolith_32` + `Portal_Ring_32` con `PostProcessVolume` (Bloom + Chromatic Aberration sutil + Color Grading neón cyan/magenta/gold) y renderiza con **Movie Render Queue**.
