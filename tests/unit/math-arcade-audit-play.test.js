// Math Arcade internal audit: sound and narration (games/math-arcade/audio.js) with stand-in browser APIs.
// R-34 device voices only · R-60 a Hear button speaks even with sound off · R-67 sound set-up failures are contained.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { OWN_VOICE } from '../../scripts/build-site.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const AUDIO = pathToFileURL(path.join(ROOT, 'games/math-arcade/audio.js')).href;
const NATURAL = fs.readFileSync(path.join(ROOT, 'js/natural-voice.js'), 'utf8');
const ONLINE = { name: 'Google US English', lang: 'en-US', localService: false, default: true };
const NATURAL_ONLINE = { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', localService: false, default: false };
const LOCAL = { name: 'Device Voice', lang: 'en-US', localService: true, default: false };
let n = 0;

/** A fresh copy of audio.js in a stand-in window. `proto`: speechSynthesis is an instance of window.SpeechSynthesis, as in a browser. */
async function load({ voices = [LOCAL], natural = false, proto = false, AudioContext } = {}) {
  const spoken = [];
  const record = (u) => { spoken.push({ text: u.text, voice: u.voice ? u.voice.name : null, local: u.voice ? u.voice.localService : null, volume: u.volume }); };
  class Utterance { constructor(t) { this.text = t; this.voice = null; } }
  const win = { SpeechSynthesisUtterance: Utterance, AudioContext };
  if (proto) {
    class SpeechSynthesis { speak(u) { record(u); } cancel() {} getVoices() { return voices; } }
    win.SpeechSynthesis = SpeechSynthesis; win.speechSynthesis = new SpeechSynthesis();
  } else win.speechSynthesis = { speak: record, cancel() {}, getVoices: () => voices };
  if (natural) new Function('window', NATURAL)(win);   // the shared voice script, exactly as other pages load it
  globalThis.window = win; globalThis.SpeechSynthesisUtterance = Utterance;
  const audio = await import(`${AUDIO}?copy=${++n}`);
  return { audio, spoken, win };
}

test('R-34: with an online default voice and a device voice, narration uses the device voice', async () => {
  const { audio, spoken } = await load({ voices: [ONLINE, NATURAL_ONLINE, LOCAL] });
  assert.equal(audio.say('7 times 8'), true);
  assert.deepEqual(spoken.map((x) => [x.text, x.voice, x.local]), [['7 times 8', 'Device Voice', true]]);
  assert.equal(audio.state().voice, 'Device Voice');
});

test('R-34: with only online voices (or voices that do not say where they run) narration stays silent', async () => {
  for (const voices of [[ONLINE], [ONLINE, NATURAL_ONLINE], [{ name: 'Unknown', lang: 'en-US' }], [{ name: 'Maybe', lang: 'en-US', localService: undefined }], []]) {
    const { audio, spoken } = await load({ voices });
    assert.equal(audio.say('7 times 8'), false);
    assert.equal(audio.say('7 times 8', { force: true }), false, 'a Hear button does not use an online voice either');
    assert.deepEqual(spoken, []);
    assert.equal(audio.state().voice, null);
  }
});

test('R-34: a device voice in another language is not used; an English one outside the US is', async () => {
  let x = await load({ voices: [{ name: 'Stimme', lang: 'de-DE', localService: true }] });
  assert.equal(x.audio.say('7 times 8'), false);
  x = await load({ voices: [ONLINE, { name: 'UK Device', lang: 'en-GB', localService: true }] });
  assert.equal(x.audio.say('7 times 8'), true);
  assert.equal(x.spoken[0].voice, 'UK Device');
});

test('R-34: the shared voice script really would pick the online voice (what the arcade must not do)', async () => {
  const { win, spoken } = await load({ voices: [ONLINE, NATURAL_ONLINE, LOCAL], natural: true });
  const u = new win.SpeechSynthesisUtterance('lesson text'); u.lang = 'en-US';
  win.speechSynthesis.speak(u);
  assert.equal(spoken[0].local, false);
});

test('R-34: even if the shared voice script is on the page, the arcade never speaks with an online voice', async () => {
  // In a browser the arcade steps around the script's wrapper and uses the device voice ...
  let x = await load({ voices: [ONLINE, NATURAL_ONLINE, LOCAL], natural: true, proto: true });
  assert.equal(x.audio.say('7 times 8'), true);
  assert.deepEqual(x.spoken.map((s) => [s.voice, s.local]), [['Device Voice', true]]);
  // ... and where it cannot step around it, it stays silent.
  x = await load({ voices: [ONLINE, NATURAL_ONLINE, LOCAL], natural: true, proto: false });
  assert.equal(x.audio.say('7 times 8'), false);
  assert.deepEqual(x.spoken, []);
});

test('R-34: the build does not link the shared voice script into the arcade page', () => {
  assert.ok(OWN_VOICE.includes('games/math-arcade.html'));
});

test('R-60: sound off or narration off silences narration, but a Hear button still speaks that one line', async () => {
  const { audio, spoken } = await load();
  audio.configure({ muted: true, narration: true, volume: 0.7 });
  assert.equal(audio.say('6 times 7'), false, 'muted: no narration by itself');
  assert.equal(audio.say('6 times 7', { force: true }), true, 'muted: the Hear button speaks');
  assert.ok(spoken[0].volume >= 0.6);
  audio.configure({ muted: false, narration: false, volume: 0 });
  assert.equal(audio.say('6 times 7'), false, 'narration off: no narration by itself');
  assert.equal(audio.say('6 times 7', { force: true }), true);
  assert.ok(spoken[1].volume >= 0.6, 'volume 0: the asked-for line can still be heard');
  audio.configure({ muted: false, narration: true, volume: 0.3 });
  audio.say('6 times 7');
  assert.equal(spoken[2].volume, 0.3, 'otherwise the saved volume is used');
  assert.equal(audio.state().muted, false);
});

test('R-67: a rejected resume() is caught (no unhandled rejection)', async () => {
  const seen = []; const on = (e) => seen.push(e);
  process.on('unhandledRejection', on);
  let resumes = 0;
  class AC { constructor() { this.state = 'suspended'; this.sampleRate = 100; this.destination = {}; } createGain() { return { gain: { value: 0 }, connect() {} }; } createBuffer() { return { getChannelData: () => new Float32Array(100) }; } resume() { resumes++; return Promise.reject(new Error('NotAllowedError')); } }
  const { audio } = await load({ AudioContext: AC });
  for (let i = 0; i < 5; i++) audio.unlock();
  await new Promise((r) => setTimeout(r, 30));
  process.off('unhandledRejection', on);
  assert.equal(resumes, 5);
  assert.deepEqual(seen, []);
  assert.equal(audio.sfx('tap'), false, 'no sound, and no error');
});

test('R-67: when set-up throws after the context is made, it is closed and not made again on every key', async () => {
  let made = 0, closed = 0;
  class AC { constructor() { made++; this.state = 'running'; this.sampleRate = 100; this.destination = {}; } createGain() { return { gain: { value: 0 }, connect() {} }; } createBuffer() { throw new Error('no buffers'); } close() { closed++; return Promise.resolve(); } }
  const { audio } = await load({ AudioContext: AC });
  for (let i = 0; i < 10; i++) audio.unlock();
  assert.deepEqual([made, closed], [1, 1]);
  assert.equal(audio.state().broken, true);
  assert.equal(audio.sfx('tap'), false);
  assert.equal(audio.say('6 times 7'), true, 'narration does not need Web Audio');
});

test('R-67: a browser with no Web Audio, or one whose constructor throws, is left alone', async () => {
  let x = await load({});
  x.audio.unlock(); assert.equal(x.audio.sfx('tap'), false);
  let tries = 0;
  x = await load({ AudioContext: class { constructor() { tries++; throw new Error('NotSupported'); } } });
  for (let i = 0; i < 3; i++) x.audio.unlock();
  assert.equal(x.audio.sfx('tap'), false);
  assert.ok(tries >= 1);
});
