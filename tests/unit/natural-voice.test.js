// D55: every published page reads aloud with the most natural voice on the device (js/natural-voice.js, linked by the build).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSite, OWN_VOICE, withNaturalVoice } from '../../scripts/build-site.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CODE = fs.readFileSync(path.join(ROOT, 'js/natural-voice.js'), 'utf8');
const V = (name, lang = 'en-US', localService = true) => ({ name, lang, localService });

/** Run the script against a fake browser; returns what the page asked to say and with which voice. */
function run(voices, pageVoice = null, lang = 'en-US') {
  const spoken = [];
  const synth = { getVoices: () => voices, speak(u) { spoken.push(u); }, cancel() {} };
  class Utterance { constructor(text) { this.text = text; this.voice = null; this.lang = ''; } }
  const window = { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance };
  vm.runInNewContext(CODE, { window });
  const u = new Utterance('Hello'); u.voice = pageVoice; u.lang = lang;
  synth.speak(u);
  return { u, spoken, synth };
}

test('picks a Natural voice on Edge, Google US English on Chrome and an Enhanced voice on a Mac', () => {
  assert.equal(run([V('Microsoft David - English (United States)'), V('Microsoft Zira - English (United States)'), V('Microsoft Jenny Online (Natural) - English (United States)', 'en-US', false)]).u.voice.name, 'Microsoft Jenny Online (Natural) - English (United States)');
  assert.equal(run([V('Microsoft Zira - English (United States)'), V('Google UK English Male', 'en-GB', false), V('Google US English', 'en-US', false)]).u.voice.name, 'Google US English');
  assert.equal(run([V('Fred'), V('Albert'), V('Samantha (Enhanced)')]).u.voice.name, 'Samantha (Enhanced)');
});

test('replaces a robotic voice the page chose, keeps a page voice that is already as good, and leaves other languages alone', () => {
  const zira = V('Microsoft Zira - English (United States)');
  assert.equal(run([zira, V('Google US English', 'en-US', false)], zira).u.voice.name, 'Google US English');
  const g = V('Google US English', 'en-US', false);
  assert.equal(run([g, V('Google UK English Female', 'en-GB', false)], g).u.voice, g);
  assert.equal(run([V('Google US English', 'en-US', false)], null, 'es-ES').u.voice, null);
  assert.equal(run([]).u.voice, null, 'no voices: the browser default');
  assert.equal(run([V('Google Deutsch', 'de-DE', false)]).u.voice, null, 'no English voice: the browser default');
});

test('if an online voice fails it says the line again with the page voice; an interruption is not retried', () => {
  const zira = V('Microsoft Zira - English (United States)');
  const { u, spoken } = run([zira, V('Google US English', 'en-US', false)], zira);
  u.onerror({ error: 'network' });
  assert.equal(spoken.length, 2); assert.equal(spoken[1].text, 'Hello'); assert.equal(spoken[1].voice, zira);
  const second = run([zira, V('Google US English', 'en-US', false)], zira);
  second.u.onerror({ error: 'interrupted' });
  assert.equal(second.spoken.length, 1);
});

test('the script does nothing without speech, and wraps speak only once', () => {
  assert.doesNotThrow(() => vm.runInNewContext(CODE, { window: {} }));
  const synth = { getVoices: () => [], speak() {} };
  const window = { speechSynthesis: synth, SpeechSynthesisUtterance: class {} };
  vm.runInNewContext(CODE, { window }); const once = synth.speak;
  vm.runInNewContext(CODE, { window }); assert.equal(synth.speak, once);
});

test('the build links the voice into every published page except the two with their own voice design', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-voice-'));
  const { copied } = buildSite(out);
  const pages = copied.filter((f) => f.endsWith('.html'));
  assert.ok(pages.length > 20);
  for (const rel of pages) {
    const html = fs.readFileSync(path.join(out, rel), 'utf8');
    const tag = `<script src="${'../'.repeat(rel.split('/').length - 1)}js/natural-voice.js"></script>`;
    if (OWN_VOICE.includes(rel)) assert.ok(!html.includes('natural-voice.js'), rel);
    else assert.ok(/<head[^>]*>\n<script src="[./]*js\/natural-voice\.js"><\/script>/.test(html) && html.includes(tag), rel);
  }
  // Everything else in the page is the source, byte for byte.
  const src = fs.readFileSync(path.join(ROOT, 'games/lesson-8-3.html'), 'utf8');
  assert.equal(fs.readFileSync(path.join(out, 'games/lesson-8-3.html'), 'utf8'), withNaturalVoice(src, 'games/lesson-8-3.html'));
  assert.equal(withNaturalVoice(src, 'games/lesson-8-3.html').replace('<script src="../js/natural-voice.js"></script>\n', ''), src);
  fs.rmSync(out, { recursive: true, force: true });
});
