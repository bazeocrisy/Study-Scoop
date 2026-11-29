// D40: Learn My Words shows the words as cards, syllables on every study card, a Print study cards button that prints
// 6 cards per sheet, and the Spelling Test Prep card that opens the week's own Spelling Lab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spellingView } from '../../js/views/spelling.js';
import { vocabView } from '../../js/views/vocab.js';
import { syllablesOf } from '../../js/lib/syllables.js';
import { activityInfo, menuItems } from '../../js/lib/activities.js';
import { menuPage } from '../../js/views/common.js';

const week = JSON.parse(fs.readFileSync('data/2026-11-30.json', 'utf8'));
const ctx = { week, page: 'learn', link: (s) => `#${s}`, actLink: (s, a) => `#${s}?act=${a}`, testLink: (k) => `#tests?test=${k}`, misses: {}, index: { current: week.id } };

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

test('Spelling Test Prep opens the week\'s own Spelling Lab; the bottom lab button is gone; weeks without a lab show no card', () => {
  const card = activityInfo('spelling', 'testprep');
  assert.equal(card.label, 'Spelling Test Prep');
  const lab = 'labs/2026-11-30-spelling.html';
  assert.equal(week.labs.spelling, lab);
  const menu = menuPage({ ...ctx, page: null, isCurrent: true }, 'spelling', { title: 'Spelling', items: menuItems('spelling') }).s;
  assert.ok(menu.includes(`class="menu-card head-card" href="${lab}"`), 'card opens this week\'s lab, same tab');
  assert.doesNotMatch(spellingView({ ...ctx, page: null, isCurrent: true }).s, /Open Illustrated Spelling Lab/, 'no second lab button');
  const nov16 = JSON.parse(fs.readFileSync('data/2026-11-16.json', 'utf8'));
  const m16 = menuPage({ ...ctx, week: nov16, page: null, isCurrent: true }, 'spelling', { title: 'Spelling', items: menuItems('spelling') }).s;
  assert.ok(m16.includes('href="labs/2026-11-16-spelling.html"'), 'Nov 16–20 opens its own Review List lab');
  const nov02 = JSON.parse(fs.readFileSync('data/2026-11-02.json', 'utf8'));
  assert.doesNotMatch(menuPage({ ...ctx, week: nov02, page: null, isCurrent: true }, 'spelling', { title: 'Spelling', items: menuItems('spelling') }).s, /Spelling Test Prep/, 'a week without a lab shows no card');
  assert.ok(spellingView({ ...ctx, page: 'testprep' }).s.includes(`href="${lab}"`), 'its in-app address shows a button to the lab');
});

test('Vocabulary Test Prep opens the week\'s own Vocabulary Lab; no second lab button; the lab carries the owner\'s six pictures', () => {
  const menu = vocabView({ ...ctx, page: null, isCurrent: true }).s;
  assert.ok(menu.includes('class="menu-card head-card" href="labs/2026-11-30-vocab.html"'), 'card opens this week\'s Vocabulary Lab');
  assert.doesNotMatch(menu, /Open Illustrated Vocabulary Lab/, 'no second lab button');
  assert.ok(vocabView({ ...ctx, page: 'testprep' }).s.includes('href="labs/2026-11-30-vocab.html"'));
  const lab = fs.readFileSync('labs/2026-11-30-vocab.html', 'utf8');
  for (const w of week.vocab.words) {
    const data = 'data:image/webp;base64,' + fs.readFileSync(`images/words/${w.word}-2026-11-30.webp`).toString('base64');
    assert.ok(lab.includes(data), `${w.word}: the lab shows the current picture`);
  }
});

test('Vocabulary Learn My Words (D42): word cards, picture study cards with syllables and the teacher\'s exact meaning, Print; the one-at-a-time view is Study Cards', () => {
  const out = vocabView({ ...ctx, page: 'words' }).s;
  assert.equal((out.match(/class="word-chip"/g) || []).length, week.vocab.words.length);
  assert.equal((out.match(/class="card study-card"/g) || []).length, week.vocab.words.length);
  for (const w of week.vocab.words) {
    assert.ok(out.includes(`syllables: ${syllablesOf(w.word).join(', ')}`), `${w.word} syllables`);
    assert.ok(out.includes(`<span class="def-label">Means:</span> ${w.def.replace(/'/g, '&#39;')}</p>`), `${w.word}: the teacher's meaning, word for word`);
  }
  assert.match(out, /data-act="print"[^>]*>.*Print study cards/s);
  assert.match(out, /Prints 1 sheet of paper, 6 cards on each/);
  assert.ok(out.includes('href="#vocab?act=learn">Next: Study Cards'));
  assert.equal(activityInfo('vocab', 'words').label, 'Learn My Words');
  assert.equal(activityInfo('vocab', 'learn').label, 'Study Cards');
});

test('Vocabulary Learn My Words uses the selected week\'s own words only (D42): Nov 16–20 shows its 12, never Nov 30\'s', () => {
  const nov16 = JSON.parse(fs.readFileSync('data/2026-11-16.json', 'utf8'));
  const out = vocabView({ ...ctx, week: nov16, page: 'words' }).s;
  assert.equal((out.match(/class="card study-card"/g) || []).length, nov16.vocab.words.length);
  assert.equal(nov16.vocab.words.length, 12);
  for (const w of nov16.vocab.words) assert.ok(out.includes(`<h3>${w.word}</h3>`), w.word);
  for (const w of week.vocab.words) assert.ok(!out.includes(`<h3>${w.word}</h3>`), `${w.word} (Nov 30) is not mixed in`);
  assert.match(out, /Prints 2 sheets of paper, 6 cards on each/);
});
