// Spelling opens on its menu (Learn My Words, Flashcards, Missing Letters, Listen & Spell, Practice My Misses).
// Learn My Words is the week's pattern, the words grouped by rule, and the picture study cards (DECISIONS D19).
import { html } from '../lib/html.js';
import { menuItems, activityInfo } from '../lib/activities.js';
import { syllablesOf } from '../lib/syllables.js';
import { menuPage, subBar, testsNote, wordPicture, weekLabHref } from './common.js';
import { activityView } from './activity.js';

const PRINTER = html`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>`;

export function spellingView(ctx) {
  if (ctx.run) return activityView(ctx);
  if (ctx.page === 'learn') return learnWords(ctx);
  const own = activityInfo('spelling', ctx.page);
  if (own?.weekLab) return linkPage(ctx, own);
  const sp = ctx.week.spelling;
  return menuPage(ctx, 'spelling', {
    title: 'Spelling', context: `This week's pattern: ${sp.pattern} words (${sp.words.length} words)`,
    items: menuItems('spelling'), misses: ctx.misses?.spelling,
    // The week's Spelling Lab is the Spelling Test Prep card at the top (D40), so there is no second lab button here.
    after: html`${testsNote(ctx, 'The weekly Spelling Test')}`,
  });
}

/** Spelling Test Prep (D40): its in-app address shows one button to the week's Spelling Lab. */
function linkPage(ctx, card) {
  const href = weekLabHref(ctx.week, card.weekLab);
  return html`
    ${subBar(ctx, { tone: 'spelling', title: card.label, goal: card.about,
      trail: [{ label: 'Spelling', href: ctx.link('spelling') }, { label: card.label }], back: [{ href: ctx.link('spelling'), label: '‹ Back to Spelling' }] })}
    ${href ? html`<p class="menu-foot"><a class="btn btn-primary" href="${href}">Open ${card.label} ›</a></p>`
      : html`<p class="menu-foot">This week does not have a Spelling Lab. Use Flashcards and Listen &amp; Spell to practice.</p>`}`;
}

/** "re · port": the reviewed spoken syllables (js/lib/syllables.js), or nothing if a word has none yet. */
const syllableLine = (word) => {
  const parts = syllablesOf(word);
  return parts && parts.length ? html`<p class="syllables" aria-label="${parts.length} syllable${parts.length > 1 ? 's' : ''}: ${parts.join(', ')}">${parts.map((p, i) => html`${i ? html`<span class="dot" aria-hidden="true">·</span>` : ''}<span class="syl">${p}</span>`)}</p>` : '';
};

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
