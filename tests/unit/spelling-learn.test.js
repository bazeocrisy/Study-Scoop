// D40: Learn My Words shows the words as cards, syllables on every study card, a Print study cards button that prints
// 6 cards per sheet, and the Spelling Test Prep card tied to the week's own spelling test page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spellingView } from '../../js/views/spelling.js';
import { syllablesOf } from '../../js/lib/syllables.js';
import { activityInfo, menuItems } from '../../js/lib/activities.js';
import { menuPage } from '../../js/views/common.js';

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

test('Spelling Test Prep is tied to the week: it opens that week\'s own page, and only weeks with one show it', () => {
  const card = activityInfo('spelling', 'testprep');
  assert.equal(card.label, 'Spelling Test Prep');
  assert.equal(card.weekLink, 'testPrep');
  assert.equal(week.testPrep, 'flashcards/2026-11-30/index.html', 'this week points to this week\'s spelling test page');
  assert.ok(fs.existsSync(week.testPrep), 'the page exists');
  const menu = menuPage({ ...ctx, page: null, isCurrent: true }, 'spelling', { title: 'Spelling', items: menuItems('spelling') }).s;
  assert.ok(menu.includes(`class="menu-card head-card" href="${week.testPrep}"`), 'card opens the week\'s page, same tab');
  assert.doesNotMatch(menu, /target="_blank"|https?:\/\//, 'no new tab, no outside site');
  const older = JSON.parse(fs.readFileSync('data/2026-11-16.json', 'utf8'));
  assert.equal(older.testPrep, undefined);
  const olderMenu = menuPage({ ...ctx, week: older, page: null, isCurrent: true }, 'spelling', { title: 'Spelling', items: menuItems('spelling') }).s;
  assert.doesNotMatch(olderMenu, /Spelling Test Prep/, 'a week without its own page shows no card');
  assert.ok(spellingView({ ...ctx, page: 'testprep' }).s.includes(`href="${week.testPrep}"`), 'its in-app address shows a button to the page');
});
