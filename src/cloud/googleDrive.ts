/**
 * Minimal Google Drive client that runs entirely in the browser.
 *
 * Auth uses Google Identity Services (token model). Scope is `drive.file`,
 * which only lets Cadence see files Cadence itself created, never the rest of
 * the user's Drive. The library lives in a single JSON file in Drive.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const SYNC_FILE_NAME = 'Cadence Lyrics (sync).json';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

export const GOOGLE_CLIENT_ID: string =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';

export function isDriveConfigured(): boolean {
  return GOOGLE_CLIENT_ID.length > 0;
}

export interface DriveToken {
  accessToken: string;
  expiresAt: number;
}

export class DriveAuthError extends Error {}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
  callback: (resp: TokenResponse) => void;
}

interface GoogleAccounts {
  oauth2: {
    initTokenClient(config: {
      client_id: string;
      scope: string;
      callback: (resp: TokenResponse) => void;
      error_callback?: (err: { type?: string; message?: string }) => void;
    }): TokenClient;
    revoke(token: string, done?: () => void): void;
  };
}

declare global {
  interface Window {
    google?: { accounts?: GoogleAccounts };
  }
}

let gisPromise: Promise<GoogleAccounts> | null = null;

function loadGis(): Promise<GoogleAccounts> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google.accounts);
  }
  if (!gisPromise) {
    gisPromise = new Promise<GoogleAccounts>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.onload = () => {
        if (window.google?.accounts?.oauth2) resolve(window.google.accounts);
        else reject(new Error('Google sign-in did not load.'));
      };
      script.onerror = () => {
        gisPromise = null;
        script.remove();
        reject(new Error('Could not reach Google sign-in. Check your connection.'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

/**
 * Ask Google for an access token. Must be called from a click handler, since
 * Google opens a popup. `interactive: false` reuses the existing consent and
 * usually closes the popup immediately.
 */
export async function requestDriveToken(interactive: boolean): Promise<DriveToken> {
  if (!isDriveConfigured()) {
    throw new DriveAuthError('Google Drive sync is not configured.');
  }
  const accounts = await loadGis();
  return new Promise<DriveToken>((resolve, reject) => {
    const client = accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new DriveAuthError(resp.error_description || resp.error || 'Sign-in failed.'));
          return;
        }
        const seconds = Number(resp.expires_in) || 3600;
        resolve({
          accessToken: resp.access_token,
          // Refresh a minute early to avoid using a token as it expires.
          expiresAt: Date.now() + (seconds - 60) * 1000,
        });
      },
      error_callback: (err) => {
        reject(new DriveAuthError(err.message || err.type || 'Sign-in was cancelled.'));
      },
    });
    client.requestAccessToken(interactive ? {} : { prompt: '' });
  });
}

export function revokeDriveToken(token: string): void {
  window.google?.accounts?.oauth2.revoke(token);
}

async function driveFetch(token: DriveToken, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token.accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Google Drive access expired. Reconnect to keep syncing.');
  }
  if (!res.ok) {
    throw new Error(`Google Drive request failed (${res.status}).`);
  }
  return res;
}

export interface RemoteSyncFile {
  id: string;
  content: string;
}

/** Find and download Cadence's sync file, or null if it doesn't exist yet. */
export async function downloadSyncFile(token: DriveToken): Promise<RemoteSyncFile | null> {
  const q = encodeURIComponent(`name = '${SYNC_FILE_NAME}' and trashed = false`);
  const listRes = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&pageSize=1&fields=files(id)`
  );
  const list = (await listRes.json()) as { files?: Array<{ id: string }> };
  const id = list.files?.[0]?.id;
  if (!id) return null;
  const fileRes = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`
  );
  return { id, content: await fileRes.text() };
}

/** Create the sync file, or overwrite it when `fileId` is given. Returns its id. */
export async function uploadSyncFile(
  token: DriveToken,
  content: string,
  fileId: string | null
): Promise<string> {
  if (fileId) {
    await driveFetch(
      token,
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: content }
    );
    return fileId;
  }
  const boundary = `cadence-${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: SYNC_FILE_NAME,
    mimeType: 'application/json',
    description: 'Saved lyrics from Cadence. Edit them in the app, not here.',
  });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
  const res = await driveFetch(
    token,
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body }
  );
  const created = (await res.json()) as { id: string };
  return created.id;
}
