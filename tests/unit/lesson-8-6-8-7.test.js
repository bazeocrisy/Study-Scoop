// Lessons 8-6 (Compare Fractions with the Same Numerator) and 8-7 (Compare Fractions), DECISIONS D49 (proposed).
// Their full learning checks (8-6: 100, 8-7: 79 real-Chromium checks, plus layout checks at 360/768/1280 px) ship in the
// draft packages; these checks guard that the published files are exactly those drafts and keep their storage and links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LESSONS = {
  '8-6': { sha: 'c929365868105fe29c2e453afaa11493b91f980964d04caa31e613368500680d', title: 'Lesson 8-6: Compare Fractions with the Same Numerator', practice: 10 },
  '8-7': { sha: '62b184aab41d4f2fcb1a393e7be684df16bd1bdf70c813bff7720c6e50a71f64', title: 'Lesson 8-7: Compare Fractions', practice: 9 },
};

for (const [n, L] of Object.entries(LESSONS)) {
  const RAW = fs.readFileSync(path.join(ROOT, `games/lesson-${n}.html`));
  const PAGE = RAW.toString('utf8');
  const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];
  const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');

  test(`Lesson ${n} is byte-for-byte draft 2 (D49)`, () => {
    assert.equal(crypto.createHash('sha256').update(RAW).digest('hex'), L.sha);
  });

  test(`Lesson ${n} saves only under its own key and reset clears only that key`, () => {
    assert.ok(SCRIPT.includes(`"key": "studyscoop-lesson-${n}-v1"`));
    assert.match(SCRIPT, /var STORE_KEY = LESSON\.key;/);
    for (const k of ['1', '2', '3', '4', '5', '6', '7'].filter((x) => `8-${x}` !== n)) assert.ok(!PAGE.includes(`studyscoop-lesson-8-${k}`), `never names the 8-${k} key`);
    for (const m of code.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(([^,)]+)/g)) assert.ok(['STORE_KEY', 'k'].includes(m[1].trim()), m[0]);
    assert.doesNotMatch(code, /sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon/);
  });

  test(`Lesson ${n} links back to Chapter 8 and Study Scoop Home, same tab, and loads nothing from other sites`, () => {
    const links = [...PAGE.matchAll(/<a class="([^"]+)" href="([^"]+)"([^>]*)>/g)].map((m) => [m[1], m[2], m[3]]);
    assert.deepEqual(links, [['skip', '#main', ''], ['btn btn-home', 'chapter-8.html#lessons', ''], ['ss-home', '../index.html#week', '']]);
    assert.match(SCRIPT, /var RETURN_URL = 'chapter-8\.html#lessons';/);
    assert.doesNotMatch(PAGE, /target=/);
    assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i);
    assert.doesNotMatch(PAGE, /<link[^>]+stylesheet|<script[^>]+src=/i);
  });

  test(`Lesson ${n} has the five stages, ${L.practice} practice tasks and 5 check questions; no cross multiplication is taught`, () => {
    assert.ok(PAGE.includes(`<title>${L.title} · Study Scoop</title>`));
    for (const s of ["name:'Vocabulary'", "name:'Learn'", "name:'Work Together'", "name:'On Your Own'"]) assert.ok(PAGE.includes(s), s);
    const own = SCRIPT.slice(SCRIPT.indexOf('var OWN = ['), SCRIPT.indexOf('var CHECK = ['));
    const check = SCRIPT.slice(SCRIPT.indexOf('var CHECK = ['), SCRIPT.indexOf('\n];', SCRIPT.indexOf('var CHECK = [')));
    assert.equal((own.match(/^\s{2}(?:cmpTask|selectTask|pickTask|atLeastTask|orderTask|fieldsTask|bridgeTask)\('p\d+'/gm) || []).length, L.practice);
    assert.equal((check.match(/^\s{2}(?:cmpTask|selectTask|pickTask|atLeastTask|orderTask)\('c\d'/gm) || []).length, 5);
    assert.doesNotMatch(code.replace(/\/\/[^\n]*/g, ''), /cross[- ]?multipl/i);
  });
}
