import type { SoundName, SoundOptions } from '../audio/sound.ts';
import { rng, type Rng } from '../core/rng.ts';
import type { ClashRecord, MatchRecord } from '../core/types.ts';
import type { Action } from '../input/actions.ts';
import type { Button } from '../input/pointer.ts';
import { PAGE_HEIGHT, PAGE_WIDTH, renderPage } from '../render/page.ts';
import { BASE_WIDTH, layoutFor, type Ctx, type Layout } from '../render/theme.ts';
import { addMatch, type SaveData, type Store } from '../storage/store.ts';
import type { Route } from './screen.ts';

// What the game needs from outside, so it also runs without a browser.
export interface GameEnv {
  seed?: number;
  makeCanvas(w: number, h: number): HTMLCanvasElement;
  store: Store;
  sound?(name: SoundName, opt: SoundOptions): void;
  // How loud the theme tune is, 0 (silent) to 1. Called on every step.
  music?(level: number): void;
  // Today, as used to pick today's matches, and as printed on the page.
  dayKey(): string;
  dateLabel(): string;
  // The second screen: only ever shows the wall.
  wallOnly?: boolean;
  // The page draws the backdrop itself, on a canvas behind the game.
  staticBackdrop?: boolean;
}

export interface GameControl {
  // `dt` is time left over in this frame, which the new screen uses up.
  go(route: Route, dt?: number): void;
  input(action: Action): boolean;
}

// A clash drawn once, big for the duel panel and small for the page strip.
export interface Reveal {
  rec: ClashRecord;
  image: HTMLCanvasElement;
  thumb: HTMLCanvasElement;
}

const MAX_PAGE_IMAGES = 40;

export function context2d(canvas: HTMLCanvasElement): Ctx {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Canvas 2D is not available');
  return g;
}

// What all screens share: saved matches, time, random numbers, layout, buttons and drawn images.
export class GameContext {
  readonly env: GameEnv;
  readonly control: GameControl;
  readonly rnd: Rng;
  time = 0;
  muted = false;
  layout: Layout = layoutFor(BASE_WIDTH);
  data: SaveData;
  // Filled while drawing, used by the next tap.
  buttons: Button[] = [];
  // The newest panel that has not flown to the page strip yet. It outlives its duel.
  lastReveal: Reveal | null = null;
  private readonly images = new Map<string, HTMLCanvasElement>();
  private readonly pageImages = new Map<string, HTMLCanvasElement>();

  constructor(env: GameEnv, control: GameControl) {
    this.env = env;
    this.control = control;
    this.rnd = rng(env.seed || 1234);
    this.data = env.store.load();
  }

  play(name: SoundName, opt: SoundOptions = {}): void {
    if (!this.muted) this.env.sound?.(name, opt);
  }

  reload(): void {
    this.data = this.env.store.load();
  }

  saveMatch(match: MatchRecord): void {
    this.data = this.env.store.save(addMatch(this.data, match));
  }

  // Today's matches, oldest first.
  today(): MatchRecord[] {
    const day = this.env.dayKey();
    return this.data.matches.filter((m) => m.day === day);
  }

  setWidth(width: number): void {
    const layout = layoutFor(width);
    if (layout.width === this.layout.width) return;
    this.layout = layout;
    this.images.clear();
  }

  // An image drawn the first time it is needed, then kept until the window changes size.
  image(key: string, w: number, h: number, draw: (g: Ctx) => void): HTMLCanvasElement {
    let canvas = this.images.get(key);
    if (!canvas) {
      canvas = this.env.makeCanvas(w, h);
      draw(context2d(canvas));
      this.images.set(key, canvas);
    }
    return canvas;
  }

  pageImage(m: MatchRecord, scale: number): HTMLCanvasElement {
    const key = m.issue + ':' + (m.name || '') + ':' + scale;
    let canvas = this.pageImages.get(key);
    if (!canvas) {
      canvas = this.env.makeCanvas(Math.round(PAGE_WIDTH * scale), Math.round(PAGE_HEIGHT * scale));
      const g = context2d(canvas);
      g.scale(scale, scale);
      renderPage(g, m);
      this.pageImages.set(key, canvas);
      if (this.pageImages.size > MAX_PAGE_IMAGES) {
        const [oldest] = this.pageImages.keys();
        this.pageImages.delete(oldest);
      }
    }
    return canvas;
  }
}
