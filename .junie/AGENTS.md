# Panel Duel

A three-button comic sword duel for the Cloud9 x JetBrains booth. One player (Blue) against the computer (Red). Each clash freezes into a comic panel, every match becomes a comic page, and a second screen shows today's pages and top duelists. It must run offline from one HTML file.

## Layout
- src/rules.js: rules, match flow, CPU styles. No drawing; runs in node.
- src/comic.js: comic drawing kit (halftone, speed lines, sound words, fighters).
- src/game.js: screens and animation on one 1920x1080 canvas.
- src/audio.js: sounds made with Web Audio.
- src/main.js: browser start-up, input, saving to localStorage.
- build.js: inlines the font and scripts into dist/index.html.
- test/: rule tests, booth soak, balance runs, screenshot scripts.

## Commands
- npm run build: build dist/index.html
- npm test: rule tests
- npm run soak: 40 minutes of simulated booth traffic
- npm run shots: screenshots into test/shots

## Rules for every change
- Keep the game exactly as it plays unless the task asks for a change: same timings, rules, CPU styles, screens and text.
- One offline file: no network requests, no CDN, no runtime dependencies.
- Keep 60 frames per second in Chrome on an ordinary laptop.
- Original names and art only. No Riot Games names, characters or assets.
- On-screen text is plain, short English in capitals, in the comic style already used.
- After any change, run npm test, npm run soak and npm run build, and fix anything that fails.
- Checks in a real browser use Playwright with Google Chrome (channel chrome), never Chromium.
- Commit only when asked. Commit messages are clean English sentences with a capital letter, no prefixes such as feat: or fix:, and no co-author lines.
- Never commit .internal/.