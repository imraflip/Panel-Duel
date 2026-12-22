// Panel Duel sound effects (Web Audio).
(function (root) {
  'use strict';
  let ac = null, out = null, noiseBuf = null;

  function unlock() {
    if (!ac) {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      ac = new AC();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ac.destination);
      out = ac.createGain(); out.gain.value = 0.55; out.connect(comp);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function gainEnv(t, peak, attack, decay) {
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out); return g;
  }
  function tone(type, f0, f1, t, dur, peak, attack = 0.004) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(gainEnv(t, peak, attack, dur)); o.start(t); o.stop(t + attack + dur + 0.05);
  }
  function noise(t, dur, peak, filter, f0, f1, q = 1) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = filter; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(f); f.connect(gainEnv(t, peak, 0.004, dur)); s.start(t); s.stop(t + dur + 0.1);
  }
  function bell(freqs, t, dur, peak) { freqs.forEach((f, i) => tone('sine', f, f * 0.998, t, dur * (1 - i * 0.12), peak / (i + 1))); }

  const SOUNDS = {
    beat: (t) => { tone('sine', 70, 38, t, 0.22, 0.9); tone('sine', 70, 38, t + 0.16, 0.18, 0.5); },
    lock: (t, o) => { tone('square', o.side ? 520 : 620, o.side ? 520 : 620, t, 0.05, 0.12); noise(t, 0.04, 0.2, 'highpass', 3000); },
    flash: (t) => { noise(t, 0.35, 0.5, 'bandpass', 4500, 7000, 2); tone('sawtooth', 900, 2400, t, 0.18, 0.12); bell([2093, 3136], t + 0.02, 0.5, 0.18); },
    rush: (t) => noise(t, 0.3, 0.45, 'bandpass', 400, 2600, 1.2),
    whoosh: (t) => noise(t, 0.4, 0.6, 'bandpass', 2600, 380, 1.5),
    hit: (t) => { noise(t, 0.28, 1.0, 'lowpass', 2200, 300); tone('sine', 150, 38, t, 0.35, 1.0); tone('square', 90, 50, t, 0.08, 0.25); },
    clang: (t) => { bell([523, 1312, 2093, 3229], t, 0.9, 0.5); noise(t, 0.08, 0.6, 'highpass', 2500); tone('sine', 110, 60, t, 0.2, 0.6); },
    shing: (t) => { bell([1760, 2637, 4186], t, 1.1, 0.4); noise(t, 0.5, 0.3, 'bandpass', 6000, 9000, 4); tone('sine', 120, 50, t, 0.25, 0.7); },
    slash: (t) => { noise(t, 0.22, 0.6, 'highpass', 5000, 2000); noise(t + 0.02, 0.35, 0.5, 'bandpass', 1800, 500, 1.4); },
    growl: (t) => { tone('sawtooth', 62, 55, t, 0.7, 0.18, 0.08); noise(t, 0.6, 0.15, 'lowpass', 300); },
    freeze: (t) => { [1568, 1175, 880, 659].forEach((f, i) => tone('triangle', f, f, t + i * 0.07, 0.4, 0.22)); noise(t, 0.5, 0.2, 'highpass', 6000); },
    point: (t, o) => { const b = o.side ? 587 : 659; tone('triangle', b, b, t, 0.12, 0.3); tone('triangle', b * 1.5, b * 1.5, t + 0.1, 0.22, 0.3); },
    win: (t) => [523, 659, 784, 1046, 1318].forEach((f, i) => { tone('triangle', f, f, t + i * 0.09, 0.5, 0.3); tone('square', f / 2, f / 2, t + i * 0.09, 0.2, 0.05); }),
    page: (t) => { noise(t, 0.12, 0.4, 'bandpass', 1400, 3000, 0.8); noise(t + 0.14, 0.18, 0.35, 'bandpass', 1200, 2600, 0.8); },
    chapter: (t) => { tone('sine', 98, 49, t, 0.6, 0.8); [392, 523, 659].forEach((f, i) => tone('square', f, f, t + 0.05 + i * 0.12, 0.25, 0.08)); noise(t, 0.4, 0.25, 'lowpass', 800, 200); },
    feint: (t) => { tone('triangle', 330, 220, t, 0.25, 0.25); noise(t, 0.15, 0.15, 'bandpass', 1500, 900, 2); },
    flinch: (t) => { tone('square', 300, 120, t, 0.2, 0.18); tone('sine', 200, 90, t + 0.05, 0.2, 0.3); },
    super: (t) => { [523, 784, 1046, 1568].forEach((f, i) => { tone('sawtooth', f, f * 1.01, t + i * 0.05, 0.6, 0.1); tone('triangle', f, f, t + i * 0.05, 0.8, 0.2); }); noise(t, 0.8, 0.4, 'bandpass', 3000, 9000, 0.8); },
    join: (t, o) => { const b = o.side ? 440 : 520; tone('triangle', b, b * 2, t, 0.12, 0.35); tone('triangle', b * 2, b * 2, t + 0.1, 0.2, 0.25); }
  };

  function play(name, opt) {
    if (!ac || ac.state !== 'running' || !SOUNDS[name]) return;
    try { SOUNDS[name](ac.currentTime + 0.005, opt || {}); } catch (e) { /* ignore */ }
  }

  root.DuelAudio = { unlock, play };
})(typeof window !== 'undefined' ? window : globalThis);
