# Cadence — Lyric Rhyme & Phonetic Studio

A lyric editor that highlights rhymes automatically using the CMU Pronouncing Dictionary. It works offline and can sync your saved lyrics through Google Drive.

## Features

- **Automatic rhyme highlighting** in three modes: internal and multi-syllable rhymes, end rhymes, and assonance. Built on the CMU Pronouncing Dictionary (about 135,000 words), with a fallback pronunciation guess for words it doesn't know.
- **Rhyme panel** with rhyme families, syllable counts per line (line meter) and a rhyme finder.
- **Manual highlighting** of a word, line or section in 12 colours, and clearing of any automatic highlight.
- **Beat player**: drop in an MP3, WAV or M4A to loop it while you write. Cadence estimates its BPM and key in the browser.
- **Saved writings** with your highlights, plus JSON backup/import and a highlighted HTML export.
- **Works offline** and installs as an app (see below).
- **Google Drive sync** of saved writings across devices (optional, see below).

Everything runs in the browser. There is no backend, and your lyrics stay in your browser's local storage unless you turn on Drive sync.

## Run it

Requires [Bun](https://bun.sh) or Node.js 20+.

```bash
bun install        # or: npm install
bun run dev        # http://localhost:3000
bun run test       # unit tests
bun run lint       # type-check
bun run build      # production build in dist/
```

## Project layout

| Path | What it holds |
| --- | --- |
| `src/App.tsx` | The studio screen: toolbar, editor, rhyme panel and state |
| `src/components/` | Monaco lyric editor, rhyme inspector, beat player, saved-writings dialog |
| `src/phonetics/` | Rhyme engine (`engine.ts`), the Web Worker that runs it, highlight overrides, saving and export |
| `src/audio/beatAnalyzer.ts` | BPM and key detection for the beat player |
| `src/cloud/` | Google Drive sign-in, upload/download and the merge logic for sync |
| `src/pwa/` | Service worker registration and offline status |

The Monaco editor loads in its own chunk after the rest of the page, and the rhyme engine with its dictionary loads in a Web Worker, so the page paints quickly and typing stays smooth.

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
