// D40: Learn My Words shows the words as cards, syllables on every study card, a Print study cards button that prints
// 6 cards per sheet, and the Spelling Test Prep card that opens the owner's Claude chat in a new tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spellingView } from '../../js/views/spelling.js';
import { syllablesOf } from '../../js/lib/syllables.js';
import { activityInfo } from '../../js/lib/activities.js';
import { subjectMenu } from '../../js/views/common.js';

const week = JSON.parse(fs.readFileSync('data/2026-11-30.json', 'utf8'));
const ctx = { week, page: 'learn', link: (s) => `#${s}`, actLink: (s, a) => `#${s}?act=${a}`, misses: {}, index: { current: week.id } };

test('Learn My Words: word cards, syllables on every study card, and a Print study cards button', () => {
  const out = spellingView(ctx).s;
  assert.equal((out.match(/class="word-chip"/g) || []).length, week.spelling.words.length);
  assert.equal((out.match(/class="card study-card"/g) || []).length, week.spelling.words.length);
  for (const w of week.spelling.words) {
    const parts = syllablesOf(w.word);
    assert.ok(parts, `${w.word} has syllables`);
    assert.ok(out.includes(`syllables: ${parts.join(', ')}`), `${w.word} shows ${parts.join('·')}`);
  }
  assert.match(out, /data-act="print"[^>]*>.*Print study cards/s);
  assert.match(out, /Prints 2 sheets of paper, 6 cards on each/);
});

test('print layout: only the study cards print, two columns, a page break after every sixth card', () => {
  const css = fs.readFileSync('css/style.css', 'utf8');
  assert.match(css, /\.learn-words > :not\(\.study-print\)[^{]*\{ display: none !important; \}/);
  assert.match(css, /\.learn-words \.study-cards \{ display: grid !important; grid-template-columns: 1fr 1fr;/);
  assert.match(css, /\.learn-words \.study-card:nth-child\(6n\):not\(:last-child\) \{ break-after: page; \}/);
});

test('Spelling Test Prep card opens the Claude chat in a new tab', () => {
  const card = activityInfo('spelling', 'testprep');
  assert.equal(card.label, 'Spelling Test Prep');
  assert.match(card.href, /^https:\/\/claude\.ai\/chat\/[0-9a-f-]{36}$/);
  const menu = subjectMenu(ctx, 'spelling', [card]).s;
  assert.ok(menu.includes(`href="${card.href}" target="_blank" rel="noopener noreferrer"`));
  const page = spellingView({ ...ctx, page: 'testprep' }).s;
  assert.ok(page.includes(`href="${card.href}" target="_blank"`), 'its in-app address shows a button that opens it');
});
