import { html } from '../lib/html.js';
import { countdownLabel, daysUntil, formatLongDate } from '../lib/dates.js';
import { TEST_SECTION, sectionLabel } from '../sections.js';
import { ICONS, pageHead } from './common.js';
import { chapterMenu, recommendedChapter } from '../lib/chapters.js';

export function weekView(ctx) {
  const { week } = ctx;
  const tests = [...week.tests].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // The week recommends its Math chapter; the Math library keeps every chapter open (D26).
  const now = recommendedChapter(week, ctx.lessons);
  return html`
    ${pageHead('This Week', ctx, null, week.flyer?.reviewed ? html`<a class="btn" href="${ctx.link('newsletter')}" data-flyer>${week.flyer?.recreated ? 'View Newsletter' : 'View Original Newsletter'}</a>` : '')}
    ${now ? mathCard(ctx, now) : ''}
    ${week.mathStudyNote ? html`<p class="card" role="note">${week.mathStudyNote}</p>` : ''}

    <section aria-labelledby="h-tests">
      <h2 id="h-tests">Quizzes and tests</h2>
      ${tests.length ? html`
        <ul class="cards tests">
          ${tests.map((t) => {
            const days = daysUntil(t.date, ctx.today);
            const section = TEST_SECTION[t.kind];
            // A math test's "Study" opens the week's chapter (D26).
            const study = t.kind === 'math' && now ? (now.href || ctx.chapterLink(now.id)) : section ? ctx.link(section) : null;
            const chapterTest = t.kind === 'math' && now?.id === 7 && chapterMenu(now.id).find((entry) => entry.role === 'test');
            // A stand-alone chapter (D34) has its own Chapter Test page.
            const practice = t.kind === 'math' && now?.href ? (now.label ? now.href : (now.testHref || `${now.href}#test`)) : chapterTest ? ctx.actLink('math', chapterTest.act.id) : ctx.link('tests');
            return html`
              <li class="card test test-${t.kind}">
                <p class="count${days !== null && days < 0 ? ' past' : ''}">${countdownLabel(days)}</p>
                <h3>${t.title}</h3>
                <p class="date">${formatLongDate(t.date)}</p>
                ${t.detail ? html`<p>${t.detail}</p>` : ''}
                <p class="links">${section && t.study !== false ? html`<a class="action" href="${study}">Study in ${sectionLabel(section)}</a>` : ''}
                  ${t.practice !== false ? html`<a class="action" href="${practice}">Practice test</a>` : ''}</p>
              </li>`;
          })}
        </ul>` : html`<p class="card">No quizzes or tests are listed for this week.</p>`}
    </section>

    <div class="two-col">
      <section class="card" aria-labelledby="h-learning">
        <h2 id="h-learning">What we're learning</h2>
        ${learningList(week.learning)}
      </section>

      <section class="card" aria-labelledby="h-dates">
        <h2 id="h-dates">Dates to know</h2>
        ${week.events.length ? html`
          <ul class="dates">${week.events.map((e) => html`<li><span class="when">${e.date}</span> ${e.text}</li>`)}</ul>`
          : html`<p>No events are listed for this week.</p>`}
      </section>
    </div>

    <section class="card" aria-labelledby="h-homework">
      <h2 id="h-homework">Homework</h2>
      ${homeworkList(week.homework)}
      <p class="links">
        <a class="action" href="${ctx.link('homework')}">Open Homework</a>
        <a class="action" href="${ctx.link('newsletter')}">Read the newsletter</a>
      </p>
    </section>`;
}

/** "Math this week": the week's chapter and shortcuts straight into it (never another chapter). */
function mathCard(ctx, c) {
  // The chapter's own activities (from the chapter registry), so a new chapter needs no change here.
  const SHORT = { vocab: 'Vocabulary', lessons: 'Lessons', practice: 'Practice', guide: 'Study Guide' };
  const list = chapterMenu(c.id).filter((r) => SHORT[r.role]).map((r) => [r.act.id, `Chapter ${c.id} ${SHORT[r.role]}`, r.act.icon]);
  // A stand-alone lesson with a label (Lesson 8-1, D41/D44) is one page: link straight to it.
  // A chapter hub with a start lesson (Chapter 8, D49): start straight at that lesson, or open the hub.
  if (c.href && c.start) {
    return html`<section class="card math-week" aria-labelledby="h-math-week">
    <h2 id="h-math-week">Math this week: Chapter ${c.id}: ${c.name}</h2>
    <p class="hint">${c.summary}</p>
    <ul class="shortcut-list"><li><a class="action shortcut" href="${c.start.href}">${ICONS.steps}<span>Start with ${c.start.label}</span></a></li>
      <li><a class="action shortcut" href="${c.href}">${ICONS.grid}<span>All of Chapter ${c.id}</span></a></li>
      <li><a class="action shortcut" href="${ctx.link('math')}">${ICONS.grid}<span>All Math chapters</span></a></li></ul>
  </section>`;
  }
  if (c.href && c.label) {
    return html`<section class="card math-week" aria-labelledby="h-math-week">
    <h2 id="h-math-week">Math this week: Chapter ${c.id}: ${c.name}</h2>
    <p class="hint">${c.summary}</p>
    <ul class="shortcut-list"><li><a class="action shortcut" href="${c.href}">${ICONS.steps}<span>Start with ${c.label}</span></a></li>
      <li><a class="action shortcut" href="${ctx.link('math')}">${ICONS.grid}<span>All Math chapters</span></a></li></ul>
  </section>`;
  }
  // A stand-alone chapter (D34) links straight into its own page.
  if (c.href) {
    const OWN = [['vocab', 'Vocabulary', 'book'], ['lessons', 'Lessons', 'steps'], ['practice', 'Practice Questions', 'pencil'], ['test', 'Test', 'list']];
    return html`<section class="card math-week" aria-labelledby="h-math-week">
    <h2 id="h-math-week">Math this week: Chapter ${c.id}: ${c.name}</h2>
    <p class="hint">${c.summary}</p>
    <ul class="shortcut-list">${OWN.map(([hash, label, icon]) => html`<li><a class="action shortcut" href="${c.href}#${hash}">${ICONS[icon]}<span>Chapter ${c.id} ${label}</span></a></li>`)}
      <li><a class="action shortcut" href="${c.href}">${ICONS.steps}<span>All of Chapter ${c.id}</span></a></li></ul>
  </section>`;
  }
  return html`<section class="card math-week" aria-labelledby="h-math-week">
    <h2 id="h-math-week">Math this week: Chapter ${c.id}: ${c.name}</h2>
    <p class="hint">${c.summary}</p>
    <ul class="shortcut-list">${list.map(([act, label, icon]) => html`<li><a class="action shortcut" href="${ctx.actLink('math', act)}">${ICONS[icon]}<span>${label}</span></a></li>`)}
      <li><a class="action shortcut" href="${ctx.chapterLink(c.id)}">${ICONS.steps}<span>All of Chapter ${c.id}</span></a></li></ul>
  </section>`;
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
