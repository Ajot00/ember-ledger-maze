// audio.js — WebAudio synth for EMBER LEDGER. No audio files:
// every sound is a few oscillators shaped on the fly.

let ctx = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.03); },
  splash() { tone(420, 0.16, 'sine', 0.08, 140); },
  key() { tone(880, 0.12, 'triangle', 0.12); tone(1318, 0.18, 'triangle', 0.1, null, 0.08); },
  gate() { tone(196, 0.35, 'sawtooth', 0.06, 98); tone(392, 0.25, 'triangle', 0.08, null, 0.12); },
  flask() { tone(523, 0.14, 'sine', 0.1, 784); },
  chalk() { tone(1400, 0.06, 'square', 0.03, 900); },
  compass() { tone(1046, 0.3, 'sine', 0.09, 1568); },
  caught() { tone(220, 0.4, 'sawtooth', 0.14, 55); },
  unlock() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.11, null, i * 0.09)); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, null, i * 0.13)); },
  denied() { tone(160, 0.15, 'square', 0.07, 120); },
};
