// Ember Banner — tiny WebAudio synth. No audio files: every sound is an
// oscillator envelope, created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx || typeof AudioContext === 'undefined') return ctx;
  try { ctx = new AudioContext(); } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.07); },
  move() { tone(300, 0.09, 'triangle', 0.05, 380); },
  swing() { tone(900, 0.12, 'sawtooth', 0.045, 240); },
  hit() { tone(150, 0.16, 'square', 0.1, 70); },
  crit() { tone(1200, 0.14, 'square', 0.08, 500); tone(180, 0.22, 'square', 0.12, 60, 0.03); },
  heal() { tone(523, 0.16, 'sine', 0.09); tone(784, 0.22, 'sine', 0.09, null, 0.1); },
  death() { tone(320, 0.4, 'triangle', 0.11, 60); },
  phase() { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, null, 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.16)); },
};
