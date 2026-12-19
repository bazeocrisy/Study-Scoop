// Sound for the arcade: effects are made in the browser (Web Audio), narration uses the browser's own speech.
// No sound files and nothing sent anywhere. Everything is optional: with sound off, blocked or unsupported the games
// play exactly the same, and every spoken line is also on screen.
//
// Privacy: narration uses ONLY a voice that lives on the device (`localService === true`). An online voice would send
// the sentence being read to the browser vendor's speech service, so one is never chosen, here or on the built page
// (the build does not link js/natural-voice.js into the arcade page; if that script is ever present anyway, its
// wrapper around `speak` is stepped around, or narration stays silent). No device voice: narration is silent and the
// game plays the same.

let ctx = null, master = null, noiseBuf = null, broken = false, failed = 0, retryAt = 0;
const RETRY_MS = 2000, MAX_TRIES = 4;   // a sound engine that cannot be opened: wait longer each time, then stop asking
const prefs = { volume: 0.7, muted: false, narration: true };
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
export const log = [];   // the last effects and lines asked for (also what a test reads)
const note = (kind, what) => { log.push({ kind, what, muted: prefs.muted }); if (log.length > 60) log.shift(); };

export function configure(p) { Object.assign(prefs, p); if (master) master.gain.value = prefs.muted ? 0 : prefs.volume; if (prefs.muted || !prefs.narration) hush(); }
export const state = () => ({ ...prefs, running: !!ctx && ctx.state === 'running', speech: !!synth, broken, voice: (localVoice() || {}).name || null });

/** Call from a tap or key press: browsers only allow sound after one. */
export function unlock() {
  if (broken) return;   // set-up failed once on this device: do not build a new context on every key press
  let made = null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (failed && Date.now() < retryAt) return;   // it could not be opened a moment ago: not again on every key press
      made = new AC();
      const gain = made.createGain(); gain.gain.value = prefs.muted ? 0 : prefs.volume; gain.connect(made.destination);
      const buf = made.createBuffer(1, made.sampleRate, made.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ctx = made; master = gain; noiseBuf = buf;   // kept only once every part exists
    }
    if (ctx.state === 'suspended') {
      // resume() answers with a promise that a browser may reject (sound not allowed yet): that is not an error here.
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // Could not be opened at all (the constructor threw): tried again later, a few times, with a longer wait each time.
    if (!made && !ctx) { failed++; retryAt = Date.now() + RETRY_MS * 2 ** (failed - 1); if (failed >= MAX_TRIES) broken = true; }
    // A context that was opened but could not be set up is closed, never left behind, and not tried again.
    if (made && made !== ctx) { broken = true; try { const p = made.close(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* ignore */ } }
  }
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

// ---- narration: device voices only ----
const NOVELTY = /espeak|robot|whisper|zarvox|bad news|good news|bells|boing|bubbles|cellos|deranged|hysterical|organ|trinoids|albert|jester|wobble|superstar/i;
/** The best English voice that is on the device itself, or null. A voice that does not say it is local is not used. */
export function localVoice() {
  if (!synth) return null;
  let list = [];
  try { list = synth.getVoices() || []; } catch { return null; }
  let best = null, top = -1;
  for (const v of list) {
    if (!v || v.localService !== true) continue;
    const lang = v.lang || '';
    let x = /^en[-_]US/i.test(lang) ? 100 : /^en/i.test(lang) ? 50 : -1;
    if (x < 0) continue;
    if (v.default) x += 10;
    if (NOVELTY.test(v.name || '')) x -= 45;
    if (x > top) { top = x; best = v; }
  }
  return best;
}
/** The browser's own `speak`. The shared voice script (other Study Scoop pages) wraps `speak` to prefer online voices. */
function plainSpeak() {
  if (!synth.__ssNaturalVoice) return (u) => synth.speak(u);
  const P = typeof window !== 'undefined' ? window.SpeechSynthesis : null;
  if (P && P.prototype && typeof P.prototype.speak === 'function' && synth instanceof P) return (u) => P.prototype.speak.call(synth, u);
  return null;   // wrapped and no way around it: stay silent rather than risk an online voice
}
try { synth && synth.getVoices(); } catch { /* some browsers load the voice list only after it is asked for */ }

let token = 0;
/**
 * Speak a line (written for the ear). Cancels the line before it. Never blocks the game.
 * `force` is for a "Hear" button: the child asked for this one line, so it is spoken even when narration or sound is
 * switched off (that press only; the settings do not change).
 */
export function say(text, { force = false } = {}) {
  note('say', text);
  if (!synth || !text) return false;
  if (!force && (prefs.muted || !prefs.narration)) return false;
  try {
    const voice = localVoice(), speak = voice && plainSpeak();
    if (!voice || !speak) return false;
    const my = ++token;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const volume = Math.max(0, Math.min(1, prefs.volume));
    u.voice = voice; u.lang = voice.lang || 'en-US'; u.rate = 0.95; u.pitch = 1.05; u.volume = force && (prefs.muted || volume < 0.1) ? Math.max(volume, 0.6) : volume;
    u.onerror = () => { if (my === token) token++; };
    speak(u);
    return true;
  } catch { return false; }
}
export function hush() { token++; try { synth && synth.cancel(); } catch { /* ignore */ } }
/** How a fact is read aloud: "7 times 8". */
export const factWords = (a, b) => `${a} times ${b}`;
