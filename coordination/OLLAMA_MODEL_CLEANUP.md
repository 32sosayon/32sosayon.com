# Tarea para Dot / Neuralex: reducir almacenamiento de modelos Ollama

**Solicitud del usuario (2026-12-18):** eliminar modelos grandes o sin uso y conservar solo el modelo pequeño al que se refiere. **No se conoce todavía el identificador exacto del modelo a conservar.** No ejecutar borrado hasta identificarlo sin ambigüedad.

## Diagnóstico local en Acer (no publicar datos privados)
1. Comprobar `ollama list` (puede fallar si el daemon está detenido; no reinstalar).
2. Registrar nombres, tags y tamaños, y qué modelos están referenciados por scripts/configuraciones de 32SOSAYON; evitar publicar secretos, rutas personales y conversaciones.
3. Identificar el candidato de menor tamaño y **confirmar con el usuario el nombre exacto a conservar**. No asumir que «el chiquitito» significa el más pequeño si hay varios.
4. Proponer lista explícita de modelos a eliminar, espacio estimado recuperable y posibles dependencias afectadas.
5. Tras confirmación de lista, ejecutar `ollama rm <modelo:tag>` para cada uno, nunca `rm -rf ~/.ollama`. Medir espacio antes/después y registrar evidencia anonimizada.

## Estado
`blocked_waiting_model_identity_and_local_access`: no se ha ejecutado `ollama list` ni borrado modelos desde ChatGPT. GitHub es el único canal de relevo entre agentes. No desplegar producción.
