// Coach Scoop's voice: the browser's own speechSynthesis only. No microphone, no keys, and this code sends nothing.
// Some browsers offer voices that run online (the browser sends the text to its provider). Voices on this device are
// preferred, and a line that carries anything personal (the nickname, a score, progress) has a plain version: that version
// is what an online voice, or a voice whose kind the browser does not report, gets to say.
// Every line is also shown on screen, so the guide works the same with the sound off or unsupported.

const KEY = 'studyscoop-fraction-championship-voice-v1';
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

const prefs = { muted: false, rate: 0.95, voiceURI: '' };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage blocked: defaults */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ } };

let started = false;      // speech needs one tap first on phones and tablets
let token = 0;            // stale-callback guard: only the newest line may report back
let last = '';           // the line as shown on screen
let lastSafe;            // its plain version, if it has one
let paused = false;
const listeners = new Set();
const emit = () => listeners.forEach((f) => f(state()));

export const supported = !!synth;
export function state() {
  return { supported, started, muted: prefs.muted, rate: prefs.rate, paused, speaking: !!(synth && synth.speaking), last, voiceURI: prefs.voiceURI };
}
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

export function voices() {
  if (!synth) return [];
  return synth.getVoices().filter((v) => /^en[-_]US/i.test(v.lang))
    .sort((a, b) => (b.localService - a.localService) || a.name.localeCompare(b.name));
}
function chooseVoice() {
  const list = voices();
  return list.find((v) => v.voiceURI === prefs.voiceURI) || list[0] || null;
}
if (synth) synth.addEventListener?.('voiceschanged', emit);

/** First tap: unlocks speech on iOS/Android by speaking inside the gesture. */
export function start() {
  started = true;
  if (synth && !prefs.muted) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
  emit();
}

/** True only when the voice that will speak is reported by the browser as running on this device. */
export function localVoice() { const v = chooseVoice(); return !!(v && v.localService === true); }

/**
 * Say `words` (already written out for the ear: "four sixths", not "4/6").
 * Cancels anything still playing, so lines never overlap. Returns a promise that settles when this line ends,
 * is cancelled, or there is no voice; callers never wait on speech to let the child continue.
 * `safe` is the same line without anything personal; it is spoken instead unless the voice is on this device.
 * `last` keeps the full line for the on-screen caption; what was handed to the voice is decided per line.
 */
export function say(words, { safe } = {}) {
  last = words || ''; lastSafe = safe;
  const my = ++token;
  if (!synth || prefs.muted || !started || !words) { emit(); return Promise.resolve(false); }
  synth.cancel();
  paused = false;
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance('');
    u.lang = 'en-US';
    u.rate = prefs.rate;
    // The personal line is used only when the browser reports the voice that will speak as on this device and that voice
    // was really set. No voices yet (they load late in some browsers), no US English voice, a failed assignment or a
    // browser default of unknown kind all get the plain line.
    let onDevice = false;
    const v = chooseVoice();
    if (v) { try { u.voice = v; onDevice = v.localService === true && u.voice === v; } catch { onDevice = false; } }
    u.text = safe !== undefined && !onDevice ? safe : words;
    const done = (ok) => { if (my === token) { paused = false; emit(); } resolve(ok && my === token); };
    u.onend = () => done(true);
    u.onerror = () => done(false);
    synth.speak(u);
    emit();
  });
}
export function stop() { token++; paused = false; if (synth) synth.cancel(); emit(); }
export function replay() { return say(last, lastSafe === undefined ? {} : { safe: lastSafe }); }
export function togglePause() {
  if (!synth) return;
  if (paused) { synth.resume(); paused = false; } else if (synth.speaking) { synth.pause(); paused = true; }
  emit();
}
export function setMuted(m) { prefs.muted = !!m; save(); if (m) stop(); else emit(); }
export function setRate(r) { prefs.rate = Math.min(1.3, Math.max(0.7, Number(r) || 0.95)); save(); emit(); }
export function setVoice(uri) { prefs.voiceURI = uri || ''; save(); emit(); }

// Leaving the page (or the tab) silences the coach.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', stop);
  window.addEventListener('hashchange', stop);
}
