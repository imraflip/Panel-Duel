import type { Duel } from './core/duel.ts';
import type { Action } from './input/actions.ts';
import type { KeyMode } from './input/keyboard.ts';
import { buttonAt } from './input/pointer.ts';
import { halftone } from './render/comic.ts';
import { BASE_WIDTH, HEIGHT, INK, type Ctx } from './render/theme.ts';
import { AttractScreen } from './screens/attract.ts';
import { BookScreen } from './screens/book.ts';
import { GameContext, type GameEnv } from './screens/context.ts';
import { MatchScreen } from './screens/match.ts';
import { NameScreen } from './screens/name.ts';
import { PageScreen } from './screens/page.ts';
import type { Route, Screen } from './screens/screen.ts';
import { StartScreen } from './screens/start.ts';
import { WallScreen } from './screens/wall.ts';

// Longest step in one frame, so a stalled tab does not skip a clash.
const MAX_STEP = 0.05;

// Shows one screen at a time and passes it time, drawing and input. No browser code in here.
export class Game {
  private readonly ctx: GameContext;
  private current: Screen;

  constructor(env: GameEnv) {
    this.ctx = new GameContext(env, {
      go: (route, dt) => this.go(route, dt),
      input: (action) => this.input(action),
    });
    this.current = this.open({ to: env.wallOnly ? 'wall' : 'attract' });
    this.current.enter();
  }

  get screen(): Screen {
    return this.current;
  }

  get duel(): Duel | null {
    return this.current.duel ?? null;
  }

  get keyMode(): KeyMode {
    return this.current.keyMode;
  }

  private open(route: Route): Screen {
    switch (route.to) {
      case 'attract':
        return new AttractScreen(this.ctx);
      case 'start':
        return new StartScreen(this.ctx);
      case 'match':
        return new MatchScreen(this.ctx, route.cpu);
      case 'name':
        return new NameScreen(this.ctx, route.match);
      case 'page':
        return new PageScreen(this.ctx, route.match);
      case 'wall':
        return new WallScreen(this.ctx);
      case 'book':
        return new BookScreen(this.ctx, route.page);
    }
  }

  private go(route: Route, dt = 0): void {
    // The old screen's buttons must not catch a tap before the next frame is drawn.
    this.ctx.buttons = [];
    this.current = this.open(route);
    this.current.enter();
    if (dt) this.current.update(dt);
  }

  // Returns true when the game used the action, so the browser should not.
  input(action: Action): boolean {
    if (action.type === 'tap') {
      const button = buttonAt(this.ctx.buttons, action.x, action.y);
      if (button) {
        button.act();
        return true;
      }
    }
    if (this.current.input(action)) return true;
    // Keys that work on every screen that did not use them itself.
    const { wallOnly } = this.ctx.env;
    switch (action.type) {
      case 'sound':
        this.ctx.muted = !this.ctx.muted;
        return true;
      case 'wall':
        if (wallOnly || this.current.name === 'match') return false;
        this.go({ to: this.current.name === 'wall' ? 'attract' : 'wall' });
        return true;
      case 'back':
        if (wallOnly) return false;
        this.go({ to: 'attract' });
        return true;
      case 'move':
      case 'none':
        return true;
      default:
        return false;
    }
  }

  // Whether a tap here would do something.
  isClickable(x: number, y: number): boolean {
    return !!buttonAt(this.ctx.buttons, x, y) || this.current.name === 'attract';
  }

  // Another window saved a match.
  reload(): void {
    this.ctx.reload();
  }

  setWidth(width: number): void {
    this.ctx.setWidth(width);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_STEP);
    this.ctx.time += step;
    this.current.update(step);
    const { env, muted } = this.ctx;
    env.music?.(muted || env.wallOnly ? 0 : (this.current.musicLevel?.() ?? 1));
  }

  // The dotted dark background behind every screen.
  backdrop(): HTMLCanvasElement {
    const { width } = this.ctx.layout;
    return this.ctx.image('backdrop', width, HEIGHT, (g) => {
      g.fillStyle = INK;
      g.fillRect(0, 0, width, HEIGHT);
      halftone(g, 0, 0, width, HEIGHT, '#1b1a24', { step: 18, fx: 0, fy: 1, max: 7 });
    });
  }

  draw(g: Ctx): void {
    const { ctx } = this;
    const { width } = ctx.layout;
    ctx.buttons = [];
    g.save();
    if (!ctx.env.staticBackdrop) {
      g.fillStyle = INK;
      g.fillRect(0, 0, width, HEIGHT);
      g.drawImage(this.backdrop(), 0, 0);
    }
    if (this.current.fullWidth) this.current.draw(g);
    else {
      const left = (width - BASE_WIDTH) / 2;
      g.save();
      g.translate(left, 0);
      this.current.draw(g);
      g.restore();
      for (const b of ctx.buttons) b.x += left;
    }
    g.restore();
  }
}
