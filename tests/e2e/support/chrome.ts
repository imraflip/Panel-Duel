import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

// Talks to the installed Google Chrome over its debug port (the Chrome DevTools Protocol).
// WSL cannot reach the Windows debug port, so there every connection goes through relay.ps1 on Windows.

// Windows side; Deadbus uses 9333 to 9335.
const PORT = 9343;
const IN_WSL = !!process.env.WSL_DISTRO_NAME;
const FLAGS = [
  `--remote-debugging-port=${PORT}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  // Without this, performance.memory is rounded and hardly ever updated.
  '--enable-precise-memory-info',
  // Without a window: Chrome stops drawing a window that is minimised. SHOW_CHROME=1 opens one to watch.
  ...(process.env.SHOW_CHROME ? [] : ['--headless=new']),
];
const CHROME_PATHS = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/opt/google/chrome/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

export type Params = Record<string, unknown>;
interface Message {
  id?: number;
  method?: string;
  params?: Params;
  sessionId?: string;
  result?: Params;
  error?: { message: string };
}
interface Wire {
  send(text: string): void;
  close(): void;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const powershell = (command: string): string =>
  execFileSync('powershell.exe', ['-NoProfile', '-Command', command]).toString().trim();

// Panel Duel's own Windows folder: a Chrome profile that is never signed in, and the relay.
function windowsFolder(): { win: string; wsl: string } {
  const win = powershell('$env:LOCALAPPDATA') + '\\PanelDuel';
  return { win, wsl: execFileSync('wslpath', ['-u', win]).toString().trim() };
}

export async function isUp(): Promise<boolean> {
  const url = `http://127.0.0.1:${PORT}/json/version`;
  if (IN_WSL) {
    const ask = `try { [void](Invoke-RestMethod ${url} -UseBasicParsing -TimeoutSec 2); 'UP' } catch { 'DOWN' }`;
    return powershell(ask) === 'UP';
  }
  return fetch(url).then(
    (r) => r.ok,
    () => false,
  );
}

// Starts Chrome unless it is already open. Returns the relay's Windows path, and whether Chrome was started here.
export async function startChrome(): Promise<{ relay: string; started: boolean }> {
  let relay = '';
  let launch: () => void;
  if (IN_WSL) {
    const { win, wsl } = windowsFolder();
    mkdirSync(wsl, { recursive: true });
    copyFileSync(fileURLToPath(new URL('relay.ps1', import.meta.url)), join(wsl, 'relay.ps1'));
    relay = win + '\\relay.ps1';
    const args = [...FLAGS, `--user-data-dir=${win}\\chrome`, 'about:blank'].map((a) => `'${a}'`).join(',');
    launch = () => powershell(`Start-Process -FilePath '${CHROME_PATHS[4]}' -ArgumentList ${args}`);
  } else {
    const chrome = CHROME_PATHS.find((path) => existsSync(path));
    if (!chrome) throw new Error('Google Chrome is not installed');
    const profile = mkdtempSync(join(tmpdir(), 'panel-duel-chrome-'));
    launch = () =>
      spawn(chrome, [...FLAGS, `--user-data-dir=${profile}`, 'about:blank'], {
        stdio: 'ignore',
        detached: true,
      }).unref();
  }
  if (await isUp()) return { relay, started: false };
  launch();
  for (let tries = 0; !(await isUp()); tries++) {
    if (tries > 100) throw new Error('Google Chrome did not start');
    await sleep(300);
  }
  return { relay, started: true };
}

async function openWire(relay: string, onText: (text: string) => void, onClose: () => void): Promise<Wire> {
  if (IN_WSL) {
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', relay, '-Port', String(PORT)];
    const child = spawn('powershell.exe', args, { stdio: ['pipe', 'pipe', 'inherit'] });
    createInterface({ input: child.stdout, crlfDelay: Infinity }).on('line', (line) => {
      if (line.trim()) onText(line);
    });
    child.on('exit', onClose);
    return { send: (text) => child.stdin.write(text + '\n'), close: () => child.kill() };
  }
  const info = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()) as {
    webSocketDebuggerUrl: string;
  };
  const socket = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', fail);
  });
  socket.addEventListener('message', (e) => onText(String(e.data)));
  socket.addEventListener('close', onClose);
  return { send: (text) => socket.send(text), close: () => socket.close() };
}

type Listener = (params: Params, sessionId?: string) => void;

export class Chrome {
  private readonly wire: Wire;
  private readonly waiting: Map<number, { done: (r: Params) => void; fail: (e: Error) => void }>;
  private readonly listeners: Map<string, Listener[]>;
  private id = 0;

  private constructor(wire: Wire, waiting: Chrome['waiting'], listeners: Chrome['listeners']) {
    this.wire = wire;
    this.waiting = waiting;
    this.listeners = listeners;
  }

  static async connect(relay: string): Promise<Chrome> {
    const waiting: Chrome['waiting'] = new Map();
    const listeners: Chrome['listeners'] = new Map();
    const onText = (text: string): void => {
      const m = JSON.parse(text) as Message;
      if (m.id === undefined) {
        for (const listen of listeners.get(m.method ?? '') ?? []) listen(m.params ?? {}, m.sessionId);
        return;
      }
      const call = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) call?.fail(new Error(m.error.message));
      else call?.done(m.result ?? {});
    };
    const onClose = (): void => {
      for (const call of waiting.values()) call.fail(new Error('The connection to Chrome closed'));
      waiting.clear();
    };
    return new Chrome(await openWire(relay, onText, onClose), waiting, listeners);
  }

  send<T = Params>(method: string, params: Params = {}, sessionId?: string): Promise<T> {
    const id = ++this.id;
    return new Promise<T>((done, fail) => {
      this.waiting.set(id, { done: (r) => done(r as T), fail });
      this.wire.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  on(method: string, listen: Listener): void {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), listen]);
  }

  close(): void {
    this.wire.close();
  }
}
