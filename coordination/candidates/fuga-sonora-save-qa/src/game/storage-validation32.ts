import type { CourseId, CourseRecord } from './types';

export function esCurso32(value: unknown): value is CourseId {
  return value === 'azoteas' || value === 'tunel' || value === 'panoramico';
}

function entero(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function tiempo(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) &&
    Number.isSafeInteger(Math.round(value)) && value >= 0.5;
}

export function sanearRegistro32(raw: unknown, expectedTrackId: string): CourseRecord {
  const value = raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : {};
  const bestTimeMs = tiempo(value.bestTimeMs) ? Math.round(value.bestTimeMs) : null;
  const completions = entero(value.completions) ? value.completions : 0;
  const completed = value.completed === true && bestTimeMs !== null && completions > 0;
  return {
    completed,
    bestTimeMs,
    bestFragments: entero(value.bestFragments) ? value.bestFragments : 0,
    bestScore: entero(value.bestScore) ? value.bestScore : 0,
    completions,
    unlockedTrackId: completed && value.unlockedTrackId === expectedTrackId
      ? expectedTrackId : null,
  };
}

export function finalizacionValida32(
  timeMs: unknown, fragments: unknown, score: unknown, trackId: unknown,
  expectedTrackId: string, previousCompletions: unknown
): boolean {
  return tiempo(timeMs) && entero(fragments) && entero(score) &&
    typeof expectedTrackId === 'string' && expectedTrackId.length > 0 &&
    trackId === expectedTrackId && entero(previousCompletions) &&
    previousCompletions < Number.MAX_SAFE_INTEGER;
}
