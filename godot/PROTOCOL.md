# Protocolo de Sincronización Godot 4 Forward+ ↔ WebGL2 (`32sosayon.com`)

- **Transporte en tiempo real**: WebSocket `ws://127.0.0.1:8766`
- **Rama Git de integración**: `godot-sync` (y publicada en `main` para `32sosayon.com`)

## Paquete Web → Godot (por fotograma `requestAnimationFrame`)
```json
{
  "frame": 1024,
  "pos": [0.0, 185.0, -42.0],
  "yaw": 0.0,
  "pitch": 0.04,
  "roll": 0.0,
  "galaxySeed": 1,
  "blackHoleEnergy": 0.25,
  "supernovaFlash": 0.0
}
```

## Paquete Godot → Web (por `_process`)
```json
{
  "type": "godot_sync",
  "godot_frame": 1024,
  "ack_web_frame": 1024,
  "galaxy_seed": 1,
  "black_hole_energy": 0.25,
  "supernova_flash": 0.0,
  "renderer": "godot_forward_plus",
  "connected_clients": 1
}
```

## Coordenadas compartidas
- Nivel del mar (océano con reflejos Fresnel / SSR): `y = 45.0`
- Nubes volumétricas: `y = 850.0 .. 3350.0`
- Agujero negro con lente gravitacional: `(0.0, 12200.0, -4200.0)`
