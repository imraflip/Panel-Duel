# Panel-Duel

[![CI](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/imraflip/Panel-Duel/actions/workflows/ci.yml)

A three-button comic duel for the Cloud9 x JetBrains booth. You play Blue against the computer (Red): lock a move, wait for the NOW! flash, and every clash freezes into a comic panel. The match becomes a one-page comic that goes up on the booth wall.

## Play

Open `dist/index.html` in any modern browser. No install, no network. The layout fills any window from 16:9 up to about 2.4:1.

| | Strike | Guard | Dash |
|---|---|---|---|
| Keyboard | A | S | D |
| Gamepad | left face button | bottom face button | right face button |

Touch and mouse work too: tap the blue move tiles. Red is always the computer, with one of three styles picked at random each match: Aggro loves to strike, Patient loves to guard and rarely falls for fake flashes, Copycat often copies your last move.

- Strike beats Dash, Dash beats Guard, Guard beats Strike.
- Pick during the NOW! flash and your move is sharp. A sharp strike wins a blade lock; otherwise the faster lock wins it. Pick just after the flash and your move is late (still counts, not sharp). Pick nothing and you freeze, which gives the point away.
- Same move twice in a row shows a tell over your head.
- Every sharp move fills your super meter. With a full meter (3), your next win scores 2 points and gets a gold splash panel.
- A match is 3 chapters of 4 clashes, most points after 12 clashes wins (sudden death on a tie, up to 3 more clashes):
  1. The Rooftop: the basic rules.
  2. The Train: fake NOW? flashes. Press during one and you flinch, which loses the clash.
  3. The Storm: fakes, and a shorter flash window.
- A match runs about 100 seconds.
- After the match you type your name (up to 10 letters, digits or spaces) and press Enter to put it on today's board. It saves by itself after 20 quiet seconds.

Any key (or a tap) on the start screen opens the match screen, and the match starts 5 seconds later. Other keys (not while typing a name): `M` sound, `P` wall of pages (click a page to open the book, left and right arrow keys turn the pages, `Esc` closes it), `F` fullscreen, `Esc` back to the start screen (staff reset).

## Booth setup

Start both screens with `booth/start-booth.bat` (Windows) or `booth/start-booth.sh` (macOS and Linux). Booth staff: read [BOOTH.md](BOOTH.md).

- Main screen: `dist/index.html`.
- Second screen: the same file with `#wall` at the end of the address. It shows today's top duelists (wins against the CPU first, then the score margin, then sharp moves), today's pages and stats, and updates live after every match (both windows share the browser's local storage). No network is needed.
- Nobody playing: the start screen shows two computer fighters dueling nonstop.
- A player who walks away is dropped after 3 frozen clashes and the game resets.

## Architecture

Strict TypeScript, drawn on one Canvas 2D with our own comic drawing kit. Vite packs the code and the font into a single offline file. There is no game engine and nothing is loaded at runtime. Vitest runs the tests, with fast-check for the rules that must always hold.

The game shows one screen at a time. `src/game.ts` switches between them and passes each one time, input and a canvas to draw on.

- `src/core/`: the rules, match flow, computer opponent and today's ranking. No drawing and no browser code. The same seed always gives the same match.
- `src/render/`: how things look: colours, halftone dots, sound words, fighters, scenery and the comic page.
- `src/screens/`: one class per screen: start screen demo (`attract`), rules and countdown (`start`), `match`, `name`, `page`, `wall` and `book`.
- `src/input/`: turns keys, taps and gamepad buttons into game actions.
- `src/audio/`: all sounds, made live with Web Audio.
- `src/storage/`: saves today's matches in the browser, or in memory when the browser blocks it.
- `src/main.ts`: starts it all in the browser: canvas size, frame loop, input and the `#wall` screen.

## Commands

Needs Node 22.18 or newer.

```
npm install         # once
npm run dev         # play it with live reload
npm run build       # build dist/index.html
npm run preview     # open the built file on a local server
npm test            # all tests, with 40 minutes of simulated booth traffic
npm run soak        # only the booth traffic
npm run test:e2e    # plays the built game in Google Chrome (about 6 minutes)
npm run booth-test  # 30 minutes of real-time booth traffic in Google Chrome, with the game and the wall
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run format      # Prettier
npm run shots       # screenshots of every screen into shots/
npm run balance     # thousands of simulated matches against each CPU style
```

## Development

Open the project folder in WebStorm and run `npm install` once. The run configurations are saved with the project in `.idea/runConfigurations`, so they are already in the run menu:

| Run configuration | What it does |
|---|---|
| Dev server | the game with live reload, on http://localhost:5173 |
| Debug dev server in Chrome | opens the dev server in Chrome with breakpoints. Start Dev server first, then press Debug |
| Build | builds `dist/index.html` |
| Play in Chrome | opens the built game |
| Wall screen in Chrome | opens the built game's second screen (`#wall`) |
| Unit tests | all Vitest tests except the Chrome tests |
| Booth soak | only the 40 minutes of simulated booth traffic |
| Chrome tests | builds the game and tests it in Google Chrome, about 6 minutes |

What the tests cover:

- `tests/unit/`: the rules, match flow, duel timing, ranking, saves and input, one part at a time.
- `tests/property/`: rules that must hold for any moves and any seed, tried with many random matches.
- `tests/headless/`: the whole game without a browser: today's board, the wall and book, and the booth soak.
- `tests/e2e/`: the built game in the installed Google Chrome. Each test also fails on any console error.
  - `start`: any key opens the start screen, and the match starts after 5 seconds.
  - `match`: a full match with `A`, `S` and `D`, the name and the comic page. `J`, `K` and `L` do nothing.
  - `wall`: names on the board, opening the book, turning its pages and closing it.
  - `safety`: `Esc` goes back to the start screen from everywhere (from the book, first to the wall).
  - `offline`: the game asks the network for nothing but its own file.
  - `speed`: at least 50 frames per second during a match.
  - `wide`: at 1536x730 the duel fills the width and the other screens stay in the middle.

`npm run booth-test` is separate because it takes about 33 minutes. It opens the game and the wall in two windows of one Chrome and sends players who finish, walk away or get reset, while others read the book on the wall. Every minute it logs frames per second, memory, storage and saved matches. Then it moves the clock to the next day and checks that the wall starts empty. `BOOTH_MINUTES=3 npm run booth-test` makes a short trial.

The Chrome tests run without a window. To watch them, run `SHOW_CHROME=1 npm run test:e2e` and keep that window visible: Chrome stops drawing a minimised one.

## Credits

Bangers font by Vernon Adams, SIL Open Font License (`assets/OFL-Bangers.txt`).
