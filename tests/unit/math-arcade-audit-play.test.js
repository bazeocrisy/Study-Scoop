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

// ---- Round 2 (independent verification) -----------------------------------------------------------------------------
test('V3-05: a sound engine whose constructor throws is not asked for again on every key: longer waits, then never', async () => {
  let tries = 0;
  const realNow = Date.now; let clock = 1000000;
  Date.now = () => clock;
  try {
    const { audio } = await load({ AudioContext: class { constructor() { tries++; throw new Error('NotSupportedError'); } } });
    for (let i = 0; i < 14; i++) audio.unlock();   // the verifier's 14 key presses
    assert.equal(tries, 1, 'one try for 14 key presses');
    clock += 1000; audio.unlock(); assert.equal(tries, 1, 'not yet');
    clock += 1500; for (let i = 0; i < 5; i++) audio.unlock(); assert.equal(tries, 2, 'again after 2 s, once');
    clock += 3000; audio.unlock(); assert.equal(tries, 2, 'the wait doubles');
    clock += 1500; audio.unlock(); assert.equal(tries, 3);
    clock += 3600000; for (let i = 0; i < 5; i++) audio.unlock(); assert.equal(tries, 4);
    clock += 86400000; for (let i = 0; i < 20; i++) audio.unlock();
    assert.equal(tries, 4, 'after four failures it is left alone for good');
    assert.equal(audio.state().broken, true);
    assert.equal(audio.sfx('tap'), false); assert.equal(audio.say('6 times 7'), true, 'narration does not need Web Audio');
  } finally { Date.now = realNow; }
  // Negative: a constructor that fails once and then works (sound was busy for a moment) does get sound.
  let n2 = 0;
  class Flaky { constructor() { if (n2++ === 0) throw new Error('busy'); this.state = 'running'; this.sampleRate = 100; this.destination = {}; this.currentTime = 0; } createGain() { return { gain: { value: 0 }, connect() {} }; } createBuffer() { return { getChannelData: () => new Float32Array(100) }; } }
  clock = 5000000; Date.now = () => clock;
  try {
    const { audio } = await load({ AudioContext: Flaky });
    audio.unlock(); assert.equal(audio.state().running, false);
    clock += 2500; audio.unlock();
    assert.deepEqual([n2, audio.state().running, audio.state().broken], [2, true, false]);
  } finally { Date.now = realNow; }
});

test('V3-08: once the answer is shown, a skip-count strategy is read as the card shows it (the whole count, no question)', async () => {
  const { strategiesFor } = await import('../../games/math-arcade/strategies.js');
  let skips = 0;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) for (const st of strategiesFor(a, b)) {
    if (st.type !== 'skip') { assert.ok(!st.saySolved || !/\?/.test(st.saySolved)); continue; }
    skips++;
    assert.ok(/What comes next\?$/.test(st.say), 'before the reveal the voice stops one short and asks');
    assert.ok(!st.saySolved.includes('?'), `${a}x${b}: no question once the answer is on the card`);
    assert.ok(st.saySolved.endsWith(`${st.solved}.`), `${a}x${b}: the voice reads the same list as the card ("${st.solved}")`);
    assert.ok(st.saySolved.endsWith(` ${a * b}.`), 'ending on the product');
    assert.equal(st.say.replace(/\.? What comes next\?$/, '').split(': ')[0], st.saySolved.split(': ')[0], 'same opening words');
  }
  assert.ok(skips >= 100);
});

// The Racers race is saved with the round and put back on a reload (V4-06, V4-08's "resumed round").
const { createRacers, RACE } = await import('../../games/math-arcade/scene-racers.js');
const { tier } = await import('../../games/math-arcade/rewards.js');
const EQUIP = { stadium: 'stadium-sandlot', bat: 'bat-wood', jersey: 'jersey-blue', ship: 'ship-comet', blaster: 'blaster-spark', car: 'car-zip', track: 'track-meadow', paint: 'paint-red' };
const artStub = { has: () => false, draw: () => false, drawWide: () => false, drawTrim: () => false, drawStrip: () => false, drawCover: () => false, url: () => '', want() {}, loading: () => false };
const newScene = () => createRacers({ profile: { equipped: EQUIP }, art: artStub, reduced: false });
/**
 * One free-play round of 10 the way play.js runs it. `misses[i]`: question i+1 is missed once, then answered with help.
 * `reloadBefore`: question numbers before which the page is reloaded. `keep`: the fix (the standing and the streak are
 * saved with the round after every finished question and put back); without it a reload builds a bare scene, as before.
 */
function round({ misses = [], reloadBefore = [], keep = true, pace = 'relaxed', ms = 1500 } = {}) {
  let scene = newScene(), saved = null, streak = 0, savedStreak = 0, out = null;
  for (let q = 1; q <= 10; q++) {
    if (reloadBefore.includes(q)) { scene = newScene(); streak = 0; if (keep) { if (saved) scene.load(JSON.parse(JSON.stringify(saved))); streak = savedStreak; } }
    scene.ask({ a: 7, b: 8 }, { left: 10 - q });
    if (misses[q - 1]) { streak = 0; scene.resolve({ type: 'miss', pace }); out = scene.resolve({ type: 'assist', ms, pace }); }
    else { streak++; out = scene.resolve({ type: 'hit', tier: tier(streak), ms, pace }); }
    saved = scene.save(); savedStreak = streak;
  }
  return { out, state: scene.state(), stats: scene.stats() };
}
test('V4-06: nine misses, a reload and one right answer do not win a race (the standing is kept across the reload)', () => {
  const nine = Array.from({ length: 10 }, (_, i) => i < 9);
  const before = round({ misses: nine, reloadBefore: [10], keep: false });
  assert.deepEqual([before.out.won, before.stats[1][1]], [true, 1], 'without the saved standing this was a win (the verified defect)');
  const now = round({ misses: nine, reloadBefore: [10] }), plain = round({ misses: nine });
  assert.deepEqual([now.out.raceOver, now.out.won, now.stats], [true, false, plain.stats], 'with it: the same place as with no reload, and no win');
  assert.notEqual(now.stats[0][1], '1st');
  // Every pattern of misses, a reload before any question, or before every question: the result is the result with no reload.
  for (let bits = 0; bits < 1024; bits += 7) {
    const misses = Array.from({ length: 10 }, (_, i) => !!(bits & (1 << i))), want = round({ misses });
    for (const at of [[2], [5], [10], [3, 4, 5], [2, 3, 4, 5, 6, 7, 8, 9, 10]]) {
      const got = round({ misses, reloadBefore: at });
      assert.deepEqual([got.out.won, got.out.raceOver, got.stats, got.state.me, got.state.rivals, got.state.race], [want.out.won, want.out.raceOver, want.stats, want.state.me, want.state.rivals, want.state.race], `misses ${bits.toString(2)}, reload before ${at}`);
    }
  }
});
test('V4-06: a child who answers everything right never loses because of a reload, at either pace', () => {
  for (const pace of ['relaxed', 'arcade']) for (const ms of [1500, 8000, 20000]) {
    const want = round({ pace, ms });
    for (let q = 1; q <= 10; q++) {
      const got = round({ pace, ms, reloadBefore: [q] });
      assert.deepEqual([got.out.won, got.stats], [want.out.won, want.stats], `${pace}, ${ms} ms, reload before question ${q}`);
    }
    assert.equal(want.out.won, true, `${pace}, ${ms} ms: all right wins`);
    // (the verifier's "2nd or 3rd after a resumed round" at arcade pace: that is what the round was without the fix)
    if (pace === 'arcade' && ms === 20000) assert.equal(round({ pace, ms, reloadBefore: [6], keep: false }).out.won, false);
  }
});
test('V4-06: a saved standing that is not a standing is not used, and a finished race starts the next one', () => {
  const fresh = () => { const s = newScene(); return s; };
  for (const bad of [null, 'x', {}, { race: 1, wins: 0, asked: 3, me: 300, rivals: [1, 2] }, { race: 1, wins: 5, asked: 3, me: 300, rivals: [1, 2, 3] }, { race: 1, wins: 0, asked: 99, me: 300, rivals: [1, 2, 3] }, { race: 1, wins: 0, asked: 3, me: 1e9, rivals: [1, 2, 3] }, { race: 1, wins: 0, asked: 3, me: NaN, rivals: [1, 2, 3] }, { race: 0, wins: 0, asked: 0, me: 0, rivals: [0, 0, 0] }, { race: 1.5, wins: 0, asked: 1, me: 0, rivals: [0, 0, 0] }]) {
    const s = fresh();
    assert.equal(s.load(bad), false, JSON.stringify(bad));
    assert.deepEqual([s.state().me, s.state().rivals, s.state().race, s.state().wins], [0, [0, 0, 0], 1, 0]);
  }
  // A standing saved right after a race ended (daily challenge): the wins stay, and the next question starts race 2.
  const s = newScene();
  for (let q = 1; q <= RACE.questions; q++) { s.ask({ a: 2, b: 2 }); s.resolve({ type: 'hit', tier: 0 }); }
  const snap = s.save();
  assert.deepEqual([snap.over, snap.wins, snap.race], [true, 1, 1]);
  const t = newScene(); assert.equal(t.load(snap), true);
  assert.deepEqual(t.stats(), [['Place', '1st'], ['Wins', 1]]);
  t.ask({ a: 2, b: 2 });
  assert.deepEqual([t.state().race, t.state().me, t.state().wins, t.state().asked], [2, 0, 1, 1]);
});
