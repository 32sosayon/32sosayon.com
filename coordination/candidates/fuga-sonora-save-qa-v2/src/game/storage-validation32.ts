import type { CourseId, CourseRecord } from './types';

export function esCurso32(value: unknown): value is CourseId {
  return value === 'azoteas' || value === 'tunel' || value === 'panoramico';
}

// Confirmed by read-only inspection of original courses.ts, engine3d.ts and fallback2d.ts.
const LIMITES_CURSO32 = {
  azoteas: { fragments: 10, checkpoints: 2 },
  tunel: { fragments: 12, checkpoints: 2 },
  panoramico: { fragments: 14, checkpoints: 3 },
} as const;

export function limitesCurso32(courseId: CourseId) {
  return LIMITES_CURSO32[courseId];
}

// Max possible for a run: all checkpoints, no hits. Actual score is clamped to at least 100.
// Use original unrounded elapsedMs: the motor calculates the score before storage rounds it.
export function puntuacionMaxima32(courseId: CourseId, fragments: number, elapsedMs: number): number {
  const limits = LIMITES_CURSO32[courseId];
  return Math.max(100, fragments * 250 + limits.checkpoints * 150 +
    Math.max(0, Math.round((95 - elapsedMs / 1000) * 18)));
}

function entero(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function tiempo(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) &&
    Number.isSafeInteger(Math.round(value)) && value >= 0.5;
}

export function sanearRegistro32(raw: unknown, expectedTrackId: string, courseId?: CourseId): CourseRecord {
  const value = raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : {};
  const bestTimeMs = tiempo(value.bestTimeMs) ? Math.round(value.bestTimeMs) : null;
  const completions = entero(value.completions) ? value.completions : 0;
  const completed = value.completed === true && bestTimeMs !== null && completions > 0;
  const limits = courseId === undefined ? undefined : LIMITES_CURSO32[courseId];
  // Best time, fragments and score may come from distinct runs. Check absolute route bounds
  // independently; do not recompute a valid bestScore from a different run.
  const maxScore = limits && courseId !== undefined
    ? puntuacionMaxima32(courseId, limits.fragments, 0) : Number.MAX_SAFE_INTEGER;
  return {
    completed,
    bestTimeMs,
    bestFragments: entero(value.bestFragments) && (!limits || value.bestFragments <= limits.fragments) ? value.bestFragments : 0,
    bestScore: entero(value.bestScore) && value.bestScore <= maxScore ? value.bestScore : 0,
    completions,
    unlockedTrackId: completed && value.unlockedTrackId === expectedTrackId
      ? expectedTrackId : null,
  };
}

export function finalizacionValida32(
  timeMs: unknown, fragments: unknown, score: unknown, trackId: unknown,
  expectedTrackId: string, previousCompletions: unknown, courseId?: CourseId
): boolean {
  return tiempo(timeMs) && entero(fragments) && entero(score) &&
    typeof expectedTrackId === 'string' && expectedTrackId.length > 0 &&
    trackId === expectedTrackId && entero(previousCompletions) &&
    previousCompletions < Number.MAX_SAFE_INTEGER &&
    // Every production call supplies courseId. Optional only for prior isolated API tests.
    (courseId === undefined || (
      esCurso32(courseId) && fragments <= LIMITES_CURSO32[courseId].fragments &&
      score >= 100 && score <= puntuacionMaxima32(courseId, fragments, timeMs)
    ));
}

