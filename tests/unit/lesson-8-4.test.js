// Lesson 8-4: Understand Fractions of Different Wholes (DECISIONS D48). A stand-alone page after Lesson 8-3 in the Chapter 8 card.
// Its full learning checks (155 real-Chromium checks by the author; 110 independent audit assertions) ran on the audited draft 2;
// these checks guard that the published file is exactly that draft and keeps its storage, links and behaviour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = fs.readFileSync(path.join(ROOT, 'games/lesson-8-4.html'));
const PAGE = RAW.toString('utf8');
const L83 = fs.readFileSync(path.join(ROOT, 'games/lesson-8-3.html'), 'utf8');
const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];

test('Lesson 8-4 is byte-for-byte (apart from the Chapter 8 link, D49) the independently audited draft 2 (D48)', () => {
  // D49: the only change since the audit is one added header link back to the Chapter 8 hub.
  const LINK = '<a class="btn btn-home" href="chapter-8.html#lessons">‹ Back to Chapter 8</a>';
  assert.equal(PAGE.split(LINK).length - 1, 1, 'the Chapter 8 link is added once');
  assert.equal(crypto.createHash('sha256').update(Buffer.from(PAGE.replace(LINK, ''), 'utf8')).digest('hex'), '31075097249013aa006ecd0df50406a3414c7954119e26ab4c5000c177fa7731');
});

test('Lesson 8-4 saves only under its own key and never touches other lessons (D48)', () => {
  assert.match(SCRIPT, /var STORE_KEY = 'studyscoop-lesson-8-4-v1';/);
  const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(PAGE, /studyscoop-lesson-8-[1235]/);
  for (const m of code.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(([^,)]+)/g)) assert.ok(['STORE_KEY', 'k'].includes(m[1].trim()), m[0]);
  assert.match(code, /function clearSaved\(\)\{ if\(!storageOK\) return; try\{ window\.localStorage\.removeItem\(STORE_KEY\); \}catch\(e\)\{\} \}/, 'reset removes only its own key');
});

test('Lesson 8-4 keeps the same-tab links back into Study Scoop and loads nothing from other sites', () => {
  const links = [...PAGE.matchAll(/<a class="([^"]+)" href="([^"]+)"([^>]*)>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(links, [['skip', '#main', ''], ['btn btn-home', 'chapter-8.html#lessons', ''], ['btn btn-home', '../#math', ''], ['ss-home', '../index.html#week', '']]);
  assert.match(SCRIPT, /var RETURN_URL = '\.\.\/#math';/);
  assert.doesNotMatch(PAGE, /target=/);
  assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i);
});

test('Lesson 8-4 has the five stages, 12 practice tasks, 5 check questions, and shares 8-3\'s help panel', () => {
  assert.match(PAGE, /<title>Lesson 8-4: Understand Fractions of Different Wholes · Study Scoop<\/title>/);
  for (const s of ["{id:'vocab', name:'Vocabulary'", "{id:'learn', name:'Learn'", "{id:'work',  name:'Work Together'", "{id:'own',   name:'On Your Own'", "{id:'check', name:'Lesson 8-4 Check'"]) assert.ok(PAGE.includes(s), s);
  const part = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
  const own = part(SCRIPT, 'var OWN = [', 'var N_OWN'), chk = part(SCRIPT, 'var CHECK = [', 'var N_CHECK');
  assert.equal([...own.matchAll(/^  (?:samePair|storyTask|buildTask|scaleTask|selectTask)\('p\d+'/gm)].length, 12);
  assert.equal([...chk.matchAll(/^  (?:samePair|storyTask|buildTask|scaleTask|selectTask)\('c\d'/gm)].length, 5);
  assert.equal(part(PAGE, 'function helpPanel(o)', 'function sol('), part(L83, 'function helpPanel(o)', 'function sol('));
  assert.doesNotThrow(() => new Function(SCRIPT));
});
