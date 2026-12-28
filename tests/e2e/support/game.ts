import { expect, inject, test as base } from 'vitest';
import { Chrome, startChrome, type Params } from './chrome.ts';
import { installSpy, type DrawnText } from './spy.ts';
import type { SaveData } from '../../../src/storage/store.ts';

const SAVE_KEY = 'panelDuel.v1';
const WAIT = 20_000;

export const ATTRACT = 'PRESS ANY KEY TO PLAY';
export const START = 'STARTING IN';
export const NAME = "TYPE YOUR NAME FOR TODAY'S BOARD";
export const PAGE = 'YOUR PAGE IS ON THE WALL';
export const WALL = "TODAY'S TOP DUELISTS";
export const WALL_OPEN = 'CLICK A PAGE TO OPEN THE BOOK';

export interface OpenOptions {
  width?: number;
  height?: number;
  // Saved matches from earlier, all moved to today.
  save?: SaveData;
  // Lets only the page itself through and refuses every other request.
  offline?: boolean;
  // Its own window, so that it keeps drawing next to another one.
  newWindow?: boolean;
  // The booth's second screen (#wall).
  wall?: boolean;
  // A clock that starts at noon today and that setDaysAhead moves.
  fakeClock?: boolean;
}

declare global {
  interface Window {
    daysAhead: number;
  }
}

// Runs inside the page, before the game. Noon keeps a long test away from the real midnight.
function fakeClock(): void {
  const RealDate = Date;
  const toNoon = new RealDate().setHours(12, 0, 0, 0) - RealDate.now();
  window.daysAhead = 0;
  const now = (): number => RealDate.now() + toNoon + window.daysAhead * 86_400_000;
  window.Date = class extends RealDate {
    constructor(...args: [] | [number]) {
      super(args.length ? args[0] : now());
    }
    static now = now;
  } as DateConstructor;
}

// The game in its own Chrome tab, with empty storage. Only the tab in front of a window draws, so tests open one
// at a time, or give each its own window.
export class GameTab {
  // Console warnings and errors, uncaught errors and failed loads.
  readonly problems: string[] = [];
  // Every address asked for, the page itself included.
  readonly requests: string[] = [];
  private readonly chrome: Chrome;
  private readonly target: string;
  private readonly session: string;

  private constructor(chrome: Chrome, target: string, session: string) {
    this.chrome = chrome;
    this.target = target;
    this.session = session;
  }

  static async open(url: string, options: OpenOptions = {}): Promise<GameTab> {
    // Opens Chrome again if someone closed it.
    const { relay } = await startChrome();
    const chrome = await Chrome.connect(relay);
    try {
      const { targetId } = await chrome.send<{ targetId: string }>('Target.createTarget', {
        url: 'about:blank',
        newWindow: !!options.newWindow,
      });
      const { sessionId } = await chrome.send<{ sessionId: string }>('Target.attachToTarget', {
        targetId,
        flatten: true,
      });
      const game = new GameTab(chrome, targetId, sessionId);
      await game.prepare(url, options);
      return game;
    } catch (e) {
      chrome.close();
      throw e;
    }
  }

  private send<T = Params>(method: string, params?: Params): Promise<T> {
    return this.chrome.send<T>(method, params, this.session);
  }

  private async prepare(url: string, options: OpenOptions): Promise<void> {
    this.listen(url);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await this.send(domain + '.enable');
    if (options.offline) await this.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    const storage = { origin: new URL(url).origin, storageTypes: 'local_storage' };
    await this.send('Storage.clearDataForOrigin', storage);
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await this.resize(options.width ?? 1280, options.height ?? 720);
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${installSpy})()` });
    if (options.save) {
      const seed = (key: string, save: SaveData): void => {
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const day = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
        for (const m of save.matches) m.day = day;
        localStorage.setItem(key, JSON.stringify(save));
      };
      const source = `(${seed})(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(options.save)})`;
      await this.send('Page.addScriptToEvaluateOnNewDocument', { source });
    }
    if (options.fakeClock) await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${fakeClock})()` });
    await this.send('Page.navigate', { url: options.wall ? url + '#wall' : url });
    await this.see(options.wall ? WALL : ATTRACT);
  }

  private listen(url: string): void {
    // Chrome itself asks every site for this icon; the game does not.
    const icon = new URL('/favicon.ico', url).href;
    const on = (method: string, use: (p: Params) => void): void =>
      this.chrome.on(method, (params, session) => {
        if (session === this.session) use(params);
      });
    on('Runtime.consoleAPICalled', (p) => {
      const { type, args } = p as { type: string; args: { value?: unknown; description?: string }[] };
      if (type !== 'error' && type !== 'warning' && type !== 'assert') return;
      this.problems.push(type + ': ' + args.map((a) => a.value ?? a.description).join(' '));
    });
    on('Runtime.exceptionThrown', (p) => {
      const { exceptionDetails: e } = p as { exceptionDetails: { text: string; exception?: { description?: string } } };
      this.problems.push('uncaught: ' + (e.exception?.description ?? e.text));
    });
    on('Log.entryAdded', (p) => {
      const { entry } = p as { entry: { level: string; text: string; url?: string } };
      if (entry.level === 'error' || entry.level === 'warning')
        this.problems.push(`${entry.level}: ${entry.text} ${entry.url ?? ''}`);
    });
    on('Network.requestWillBeSent', (p) => {
      const { request } = p as { request: { url: string } };
      if (!/^(data|blob):/.test(request.url) && request.url !== icon) this.requests.push(request.url);
    });
    on('Network.webSocketCreated', (p) => this.requests.push(String(p.url)));
    on('Fetch.requestPaused', (p) => {
      const { requestId, request } = p as { requestId: string; request: { url: string } };
      if (request.url === url) void this.send('Fetch.continueRequest', { requestId });
      else if (request.url === icon) void this.send('Fetch.fulfillRequest', { requestId, responseCode: 204 });
      else void this.send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    });
  }

  async resize(width: number, height: number): Promise<void> {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }

  async goOffline(): Promise<void> {
    const params = { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };
    await this.send('Network.emulateNetworkConditions', params);
  }

  // Runs a function inside the page.
  async run<A extends unknown[], R>(fn: (...args: A) => R, ...args: A): Promise<Awaited<R>> {
    const expression = `(${fn})(...${JSON.stringify(args)})`;
    const { result, exceptionDetails } = await this.send<{
      result: { value: Awaited<R> };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  // Waits until one of these texts is on screen, and returns it. A * at the end stands for anything.
  // FLASH is the big NOW!
  see(...anyOf: string[]): Promise<string> {
    return this.wait(anyOf, false);
  }

  async gone(...texts: string[]): Promise<void> {
    await this.wait(texts, true);
  }

  private async wait(texts: string[], gone: boolean): Promise<string> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<null>((done) => (timer = setTimeout(done, WAIT, null)));
    const found = await Promise.race([this.run((t, g) => window.spy.wait(t, g), texts, gone), late]);
    clearTimeout(timer);
    if (found !== null) return found;
    const shown = (await this.texts()).map((d) => d.text).join(' | ');
    const frames = await this.run(async () => {
      const from = window.spy.frames.length;
      await new Promise((done) => setTimeout(done, 1000));
      return window.spy.frames.length - from;
    });
    throw new Error(
      `Waited for ${gone ? 'no ' : ''}"${texts.join('" or "')}" but the screen shows (${frames} fps): ${shown}`,
    );
  }

  texts(): Promise<DrawnText[]> {
    return this.run(() => window.spy.shown);
  }

  async has(text: string): Promise<boolean> {
    return this.run((t) => window.spy.has(t), text);
  }

  async find(text: string): Promise<DrawnText> {
    await this.see(text);
    const prefix = text.replace(/\*$/, '');
    const found = (await this.texts()).find((d) => (text === prefix ? d.text === text : d.text.startsWith(prefix)));
    if (!found) throw new Error('Not on screen: ' + text);
    return found;
  }

  // Presses and lets go of one key, by its code or by the character it types.
  async press(name: string): Promise<void> {
    const char = /^Key[A-Z]$/.test(name) ? name[3].toLowerCase() : name.length === 1 ? name : '';
    const upper = char.toUpperCase();
    const code = !char ? name : char === ' ' ? 'Space' : /\d/.test(char) ? 'Digit' + char : 'Key' + upper;
    const named: Record<string, number> = { Escape: 27, Enter: 13, Backspace: 8, ArrowLeft: 37, ArrowRight: 39 };
    const key = { key: char || name, code, windowsVirtualKeyCode: char ? upper.charCodeAt(0) : named[name] };
    await Promise.all([
      this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, ...(char && { text: char }) }),
      this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key }),
    ]);
  }

  async type(text: string): Promise<void> {
    for (const char of text) await this.press(char);
  }

  async click(x: number, y: number): Promise<void> {
    const at = { x, y, button: 'left', clickCount: 1 };
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
  }

  // Many game seconds for each real one. For tests that only need to get past a match.
  async setFast(steps: number): Promise<void> {
    await this.run((n) => void (window.spy.fast = n), steps);
  }

  // Plays a match quickly by pressing A all the time, up to the name screen.
  async skipMatch(): Promise<void> {
    await this.setFast(4);
    while (!(await this.has(NAME))) await this.press('KeyA');
    await this.setFast(0);
    // The last A may have been typed as a name.
    await this.press('Backspace');
  }

  async saved(): Promise<SaveData> {
    return this.run((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as SaveData, SAVE_KEY);
  }

  // Megabytes of JavaScript objects still in use, after clearing out the unused ones.
  async heap(): Promise<number> {
    await this.send('HeapProfiler.collectGarbage');
    return this.run(() => {
      const { memory } = performance as Performance & { memory: { usedJSHeapSize: number } };
      return memory.usedJSHeapSize / 1024 / 1024;
    });
  }

  async setDaysAhead(days: number): Promise<void> {
    await this.run((n) => void (window.daysAhead = n), days);
  }

  async close(): Promise<void> {
    await this.chrome.send('Target.closeTarget', { targetId: this.target }).catch(() => {});
    this.chrome.close();
  }
}

// `open` starts the game in its own tab. After every test, that tab must have had no console errors.
export const test = base.extend<{ open: (options?: OpenOptions) => Promise<GameTab> }>({
  // eslint-disable-next-line no-empty-pattern
  open: async ({}, use) => {
    const tabs: GameTab[] = [];
    await use(async (options) => {
      const game = await GameTab.open(inject('url'), options);
      tabs.push(game);
      return game;
    });
    const problems = tabs.flatMap((t) => t.problems);
    for (const t of tabs) await t.close();
    expect(problems, 'console errors').toEqual([]);
  },
});
