---
name: check-app
description: Verify a Rhyme Book change before it is called done. Runs the tests, type-check and build, then checks the app in the browser. Use after editing code or before opening a pull request.
---

# Check the app

1. Run `bun install` if `node_modules` is missing or `package.json` changed.
2. Run `bun run test`, `bun run lint` and `bun run build`. Fix the cause of any
   failure; don't skip or weaken a test.
3. Start `bun run dev` and open http://localhost:3000.
4. Type two rhyming lines, such as "I walk in the light" and "I talk through the
   night". Confirm that the rhymes are highlighted and that searching a word in
   the rhyme finder returns results.
5. Try the feature you changed at about 390 px and 1280 px wide, and check the
   console for errors.
6. If you touched `vite/`, `src/offline/` or the dictionary, also run
   `bun run preview`, load the page once, go offline and reload. The service
   worker exists only in production builds.
7. Stop the servers you started. Report what you checked and what failed.
