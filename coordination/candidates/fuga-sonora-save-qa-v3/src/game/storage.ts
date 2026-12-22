import { getProfileById } from './profiles';
import type { ArtistProfileId, CourseId, CourseRecord, QualityTier, SaveData } from './types';
import { esCurso32, sanearRegistro32, finalizacionValida32 } from './storage-validation32';

function emptyRecord(): CourseRecord {
  return { completed: false, bestTimeMs: null, bestFragments: 0, bestScore: 0, unlockedTrackId: null, completions: 0 };
}

export function createDefaultSave(profileId: ArtistProfileId): SaveData {
  return {
    version: 2, profileId,
    records: { azoteas: emptyRecord(), tunel: emptyRecord(), panoramico: emptyRecord() },
    audioEnabled: false,
    qualityPref: 'auto',
  };
}

export function getStorageKeyForProfile(profileId: ArtistProfileId): string {
  return getProfileById(profileId).storageKey;
}

export function loadSaveData(profileId: ArtistProfileId, storage?: Pick<Storage, 'getItem'>): SaveData {
  const base = createDefaultSave(profileId);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return base;
    const raw = store.getItem(getStorageKeyForProfile(profileId));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    // A copied save may land under the wrong artist key. An explicit foreign identity
    // invalidates the whole cross-profile record, not only the song. Older partial saves
    // without profileId are still supported and each track is validated independently.
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed) ||
        (parsed.profileId !== undefined && parsed.profileId !== profileId)) return base;
    const profile = getProfileById(profileId);
    return {
      version: 2, profileId, audioEnabled: false,
      qualityPref: parsed.qualityPref === 'alta' || parsed.qualityPref === 'media' ||
        parsed.qualityPref === 'baja' || parsed.qualityPref === 'auto' ? parsed.qualityPref : 'auto',
      records: {
        azoteas: sanearRegistro32(parsed.records?.azoteas, profile.tracks.azoteas.id, 'azoteas'),
        tunel: sanearRegistro32(parsed.records?.tunel, profile.tracks.tunel.id, 'tunel'),
        panoramico: sanearRegistro32(parsed.records?.panoramico, profile.tracks.panoramico.id, 'panoramico'),
      },
    };
  } catch { return base; }
}

export function persistSaveData(data: SaveData, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(getStorageKeyForProfile(data.profileId), JSON.stringify(data));
  } catch {
    // Storage failures do not crash the game.
  }
}

export function recordCourseCompletion(
  save: SaveData, courseId: CourseId, timeMs: number, fragments: number, score: number,
  trackId: string, storage?: Pick<Storage, 'setItem'>
): { updated: SaveData; newRecord: boolean } {
  if (!esCurso32(courseId) || (save.profileId !== '27guns' && save.profileId !== 'lafnn509')) {
    return { updated: save, newRecord: false };
  }
  const expectedTrackId = getProfileById(save.profileId).tracks[courseId].id;
  const prev = sanearRegistro32(save.records[courseId], expectedTrackId, courseId);
  if (!finalizacionValida32(timeMs, fragments, score, trackId, expectedTrackId, prev.completions, courseId)) {
    return { updated: save, newRecord: false };
  }
  timeMs = Math.round(timeMs);
  const isBetterTime = prev.bestTimeMs === null || timeMs < prev.bestTimeMs;
  const isBetterScore = score > prev.bestScore;
  const newRecord = !prev.completed || isBetterTime || isBetterScore;
  const next: SaveData = {
    ...save,
    records: {
      ...save.records,
      [courseId]: {
        completed: true,
        bestTimeMs: isBetterTime ? timeMs : prev.bestTimeMs,
        bestFragments: Math.max(prev.bestFragments, fragments),
        bestScore: Math.max(prev.bestScore, score),
        unlockedTrackId: expectedTrackId,
        completions: prev.completions + 1,
      },
    },
  };
  persistSaveData(next, storage);
  return { updated: next, newRecord };
}

export function updateQualityPref(save: SaveData, pref: 'auto' | QualityTier, storage?: Pick<Storage, 'setItem'>): SaveData {
  const next: SaveData = { ...save, qualityPref: pref };
  persistSaveData(next, storage);
  return next;
}

export function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

