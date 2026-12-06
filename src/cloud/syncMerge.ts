import type { SavedWriting } from '../phonetics/storage';

/** Map of deleted writing id -> time it was deleted (ms since epoch). */
export type DeletedWritings = Record<string, number>;

export interface SyncSnapshot {
  writings: SavedWriting[];
  deleted: DeletedWritings;
}

export interface SyncFile extends SyncSnapshot {
  format: 'cadence-sync-v1';
  savedAt: number;
}

/** Tombstones older than this are dropped so the sync file can't grow forever. */
export const TOMBSTONE_TTL_MS = 1000 * 60 * 60 * 24 * 180;

function isSavedWriting(value: unknown): value is SavedWriting {
  if (!value || typeof value !== 'object') return false;
  const w = value as Partial<SavedWriting>;
  return (
    typeof w.id === 'string' &&
    w.id.length > 0 &&
    typeof w.title === 'string' &&
    typeof w.lyrics === 'string' &&
    typeof w.updatedAt === 'number' &&
    Array.isArray(w.manualHighlights) &&
    Array.isArray(w.suppressedHighlights)
  );
}

/**
 * Combine two copies of the library (this device and the cloud).
 * For each writing the most recently edited copy wins. A deletion wins over
 * any edit made before it, and loses to an edit made after it.
 */
export function mergeSyncSnapshots(
  local: SyncSnapshot,
  remote: SyncSnapshot,
  now = Date.now()
): SyncSnapshot {
  const deleted: DeletedWritings = {};
  for (const source of [local.deleted, remote.deleted]) {
    for (const [id, at] of Object.entries(source)) {
      if (typeof at !== 'number' || now - at > TOMBSTONE_TTL_MS) continue;
      deleted[id] = Math.max(deleted[id] ?? 0, at);
    }
  }

  const byId = new Map<string, SavedWriting>();
  for (const w of [...local.writings, ...remote.writings]) {
    const current = byId.get(w.id);
    if (!current || w.updatedAt > current.updatedAt) byId.set(w.id, w);
  }

  const writings: SavedWriting[] = [];
  for (const w of byId.values()) {
    const deletedAt = deleted[w.id];
    if (deletedAt !== undefined && deletedAt >= w.updatedAt) continue;
    if (deletedAt !== undefined) delete deleted[w.id];
    writings.push(w);
  }
  writings.sort((a, b) => b.updatedAt - a.updatedAt);
  return { writings, deleted };
}

export function serializeSyncFile(snapshot: SyncSnapshot, now = Date.now()): string {
  const file: SyncFile = {
    format: 'cadence-sync-v1',
    savedAt: now,
    writings: snapshot.writings,
    deleted: snapshot.deleted,
  };
  return JSON.stringify(file);
}

/** Parse the cloud file defensively. Returns null if it isn't a Cadence sync file. */
export function parseSyncFile(raw: string): SyncSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SyncFile>;
    if (!parsed || parsed.format !== 'cadence-sync-v1') return null;
    const writings = Array.isArray(parsed.writings)
      ? parsed.writings.filter(isSavedWriting)
      : [];
    const deleted: DeletedWritings = {};
    if (parsed.deleted && typeof parsed.deleted === 'object') {
      for (const [id, at] of Object.entries(parsed.deleted)) {
        if (typeof at === 'number') deleted[id] = at;
      }
    }
    return { writings, deleted };
  } catch {
    return null;
  }
}

/** True when two libraries hold the same writings at the same versions. */
export function snapshotsEqual(a: SyncSnapshot, b: SyncSnapshot): boolean {
  if (a.writings.length !== b.writings.length) return false;
  const versions = new Map(a.writings.map((w) => [w.id, w.updatedAt]));
  for (const w of b.writings) {
    if (versions.get(w.id) !== w.updatedAt) return false;
  }
  const aDel = Object.keys(a.deleted);
  const bDel = Object.keys(b.deleted);
  if (aDel.length !== bDel.length) return false;
  return aDel.every((id) => a.deleted[id] === b.deleted[id]);
}
