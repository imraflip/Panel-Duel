import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestProject } from 'vitest/node';
import { Chrome, isUp, startChrome } from './chrome.ts';

declare module 'vitest' {
  interface ProvidedContext {
    // Where dist/index.html is served.
    url: string;
  }
}

// The folder GitHub Pages serves the game from.
const FOLDER = '/Panel-Duel/';

// Serves the built game and opens Google Chrome, once for all tests.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const html = readFileSync(new URL('../../../dist/index.html', import.meta.url));
  const server = createServer((req, res) => {
    // Chrome asks for an icon by itself; there is none.
    if (req.url === '/favicon.ico') res.writeHead(204).end();
    else if (req.url === FOLDER) res.writeHead(200, { 'content-type': 'text/html' }).end(html);
    else res.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { relay, started } = await startChrome();
  project.provide('url', `http://localhost:${(server.address() as AddressInfo).port}${FOLDER}`);
  return async () => {
    // Someone may have closed Chrome already.
    if (started && (await isUp())) {
      const chrome = await Chrome.connect(relay);
      // Chrome may go away before it answers.
      await chrome.send('Browser.close').catch(() => {});
      chrome.close();
    }
    server.closeAllConnections();
    server.close();
  };
}
