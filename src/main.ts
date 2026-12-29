import { createMusic } from './audio/music.ts';
import { createSound } from './audio/sound.ts';
import { Game } from './game.ts';
import { GamepadInput } from './input/gamepad.ts';
import { ignoresKey, keyAction } from './input/keyboard.ts';
import { toGame, type View } from './input/pointer.ts';
import { HEIGHT, INK, PAPER, font, layoutFor } from './render/theme.ts';
import { context2d } from './screens/context.ts';
import { SAVE_KEY, openStore } from './storage/store.ts';

// Browser start-up: canvases, letterboxing, the frame loop, input and #wall mode.

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const FONT_WAIT = 2000;

function findCanvas(id: string): HTMLCanvasElement {
  const canvas = document.getElementById(id);
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('No canvas #' + id);
  return canvas;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function dayKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function dateLabel(): string {
  const d = new Date();
  return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

function toggleFullscreen(): void {
  // A browser may refuse fullscreen; the game plays on in the window.
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function start(): void {
  const canvas = findCanvas('game');
  const g = context2d(canvas);
  // The still background sits on its own canvas, so it is not redrawn on every frame.
  const back = findCanvas('back');
  const backG = context2d(back);
  const sound = createSound();
  const music = createMusic();
  const pads = new GamepadInput();
  const game = new Game({
    seed: (Date.now() % 100000) + 1,
    makeCanvas,
    store: openStore(),
    staticBackdrop: true,
    dayKey,
    dateLabel,
    wallOnly: /wall/i.test(location.hash),
    sound: (name, opt) => sound.play(name, opt),
    music: (level) => music.level(level),
  });
  const unlock = (): void => {
    sound.unlock();
    music.unlock();
  };
  let width = 0;
  let view: View = { scale: 1, ox: 0, oy: 0 };

  function resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.floor(window.innerWidth * dpr);
    const ch = Math.floor(window.innerHeight * dpr);
    canvas.width = cw;
    canvas.height = ch;
    // Fill wide windows: the game widens its own layout up to about 2.4:1, then letterboxes.
    ({ width } = layoutFor((HEIGHT * cw) / ch));
    game.setWidth(width);
    const scale = Math.min(cw / width, ch / HEIGHT);
    view = { scale, ox: (cw - width * scale) / 2, oy: (ch - HEIGHT * scale) / 2 };
    back.width = cw;
    back.height = ch;
    backG.fillStyle = INK;
    backG.fillRect(0, 0, cw, ch);
    backG.setTransform(scale, 0, 0, scale, view.ox, view.oy);
    backG.drawImage(game.backdrop(), 0, 0);
    if (ch > cw * 1.1) {
      backG.setTransform(1, 0, 0, 1, 0, 0);
      backG.fillStyle = PAPER;
      backG.textAlign = 'center';
      backG.font = font(Math.round(cw / 16));
      const y = view.oy + HEIGHT * scale + cw / 8;
      backG.fillText('TURN YOUR PHONE SIDEWAYS FOR A BIGGER VIEW', cw / 2, y);
    }
  }

  let last = 0;
  function frame(now: number): void {
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    for (const action of pads.poll(navigator.getGamepads?.() ?? [])) {
      unlock();
      game.input(action);
    }
    game.update(dt);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    g.save();
    g.beginPath();
    g.rect(0, 0, width, HEIGHT);
    g.clip();
    game.draw(g);
    g.restore();
    requestAnimationFrame(frame);
  }

  const point = (e: PointerEvent) => toGame(e, canvas.getBoundingClientRect(), canvas.width, view);

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', (e) => {
    if (ignoresKey(e)) return;
    unlock();
    const action = keyAction(e.code, e.key, game.keyMode);
    if (action?.type === 'fullscreen') toggleFullscreen();
    else if (action && game.input(action)) e.preventDefault();
  });
  canvas.addEventListener('pointerdown', (e) => {
    unlock();
    canvas.focus();
    const [x, y] = point(e);
    game.input({ type: 'tap', x, y });
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    canvas.style.cursor = game.isClickable(...point(e)) ? 'pointer' : 'default';
  });
  // The other booth window saved a match.
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY) game.reload();
  });
  canvas.focus();
  requestAnimationFrame(frame);
}

// Wait for the font before drawing art that is kept.
const waited = new Promise((done) => setTimeout(done, FONT_WAIT));
Promise.race([document.fonts.load('40px Bangers'), waited]).then(start, start);
