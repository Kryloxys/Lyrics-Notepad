# Rhyme Book — Lyric Rhyme & Phonetic Studio

A browser-based lyric editor that highlights rhymes (internal, end, multi-syllable
and assonance) as you type, using the CMU Pronouncing Dictionary.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (node:test via tsx)
npm run lint       # type-check
npm run build      # production build in dist/
npm run preview    # serve dist/ locally
```

`dist/` is a static site: host it on any static web server (HTTPS, or
`localhost`, is required for offline support and Google sign-in).

## Work on it in Google Antigravity

The current code is on `ccr-49068a3c-bwgop8`, not `main`, so clone that branch:

```bash
git clone -b ccr-49068a3c-bwgop8 https://github.com/Kryloxys/Lyrics-Notepad.git
```

Open the `Lyrics-Notepad` folder itself in Antigravity (not its parent). It
loads the project guide in `AGENTS.md` and two skills from `.agents/skills/`:

- `/check-app` runs the tests, type-check and build, then tries the app in the
  browser.
- `/publish-site` puts the current version on the live site, after you approve.

## Works offline

- The CMU dictionary ships as a separate, content-hashed file
  (`assets/cmudict.<hash>.json`). The phonetic worker downloads it on the first
  visit and stores it in the browser's Cache Storage; later visits (online or
  offline) read it from there. A new dictionary version replaces the old cache.
- A service worker (`sw.js`, generated at build time by `vite/offlinePlugin.ts`)
  precaches the app itself, so the whole editor opens without a network. It is
  only registered in production builds.
- If the browser is offline before the dictionary was ever downloaded, Cadence
  falls back to spelling-based pronunciation estimates and says so in the
  toolbar, then upgrades automatically when the connection returns.

## Sync with Google Drive

Saved writings (the library under **Saved**) can sync across devices through
the user's Google Drive. Cadence stores one file, `cadence-library.json`, in the
Drive **app data folder**: a hidden folder only Cadence can access
(`drive.appdata` scope), so it never sees the rest of the user's Drive.

- Per writing, the most recent edit wins; deletions are synced too.
- Sync runs shortly after changes, when the tab regains focus, and every few
  minutes. Offline changes are kept and pushed when the connection returns.
- If a writing that is open in the editor was changed on another device more
  recently, the editor loads that newer version.
- Google access tokens last about an hour and are kept only in the current
  browser session; after that, the **Reconnect** button signs in again.

### Setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create a
   project and enable the **Google Drive API**.
2. Configure the OAuth consent screen and add the scope
   `https://www.googleapis.com/auth/drive.appdata`.
3. Create an **OAuth client ID** of type *Web application*, and add each origin
   you serve Cadence from (for example `http://localhost:3000` and your
   production URL) to **Authorized JavaScript origins**.
4. Put the client ID in `.env.local` (see `.env.example`) and rebuild:

   ```bash
   VITE_GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com
   ```

Without a client ID the sync controls are hidden and everything stays local.

## Tip jar, privacy, terms and licences

- **Tip jar:** set `VITE_TIP_URL` to an `https` link (Ko-fi, GitHub Sponsors,
  Buy Me a Coffee…) and a "Tip jar" link appears in the footer. Leave it empty
  to hide it.
- **Privacy, Terms, Licences:** linked in the footer and reachable directly at
  `/#privacy`, `/#terms` and `/#licences`. Use those URLs for the privacy
  policy and terms fields on the Google OAuth consent screen. The text lives in
  `src/legal/` and `src/components/LegalDialog.tsx`; update it if the app starts
  collecting anything new (analytics, accounts, payments…).
- **Licences:** the CMU Pronouncing Dictionary may be used commercially if its
  copyright notice and disclaimer stay with it. They are kept in
  `src/legal/third-party-notices.txt`, shown in the Licences tab, and published
  as `third-party-notices.txt` next to the dictionary file in every build.
