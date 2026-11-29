// Vocabulary opens on its menu (Learn My Words, Multiple Choice, True or False, Fill in the Blank, Practice My Misses).
// Learn My Words shows one study card at a time (DECISIONS D19); the teacher's definitions are used exactly.
import { html } from '../lib/html.js';
import { menuItems, activityInfo } from '../lib/activities.js';
import { menuPage, subBar, subjectStart, testsNote, testPrepPage, wordPicture, syllableLine, PRINTER } from './common.js';
import { activityView } from './activity.js';

export function vocabView(ctx) {
  if (ctx.run) return activityView(ctx);
  const own = activityInfo('vocab', ctx.page);
  if (own?.weekLab) return testPrepPage(ctx, 'vocab', own);
  if (ctx.page === 'words') return learnWords(ctx);
  const v = ctx.week.vocab;
  return menuPage(ctx, 'vocab', {
    title: 'Vocabulary', context: `${v.title} · ${v.words.length} words · Quiz: ${v.quiz}`,
    items: menuItems('vocab'), misses: ctx.misses?.vocab,
    start: subjectStart(ctx, 'vocab', {
      // D42: the one-word-at-a-time view is named Study Cards (its address stays #vocab?act=learn).
      study: [ctx.actLink('vocab', 'learn'), 'Study Cards', 'One word at a time: syllables, the teacher\'s words and a sentence.', 'book'],
      practice: [ctx.actLink('vocab', 'choice'), 'Practice', 'Multiple choice: pick the right meaning or word.', 'pencil'],
      actions: [[ctx.testLink('vocab'), 'Vocabulary Practice Test', 'list'], [ctx.actLink('vocab', 'words'), 'All Words and Print', 'print']],
    }),
    // The week's Vocabulary Lab is the Vocabulary Test Prep card at the top (D40), so there is no lab button here.
    after: html`<p class="hint menu-foot">${v.groupsNote}${v.groupsNote.includes('purple') && !v.words.some(w => w.group === 'purple') && !v.quizWords?.length ? ` Only the ${v.words.length} words here have been provided; the purple words are not on this list yet.` : ''}</p>
      `,
  });
}

/** D42: Learn My Words, like Spelling's: the week's words as cards, then picture study cards with syllables,
 *  the teacher's meaning (exactly as written) and a sentence. Print study cards prints 6 cards per sheet. */
function learnWords(ctx) {
  const v = ctx.week.vocab, cards = v.words, sheets = Math.ceil(cards.length / 6);
  return html`<div class="learn-words vocab-learn">
    ${subBar(ctx, {
      tone: 'vocab', title: 'Learn My Words', goal: `${v.title} · ${cards.length} words · Quiz: ${v.quiz}`,
      trail: [{ label: 'Vocabulary', href: ctx.link('vocab') }, { label: 'Learn My Words' }],
      back: [{ href: ctx.link('vocab'), label: '‹ Back to Vocabulary' }],
    })}
    <section aria-labelledby="h-vwords">
      <h2 id="h-vwords">This week's words</h2>
      <div class="cards rules">
        <section class="card rule" aria-labelledby="h-vwords">
          <p class="rule-help">Read each word, then find its card below to see the picture and what it means.</p>
          <ul class="words word-chips">${cards.map((w) => html`<li class="word-chip"><span class="word">${w.word}</span></li>`)}</ul>
        </section>
      </div>
    </section>
    <section class="study-print" aria-labelledby="h-vstudy">
      <div class="study-head">
        <h2 id="h-vstudy">Study cards</h2>
        <button type="button" class="btn btn-primary print-cards" data-act="print">${PRINTER}<span>Print study cards</span></button>
      </div>
      <p class="intro">Say each word, clap its syllables, read what it means, then read its sentence.</p>
      <p class="print-note">Prints ${sheets} sheet${sheets > 1 ? 's' : ''} of paper, 6 cards on each. Cut along the lines.</p>
      <p class="print-title">Vocabulary words · ${ctx.week.label || ''} · ${v.title}</p>
      <ul class="cards study-cards">
        ${cards.map((w) => html`
          <li class="card study-card">
            ${wordPicture(ctx, w.word, `Study card for the word "${w.word}"`)}
            <h3>${w.word}</h3>
            ${syllableLine(w.word)}
            <p class="def"><span class="def-label">Means:</span> ${w.def}</p>
            ${w.sentence ? html`<p class="sentence">${w.sentence}</p>` : ''}
          </li>`)}
      </ul>
    </section>
    <div class="stage-nav">
      <a class="btn" href="${ctx.link('vocab')}">‹ Back to Vocabulary</a>
      <a class="btn btn-primary" href="${ctx.actLink('vocab', 'learn')}">Next: Study Cards ›</a>
    </div></div>`;
}
