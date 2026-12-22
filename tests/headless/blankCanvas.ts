// A canvas that accepts every drawing call and draws nothing: enough to run the game quickly.
// Pictures are checked with `npm run shots`, which uses a real canvas.
export function blankCanvas(width: number, height: number): HTMLCanvasElement {
  const gradient = { addColorStop() {} };
  const methods: Record<string, unknown> = {
    measureText: (text: string) => ({ width: text.length * 20 }),
    createLinearGradient: () => gradient,
  };
  const context = new Proxy(methods, {
    get: (target, name: string) => target[name] ?? (() => {}),
  });
  // Only what the game uses, so the cast is needed.
  return { width, height, getContext: () => context } as unknown as HTMLCanvasElement;
}
