# Worker IA32 (candidato local)
`python3 worker_ia32.py --db cola.sqlite3 dry-run SHA256` predice la clave, sin tocar disco.
`submit SHA256` registra la operación fija mesh-qa, devuelve clave. `work-once CLAVE` la reclama una vez.
`status CLAVE` lee la evidencia; `recover CLAVE` marca incierto un reclamo de ≥5 minutos, nunca lo repite. Use un directorio privado y durable para la base; no use una copia de la base ni otro archivo para la misma cola.
El SHA de entrada identifica la solicitud: no se leen archivos indicados ni se envían a Ollama. El runner comprueba sus propios archivos fijados. Sin red externa, permisos de publicación, arranque automático ni decisiones fuera de mesh-qa. Tras una caída no hay garantía de que la tarea terminara: se conserva la incertidumbre y un cierre tardío no sustituye el estado. Cambiar el código del worker cambia la clave.
