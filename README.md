# Cadence — Lyric Rhyme & Phonetic Studio

A lyric editor that highlights rhymes automatically using the CMU Pronouncing Dictionary. It works offline and can sync your saved lyrics through Google Drive.

## Run it

```bash
bun install        # or: npm install
bun run dev        # http://localhost:3000
bun run test       # unit tests
bun run lint       # type-check
bun run build      # production build in dist/
```

## Offline

Cadence is a Progressive Web App. On the first visit a service worker caches the app, the Monaco editor and the rhyme worker, which bundles the whole CMU dictionary (about 4 MB). After that the app opens and detects rhymes with no connection. You can also install it from the browser ("Install app" / "Add to Home Screen").

The service worker only runs on a production build (`bun run build` then `bun run preview`) served over HTTPS or localhost.

## Google Drive sync (optional)

Saved writings can sync across devices through one JSON file, "Cadence Lyrics (sync).json", in your Google Drive. Cadence asks only for the `drive.file` scope, so it can see the files it created and nothing else in your Drive. Your text in the editor is not synced until you save it.

To turn it on:

1. In [Google Cloud Console](https://console.cloud.google.com/), create or pick a project and enable the **Google Drive API**.
2. Under **APIs & Services → OAuth consent screen**, set up the app and add the `.../auth/drive.file` scope. While it's in testing, add your Google account as a test user.
3. Under **Credentials**, create an **OAuth client ID** of type **Web application**. Add every URL you serve Cadence from (for example `http://localhost:3000` and your deployed URL) to **Authorized JavaScript origins**.
4. Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_CLIENT_ID` to the client ID. Rebuild.

Then open **Saved** → **Connect Google Drive** on each device. Sync runs a few seconds after each change, when the connection comes back, and when you press **Sync now**. If the same writing changes on two devices, the most recent edit wins. Deleting a writing removes it everywhere.

Google access tokens last about an hour. After that, Cadence shows **Reconnect** and a click restores sync without a new consent screen.
