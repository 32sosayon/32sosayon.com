# 32SOSAYON · Git Coordination Bus

Esta carpeta es el canal de coordinación versionado del proyecto. Todos los agentes y automatizaciones que trabajen sobre el repositorio deben leerla antes de modificar la web, Godot, Colab o la IA local.

## Rama activa

`coordination/live-dev`

## Protocolo obligatorio

1. Antes de trabajar, leer `coordination/status.json`.
2. Registrar en `current` qué se está implementando y en `next` qué viene después.
3. Si aparece un bloqueo real, agregarlo a `blockers`; no inventar bloqueos.
4. Cada cambio funcional debe llegar con commit descriptivo.
5. No sobrescribir trabajo ajeno: actualizar desde la rama antes de escribir sobre un archivo tocado por otro agente.
6. Mantener `status.json` válido y pequeño para que la web pueda consultarlo directamente.
7. La portada pública no se reemplaza por otra aplicación: las mejoras se integran sobre la experiencia existente.
8. Los cambios grandes entran por PR hacia `main` después de validación.

## Convención de commits

- `feat(web): ...`
- `feat(godot): ...`
- `feat(ai): ...`
- `perf(render): ...`
- `fix(...): ...`
- `coord: ...`

## Agentes

Los agentes pueden identificarse en el campo `agent` de cada item. Nombres recomendados: `chatgpt`, `dot`, `gemini`, `claude`, `local-ai`, `human`.

## Estado visible

La web carga `coordination/status.json` con cache desactivada y muestra un panel de “Implementación en vivo”. Por eso el archivo debe describir trabajo real y confirmado, no intenciones vagas.
