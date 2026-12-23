# Streaming authored v2 — presupuesto físico
Candidato sobre el original 58368b840556f92f76ab0ef7b33c2ff76c8ccaf3, sin tocar manifiesto real ni motor.
Reproductor repro-gates.mjs confirma dos fallos del original: con maxActive=2, staging del reemplazo LOD elevaba a 3 handles físicos (Set contaba IDs, no handles); además podía aceptar cruce con LOD1 y devolver éxito de update aunque el sector obligatorio no tuviera LOD0.
V2 conserva todos gates y aplica:
- maxActive limita handles físicos activos + staging incluidos reemplazos, además de bytes y triángulos.
- Si falta presupuesto de staging, obligatorio falla y queda escena previa; solo opcional puede conservar LOD anterior reportado skipped.
- Commit verifica current y cada residente en LOD0, y el cruce hacia vecino exige que su LOD0 ya esté activo, además del adapter.canCross físico, sin mudar coordenadas.
- cleanupPending bloquea nuevos cruces. No se crean nuevos sectores, recursos, links ni LOD.
Pruebas: desde raíz del ZIP, node v2/repro-gates.mjs (confirma los dos fallos conocidos en original.mjs), node v2/test-stream32-v2.mjs (13/13), node v2/test-physical-gates.mjs (3/3). Fixtures sintéticos, no motor ni movimiento real.
