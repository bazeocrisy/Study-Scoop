// Sound for the arcade: effects are made in the browser (Web Audio), narration uses the browser's own speech.
// No sound files and nothing sent anywhere. Everything is optional: with sound off, blocked or unsupported the games
// play exactly the same, and every spoken line is also on screen.

let ctx = null, master = null, noiseBuf = null;
const prefs = { volume: 0.7, muted: false, narration: true };
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
export const log = [];   // the last effects and lines asked for (also what a test reads)
const note = (kind, what) => { log.push({ kind, what, muted: prefs.muted }); if (log.length > 60) log.shift(); };

export function configure(p) { Object.assign(prefs, p); if (master) master.gain.value = prefs.muted ? 0 : prefs.volume; if (prefs.muted || !prefs.narration) hush(); }
export const state = () => ({ ...prefs, running: !!ctx && ctx.state === 'running', speech: !!synth });

/** Call from a tap or key press: browsers only allow sound after one. */
export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = prefs.muted ? 0 : prefs.volume; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

function tone(freq, t, dur, { type = 'sine', gain = 0.25, to } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.03);
}
function noise(t, dur, { gain = 0.3, freq = 1200, q = 0.8, type = 'bandpass', to, swell = false } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  if (swell) { g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  else { g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
}

const FX = {
  tap: (t) => tone(660, t, 0.05, { type: 'triangle', gain: 0.12 }),
  whoosh: (t) => noise(t, 0.35, { freq: 400, to: 2400, gain: 0.18 }),
  pitch: (t) => noise(t, 0.5, { freq: 2600, to: 500, gain: 0.14 }),
  crack: (t) => { noise(t, 0.09, { freq: 3200, gain: 0.7, q: 0.4 }); tone(240, t, 0.12, { type: 'square', gain: 0.25, to: 90 }); },
  cheer: (t) => { noise(t, 1.6, { freq: 1100, gain: 0.3, q: 0.5, swell: true }); noise(t + 0.1, 1.4, { freq: 2300, gain: 0.14, q: 0.7, swell: true }); },
  bigcheer: (t) => { FX.cheer(t); [523, 659, 784, 1047].forEach((f, i) => tone(f, t + 0.12 * i, 0.3, { type: 'triangle', gain: 0.2 })); },
  miss: (t) => { noise(t, 0.25, { freq: 700, to: 300, gain: 0.16 }); tone(300, t + 0.05, 0.28, { type: 'sine', gain: 0.16, to: 210 }); },
  oops: (t) => { tone(392, t, 0.16, { type: 'sine', gain: 0.18 }); tone(330, t + 0.16, 0.26, { type: 'sine', gain: 0.18 }); },
  laser: (t) => tone(1500, t, 0.22, { type: 'sawtooth', gain: 0.16, to: 260 }),
  boom: (t) => { noise(t, 0.6, { type: 'lowpass', freq: 900, to: 80, gain: 0.7, q: 0.3 }); tone(120, t, 0.4, { type: 'sine', gain: 0.4, to: 40 }); },
  shield: (t) => tone(220, t, 0.4, { type: 'triangle', gain: 0.2, to: 440 }),
  powerup: (t) => [440, 554, 659, 880, 1109].forEach((f, i) => tone(f, t + 0.07 * i, 0.18, { type: 'square', gain: 0.12 })),
  engine: (t) => tone(90, t, 0.5, { type: 'sawtooth', gain: 0.1, to: 140 }),
  turbo: (t) => { noise(t, 0.7, { freq: 500, to: 3200, gain: 0.3 }); tone(160, t, 0.7, { type: 'sawtooth', gain: 0.16, to: 520 }); },
  slow: (t) => tone(260, t, 0.4, { type: 'sawtooth', gain: 0.1, to: 110 }),
  beep: (t) => tone(520, t, 0.14, { type: 'square', gain: 0.14 }),
  go: (t) => tone(1040, t, 0.4, { type: 'square', gain: 0.16 }),
  star: (t) => { tone(1319, t, 0.09, { type: 'triangle', gain: 0.2 }); tone(1760, t + 0.08, 0.2, { type: 'triangle', gain: 0.2 }); },
  correct: (t) => { tone(660, t, 0.1, { type: 'triangle', gain: 0.2 }); tone(990, t + 0.09, 0.2, { type: 'triangle', gain: 0.2 }); },
  unlock: (t) => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + 0.09 * i, 0.3, { type: 'triangle', gain: 0.18 })),
  fanfare: (t) => { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, t + 0.14 * i, 0.26, { type: 'square', gain: 0.13 })); noise(t + 0.9, 1.6, { freq: 1300, gain: 0.22, q: 0.5, swell: true }); },
};
export const EFFECTS = Object.keys(FX);

export function sfx(name) {
  note('sfx', name);
  if (prefs.muted || !ctx || ctx.state !== 'running' || !FX[name]) return false;
  try { FX[name](ctx.currentTime + 0.01); return true; } catch { return false; }
}

let token = 0;
/** Speak a line (written for the ear). Cancels the line before it. Never blocks the game. */
export function say(text, { force = false } = {}) {
  note('say', text);
  if (!synth || prefs.muted || (!prefs.narration && !force) || !text) return false;
  try {
    const my = ++token;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.95; u.pitch = 1.05; u.volume = Math.max(0, Math.min(1, prefs.volume));
    u.onerror = () => { if (my === token) token++; };
    synth.speak(u);
    return true;
  } catch { return false; }
}
export function hush() { token++; try { synth && synth.cancel(); } catch { /* ignore */ } }
/** How a fact is read aloud: "7 times 8". */
export const factWords = (a, b) => `${a} times ${b}`;
