# Panel Duel

A three-button comic sword duel for the Cloud9 x JetBrains booth. One player (Blue) against the computer (Red). Each clash freezes into a comic panel, every match becomes a comic page, and a second screen shows today's pages and top duelists. It must run offline from one HTML file.

## Layout
- src/core/: rules, match flow, CPU styles, ranking, seeded random. Imports nothing outside core; no drawing, no browser code.
- src/render/: colours and layout sizes (theme.ts), comic drawing kit, fighters, scenes, the comic page.
- src/screens/: one class per screen (attract, start, match, name, page, wall, book) behind the Screen interface in screen.ts. context.ts holds what they share; stage.ts, stamps.ts and hud.ts draw the duel.
- src/input/: keyboard, pointer and gamepad turned into game actions.
- src/audio/: sound.ts makes the sound effects with Web Audio; band.ts, theme.ts and music.ts make and play the theme music.
- src/storage/store.ts: saves in localStorage, or in memory when it is blocked.
- src/game.ts: switches screens, runs update and draw. No browser code.
- src/main.ts: browser start-up: canvas, letterboxing, frame loop, input, #wall mode.
- .github/workflows/ci.yml: every check on GitHub, for pushes and pull requests to main.
- .github/workflows/pages.yml: puts dist/ on GitHub Pages after CI passes on main.
- .idea/runConfigurations: WebStorm's shared run menu.
- index.html, vite.config.ts: the Vite build into one file, dist/index.html.
- tests/unit, tests/property, tests/headless: Vitest tests. headless/ plays the whole game without a browser.
- tests/e2e: browser tests of dist/index.html in Google Chrome. support/ starts Chrome, talks to it and reads what the game draws.
- booth/: launchers that open the game and the wall in Google Chrome. BOOTH.md is the guide for booth staff.
- scripts/: screenshots and balance runs.
- docs/: the pictures in README.md, made by scripts/readme.ts.

Local imports end in .ts, so node can run the scripts without a build.

## Commands
- npm run dev: play with live reload
- npm run build: build dist/index.html
- npm run preview: open the built file on a local server
- npm test: all tests, the booth soak included
- npm run soak: only the soak, 40 minutes of simulated booth traffic
- npm run test:e2e: build, then the browser tests, about 6 minutes. No window opens; SHOW_CHROME=1 shows one, which must stay visible
- npm run booth-test: build, then 30 minutes of real-time booth traffic in Chrome, with the game and the wall in two windows. BOOTH_MINUTES=3 makes a short trial
- npm run typecheck, npm run lint, npm run format: TypeScript, ESLint, Prettier
- npm run shots: screenshots into shots/ (npm run shots -- book for one group)
- npm run readme-art: draws the pictures of README.md into docs/ again
- npm run balance: thousands of simulated matches against each CPU style

## Rules for every change
- Keep the game exactly as it plays unless the task asks for a change: same timings, rules, CPU styles, screens and text.
- One offline file: no network requests, no CDN, no runtime dependencies.
- Keep 60 frames per second in Chrome on an ordinary laptop.
- Original names and art only. No Riot Games names, characters or assets.
- On-screen text is plain, short English in capitals, in the comic style already used.
- After any change, run npm test, npm run soak and npm run build, and fix anything that fails.
- Checks in a real browser use the installed Google Chrome through tests/e2e/support, never Playwright or Chromium. Open tabs, not new windows.
- Commit only when asked. Commit messages are clean English sentences with a capital letter, no prefixes such as feat: or fix:, and no co-author lines.
- Never commit .internal/.