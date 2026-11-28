import { html } from '../lib/html.js';
import { countdownLabel, daysUntil, formatLongDate } from '../lib/dates.js';
import { TEST_SECTION, sectionLabel } from '../sections.js';
import { ICONS, syllableLine } from './common.js';
import { chapterMenu, recommendedChapter } from '../lib/chapters.js';

export function weekView(ctx) {
  const { week } = ctx;
  const tests = [...week.tests].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // The week recommends its Math chapter; the Math library keeps every chapter open (D26).
  const now = recommendedChapter(week, ctx.lessons);
  return html`
    <div class="page-head section-head home-head">
      <div class="hh-text">
        <p class="greet">Ready to learn?</p>
        <h1 tabindex="-1">This Week</h1>
        <p class="week-of">${(ctx.shownWeek || week).label}</p>
        <p class="intro">Pick an activity. Learn at your own pace.</p>
        ${week.flyer?.reviewed ? html`<div class="btn-row"><a class="btn" href="${ctx.link('newsletter')}" data-flyer>View Original Newsletter</a></div>` : ''}
      </div>
      <img class="hero" src="images/art/hero-reading.webp" alt="" width="960" height="563" decoding="async">
    </div>
    ${ctx.isCurrent ? '' : html`
      <p class="notice" role="note">You are looking at ${(ctx.shownWeekId || ctx.weekId) > ctx.index.current ? 'an upcoming' : 'an earlier'} week.
        <a href="${ctx.link('week', ctx.index.current)}">Go to this week</a></p>`}

    <section aria-labelledby="h-subjects" class="subjects">
      <h2 id="h-subjects" class="sr-only">Subjects</h2>
      <div class="subject-grid">
        ${mathCard(ctx, now)}
        ${spellingCard(ctx)}
        ${vocabCard(ctx)}
        ${readingCard(ctx)}
      </div>
    </section>
    ${week.mathStudyNote ? html`<p class="card" role="note">${week.mathStudyNote}</p>` : ''}

    <section class="card resources" aria-labelledby="h-resources">
      <h2 id="h-resources">Your weekly resources</h2>
      <ul class="res-list">
        <li><a class="res" href="${ctx.link('homework')}">${ICONS.homework}<span>Homework</span></a></li>
        <li><a class="res" href="${ctx.link('newsletter')}">${ICONS.news}<span>Newsletter</span></a></li>
        <li><a class="res" href="${ctx.link('tests')}">${ICONS.list}<span>Tests and quizzes</span></a></li>
        <li><a class="res" href="${ctx.actLink('spelling', 'learn')}">${ICONS.print}<span>Printable word list</span></a></li>
      </ul>
      <h3 class="more-h">More practice and games</h3>
      <ul class="res-list">
        <li><a class="res" href="${ctx.link('skills')}">${ICONS.steps}<span>Skill Builders</span></a></li>
        <li><a class="res" href="games/multiplication-mastery-8.html">${ICONS.game}<span>Multiplication Mastery</span></a></li>
        <li><a class="res" href="games/fraction-scoop-shop.html">${ICONS.game}<span>Fraction Scoop Shop</span></a></li>
        ${week.labs?.spelling ? html`<li><a class="res" href="${week.labs.spelling}">${ICONS.letters}<span>Illustrated Spelling Lab</span></a></li>` : ''}
        ${week.labs?.vocab ? html`<li><a class="res" href="${week.labs.vocab}">${ICONS.book}<span>Illustrated Vocabulary Lab</span></a></li>` : ''}
        ${week.flashcards ? html`<li><a class="res" href="${week.flashcards}">${ICONS.cards}<span>Spelling Flash Cards</span></a></li>` : ''}
      </ul>
    </section>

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
            const practice = t.kind === 'math' && now?.href ? `${now.href}#test` : chapterTest ? ctx.actLink('math', chapterTest.act.id) : ctx.link('tests');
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

/** A subject card's buttons: the first is the main step (filled), the rest are outlined. */
const cardButtons = (list) => html`<p class="sc-btns">${list.map(([href, label, icon], k) => html`<a class="btn${k ? '' : ' btn-primary'}" href="${href}">${ICONS[icon] || ''}<span>${label}</span></a>`)}</p>`;

/** "Math this week": the week's chapter and shortcuts straight into it (never another chapter). The whole Math
 *  library (Choose Your Chapter) is one link away (D26). */
function mathCard(ctx, c) {
  if (!c) {
    return html`<section class="card subject-card sc-math" aria-labelledby="h-math-week">
      <div class="sc-head"><span class="sc-icon">${ICONS.math}</span><div><h2 id="h-math-week">Math</h2><p class="sc-sub">Choose any chapter.</p></div></div>
      ${cardButtons([[ctx.link('math'), 'Choose Your Chapter', 'steps']])}
    </section>`;
  }
  // The chapter's own activities (from the chapter registry), so a new chapter needs no change here.
  // A stand-alone chapter (D34) links straight into its own page.
  const role = (r) => chapterMenu(c.id).find((e) => e.role === r)?.act.id;
  const main = c.href
    ? [[`${c.href}#lessons`, 'Learn', 'book'], [`${c.href}#practice`, 'Practice', 'pencil'], [`${c.href}#test`, 'Test', 'list']]
    : [[ctx.actLink('math', role('lessons')), 'Learn', 'book'], [ctx.actLink('math', role('practice')), 'Practice', 'pencil'], [ctx.actLink('math', role('test')), 'Test', 'list']];
  const extra = c.href
    ? [[`${c.href}#vocab`, `Chapter ${c.id} Vocabulary`], [c.href, `All of Chapter ${c.id}`]]
    : [[ctx.actLink('math', role('vocab')), `Chapter ${c.id} Vocabulary`], [ctx.actLink('math', role('guide')), `Chapter ${c.id} Study Guide`], [ctx.chapterLink(c.id), `All of Chapter ${c.id}`]];
  return html`<section class="card subject-card sc-math math-week" aria-labelledby="h-math-week">
    <div class="sc-head"><span class="sc-icon">${ICONS.math}</span><div>
      <h2 id="h-math-week"><span class="sc-title">Math</span> <span class="sr-only">this week: </span><span class="sc-sub">Chapter ${c.id}: ${c.name}</span></h2>
    </div></div>
    <p class="hint">${c.summary}</p>
    ${cardButtons(main)}
    <p class="sc-more">${extra.map(([href, label]) => html`<a href="${href}">${label}</a>`)}<a href="${ctx.link('math')}">All Math chapters</a></p>
  </section>`;
}

/** A sample word with its syllables (the first word on the list), to show what the study cards look like. */
const sample = (word, extra = '') => html`<div class="sc-sample" aria-hidden="true"><p class="sc-word">${word}</p>${syllableLine(word, { count: true })}${extra}</div>`;

function spellingCard(ctx) {
  const sp = ctx.week.spelling;
  const first = sp.words[0]?.word;
  return html`<section class="card subject-card sc-spelling" aria-labelledby="h-sc-spelling">
    <div class="sc-head"><span class="sc-icon">${ICONS.letters}</span><div>
      <h2 id="h-sc-spelling"><span class="sc-title">Spelling</span></h2>
      <p class="sc-sub">${sp.pattern} words · ${sp.words.length} words. Read it. Clap it. Spell it.</p></div>
      ${first ? sample(first) : ''}</div>
    ${cardButtons([[ctx.actLink('spelling', 'cards'), 'Study Words', 'book'], [ctx.link('spelling'), 'Practice', 'pencil']])}
  </section>`;
}

function vocabCard(ctx) {
  const v = ctx.week.vocab;
  const first = v.words[0];
  return html`<section class="card subject-card sc-vocab" aria-labelledby="h-sc-vocab">
    <div class="sc-head"><span class="sc-icon">${ICONS.book}</span><div>
      <h2 id="h-sc-vocab"><span class="sc-title">Vocabulary</span></h2>
      <p class="sc-sub">${v.title} · ${v.words.length} words</p></div>
      ${first ? sample(first.word, first.kid ? html`<p class="sc-def">${first.kid}</p>` : '') : ''}</div>
    ${cardButtons([[ctx.actLink('vocab', 'learn'), 'Study Words', 'book'], [ctx.link('vocab'), 'Practice', 'pencil']])}
  </section>`;
}

function readingCard(ctx) {
  const topics = ctx.week.learning.filter(([subject]) => /^(Reading|Writing|ELA)$/i.test(subject));
  const stories = ctx.library?.reading?.stories || [];
  const first = stories.find((s) => s.step === 1) || stories[0];
  return html`<section class="card subject-card sc-reading" aria-labelledby="h-sc-reading">
    <div class="sc-head"><span class="sc-icon">${ICONS.reading}</span><div>
      <h2 id="h-sc-reading"><span class="sc-title">Reading &amp; Writing</span></h2>
      <p class="sc-sub">${stories.length ? `${stories.length} stories to read, with questions and read-aloud.` : 'Stories with questions and read-aloud.'}</p></div></div>
    ${topics.length ? html`<dl class="sc-topics">${topics.map(([subject, topic]) => html`<div><dt>In class: ${subject}</dt><dd>${topic}</dd></div>`)}</dl>` : ''}
    ${cardButtons([[ctx.link('reading'), 'Explore Stories', 'book'], ...(first ? [[ctx.actLink('reading', first.id), `Read: ${first.title}`, 'reading']] : [])])}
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
