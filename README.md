# Panel-Duel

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

- Main screen: `dist/index.html`.
- Second screen: the same file with `#wall` at the end of the address. It shows today's top duelists (wins against the CPU first, then the score margin, then sharp moves), today's pages and stats, and updates live after every match (both windows share the browser's local storage). No network is needed.
- Nobody playing: the start screen shows two computer fighters dueling nonstop.
- A player who walks away is dropped after 3 frozen clashes and the game resets.

## Code

- `src/rules.js`: rules, match flow and the computer opponent (no drawing, runs in node).
- `src/comic.js`: the comic drawing kit (halftone, speed lines, sound words, fighters).
- `src/game.js`: screens and animation, pure canvas.
- `src/audio.js`: all sounds made live with Web Audio.
- `src/main.js`: browser start-up, input and saving.
- `build.js`: inlines the font and scripts into `dist/index.html`.

```
npm install              # once, for the screenshot tests
node build.js            # build dist/index.html
node test/rules.test.js  # rules tests
node test/balance.js     # thousands of simulated matches against each CPU style
node test/soak.js        # 40 minutes of simulated booth traffic
node test/viewer.js      # wall and page viewer screenshots
node test/board.js       # name entry and today's board screenshots
node test/shots.js       # screenshots of every screen into test/shots
```

## Credits

Bangers font by Vernon Adams, SIL Open Font License (`assets/OFL-Bangers.txt`).
