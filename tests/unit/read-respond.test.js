// Read & Respond (games/read-respond.html): sentence checker, reading scorer, and the privacy rules from CLAUDE.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'games/read-respond.html'), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];
const mod = { exports: {} };
new Function('module', 'document', js)(mod, undefined);
const { checkAnswer, scoreReading, normPassage, encodeCfg, decodeCfg } = mod.exports;
const Q = 'What happened at the end of the story?';

test('privacy and copyright rules: no storage, no outside requests, no bundled story text', () => {
  assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(html), 'no persistent student data');
  assert.ok(!/https?:\/\//.test(html), 'no outside requests or links');
  assert.ok(!/data:image/.test(html), 'no embedded pictures');
  assert.ok(!/<img [^>]*src=/.test(html), 'the stage picture is attached only by script, from the one allowed file');
  assert.ok(!/Turtle|Pebble Pond/i.test(html), 'no classroom story text');
});

test('a complete sentence that restates the question passes', () => {
  const r = checkAnswer('At the end of the story, the pig won the race.', Q, {});
  assert.equal(r.pass, true);
});

test('each kind of mistake is reported and blocks', () => {
  const bad = (a, re) => { const r = checkAnswer(a, Q, {}); assert.equal(r.pass, false, a); assert.ok(r.out.some((o) => o.level === 'bad' && re.test(o.msg)), a); };
  bad('at the end of the story, the pig won the race.', /capital letter/);
  bad('At the end of the story, the pig won the race', /End your sentence/);
  bad('At the end of the story, i won the race.', /“I”/);
  bad('At the end of the story, the the pig won.', /twice/);
  bad('The pig won the race today.', /Restate the question/);
  bad('Pig won.', /too short/);
  bad('', /Write your answer/);
});

test('reading scorer: words right, errors, and early stop', () => {
  const P = 'the cat sat on the mat'.split(' ');
  assert.deepEqual([scoreReading(P, P).wrr, scoreReading(P, P).errors], [6, 0]);
  const miss = scoreReading(P, 'the cat on the mat'.split(' '));
  assert.deepEqual([miss.wrr, miss.errors], [5, 1]);
  const early = scoreReading(P, 'the cat sat'.split(' '));
  assert.equal(early.unread, 3);
});

test('paragraph breaks are kept and the share link round-trips', () => {
  assert.equal(normPassage('One  two.\n\n\nThree.\nFour.'), 'One two.\n\nThree. Four.');
  const c = { title: 'T', passage: 'A “b”.\n\nC.', questions: [{ q: 'Why?', keys: 'x' }] };
  assert.deepEqual(decodeCfg(encodeCfg(c)), c);
});
