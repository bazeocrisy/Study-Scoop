// All Weeks (redesign 2026-11-28): every listed week with its own resources, then a complete directory of
// everything on Study Scoop (chapters, Skill Builders, games, stories, tests). Nothing is locked.
import { html } from '../lib/html.js';
import { menuItems } from '../lib/activities.js';
import { crumbs } from './common.js';

const status = (id, current) => (id === current ? 'This week' : id > current ? 'Coming up' : 'Earlier week');

export function weeksView(ctx) {
  const { index } = ctx;
  const weeks = ctx.allWeeks || index.weeks.map((entry) => ({ entry, week: null }));
  const lib = ctx.library || {};
  const chapters = ctx.lessons?.chapters || [];
  const stories = lib.reading?.stories || [];
  return html`
    <div class="page-head section-head">
      ${crumbs(ctx, [{ label: 'All Weeks' }])}
      <h1 tabindex="-1">All Weeks</h1>
      <p class="intro">Every week and every activity. Pick any one: nothing is locked.</p>
    </div>

    <section aria-labelledby="h-weeks">
      <h2 id="h-weeks">Weeks</h2>
      <ul class="week-list">
        ${weeks.map(({ entry, week }) => {
          const link = (section) => ctx.link(section, entry.id);
          const sp = week?.spelling, v = week?.vocab;
          return html`
          <li class="card week-row${entry.id === index.current ? ' is-current' : ''}">
            <div class="wr-head">
              <h3><a href="${link('week')}">${entry.label}</a></h3>
              <span class="badge">${status(entry.id, index.current)}</span>
            </div>
            ${week ? html`<p class="wr-facts">
              <span>Spelling: <strong>${sp.pattern}</strong> (${sp.words.length} words)</span>
              <span>Vocabulary: ${v.words.length} words</span>
              ${week.mathChapter ? html`<span>Math: Chapter ${week.mathChapter}</span>` : ''}</p>`
              : html`<p class="wr-facts">This week’s details could not be loaded. Its pages still open below.</p>`}
            <ul class="chip-links" aria-label="${entry.label}">
              <li><a href="${link('spelling')}">Spelling</a></li>
              <li><a href="${link('vocab')}">Vocabulary</a></li>
              <li><a href="${link('homework')}">Homework</a></li>
              <li><a href="${link('newsletter')}">Newsletter</a></li>
              <li><a href="${link('tests')}">Tests</a></li>
              ${week?.labs?.spelling ? html`<li><a href="${week.labs.spelling}">Illustrated Spelling Lab</a></li>` : ''}
              ${week?.labs?.vocab ? html`<li><a href="${week.labs.vocab}">Illustrated Vocabulary Lab</a></li>` : ''}
              ${week?.flashcards ? html`<li><a href="${week.flashcards}">Spelling Flash Cards</a></li>` : ''}
            </ul>
          </li>`;
        })}
      </ul>
    </section>

    <section aria-labelledby="h-everything" class="directory">
      <h2 id="h-everything">Everything on Study Scoop</h2>
      <p class="intro">A list for grown-ups and kids: every library on the site, in one place.</p>
      <div class="dir-grid">
        <section class="card" aria-labelledby="h-dir-math">
          <h3 id="h-dir-math">Math chapters</h3>
          <ul class="plain">
            <li><a href="${ctx.link('math')}">Choose Your Chapter</a></li>
            ${chapters.map((c) => html`<li><a href="${c.href || ctx.chapterLink(c.id)}">${c.title}</a></li>`)}
          </ul>
        </section>
        <section class="card" aria-labelledby="h-dir-skills">
          <h3 id="h-dir-skills">Skill Builders and games</h3>
          <ul class="plain">
            <li><a href="${ctx.link('skills')}">All Skill Builders</a></li>
            ${menuItems('skills').map((a) => html`<li><a href="${ctx.actLink('skills', a.id)}">${a.label}</a></li>`)}
            <li><a href="games/multiplication-mastery-8.html">Multiplication Mastery (game)</a></li>
            <li><a href="games/fraction-scoop-shop.html">Fraction Scoop Shop (Chapter 7)</a></li>
          </ul>
        </section>
        <section class="card" aria-labelledby="h-dir-reading">
          <h3 id="h-dir-reading">Reading stories</h3>
          <ul class="plain">
            <li><a href="${ctx.link('reading')}">All stories</a></li>
            ${stories.map((s) => html`<li><a href="${ctx.actLink('reading', s.id)}">${s.title}</a></li>`)}
          </ul>
        </section>
        <section class="card" aria-labelledby="h-dir-tests">
          <h3 id="h-dir-tests">Tests, homework and newsletters</h3>
          <ul class="plain">
            ${weeks.map(({ entry }) => html`<li>${entry.label}:
              <a href="${ctx.link('tests', entry.id)}">Tests</a> ·
              <a href="${ctx.link('homework', entry.id)}">Homework</a> ·
              <a href="${ctx.link('newsletter', entry.id)}">Newsletter</a></li>`)}
          </ul>
        </section>
      </div>
    </section>`;
}
