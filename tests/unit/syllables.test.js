// Syllable integrity (redesign handoff): every word studied on a spelling, vocabulary or Math vocabulary screen has a
// reviewed syllable array that spells the word exactly; counts come from the arrays; -ed endings that are not said
// as a separate syllable stay one syllable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SYLLABLES, syllablesOf, phraseSyllables, syllableText, syllableCount } from '../../js/lib/syllables.js';
import { PROPERTIES } from '../../js/lib/mathlearn.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../../${p}`, import.meta.url)));
const index = read('data/weeks.json');
const weeks = index.weeks.map((w) => read(`data/${w.id}.json`));
const area = read('data/practice/area.json');

test('every array in the dictionary joins back to its word, with no empty piece', () => {
  for (const [word, parts] of Object.entries(SYLLABLES)) {
    assert.equal(parts.join(''), word, word);
    assert(parts.every((p) => p.length > 0 && /^[a-z]+$/.test(p)), word);
  }
});

test('every spelling and ELA vocabulary word of every published week has reviewed syllables', () => {
  assert.equal(weeks.length, 8);
  for (const w of weeks) {
    for (const x of [...w.spelling.words, ...w.vocab.words]) {
      const parts = syllablesOf(x.word);
      assert(parts, `${w.id}: ${x.word} has no syllables`);
      assert.equal(parts.join(''), x.word, `${w.id}: ${x.word} keeps its own letters and case`);
    }
  }
});

test('every Math vocabulary study word and phrase is split word by word', () => {
  const phrases = new Set([
    ...PROPERTIES.map((p) => p.name),
    ...area.vocab.words.map((w) => w.word),
    ...weeks.flatMap((w) => (w.math?.words || []).map((m) => m.word)),
  ]);
  for (const p of phrases) {
    const parts = phraseSyllables(p);
    assert(parts, `${p} has no syllables`);
    assert.equal(parts.map((x) => x.join('')).join(' '), p.trim().split(/\s+/).join(' '));
  }
  assert.deepEqual(phraseSyllables('Square Unit'), [['Square'], ['U', 'nit']]);
  assert.equal(syllableCount('Commutative Property'), 7);
});

test('reviewed examples from the handoff', () => {
  assert.deepEqual(syllablesOf('rushed'), ['rushed']);
  assert.deepEqual(syllablesOf('heating'), ['heat', 'ing']);
  assert.deepEqual(syllablesOf('opened'), ['o', 'pened']);
  assert.deepEqual(syllablesOf('conductor'), ['con', 'duc', 'tor']);
  assert.deepEqual(syllablesOf('Peculiar'), ['Pe', 'cu', 'liar']);
  assert.equal(syllableText('conductor'), 'con · duc · tor');
  assert.equal(syllableCount('conductor'), 3);
});

test('-ed is its own syllable only after t or d', () => {
  for (const [word, parts] of Object.entries(SYLLABLES)) {
    if (!word.endsWith('ed')) continue;
    const stem = word.slice(0, -2);
    const own = /[td]$/.test(stem) && !/[aeiou]$/.test(stem);
    const last = parts[parts.length - 1];
    if (own) assert.equal(last, 'ed', `${word} says -ed as its own syllable`);
    else assert.notEqual(last, 'ed', `${word} must not show -ed as a separate syllable`);
  }
});

test('the Nov 30 splits match the stand-alone flash cards', () => {
  const page = fs.readFileSync(new URL('../../flashcards/2026-11-30/index.html', import.meta.url), 'utf8');
  const cards = JSON.parse(page.match(/const WORDS = (\[.*?\]);\n/s)[1]);
  assert.equal(cards.length, 12);
  for (const c of cards) assert.deepEqual(syllablesOf(c.word), c.syllables, c.word);
});

test('unknown words get no guessed syllables', () => {
  assert.equal(syllablesOf('zebra'), null);
  assert.equal(phraseSyllables('Square Zebra'), null);
  assert.equal(syllableText('zebra'), '');
});
