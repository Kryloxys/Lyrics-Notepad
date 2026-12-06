import test from 'node:test';
import assert from 'node:assert/strict';
import type { SavedWriting } from '../phonetics/storage';
import {
  mergeSyncSnapshots,
  parseSyncFile,
  serializeSyncFile,
  snapshotsEqual,
  TOMBSTONE_TTL_MS,
} from './syncMerge';

const NOW = 1_800_000_000_000;

function writing(id: string, updatedAt: number, lyrics = id): SavedWriting {
  return {
    id,
    title: id,
    lyrics,
    mode: 'internal',
    filterStopwords: true,
    autoHighlightsEnabled: true,
    manualHighlights: [],
    suppressedHighlights: [],
    updatedAt,
  };
}

test('merge keeps writings from both devices and the newest copy of each', () => {
  const local = { writings: [writing('a', NOW - 10, 'local a'), writing('b', NOW - 5)], deleted: {} };
  const remote = { writings: [writing('a', NOW - 1, 'remote a'), writing('c', NOW - 3)], deleted: {} };
  const merged = mergeSyncSnapshots(local, remote, NOW);
  assert.deepEqual(merged.writings.map((w) => w.id), ['a', 'c', 'b']);
  assert.equal(merged.writings[0].lyrics, 'remote a');
});

test('a deletion on one device removes older copies elsewhere', () => {
  const local = { writings: [], deleted: { a: NOW - 2 } };
  const remote = { writings: [writing('a', NOW - 10)], deleted: {} };
  const merged = mergeSyncSnapshots(local, remote, NOW);
  assert.equal(merged.writings.length, 0);
  assert.deepEqual(merged.deleted, { a: NOW - 2 });
});

test('an edit made after a deletion brings the writing back', () => {
  const local = { writings: [], deleted: { a: NOW - 20 } };
  const remote = { writings: [writing('a', NOW - 1)], deleted: {} };
  const merged = mergeSyncSnapshots(local, remote, NOW);
  assert.deepEqual(merged.writings.map((w) => w.id), ['a']);
  assert.deepEqual(merged.deleted, {});
});

test('old tombstones are pruned', () => {
  const merged = mergeSyncSnapshots(
    { writings: [], deleted: { old: NOW - TOMBSTONE_TTL_MS - 1, fresh: NOW - 1 } },
    { writings: [], deleted: {} },
    NOW
  );
  assert.deepEqual(merged.deleted, { fresh: NOW - 1 });
});

test('sync file round-trips and rejects foreign or malformed data', () => {
  const snap = { writings: [writing('a', NOW)], deleted: { b: NOW - 1 } };
  const parsed = parseSyncFile(serializeSyncFile(snap, NOW));
  assert.ok(parsed);
  assert.ok(snapshotsEqual(parsed, snap));
  assert.equal(parseSyncFile('{"format":"other"}'), null);
  assert.equal(parseSyncFile('not json'), null);
  const partial = parseSyncFile(
    JSON.stringify({ format: 'cadence-sync-v1', writings: [{ id: 'x' }, writing('ok', NOW)], deleted: { y: 'bad' } })
  );
  assert.deepEqual(partial?.writings.map((w) => w.id), ['ok']);
  assert.deepEqual(partial?.deleted, {});
});
