// Lesson 8-2: Represent Equivalent Fractions (DECISIONS D46). A stand-alone page beside Lesson 8-1 in the Chapter 8 card.
// Its full learning checks (106 browser checks: answer keys, help never changes work, Done rules, storage isolation)
// ran on the audited build; these checks guard the published file itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'games/lesson-8-2.html'), 'utf8');
const L81 = fs.readFileSync(path.join(ROOT, 'games/lesson-8-1.html'), 'utf8');
const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];

test('Lesson 8-2 saves only under its own key and never touches Lesson 8-1 progress (D46)', () => {
  assert.match(SCRIPT, /var STORE_KEY = 'studyscoop-lesson-8-2-v1';/);
  // The 8-1 key appears only inside the comment that says it is never used.
  const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /studyscoop-lesson-8-1/);
  assert.match(L81, /var STORE_KEY = 'studyscoop-lesson-8-1-v1';/);
  // Every storage call goes through STORE_KEY (or the throwaway availability probe).
  for (const m of code.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(([^,)]+)/g)) assert.ok(['STORE_KEY', 'k'].includes(m[1].trim()), m[0]);
});

test('Lesson 8-2 keeps 8-1\'s same-tab links back into Study Scoop', () => {
  const links = [...PAGE.matchAll(/<a class="([^"]+)" href="([^"]+)"([^>]*)>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(links, [['skip', '#main', ''], ['btn btn-home', 'chapter-8.html#lessons', ''], ['btn btn-home', '../#math', ''], ['ss-home', '../index.html#week', '']]);
  assert.match(SCRIPT, /var RETURN_URL = '\.\.\/#math';/);
  assert.doesNotMatch(PAGE, /target=/);
  assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i, 'loads nothing from other sites');
});

test('Lesson 8-2 has the five stages and shares 8-1\'s controls', () => {
  assert.match(PAGE, /<title>Lesson 8-2: Represent Equivalent Fractions · Study Scoop<\/title>/);
  for (const s of ["{id:'vocab', name:'Vocabulary'", "{id:'learn', name:'Learn'", "{id:'work',  name:'Work Together'", "{id:'own',   name:'On Your Own'", "{id:'check', name:'Lesson 8-2 Check'"]) assert.ok(PAGE.includes(s), s);
  // The shared help panel (step hints + separate full solution that never changes the learner's work) is 8-1's own code.
  const part = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
  assert.equal(part(PAGE, 'function helpPanel(o)', 'function sol('), part(L81, 'function helpPanel(o)', 'function sol('));
  assert.equal(part(PAGE, '<style>', '.review-models{margin:8px 0}'), part(L81, '<style>', '.review-models{margin:8px 0}'));
  assert.doesNotThrow(() => new Function(SCRIPT));
});
