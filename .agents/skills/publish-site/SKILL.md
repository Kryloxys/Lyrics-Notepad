---
name: publish-site
description: Publish Rhyme Book to the live GitHub Pages site. Use only when the owner explicitly asks to publish, deploy or release.
---

# Publish the live site

This changes the public site at https://kryloxys.github.io/Lyrics-Notepad/. Get
the owner's explicit approval for this release first.

1. Check out `ccr-49068a3c-bwgop8`, pull, and confirm `git status` is clean.
   Publish only merged work.
2. Run `bun install`, `bun run test`, `bun run lint`, then
   `bun run build:pages`. Stop if anything fails. Don't use `build`, which has
   the wrong base path for GitHub Pages.
3. Note the source commit: `git rev-parse --short HEAD`.
4. Check out the site in a separate folder:
   `git fetch origin gh-pages`, then
   `git worktree add -B gh-pages ../rhyme-book-pages origin/gh-pages`.
5. In that folder only, replace everything except `.git` and `.nojekyll` with
   the contents of `dist/`. Confirm `.nojekyll` is still there.
6. Commit as `Deploy Rhyme Book from <source commit>` and push `gh-pages`
   without force.
7. Run `git worktree remove ../rhyme-book-pages`.
8. After a minute or two, open the live site and confirm the change is there.

To roll back, revert the deploy commit on `gh-pages` and push.
