---
description: Project facts, commands and hard rules for Rhyme Book, a browser-only lyric editor that highlights rhymes.
---

# Rhyme Book

A browser-based lyric editor that highlights rhymes as you type. React 19,
Vite, TypeScript, Tailwind 4 and Monaco. There is no backend and no AI API:
highlighting is rule-based, using the CMU Pronouncing Dictionary.

## Branches

- `ccr-49068a3c-bwgop8` is the working branch and the source of the live site.
  Start new branches from it and open pull requests against it.
- `main` is only the original AI Studio scaffold. Don't build on it.
- `gh-pages` holds the built site, https://kryloxys.github.io/Lyrics-Notepad/.
  Never edit it by hand; use the `publish-site` skill.

If `package.json` has no `test` script, you are on `main`: switch branches
before doing anything else.

## Commands

Use Bun, because `bun.lock` is the only committed lockfile. npm also works, but
don't commit the `package-lock.json` it creates.

- `bun install`
- `bun run dev`: http://localhost:3000
- `bun run test`: unit tests (node:test through tsx; not `bun test`)
- `bun run lint`: type-check
- `bun run build`: production build in `dist/`
- `bun run preview`: serve `dist/`

Before calling a change done, run test, lint and build, and look at UI changes
in the browser at phone and desktop widths. No environment variables are
required; see `.env.example` for the optional ones.

## Where things are

- `src/App.tsx`: top-level state, layout and localStorage persistence
- `src/phonetics/`: rhyme engine. `engine.ts` analyses lyrics and finds rhymes,
  `rhymePattern.ts` holds the advanced rhyme settings, `overrides.ts` the manual
  highlights. It runs in a Web Worker (`rhymeWorker.ts`), used through
  `useAsyncPhonetics.ts`. Keep heavy work there, off the main thread.
- `src/components/`: UI. `LyricMonacoEditor.tsx` is the editor and
  `RhymeInspector.tsx` the right-hand rhyme finder.
- `src/audio/`: beat player, BPM and key detection, saved beats, mic monitor
- `src/freestyle/`: freestyle topics and word lists
- `src/cloud/`: optional Google Drive sync
- `vite/`: build plugin for the dictionary file and the service worker

## Rules

- The app used to be called Cadence. Show "Rhyme Book" in visible text, but
  never rename the internal `cadence…` keys (localStorage, IndexedDB, caches,
  the Drive file): that would lose users' saved lyrics.
- Keep reading data saved by older versions. When a stored format changes,
  handle the old one and add a test.
- The app must keep working offline and under the `/Lyrics-Notepad/` base path.
  Use `import.meta.env.BASE_URL` for asset URLs, not a leading `/`.
- Lyrics, beats and mic audio stay on the user's device, apart from the optional
  Drive sync. If that changes, update `src/components/LegalDialog.tsx`.
- Keep `src/legal/third-party-notices.txt` current when adding bundled data.
- Never commit secrets. `VITE_` values are public in the built site.
- Put tests beside the code as `*.test.ts`.
- Don't merge or publish without the owner's explicit approval.
