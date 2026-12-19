# Tarea Dot / Neuralex — liberar 1 GB en Acer

## Corrección definitiva del usuario (18 diciembre 2026)
**Objetivo actualizado: recuperar TODO el espacio que sea posible de forma segura, sin detenerse al alcanzar 1 GB.** El número NO es un umbral de tamaño por modelo. La instrucción anterior de borrar todos los modelos mayores de 0,7 GB queda revocada.

## Ejecución local segura
1. Medir espacio libre inicial con `df -B1 /` y listar modelos con `ollama list`. No hay inventario ni ejecución real confirmados desde esta sesión.
2. Conservar el modelo pequeño (el de menor tamaño, si se puede identificar inequívocamente). Identificar modelos grandes que no estén siendo usados por aplicaciones críticas de 32SOSAYON.
3. Borrar **los modelos grandes y prescindibles identificados**, manteniendo el modelo más pequeño y respetando dependencias críticas, mediante `ollama rm nombre:tag`, uno a uno, comprobando espacio libre después de cada eliminación. No detenerse al alcanzar 1 GB: continuar con los modelos prescindibles hasta agotar las oportunidades seguras de recuperación. Informar el espacio real recuperado.
4. No eliminar carpetas de Ollama manualmente, no tocar Hugging Face, proyectos, datos personales ni producción. Si el modelo a conservar no se puede identificar o hay dependencias críticas, registrar bloqueo y pedir decisión.
5. Registrar en GitHub la lista de modelos retirados y espacio recuperado, con evidencia local anonimizada. No publicar rutas personales ni secretos.

**Estado:** autorizado por el usuario, pendiente de ejecución local y verificación por Dot. GitHub es el único canal de coordinación entre agentes.

## Rendimiento del Acer — diagnóstico adicional solicitado
El usuario indica que el Acer funciona muy lento. Después de recuperar el espacio necesario, diagnosticar sin cambios destructivos: `free -h`, `df -h /`, `uptime`, `ps -eo pid,comm,%cpu,%mem --sort=-%cpu | head -15`, `ps -eo pid,comm,%cpu,%mem --sort=-%mem | head -15`. Comprobar memoria/swap, CPU y procesos intensivos. No atribuir toda la lentitud al almacenamiento sin mediciones. No detener servicios ni eliminar aplicaciones sin revisión. Registrar un resumen anonimizado en GitHub, sin rutas personales ni identificadores sensibles.

## Última aclaración del usuario
El objetivo **no** es limitar la limpieza a un giga: solicita **recuperar todo el espacio posible**. Dot puede revisar además cachés regenerables de usuario, pero debe conservar proyectos, documentos, configuraciones esenciales y el modelo más pequeño de Ollama. No borrar indiscriminadamente «todo» el disco, ni borrar carpetas de modelos manualmente. Antes y después: medir disco y rendimiento. Ante dependencias críticas o datos no regenerables, detener esa eliminación concreta y documentar.
