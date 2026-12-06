import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DriveAuthError,
  downloadSyncFile,
  isDriveConfigured,
  requestDriveToken,
  revokeDriveToken,
  uploadSyncFile,
  type DriveToken,
} from './googleDrive';
import {
  mergeSyncSnapshots,
  parseSyncFile,
  serializeSyncFile,
  snapshotsEqual,
  type SyncSnapshot,
} from './syncMerge';

const KEY_CONNECTED = 'cadence.drive.connected.v1';
const KEY_FILE_ID = 'cadence.drive.fileId.v1';
const KEY_LAST_SYNC = 'cadence.drive.lastSyncedAt.v1';
// Access tokens last about an hour; keeping one per tab avoids a popup on reload.
const KEY_TOKEN = 'cadence.drive.token.v1';
const AUTO_SYNC_DELAY_MS = 2500;

export type DriveSyncStatus =
  | 'not-configured'
  | 'disconnected'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'needs-auth'
  | 'error';

export interface DriveSyncState {
  configured: boolean;
  connected: boolean;
  status: DriveSyncStatus;
  lastSyncedAt: number | null;
  error: string | null;
  /** Call from a click: signs in to Google (first time) and syncs. */
  connect: () => Promise<void>;
  /** Call from a click: syncs now, re-authorising silently if needed. */
  syncNow: () => Promise<void>;
  disconnect: () => void;
}

function readStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage: Storage, key: string, value: string | null) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function loadToken(): DriveToken | null {
  const raw = readStorage(window.sessionStorage, KEY_TOKEN);
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as DriveToken;
    return t && typeof t.accessToken === 'string' && t.expiresAt > Date.now() ? t : null;
  } catch {
    return null;
  }
}

function isOnline() {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function useDriveSync(
  snapshot: SyncSnapshot,
  applySnapshot: (merged: SyncSnapshot) => void
): DriveSyncState {
  const configured = isDriveConfigured();
  const [connected, setConnected] = useState(
    () => configured && readStorage(window.localStorage, KEY_CONNECTED) === 'true'
  );
  const [status, setStatus] = useState<DriveSyncStatus>(() => {
    if (!configured) return 'not-configured';
    if (readStorage(window.localStorage, KEY_CONNECTED) !== 'true') return 'disconnected';
    return loadToken() ? 'idle' : 'needs-auth';
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => {
    const raw = Number(readStorage(window.localStorage, KEY_LAST_SYNC));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  });
  const [error, setError] = useState<string | null>(null);

  const tokenRef = useRef<DriveToken | null>(loadToken());
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const applyRef = useRef(applySnapshot);
  applyRef.current = applySnapshot;
  const lastSyncedRef = useRef<SyncSnapshot | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const rerunRef = useRef(false);

  const setToken = (token: DriveToken | null) => {
    tokenRef.current = token;
    writeStorage(window.sessionStorage, KEY_TOKEN, token ? JSON.stringify(token) : null);
  };

  const runSync = useCallback(async (interactive: boolean | 'first-time') => {
    if (!configured) return;
    if (inFlightRef.current) {
      rerunRef.current = true;
      return inFlightRef.current;
    }
    const job = (async () => {
      if (!isOnline()) {
        setStatus('offline');
        return;
      }
      setStatus('syncing');
      setError(null);
      try {
        let token = tokenRef.current;
        if (!token || token.expiresAt <= Date.now()) {
          if (interactive === false) {
            setToken(null);
            setStatus('needs-auth');
            return;
          }
          token = await requestDriveToken(interactive === 'first-time');
          setToken(token);
        }

        const remoteFile = await downloadSyncFile(token);
        let remote: SyncSnapshot = { writings: [], deleted: {} };
        if (remoteFile) {
          const parsed = parseSyncFile(remoteFile.content);
          if (!parsed) {
            throw new Error(
              'The Cadence file in Google Drive could not be read, so it was left untouched.'
            );
          }
          remote = parsed;
        }

        // Merge against the freshest local state, in case the user edited
        // while the download was in flight.
        const local = snapshotRef.current;
        const merged = mergeSyncSnapshots(local, remote);
        if (!snapshotsEqual(merged, local)) applyRef.current(merged);

        let fileId = remoteFile?.id ?? readStorage(window.localStorage, KEY_FILE_ID);
        if (!remoteFile) fileId = null;
        if (!remoteFile || !snapshotsEqual(merged, remote)) {
          fileId = await uploadSyncFile(token, serializeSyncFile(merged), fileId);
        }
        writeStorage(window.localStorage, KEY_FILE_ID, fileId);

        lastSyncedRef.current = merged;
        const now = Date.now();
        setLastSyncedAt(now);
        writeStorage(window.localStorage, KEY_LAST_SYNC, String(now));
        setStatus('synced');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync failed.';
        if (err instanceof DriveAuthError) {
          setToken(null);
          setStatus('needs-auth');
        } else {
          setStatus(isOnline() ? 'error' : 'offline');
        }
        setError(message);
      }
    })();
    inFlightRef.current = job;
    try {
      await job;
    } finally {
      inFlightRef.current = null;
      if (rerunRef.current) {
        rerunRef.current = false;
        void runSync(false);
      }
    }
  }, [configured]);

  const connect = useCallback(async () => {
    if (!configured) return;
    setConnected(true);
    writeStorage(window.localStorage, KEY_CONNECTED, 'true');
    await runSync('first-time');
  }, [configured, runSync]);

  const syncNow = useCallback(() => runSync(true), [runSync]);

  const disconnect = useCallback(() => {
    const token = tokenRef.current;
    if (token) revokeDriveToken(token.accessToken);
    setToken(null);
    setConnected(false);
    setError(null);
    lastSyncedRef.current = null;
    writeStorage(window.localStorage, KEY_CONNECTED, null);
    writeStorage(window.localStorage, KEY_FILE_ID, null);
    setStatus(configured ? 'disconnected' : 'not-configured');
  }, [configured]);

  // Auto-sync shortly after the library changes (and once on load).
  useEffect(() => {
    if (!connected || !tokenRef.current) return;
    if (lastSyncedRef.current && snapshotsEqual(lastSyncedRef.current, snapshot)) return;
    const timer = window.setTimeout(() => void runSync(false), AUTO_SYNC_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [connected, snapshot, runSync]);

  // Catch up when the connection comes back; show offline state when it drops.
  useEffect(() => {
    if (!connected) return;
    const onOnline = () => {
      if (tokenRef.current) void runSync(false);
      else setStatus('needs-auth');
    };
    const onOffline = () => setStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [connected, runSync]);

  return { configured, connected, status, lastSyncedAt, error, connect, syncNow, disconnect };
}
