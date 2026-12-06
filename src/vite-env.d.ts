/// <reference types="vite/client" />

/** File name of the content-hashed CMU dictionary asset (see vite/offlinePlugin.ts). */
declare const __CMUDICT_FILE__: string;

interface ImportMetaEnv {
  /** OAuth 2.0 Web client ID used for Google Drive sync. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
