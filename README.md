# Panel Duel

[![CI](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml)

A three-button sword duel for the Cloud9 x JetBrains booth that draws your match as a comic page.

**[Play now](https://imraflip.github.io/Panel-Duel/)**

It runs in the browser. A match takes about 100 seconds. The [wall](https://imraflip.github.io/Panel-Duel/#wall) is the booth's second screen: open it in another window of the same browser and your page appears there after your match.

![A match: Blue wins a clash with a super move worth 2 points](docs/match.png)

![The wall: today's top duelists and today's comic pages](docs/wall.png)

## How to play

You are Blue. The computer is Red. Press any key to start.

| Key | Move | Beats |
|---|---|---|
| **A** | Strike | Dash |
| **S** | Guard | Strike |
| **D** | Dash | Guard |

You can also tap or click the move tiles, or use a gamepad (left, bottom and right face buttons).

1. Wait for NOW!, then pick a move. The winner of the clash scores a point. Pick nothing and you freeze, which gives the point away.
2. A move picked during the NOW! flash is sharp. Too early or too late still counts, but it is not sharp. If both players strike, a sharp strike beats one that is not. If both are equally sharp, the faster one wins.
3. Three sharp moves fill your super meter. With a full meter, your next win scores 2 points.

A match has 3 chapters of 4 clashes, and most points wins. A tie adds up to 3 more clashes.

1. The Rooftop has only the basic rules.
2. The Train adds fake NOW? flashes. Press on one and you flinch, which loses the clash unless Red flinches too.
3. The Storm has fakes too, and a shorter flash.

Red plays one of three styles: Aggro loves to strike, Patient loves to guard, and Copycat copies your last move. Use the same move twice in a row and a sign over your head gives you away. The same goes for Red.

After the match, type your name to join today's board.

## Booth setup

The booth needs one computer with Google Chrome, two screens and no internet. Download this repository, then run `booth/start-booth.bat` on Windows, or `booth/start-booth.sh` on macOS or Linux. It opens the game and the wall.

[BOOTH.md](BOOTH.md) is the one-page guide for booth staff: setup, keys and what to do if something goes wrong.

The start screen shows two computer fighters while nobody plays. If a player walks away, the game resets by itself. The wall updates after every match and starts empty each day.

## Architecture

The game is strict TypeScript drawn on a 2D canvas. It uses no game engine and no runtime libraries. Vite packs the code and the font into one file, `dist/index.html`, which works offline.

| Folder | What it holds |
|---|---|
| `src/core/` | Rules, match flow, computer player and ranking. No drawing and no browser code. The same seed and the same picks always give the same match. |
| `src/render/` | The comic look: colours, halftone dots, sound words, fighters and the comic page. |
| `src/screens/` | One class per screen, from the start screen to the wall. |
| `src/input/` | Keyboard, touch, mouse and gamepad. |
| `src/audio/` | All sounds, made in code with Web Audio. |
| `src/storage/` | Today's matches, saved in the browser. |

`src/game.ts` switches between the screens. `src/main.ts` connects the game to the browser.

## Development

You need Node 22.18 or newer. Open the folder in WebStorm and run `npm install` once. The run configurations are saved with the project:

| Run configuration | What it does |
|---|---|
| Dev server | Runs the game with live reload on http://localhost:5173 |
| Debug dev server in Chrome | Opens the running dev server in Chrome with breakpoints |
| Build | Builds `dist/index.html` |
| Play in Chrome | Opens the built game |
| Wall screen in Chrome | Opens the built wall |
| Unit tests | Runs all tests that need no browser |
| Booth soak | Simulates 40 minutes of booth traffic |
| Chrome tests | Builds the game and tests it in Google Chrome, about 6 minutes |

The same work from a terminal:

```
npm run dev         # play with live reload
npm run build       # build dist/index.html
npm run preview     # open the built file on a local server
npm test            # all tests that need no browser, booth soak included
npm run soak        # only the booth soak
npm run test:e2e    # tests of the built game in Google Chrome
npm run booth-test  # 30 minutes of real-time booth traffic in Google Chrome
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run format      # Prettier
npm run shots       # screenshots of the game into shots/
npm run balance     # thousands of matches against each computer style
```

- `tests/unit/` checks one part at a time.
- `tests/property/` checks rules that must hold for any moves and any seed, using fast-check.
- `tests/headless/` plays the whole game without a browser.
- `tests/e2e/` plays the built game in Google Chrome. It covers a full match, the wall, offline play and speed.

GitHub Actions runs every check on each push to `main`, except the 30-minute booth test. When they pass, it puts the game on GitHub Pages.

## How JetBrains tools were used

- WebStorm is the project's IDE. Its shared run configurations start the game, debug it in Chrome, build it and run the tests.
- JetBrains Air is where I gave the coding agent its tasks and reviewed its changes.
- Claude Agent in Air wrote code from those tasks. It split the game into typed modules, wrote the tests, and built the booth launchers and the GitHub workflows. The project rules it follows are in [.junie/AGENTS.md](.junie/AGENTS.md).

## Credits and licence

- The font is [Bangers](https://github.com/googlefonts/bangers), copyright 2010 The Bangers Project Authors, under the [SIL Open Font License 1.1](assets/OFL-Bangers.txt).
- The art is drawn in code and the sounds are made in code, all for this game.
- The code is under the [MIT licence](LICENSE).
