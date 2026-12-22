import type { SoundName } from '../../src/audio/sound.ts';
import type { Duel } from '../../src/core/duel.ts';
import type { Move } from '../../src/core/types.ts';
import { Game } from '../../src/game.ts';
import { keyAction } from '../../src/input/keyboard.ts';
import type { ScreenName } from '../../src/screens/screen.ts';
import { createMemoryStore, type SaveData } from '../../src/storage/store.ts';

const FRAME = 1 / 60;

export interface BoothOptions {
  seed: number;
  makeCanvas(w: number, h: number): HTMLCanvasElement;
  wallOnly?: boolean;
}

// The real game without a browser: frames, keys and taps come from a script.
export class Booth {
  readonly game: Game;
  readonly sounds = new Set<SoundName>();
  private readonly store = createMemoryStore();

  constructor(opt: BoothOptions) {
    this.game = new Game({
      seed: opt.seed,
      makeCanvas: opt.makeCanvas,
      store: this.store,
      sound: (name) => this.sounds.add(name),
      dayKey: () => '2026-12-21',
      dateLabel: () => 'MON 21 DEC 2026',
      wallOnly: opt.wallOnly,
    });
  }

  get screen(): ScreenName {
    return this.game.screen.name;
  }

  get duel(): Duel {
    const { duel } = this.game;
    if (!duel) throw new Error('no duel on the ' + this.screen + ' screen');
    return duel;
  }

  get saved(): SaveData {
    return this.store.load();
  }

  key(code: string, key = ''): boolean {
    const action = keyAction(code, key, this.game.keyMode);
    return !!action && this.game.input(action);
  }

  type(text: string): void {
    for (const c of text) this.key('Key' + c.toUpperCase(), c);
  }

  move(move: Move): void {
    this.game.input({ type: 'move', move });
  }

  tap(x: number, y: number): boolean {
    return this.game.input({ type: 'tap', x, y });
  }

  step(seconds: number, each?: () => void): void {
    for (let t = 0; t < seconds; t += FRAME) {
      this.game.update(FRAME);
      each?.();
    }
  }

  until(done: () => boolean, each?: () => void, max = 400): void {
    for (let t = 0; !done(); t += FRAME) {
      if (t >= max) throw new Error('timed out on the ' + this.screen + ' screen');
      this.game.update(FRAME);
      each?.();
    }
  }

  // Plays from the start screen to the name screen, picking in every flash after `reaction` seconds.
  playMatch(reaction: number, pick: () => Move): void {
    this.key('KeyA');
    this.until(
      () => this.screen === 'name',
      () => {
        if (this.screen !== 'match') return;
        const d = this.duel;
        if (d.phase === 'flash' && d.t > reaction && d.t < d.flashDur) this.move(pick());
      },
    );
  }
}
