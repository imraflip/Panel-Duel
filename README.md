<h1><img src="docs/banner.png" alt="Panel Duel"></h1>

[![CI](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml)

A three-button sword duel for the Cloud9 x JetBrains booth that draws your match as a comic page.

<p align="center">
<a href="https://imraflip.github.io/Panel-Duel/"><img src="docs/play.png" alt="Play now. Click here, it opens in your browser." width="80%"></a>
<br>
<b>Play here: <a href="https://imraflip.github.io/Panel-Duel/">imraflip.github.io/Panel-Duel</a></b>
</p>

It runs in the browser. A match takes about 100 seconds. The [wall](https://imraflip.github.io/Panel-Duel/#wall) is the booth's second screen: open it in another window of the same browser and your page appears there after your match.

![A match: Blue wins a clash with a super move worth 2 points](docs/match.png)

![The wall: today's top duelists and today's comic pages](docs/wall.png)

<h2><img src="docs/title-how.png" alt="How to play" height="56"></h2>

You are Blue. The computer is Red. Press any key to start.

Your keys are A (strike), S (guard) and D (dash).

<p>
<img src="docs/rule-strike.png" alt="A: strike beats dash" width="32%">
<img src="docs/rule-guard.png" alt="S: guard beats strike" width="32%">
<img src="docs/rule-dash.png" alt="D: dash beats guard" width="32%">
</p>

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

<h2><img src="docs/title-booth.png" alt="Booth setup" height="56"></h2>

The booth needs one computer with Google Chrome, two screens and no internet. Download this repository, then run `booth/start-booth.bat` on Windows, or `booth/start-booth.sh` on macOS or Linux. It opens the game and the wall.

[BOOTH.md](BOOTH.md) is the one-page guide for booth staff: setup, keys and what to do if something goes wrong.

The start screen shows two computer fighters while nobody plays. If a player walks away, the game resets by itself. The wall updates after every match and starts empty each day.

<h2><img src="docs/title-architecture.png" alt="Architecture" height="56"></h2>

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

<h2><img src="docs/title-development.png" alt="Development" height="56"></h2>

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
npm run readme-art  # the pictures of this page into docs/
npm run balance     # thousands of matches against each computer style
```

- `tests/unit/` checks one part at a time.
- `tests/property/` checks rules that must hold for any moves and any seed, using fast-check.
- `tests/headless/` plays the whole game without a browser.
- `tests/e2e/` plays the built game in Google Chrome. It covers a full match, the wall, offline play and speed.

GitHub Actions runs every check on each push to `main`, except the 30-minute booth test. When they pass, it puts the game on GitHub Pages.

<h2><img src="docs/title-jetbrains.png" alt="How JetBrains tools were used" height="56"></h2>

- WebStorm is the project's IDE. Its shared run configurations in `.idea/` start the game, debug it in Chrome, build it and run the tests.
- JetBrains Air, inside WebStorm, ran the Junie and Claude Agent sessions, each on its own task.
- Junie set up the repository in Air: it added the project rules in [.junie/AGENTS.md](.junie/AGENTS.md), kept personal IDE files out of git, ran the tests and the build, made the first commit and created the GitHub repository.
- Before the release, Junie reviewed the game code in Air and reported 13 problems. It fixed the seven worth fixing and wrote a test for each fix. The most important one: on a busy day the best player dropped off the board after 60 more matches.
- Junie also wrote the tests that play a whole match with only a gamepad and with only taps. Its plans are in [.junie/plans/](.junie/plans/).
- Claude Agent in Air cleaned up the project files before the first commit. Later it reviewed Junie's fixes and found gaps in the tests, which Junie then closed.

Claude Code in a terminal wrote most of the code: the TypeScript modules, most of the tests, the booth launchers and the GitHub workflows. It also checked the work from Air before each push. It follows the same rules file as Junie.

<h2><img src="docs/title-credits.png" alt="Credits and licence" height="56"></h2>

- The font is [Bangers](https://github.com/googlefonts/bangers), copyright 2010 The Bangers Project Authors, under the [SIL Open Font License 1.1](assets/OFL-Bangers.txt).
- The art is drawn in code and the sounds are made in code, all for this game.
- The code is under the [MIT licence](LICENSE).
