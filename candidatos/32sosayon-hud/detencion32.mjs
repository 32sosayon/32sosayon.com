// Dificultad ficticia de detención, 5 pruebas de lógica, no partida real. Guard SHA opcionalmente contra fuente original.
// Si se combina con aplicar-crimen.mjs, integrar conjuntamente sobre base conocida, no sobrescribir cambios de Claude.
export const BASE_SHA256='070a1b5586d738ed04a633ce6e3fab70ee7280261f609463bb5770be2a397561';
export function tiempoDetencion32(tc, dt, cer, n, preso) { return preso || !n || !cer ? 0 : tc + Math.min(Math.max(0, Number.isFinite(dt) ? dt : 0), .05) * cer }
export const SUSTITUCIONES=[
  [
    "if (preso) return; preso = 1; N.textContent = t;",
    "if (preso) return; preso = 1; tc = 0; N.textContent = t;"
  ],
  [
    "tc = cer && n ? tc + dt * cer : Math.max(0, tc - dt); if (tc > 1.6)",
    "tc = tiempoDetencion32(tc, dt, cer, n, preso); if (tc >= 2.8)"
  ],
  [
    "activar(v) { act = v; g.visible = v;",
    "activar(v) { if (act !== v) tc = 0; act = v; g.visible = v;"
  ]
];
export function candidatoDetencion(source) {
  for(const [old,next] of SUSTITUCIONES){if(source.split(old).length!==2)throw Error('Base incompatible');source=source.replace(old,next)}
  return tiempoDetencion32.toString()+'\n'+source;
}
