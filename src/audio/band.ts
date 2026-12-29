// The instruments of the theme tune, made with Web Audio: plucked string, flute, drum, wood and low bass.

// Sixteenth notes at 112 beats a minute.
export const STEP = 60 / 112 / 4;
export const BAR = STEP * 16;

export interface Band {
  pluck(t: number, note: number, peak?: number): void;
  flute(t: number, note: number, len: number, peak?: number): void;
  taiko(t: number, peak?: number): void;
  rim(t: number, peak?: number): void;
  wood(t: number, freq?: number, peak?: number): void;
  bass(t: number, note: number, len: number, peak?: number): void;
}

const hz = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

export function createBand(ac: BaseAudioContext): Band {
  const rate = ac.sampleRate;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = ac.createGain();
  out.gain.value = 0.7;
  out.connect(ac.destination);

  // A wooden room.
  const impulse = ac.createBuffer(2, Math.round(rate * 1.3), rate);
  for (const c of [0, 1]) {
    const d = impulse.getChannelData(c);
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      p += 0.35 * (rnd() * 2 - 1 - p);
      d[i] = p * Math.pow(1 - i / d.length, 3.5);
    }
  }
  const room = ac.createConvolver();
  room.buffer = impulse;
  room.connect(out);
  const send = ac.createGain();
  send.gain.value = 0.5;
  send.connect(room);

  const noiseBuf = ac.createBuffer(1, rate, rate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1;

  // A gain that rises and dies away, heard dry and, by `wet`, in the room.
  const env = (t: number, attack: number, peak: number, decay: number, wet = 0): GainNode => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    if (wet) {
      const w = ac.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(send);
    }
    return g;
  };
  const tone = (type: OscillatorType, f0: number, f1: number, t: number, len: number, fall: number, to: AudioNode) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + fall);
    o.connect(to);
    o.start(t);
    o.stop(t + len);
  };
  const filter = (type: BiquadFilterType, freq: number, q = 1): BiquadFilterNode => {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  const noise = (t: number, len: number, type: BiquadFilterType, freq: number, q: number, to: AudioNode) => {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const f = filter(type, freq, q);
    s.connect(f);
    f.connect(to);
    s.start(t, rnd() * 0.5);
    s.stop(t + len);
  };

  // A string plucked near the bridge (Karplus-Strong), so it sounds bright and nasal. Made once for each note.
  const strings = new Map<number, { buffer: AudioBuffer; speed: number }>();
  const string = (note: number) => {
    let made = strings.get(note);
    if (made) return made;
    const n = Math.round(rate / hz(note) - 0.5);
    const buffer = ac.createBuffer(1, Math.round(rate * 1.6), rate);
    const d = buffer.getChannelData(0);
    const first = new Float32Array(n);
    let last = 0;
    for (let i = 0; i < n; i++) first[i] = last += 0.7 * (rnd() * 2 - 1 - last);
    const pick = Math.round(n * 0.13);
    for (let i = 0; i < n; i++) d[i] = first[i] - first[(i + n - pick) % n];
    const decay = Math.pow(0.001, n / (rate * (note > 70 ? 0.9 : 1.4)));
    for (let i = n; i < d.length; i++) d[i] = decay * (0.56 * d[i - n] + 0.44 * d[Math.max(0, i - n - 1)]);
    let top = 0;
    for (const v of d) top = Math.max(top, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] /= top;
    made = { buffer, speed: hz(note) / (rate / (n + 0.44)) };
    strings.set(note, made);
    return made;
  };

  return {
    pluck(t, note, peak = 0.45) {
      const { buffer, speed } = string(note);
      const s = ac.createBufferSource();
      s.buffer = buffer;
      s.playbackRate.value = speed;
      const low = filter('highpass', 150);
      const body = filter('peaking', 1700, 1.1);
      body.gain.value = 7;
      const g = ac.createGain();
      g.gain.value = peak;
      const w = ac.createGain();
      w.gain.value = 0.35;
      s.connect(low);
      low.connect(body);
      body.connect(g);
      g.connect(out);
      g.connect(w);
      w.connect(send);
      s.start(t);
      noise(t, 0.04, 'bandpass', 2400, 1, env(t, 0.001, peak * 0.35, 0.02));
    },
    flute(t, note, len, peak = 0.1) {
      const f = hz(note);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.09);
      g.gain.setValueAtTime(peak, t + len * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      g.connect(out);
      g.connect(send);
      // Vibrato that comes in late.
      const vibrato = ac.createOscillator();
      vibrato.frequency.value = 5.2;
      const depth = ac.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * 0.008, t + len * 0.6);
      vibrato.connect(depth);
      vibrato.start(t);
      vibrato.stop(t + len);
      [1, 0.12, 0.04].forEach((level, i) => {
        const o = ac.createOscillator();
        o.frequency.value = f * (i + 1);
        const part = ac.createGain();
        part.gain.value = level;
        depth.connect(o.frequency);
        o.connect(part);
        part.connect(g);
        o.start(t);
        o.stop(t + len + 0.05);
      });
      const air = ac.createGain();
      air.gain.value = 0.35;
      air.connect(g);
      noise(t, len, 'bandpass', f * 2, 4, air);
    },
    taiko(t, peak = 0.9) {
      tone('sine', 125, 56, t, 1.1, 0.12, env(t, 0.003, peak, 0.7, 0.5));
      tone('triangle', 190, 95, t, 0.4, 0.09, env(t, 0.002, peak * 0.3, 0.22));
      noise(t, 0.09, 'lowpass', 1100, 1, env(t, 0.001, peak * 0.8, 0.05, 0.6));
    },
    rim(t, peak = 0.4) {
      noise(t, 0.07, 'bandpass', 3200, 3, env(t, 0.001, peak, 0.035, 0.3));
      tone('triangle', 820, 620, t, 0.08, 0.03, env(t, 0.001, peak * 0.5, 0.04, 0.3));
    },
    wood(t, freq = 1050, peak = 0.35) {
      tone('sine', freq, freq * 0.96, t, 0.12, 0.05, env(t, 0.001, peak, 0.07, 0.7));
    },
    bass(t, note, len, peak = 0.42) {
      const low = filter('lowpass', 900);
      low.frequency.setValueAtTime(900, t);
      low.frequency.exponentialRampToValueAtTime(220, t + len);
      low.connect(env(t, 0.008, peak, len));
      tone('triangle', hz(note), hz(note), t, len + 0.1, 1, low);
      tone('sine', hz(note), hz(note), t, len + 0.1, 1, low);
      noise(t, 0.02, 'lowpass', 700, 1, env(t, 0.001, peak * 0.25, 0.012));
    },
  };
}
