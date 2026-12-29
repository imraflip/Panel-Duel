import { BAR } from './band.ts';
import { LOOP_BARS, themeLoop } from './theme.ts';

// Plays the theme on a loop behind the whole game. It is rendered once, so playing it costs next to nothing.

// Below the game's sound effects.
const VOLUME = 0.32;
// Time constants of a fade: out fast, so the wait is quiet at once, and back a little slower.
const FADE_OUT = 0.04;
const FADE_IN = 0.15;
// Seconds rendered past the loop, so the last notes can ring into the start.
const TAIL = 2;

export interface MusicPlayer {
  // Browsers only allow sound after a key press or a tap, so call this on each one.
  unlock(): void;
  // 0 is silent, 1 is full. The tune keeps its place while it is quiet.
  level(value: number): void;
}

async function render(rate: number): Promise<AudioBuffer> {
  const length = Math.round(LOOP_BARS * BAR * rate);
  const offline = new OfflineAudioContext(2, length + TAIL * rate, rate);
  themeLoop(offline);
  const full = await offline.startRendering();
  const loop = offline.createBuffer(2, length, rate);
  let top = 0;
  for (const c of [0, 1]) {
    const from = full.getChannelData(c);
    const to = loop.getChannelData(c);
    to.set(from.subarray(0, length));
    for (let i = length; i < from.length; i++) to[i - length] += from[i];
    for (const v of to) top = Math.max(top, Math.abs(v));
  }
  for (const c of [0, 1]) {
    const d = loop.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= 0.9 / top;
  }
  return loop;
}

export function createMusic(makeContext: () => AudioContext | null = browserContext): MusicPlayer {
  let ac: AudioContext | null = null;
  let gain: GainNode | null = null;
  let wanted = 0;
  let playing = false;
  let loop: AudioBuffer | null = null;

  const update = (): void => {
    if (!ac || !gain || !loop) return;
    if (!playing) {
      if (!wanted) return;
      playing = true;
      const source = ac.createBufferSource();
      source.buffer = loop;
      source.loop = true;
      source.connect(gain);
      gain.gain.setValueAtTime(VOLUME * wanted, ac.currentTime);
      source.start();
      return;
    }
    gain.gain.cancelScheduledValues(ac.currentTime);
    gain.gain.setTargetAtTime(VOLUME * wanted, ac.currentTime, wanted ? FADE_IN : FADE_OUT);
  };

  return {
    unlock() {
      if (!ac) {
        ac = makeContext();
        if (!ac) return;
        gain = ac.createGain();
        gain.gain.value = 0;
        gain.connect(ac.destination);
        render(ac.sampleRate).then(
          (made) => {
            loop = made;
            update();
          },
          // Without the tune the game plays on.
          () => {},
        );
      }
      if (ac.state === 'suspended') void ac.resume();
    },
    level(value) {
      if (value === wanted) return;
      wanted = value;
      update();
    },
  };
}

function browserContext(): AudioContext | null {
  return typeof AudioContext === 'undefined' || typeof OfflineAudioContext === 'undefined' ? null : new AudioContext();
}
