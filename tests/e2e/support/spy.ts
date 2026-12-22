// Runs inside the page, before the game. The game shows nothing to the outside, so this notes what it draws.

export interface DrawnText {
  text: string;
  // Font size in the game's own layout.
  size: number;
  // The text's anchor, in window pixels.
  x: number;
  y: number;
}

export interface Spy {
  // Everything written in the last full frame, and since `seen` was last cleared.
  shown: DrawnText[];
  seen: Set<string>;
  // The slanted duel panel's left and right edge in the last full frame, in window pixels.
  panel: [number, number] | null;
  frames: number[];
  // Draws this many steps of 0.05 seconds in each frame. 0 is normal speed.
  fast: number;
  fullscreenCalls: number;
  has(text: string): boolean;
  wait(anyOf: string[], gone: boolean): Promise<string>;
}

declare global {
  interface Window {
    spy: Spy;
  }
}

export function installSpy(): void {
  const PANEL_LINE = 12;
  let texts: DrawnText[] = [];
  let panel: Spy['panel'] = null;
  let path: number[] = [];
  let checks: (() => void)[] = [];
  const spy: Spy = {
    shown: [],
    seen: new Set(),
    panel: null,
    frames: [],
    fast: 0,
    fullscreenCalls: 0,
    // The cheat sheet has a small NOW! all the time; FLASH is the big one.
    has: (text) =>
      text === 'FLASH'
        ? spy.shown.some((d) => d.text === 'NOW!' && d.size > 100)
        : spy.shown.some((d) => d.text === text || (text.endsWith('*') && d.text.startsWith(text.slice(0, -1)))),
    wait: (anyOf, gone) =>
      new Promise((done) => {
        const check = (): void => {
          const found = anyOf.find((t) => spy.has(t));
          if (gone ? !found : found) done(found ?? '');
          else checks.push(check);
        };
        check();
      }),
  };
  window.spy = spy;

  const proto = CanvasRenderingContext2D.prototype;
  const { fillText, moveTo, lineTo, beginPath, stroke } = proto;
  const onScreen = (g: CanvasRenderingContext2D): boolean => g.canvas.id === 'game';
  const toWindow = (g: CanvasRenderingContext2D, x: number, y: number): [number, number] => {
    const m = g.getTransform();
    const dpr = g.canvas.width / window.innerWidth;
    return [(m.a * x + m.c * y + m.e) / dpr, (m.b * x + m.d * y + m.f) / dpr];
  };
  proto.fillText = function (text, x, y, ...rest) {
    if (onScreen(this)) {
      const [wx, wy] = toWindow(this, x, y);
      texts.push({ text: String(text), size: parseFloat(this.font), x: wx, y: wy });
      spy.seen.add(String(text));
    }
    return fillText.call(this, text, x, y, ...rest);
  };
  proto.beginPath = function () {
    path = [];
    return beginPath.call(this);
  };
  proto.moveTo = function (x, y) {
    path.push(x, y);
    return moveTo.call(this, x, y);
  };
  proto.lineTo = function (x, y) {
    path.push(x, y);
    return lineTo.call(this, x, y);
  };
  proto.stroke = function (...args: unknown[]) {
    // The panel is the only thick outline with four corners that is wider than half the window.
    if (path.length === 8 && this.lineWidth === PANEL_LINE && onScreen(this)) {
      const xs = [0, 2, 4, 6].map((i) => toWindow(this, path[i], path[i + 1])[0]);
      const edges: [number, number] = [Math.min(...xs), Math.max(...xs)];
      if (edges[1] - edges[0] > window.innerWidth / 2) panel = edges;
    }
    return stroke.apply(this, args as [Path2D]);
  };

  const requestFullscreen = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = function (options) {
    spy.fullscreenCalls++;
    return requestFullscreen.call(this, options);
  };

  const requestFrame = window.requestAnimationFrame.bind(window);
  // The game's clock; it runs ahead of the real one after fast steps.
  let ahead = 0;
  let next: FrameRequestCallback | null = null;
  const step = (time: number): void => {
    const draw = next;
    next = null;
    texts = [];
    panel = null;
    draw?.(time);
    spy.shown = texts;
    spy.panel = panel;
    const due = checks;
    checks = [];
    for (const check of due) check();
  };
  window.requestAnimationFrame = (callback) => {
    next = callback;
    return 0;
  };
  const tick = (now: number): void => {
    spy.frames.push(now);
    for (let i = 0; i < spy.fast; i++) step(now + (ahead += 50));
    if (!spy.fast) step(now + ahead);
    requestFrame(tick);
  };
  requestFrame(tick);
}
