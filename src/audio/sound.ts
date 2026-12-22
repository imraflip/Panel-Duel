import type { Side } from '../core/types.ts';

// All sounds are made live with Web Audio; there are no sound files.

export interface SoundOptions {
  side?: Side | null;
}

type SoundRecipe = (k: Kit, t: number, o: SoundOptions) => void;

interface Kit {
  // A note sliding from f0 to f1.
  tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, attack?: number): void;
  // Filtered noise, with the filter sliding from f0 to f1.
  noise(t: number, dur: number, peak: number, filter: BiquadFilterType, f0: number, f1?: number, q?: number): void;
  bell(freqs: number[], t: number, dur: number, peak: number): void;
}

function createKit(ac: AudioContext): Kit {
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.connect(ac.destination);
  const out = ac.createGain();
  out.gain.value = 0.55;
  out.connect(comp);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const gainEnv = (t: number, peak: number, attack: number, decay: number): GainNode => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  };
  const kit: Kit = {
    tone(type, f0, f1, t, dur, peak, attack = 0.004) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(gainEnv(t, peak, attack, dur));
      o.start(t);
      o.stop(t + attack + dur + 0.05);
    },
    noise(t, dur, peak, filter, f0, f1, q = 1) {
      const s = ac.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true;
      const f = ac.createBiquadFilter();
      f.type = filter;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      s.connect(f);
      f.connect(gainEnv(t, peak, 0.004, dur));
      s.start(t);
      s.stop(t + dur + 0.1);
    },
    bell(freqs, t, dur, peak) {
      freqs.forEach((f, i) => kit.tone('sine', f, f * 0.998, t, dur * (1 - i * 0.12), peak / (i + 1)));
    },
  };
  return kit;
}

const SOUNDS = {
  beat: (k, t) => {
    k.tone('sine', 70, 38, t, 0.22, 0.9);
    k.tone('sine', 70, 38, t + 0.16, 0.18, 0.5);
  },
  lock: (k, t, o) => {
    const f = o.side ? 520 : 620;
    k.tone('square', f, f, t, 0.05, 0.12);
    k.noise(t, 0.04, 0.2, 'highpass', 3000);
  },
  flash: (k, t) => {
    k.noise(t, 0.35, 0.5, 'bandpass', 4500, 7000, 2);
    k.tone('sawtooth', 900, 2400, t, 0.18, 0.12);
    k.bell([2093, 3136], t + 0.02, 0.5, 0.18);
  },
  rush: (k, t) => k.noise(t, 0.3, 0.45, 'bandpass', 400, 2600, 1.2),
  whoosh: (k, t) => k.noise(t, 0.4, 0.6, 'bandpass', 2600, 380, 1.5),
  hit: (k, t) => {
    k.noise(t, 0.28, 1.0, 'lowpass', 2200, 300);
    k.tone('sine', 150, 38, t, 0.35, 1.0);
    k.tone('square', 90, 50, t, 0.08, 0.25);
  },
  clang: (k, t) => {
    k.bell([523, 1312, 2093, 3229], t, 0.9, 0.5);
    k.noise(t, 0.08, 0.6, 'highpass', 2500);
    k.tone('sine', 110, 60, t, 0.2, 0.6);
  },
  shing: (k, t) => {
    k.bell([1760, 2637, 4186], t, 1.1, 0.4);
    k.noise(t, 0.5, 0.3, 'bandpass', 6000, 9000, 4);
    k.tone('sine', 120, 50, t, 0.25, 0.7);
  },
  slash: (k, t) => {
    k.noise(t, 0.22, 0.6, 'highpass', 5000, 2000);
    k.noise(t + 0.02, 0.35, 0.5, 'bandpass', 1800, 500, 1.4);
  },
  growl: (k, t) => {
    k.tone('sawtooth', 62, 55, t, 0.7, 0.18, 0.08);
    k.noise(t, 0.6, 0.15, 'lowpass', 300);
  },
  freeze: (k, t) => {
    [1568, 1175, 880, 659].forEach((f, i) => k.tone('triangle', f, f, t + i * 0.07, 0.4, 0.22));
    k.noise(t, 0.5, 0.2, 'highpass', 6000);
  },
  point: (k, t, o) => {
    const b = o.side ? 587 : 659;
    k.tone('triangle', b, b, t, 0.12, 0.3);
    k.tone('triangle', b * 1.5, b * 1.5, t + 0.1, 0.22, 0.3);
  },
  win: (k, t) =>
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      k.tone('triangle', f, f, t + i * 0.09, 0.5, 0.3);
      k.tone('square', f / 2, f / 2, t + i * 0.09, 0.2, 0.05);
    }),
  page: (k, t) => {
    k.noise(t, 0.12, 0.4, 'bandpass', 1400, 3000, 0.8);
    k.noise(t + 0.14, 0.18, 0.35, 'bandpass', 1200, 2600, 0.8);
  },
  chapter: (k, t) => {
    k.tone('sine', 98, 49, t, 0.6, 0.8);
    [392, 523, 659].forEach((f, i) => k.tone('square', f, f, t + 0.05 + i * 0.12, 0.25, 0.08));
    k.noise(t, 0.4, 0.25, 'lowpass', 800, 200);
  },
  feint: (k, t) => {
    k.tone('triangle', 330, 220, t, 0.25, 0.25);
    k.noise(t, 0.15, 0.15, 'bandpass', 1500, 900, 2);
  },
  flinch: (k, t) => {
    k.tone('square', 300, 120, t, 0.2, 0.18);
    k.tone('sine', 200, 90, t + 0.05, 0.2, 0.3);
  },
  super: (k, t) => {
    [523, 784, 1046, 1568].forEach((f, i) => {
      k.tone('sawtooth', f, f * 1.01, t + i * 0.05, 0.6, 0.1);
      k.tone('triangle', f, f, t + i * 0.05, 0.8, 0.2);
    });
    k.noise(t, 0.8, 0.4, 'bandpass', 3000, 9000, 0.8);
  },
  join: (k, t, o) => {
    const b = o.side ? 440 : 520;
    k.tone('triangle', b, b * 2, t, 0.12, 0.35);
    k.tone('triangle', b * 2, b * 2, t + 0.1, 0.2, 0.25);
  },
} satisfies Record<string, SoundRecipe>;

export type SoundName = keyof typeof SOUNDS;

export interface SoundPlayer {
  // Browsers only allow sound after a key press or a tap, so call this on each one.
  unlock(): void;
  play(name: SoundName, opt?: SoundOptions): void;
}

export function createSound(makeContext: () => AudioContext | null = browserContext): SoundPlayer {
  let ac: AudioContext | null = null;
  let kit: Kit | null = null;
  return {
    unlock() {
      if (!ac) {
        ac = makeContext();
        if (!ac) return;
        kit = createKit(ac);
      }
      if (ac.state === 'suspended') void ac.resume();
    },
    play(name, opt = {}) {
      if (!ac || !kit || ac.state !== 'running') return;
      const recipe: SoundRecipe = SOUNDS[name];
      try {
        recipe(kit, ac.currentTime + 0.005, opt);
      } catch {
        // A sound that fails must never stop the game.
      }
    },
  };
}

function browserContext(): AudioContext | null {
  // Older Safari only has the prefixed name.
  const w = window as Window & { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = w.AudioContext || w.webkitAudioContext;
  return AC ? new AC() : null;
}
