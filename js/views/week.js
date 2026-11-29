import { html } from '../lib/html.js';
import { countdownLabel, daysUntil, formatLongDate } from '../lib/dates.js';
import { TEST_SECTION, sectionLabel } from '../sections.js';
import { ICONS } from './common.js';
import { recommendedChapter } from '../lib/chapters.js';

/** Four clear starting points. Full weekly information stays under Week details. */
export function weekView(ctx) {
  const { week } = ctx;
  const chapter = recommendedChapter(week, ctx.lessons);
  const tests = [...week.tests].sort((a, b) => a.date.localeCompare(b.date));
  const topics = week.learning.filter(([subject]) => /^(Reading|Writing|ELA)$/i.test(subject));
  const subject = (id, title, subtitle, href, icon, note = '') => html`
    <a class="card subject-card sc-${id} subject-launch" href="${href}" aria-labelledby="h-sc-${id}">
      <span class="sc-icon">${ICONS[icon]}</span>
      <div><h2 id="h-sc-${id}"><span class="sc-title">${title}</span></h2>
        <p class="sc-sub">${subtitle}</p>${note ? html`<p class="coverage-note">${note}</p>` : ''}</div>
    </a>`;
  return html`
    <div class="home-head simple-home">
      <div class="hh-text"><p class="home-eyebrow week-of">${(ctx.shownWeek || week).label}</p>
        <h1 class="sr-only" tabindex="-1">This Week</h1><p class="home-title">What will you learn today?</p>
        <p class="intro">Pick a subject. Take it one step at a time.</p></div>
      <img class="hero" src="images/art/hero-school.webp" alt="" width="1536" height="1024" decoding="async">
    </div>
    ${ctx.isCurrent ? '' : html`<p class="week-context">${(ctx.shownWeekId || ctx.weekId) > ctx.index.current ? 'You are looking at an upcoming week' : 'You are looking at an earlier week'} · <a href="${ctx.link('week', ctx.index.current)}">Return to this week</a></p>`}
    <section class="subjects" aria-labelledby="h-subjects">
      <h2 id="h-subjects" class="sr-only">Choose a subject</h2>
      <div class="subject-grid">
        ${subject('math', 'Math', chapter ? `Chapter ${chapter.id}: ${chapter.name}` : 'Choose a chapter', ctx.link('math'), 'math', chapter?.label ? `Start with ${chapter.label}` : week.mathStudyNote ? 'General review. This week’s new fraction topics are not covered yet.' : '')}
        ${subject('spelling', 'Spelling', `${week.spelling.words.length} words · Hear it. Spell it.`, ctx.actLink('spelling', 'listen'), 'letters')}
        ${subject('vocab', 'Vocabulary', `${week.vocab.words.length} words · Find the meaning.`, ctx.actLink('vocab', 'choice'), 'book')}
        ${subject('reading', 'Reading & Writing', 'Choose a story. Read and answer.', ctx.link('reading'), 'reading')}
      </div>
    </section>
    <section class="resources simple-resources" aria-label="Weekly resources">
      <ul class="res-list">
        <li><a class="res" href="${ctx.link('homework')}">${ICONS.homework}<span>Homework</span></a></li>
        <li><a class="res" href="${ctx.link('newsletter')}">${ICONS.news}<span>Newsletter</span></a></li>
        <li><a class="res" href="${ctx.link('skills')}">${ICONS.steps}<span>Skill Builders</span></a></li>
      </ul>
      <details class="quiet-details"><summary>More activities &amp; printables</summary><div class="details-body">
        <ul class="res-list">
          <li><a href="${ctx.link('tests')}">Tests and quizzes</a></li>
          <li><a href="${ctx.actLink('spelling', 'learn')}">Printable word list</a></li>
          <li><a href="games/multiplication-mastery-8.html">Multiplication Mastery</a></li>
          <li><a href="games/fraction-scoop-shop.html">Fraction Scoop Shop</a></li>
          ${week.labs?.spelling ? html`<li><a href="${week.labs.spelling}">Illustrated Spelling Lab</a></li>` : ''}
          ${week.labs?.vocab ? html`<li><a href="${week.labs.vocab}">Illustrated Vocabulary Lab</a></li>` : ''}
          ${week.flashcards ? html`<li><a href="${week.flashcards}">Spelling Flash Cards</a></li>` : ''}
        </ul></div></details>
    </section>
    <details class="quiet-details week-details"><summary>Week details <span class="summary-meta">Dates, school topics &amp; homework</span></summary><div class="details-body">
      <section aria-labelledby="h-tests"><h2 id="h-tests">Quizzes and tests</h2>
        ${tests.length ? html`<ul class="cards tests">${tests.map((t) => {
          const section = TEST_SECTION[t.kind];
          const study = t.kind === 'math' && chapter ? (chapter.href || ctx.chapterLink(chapter.id)) : section ? ctx.link(section) : null;
          const practice = t.kind === 'math' && chapter?.href ? (chapter.label ? chapter.href : `${chapter.href}#test`) : ctx.link('tests');
          return html`<li class="card test test-${t.kind}"><p class="count">${countdownLabel(daysUntil(t.date, ctx.today))}</p>
            <h3>${t.title}</h3><p class="date">${formatLongDate(t.date)}</p>${t.detail ? html`<p>${t.detail}</p>` : ''}
            <p class="links">${section && t.study !== false ? html`<a class="action" href="${study}">Study in ${sectionLabel(section)}</a>` : ''}
            ${t.practice !== false ? html`<a class="action" href="${practice}">Practice test</a>` : ''}</p></li>`;
        })}</ul>` : html`<p>No quizzes or tests are listed for this week.</p>`}
      </section>
      ${week.mathStudyNote ? html`<p class="coverage-note">${week.mathStudyNote}</p>` : ''}
      <div class="two-col"><section class="card" aria-labelledby="h-learning"><h2 id="h-learning">What we're learning</h2>${learningList(week.learning)}</section>
        <section class="card" aria-labelledby="h-dates"><h2 id="h-dates">Dates to know</h2>
          ${week.events.length ? html`<ul class="dates">${week.events.map((e) => html`<li><span class="when">${e.date}</span> ${e.text}</li>`)}</ul>` : html`<p>No events are listed for this week.</p>`}
        </section></div>
      <section class="card" aria-labelledby="h-homework"><h2 id="h-homework">Homework</h2>${homeworkList(week.homework)}
        <p><a href="${ctx.link('homework')}">Open Homework</a></p></section>
      ${topics.length ? html`<p class="hint">Reading and writing topics come from the newsletter. The story library is extra practice.</p>` : ''}
    </div></details>`;
}

export function learningList(learning) {
  return learning.length
    ? html`<dl class="learning">${learning.map(([subject, topic]) => html`<div><dt>${subject}</dt><dd>${topic}</dd></div>`)}</dl>`
    : html`<p>Nothing is listed for this week.</p>`;
}

export function homeworkList(homework) {
  return homework.length
    ? html`<ul class="plain">${homework.map((h) => html`<li><strong>${h.title}</strong> <span class="due">${h.due}</span></li>`)}</ul>`
    : html`<p>No homework is listed for this week.</p>`;
}
