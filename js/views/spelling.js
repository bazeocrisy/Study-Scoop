// Spelling opens on its menu (Learn My Words, Flashcards, Missing Letters, Listen & Spell, Practice My Misses).
// Learn My Words is the week's pattern, the words grouped by rule, and the picture study cards (DECISIONS D19).
import { html } from '../lib/html.js';
import { menuItems, activityInfo } from '../lib/activities.js';
import { menuPage, subBar, subjectStart, syllableLine, testsNote, wordPicture, testPrepPage, PRINTER } from './common.js';
import { activityView } from './activity.js';


export function spellingView(ctx) {
  if (ctx.run) return activityView(ctx);
  if (ctx.page === 'learn') return learnWords(ctx);
  const own = activityInfo('spelling', ctx.page);
  if (own?.weekLab) return testPrepPage(ctx, 'spelling', own);
  const sp = ctx.week.spelling;
  return menuPage(ctx, 'spelling', {
    title: 'Spelling', context: `This week's pattern: ${sp.pattern} words (${sp.words.length} words)`,
    items: menuItems('spelling'), misses: ctx.misses?.spelling,
    start: subjectStart(ctx, 'spelling', {
      study: [ctx.actLink('spelling', 'cards'), 'Study Words', 'One word at a time: picture, syllables and a sentence.', 'book'],
      practice: [ctx.actLink('spelling', 'listen'), 'Practice', 'Hear a word and type its spelling.', 'pencil'],
      actions: [[ctx.testLink('spelling'), 'Spelling Practice Test', 'list'], [ctx.actLink('spelling', 'learn'), 'All Words and Print', 'print'],
        ctx.week.flashcards ? [ctx.week.flashcards, 'Spelling Flash Cards', 'cards'] : null],
    }),
    // The week's Spelling Lab is the Spelling Test Prep card at the top (D40), so there is no lab button here.
  });
}

function learnWords(ctx) {
  const sp = ctx.week.spelling;
  const groups = Object.keys(sp.rules).map((id) => ({
    id, label: sp.rules[id], help: sp.ruleHelp[id], words: sp.words.filter((w) => w.rule === id),
  })).filter((g) => g.words.length);
  // Study cards: the owner-approved picture cards (each shows the written word, so they are for studying only,
  // never for a spelling test; DECISIONS D13).
  const cards = sp.words;
  return html`<div class="learn-words">
    ${subBar(ctx, {
      tone: 'spelling', title: 'Learn My Words', goal: `This week's pattern: ${sp.pattern} (${sp.words.length} words)`,
      trail: [{ label: 'Spelling', href: ctx.link('spelling') }, { label: 'Learn My Words' }],
      back: [{ href: ctx.link('spelling'), label: '‹ Back to Spelling' }],
    })}
    <section aria-labelledby="h-rules">
      <h2 id="h-rules">The spelling rules</h2>
      <div class="cards rules">
        ${groups.map((g) => html`
          <section class="card rule" aria-labelledby="rule-${g.id}">
            <h3 id="rule-${g.id}">${g.label}</h3>
            ${g.help ? html`<p class="rule-help">${g.help}</p>` : ''}
            <ul class="words word-chips">
              ${g.words.map((w) => html`<li class="word-chip"><span class="word">${w.word}</span>${w.whole ? '' : html`<span class="base">from ${w.base}</span>`}</li>`)}
            </ul>
          </section>`)}
      </div>
    </section>

    ${cards.length ? html`
      <section class="study-print" aria-labelledby="h-study">
        <div class="study-head">
          <h2 id="h-study">Study cards</h2>
          <button type="button" class="btn btn-primary print-cards" data-act="print">${PRINTER}<span>Print study cards</span></button>
        </div>
        <p class="intro">Say each word, clap its syllables, and read its sentence. Use the picture when one is available.</p>
        <p class="print-note">Prints ${Math.ceil(cards.length / 6)} sheet${Math.ceil(cards.length / 6) > 1 ? 's' : ''} of paper, 6 cards on each. Cut along the lines.</p>
        <p class="print-title">Spelling words · ${ctx.week.label || ''} · ${sp.pattern}</p>
        <ul class="cards study-cards">
          ${cards.map((w) => html`
            <li class="card study-card">
              ${wordPicture(ctx, w.word, `Study card for the word "${w.word}"`)}
              <h3>${w.word}</h3>
              ${syllableLine(w.word)}
              ${w.sentence ? html`<p class="sentence">${w.sentence}</p>` : ''}
            </li>`)}
        </ul>
      </section>` : ''}

    <div class="stage-nav">
      <a class="btn" href="${ctx.link('spelling')}">‹ Back to Spelling</a>
      <a class="btn btn-primary" href="${ctx.actLink('spelling', 'flash')}">Next: Flashcards ›</a>
    </div></div>`;
}
