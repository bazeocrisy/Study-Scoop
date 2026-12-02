// Lesson 8-3: Represent Equivalent Fractions on a Number Line (DECISIONS D47). A stand-alone page beside Lessons 8-1 and 8-2 in the Chapter 8 card.
// Its full learning checks (190 browser checks by the author; 519 independent re-audit assertions) ran on the audited draft 2;
// these checks guard that the published file is exactly that draft and keeps its storage, links and behaviour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = fs.readFileSync(path.join(ROOT, 'games/lesson-8-3.html'));
const PAGE = RAW.toString('utf8');
const L82 = fs.readFileSync(path.join(ROOT, 'games/lesson-8-2.html'), 'utf8');
const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];

test('Lesson 8-3 is byte-for-byte (apart from the Chapter 8 link, D49) the independently re-audited draft 2 (D47)', () => {
  // D49: the only change since the audit is one added header link back to the Chapter 8 hub.
  const LINK = '<a class="btn btn-home" href="chapter-8.html#lessons">‹ Back to Chapter 8</a>';
  assert.equal(PAGE.split(LINK).length - 1, 1, 'the Chapter 8 link is added once');
  assert.equal(crypto.createHash('sha256').update(Buffer.from(PAGE.replace(LINK, ''), 'utf8')).digest('hex'), '247a777b308c74c7a9f7f00b95e74fb4b086b0856e5e45880223a0fca8aec9af');
});

test('Lesson 8-3 saves only under its own key and never touches other lessons (D47)', () => {
  assert.match(SCRIPT, /var STORE_KEY = 'studyscoop-lesson-8-3-v1';/);
  const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(PAGE, /studyscoop-lesson-8-[12]/);
  for (const m of code.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(([^,)]+)/g)) assert.ok(['STORE_KEY', 'k'].includes(m[1].trim()), m[0]);
  assert.match(code, /function clearSaved\(\)\{ if\(!storageOK\) return; try\{ window\.localStorage\.removeItem\(STORE_KEY\); \}catch\(e\)\{\} \}/, 'reset removes only its own key');
});

test('Lesson 8-3 keeps the same-tab links back into Study Scoop and loads nothing from other sites', () => {
  const links = [...PAGE.matchAll(/<a class="([^"]+)" href="([^"]+)"([^>]*)>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(links, [['skip', '#main', ''], ['btn btn-home', 'chapter-8.html#lessons', ''], ['btn btn-home', '../#math', ''], ['ss-home', '../index.html#week', '']]);
  assert.match(SCRIPT, /var RETURN_URL = '\.\.\/#math';/);
  assert.doesNotMatch(PAGE, /target=/);
  assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i);
});

test('Lesson 8-3 has the five stages, 11 practice tasks, 5 check questions, and shares 8-2\'s help panel', () => {
  assert.match(PAGE, /<title>Lesson 8-3: Represent Equivalent Fractions on a Number Line · Study Scoop<\/title>/);
  for (const s of ["{id:'vocab', name:'Vocabulary'", "{id:'learn', name:'Learn'", "{id:'work',  name:'Work Together'", "{id:'own',   name:'On Your Own'", "{id:'check', name:'Lesson 8-3 Check'"]) assert.ok(PAGE.includes(s), s);
  const part = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
  const own = part(SCRIPT, 'var OWN = [', 'var N_OWN'), chk = part(SCRIPT, 'var CHECK = [', 'var N_CHECK');
  assert.equal([...own.matchAll(/^  (?:namePts|eqTask|twoMark)\('p\d+'/gm)].length, 11);
  assert.equal([...chk.matchAll(/^  (?:namePts|eqTask|twoMark|constructTask)\('c\d'/gm)].length, 5);
  assert.equal(part(PAGE, 'function helpPanel(o)', 'function sol('), part(L82, 'function helpPanel(o)', 'function sol('));
  assert.doesNotThrow(() => new Function(SCRIPT));
});
