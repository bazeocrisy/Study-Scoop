import { html, raw } from '../lib/html.js';
import { pictureName } from '../lib/data.js';
import { isWordIllustration } from '../lib/word-illustrations.js';
import { phraseSyllables } from '../lib/syllables.js';

const weekTiming = (ctx) => (ctx.shownWeekId || ctx.weekId) > ctx.index.current ? 'an upcoming' : 'an earlier';

/** Page heading shared by every section: the section name and the week being shown. */
export function pageHead(title, ctx, intro, actions, subject, aside = '') {
  return html`
    <div class="page-head section-head${subject ? ` menu-head subject-${subject}` : ''}${aside ? ' has-aside' : ''}">
      ${crumbs(ctx, [{ label: title }])}
      <h1 tabindex="-1">${title}</h1>
      <p class="week-of">${(ctx.shownWeek || ctx.week).label}</p>
      ${intro ? html`<p class="intro">${intro}</p>` : ''}
      ${aside}
      ${actions ? html`<div class="btn-row">${actions}</div>` : ''}
    </div>
    ${ctx.isCurrent ? '' : html`
      <p class="notice" role="note">You are looking at ${weekTiming(ctx)} week.
        <a href="${ctx.link(ctx.section, ctx.index.current)}">Go to this week</a></p>`}`;
}

/** A clearly marked placeholder for an activity that has not been built yet (no fake controls). */
export function comingSoon(title, items, { level = 2 } = {}) {
  const heading = level === 3
    ? html`<h3 id="${slug(title)}">${title}</h3>`
    : html`<h2 id="${slug(title)}">${title}</h2>`;
  return html`
    <section class="soon" aria-labelledby="${slug(title)}">
      <div class="soon-head">
        ${heading}
        <span class="soon-badge">Coming soon</span>
      </div>
      ${items && items.length ? html`<ul class="soon-list">${items.map((i) => html`<li>${i}</li>`)}</ul>` : ''}
    </section>`;
}

/**
 * The picture for a word: the owner-approved study card (WebP) when there is one, otherwise the drawing (SVG),
 * otherwise nothing. data/pictures.json says which files exist, so no page asks for a missing file.
 * `names` are tried in order (e.g. a spelling word, then the drawing it shares).
 */
export function wordPicture(ctx, names, alt) {
  const p = ctx.pictures || {};
  const list = (Array.isArray(names) ? names : [names]).filter(Boolean).map(pictureName);
  const illustration = list.map((n) => p.illustrations?.[ctx.week?.id]?.[ctx.section]?.[n]).find(isWordIllustration);
  if (illustration) {
    const { src, columns, rows, index } = illustration;
    return html`<span class="pic atlas-frame"><svg class="word-atlas" role="img" aria-label="${illustration.alt}"
      viewBox="${(index % columns) * 400} ${Math.floor(index / columns) * 400} 400 400" width="400" height="400">
      <image href="${src}" width="${columns * 400}" height="${rows * 400}" preserveAspectRatio="none" />
    </svg></span>`;
  }
  const photo = list.find((n) => p.photos?.includes(n));
  const drawing = list.find((n) => p.drawings?.includes(n));
  const src = photo ? `images/words/${photo}.webp` : drawing ? `images/words/${drawing}.svg` : null;
  if (!src) return '';
  return html`<span class="pic"><img src="${src}" alt="${alt}" width="400" height="400" decoding="async" data-optional></span>`;
}

export function slug(text) {
  return 'h-' + String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ---------------------------------------------------------------- menu-first navigation (DECISIONS D19)

const svg = (paths) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${raw(paths)}</svg>`;
/** Small pictures for the activity cards (decoration only; the card's words say what it is). */
export const ICONS = {
  book: svg('<path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/>'),
  cards: svg('<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h10"/>'),
  puzzle: svg('<rect x="3" y="8" width="5" height="8" rx="1"/><rect x="9.5" y="8" width="5" height="8" rx="1" stroke-dasharray="2 2"/><rect x="16" y="8" width="5" height="8" rx="1"/>'),
  ear: svg('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  redo: svg('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),
  choice: svg('<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="12" r="2.2" fill="currentColor"/><circle cx="6" cy="18" r="2.2"/><path d="M11 6h9M11 12h9M11 18h9"/>'),
  truefalse: svg('<path d="M3 12.5l3.5 3.5L13 8.5"/><path d="M15 9l6 6M21 9l-6 6"/>'),
  pencil: svg('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/>'),
  steps: svg('<path d="M4 20h5v-5h5v-5h5V5"/><circle cx="19" cy="5" r="1.5" fill="currentColor"/>'),
  list: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 10h6M9 14h6M9 18h3"/>'),
  grid: svg('<circle cx="6" cy="6" r="1.6" fill="currentColor"/><circle cx="12" cy="6" r="1.6" fill="currentColor"/><circle cx="18" cy="6" r="1.6" fill="currentColor"/><path d="M3 10h18" stroke-dasharray="2.5 2"/><circle cx="6" cy="14" r="1.6" fill="currentColor"/><circle cx="12" cy="14" r="1.6" fill="currentColor"/><circle cx="18" cy="14" r="1.6" fill="currentColor"/><circle cx="6" cy="19" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/><circle cx="18" cy="19" r="1.6" fill="currentColor"/>'),
  mix: svg('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4"/><path d="M19 5l2 2-2 2M19 15l2 2-2 2"/>'),
  home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
  // Redesign icons (handoff assets/icons): math, speaker, printer, arrow, letters, reading, game.
  math: svg('<path d="M3 6h6M6 3v6m9-3h6M3 15l6 6m0-6-6 6m12-5h6m-6 4h6"/>'),
  speaker: svg('<path d="M3 9v6h4l5 4V5L7 9H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'),
  print: svg('<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6Z"/>'),
  arrow: svg('<path d="M4 12h16m-6-6 6 6-6 6"/>'),
  letters: svg('<path d="M3 18L7.5 6 12 18M4.7 14h5.6M14 10h4a2 2 0 0 1 0 4h-4v-4zm0 4h4.5a2 2 0 0 1 0 4H14z"/>'),
  reading: svg('<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8h5M9 11.5h3"/>'),
  news: svg('<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4"/>'),
  homework: svg('<path d="M9 4h6M9 4a2 2 0 0 0-2 2H5v15h14V6h-2a2 2 0 0 0-2-2M9 12l2 2 4-4"/>'),
  game: svg('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11" r="1" fill="currentColor"/><circle cx="18" cy="14" r="1" fill="currentColor"/>'),
};

/** A word in spoken syllables, "con · duc · tor" and "3 syllables", or nothing when the word has no reviewed entry.
 *  Study and practice screens only: never call this in a scored spelling test. */
export function syllableLine(word, { count = true, tag = 'p' } = {}) {
  const parts = phraseSyllables(word);
  if (!parts) return '';
  const n = parts.reduce((k, p) => k + p.length, 0);
  const inner = html`<span class="syl-parts" aria-hidden="true">${parts.map((p, k) => html`${k ? html`<span class="syl-gap"> </span>` : ''}${p.map((x, j) => html`${j ? html`<span class="syl-dot">·</span>` : ''}<span class="syl">${x}</span>`)}`)}</span><span class="sr-only">${word}, in syllables: ${parts.map((p) => p.join(', ')).join('; ')}.</span>${count ? html` <span class="syl-count">${n} ${n === 1 ? 'syllable' : 'syllables'}</span>` : ''}`;
  return tag === 'span' ? html`<span class="syllables">${inner}</span>` : html`<p class="syllables">${inner}</p>`;
}

/** "Home > Math > Practice Problems": where the child is. The last step is the page itself (not a link). */
export function crumbs(ctx, trail) {
  const all = [{ label: 'Home', href: ctx.link('week') }, ...trail];
  return html`<nav class="crumbs" aria-label="You are here"><ol>${all.map((c, k) => (k === all.length - 1
    ? html`<li><span aria-current="page">${c.label}</span></li>`
    : html`<li><a href="${c.href}">${c.label}</a></li>`))}</ol></nav>`;
}

/** The title bar of every page below a subject menu: where you are, the title, and Back and Home buttons. */
export function subBar(ctx, { tone, trail, title, goal, eyebrow, back = [], compact = false }) {
  return html`
    <div class="lesson-bar act-bar subject-${tone}${compact ? ' compact' : ''}">
      <div class="lb-title">
        ${crumbs(ctx, trail)}
        ${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}
        <h1 tabindex="-1">${title}</h1>
        ${goal ? html`<p class="goal">${goal}</p>` : ''}
      </div>
      <p class="bar-btns">
        ${back.map((b) => html`<a class="btn back" href="${b.href}" data-leave>${b.label}</a>`)}
        <a class="btn home" href="${ctx.link('week')}" data-leave>${ICONS.home}<span>Home</span></a>
      </p>
    </div>
    ${ctx.isCurrent ? '' : html`<p class="notice" role="note">You are looking at ${weekTiming(ctx)} week.</p>`}`;
}

/** A subject menu: "What would you like to do?" and one big card per activity (the whole card is the link). */
export function subjectMenu(ctx, subject, items, { misses = 0 } = {}) {
  return html`
    <ul class="menu-grid subject-${subject} count-${items.length}">
      ${items.map((a) => html`
        <li><a class="menu-card${a.misses ? ' misses' : ''}" href="${a.href || ctx.actLink(subject, a.id)}">
          <span class="mc-icon">${ICONS[a.icon] || ''}</span>
          <span class="mc-text">${a.start ? html`<span class="start-here">Start here</span>` : ''}<span class="mc-title">${a.label}${a.misses && misses ? html` <span class="count-badge">${misses}<span class="sr-only"> to practice</span></span>` : ''}</span>
            <span class="mc-about">${a.about}</span></span>

        </a></li>`)}
    </ul>`;
}

/** The first screen of Spelling, Vocabulary and Math. */
export function menuPage(ctx, subject, { title, context, items, misses, after = '', start = '' }) {
  // D40: a card tied to the week's own lab (Spelling / Vocabulary Test Prep) sits in the page header, only for weeks
  // that have a lab, so the subject's own choices keep the first screen.
  const shown = ctx.shownWeek || ctx.week;
  const out = items.filter((a) => a.weekLab && weekLabHref(shown, a.weekLab)), own = items.filter((a) => !a.weekLab);
  const aside = out.length ? html`<div class="head-cards">${out.map((a) => html`
      <a class="menu-card head-card" href="${weekLabHref(shown, a.weekLab)}">
        <span class="mc-icon">${ICONS[a.icon] || ''}</span>
        <span class="mc-text"><span class="mc-title">${a.label}</span><span class="mc-about">${a.about}</span></span>
        <span class="mc-go" aria-hidden="true">›</span>
      </a>`)}</div>` : '';
  return html`
    ${pageHead(title, ctx, context, null, subject, aside)}
    ${start}
    <section class="menu" aria-labelledby="h-menu">
      ${start ? html`<details class="quiet-details"><summary id="h-menu">More practice</summary><div class="details-body">${subjectMenu(ctx, subject, own.filter((a) => !(subject === 'vocab' ? ['learn', 'choice', 'words'] : ['learn', 'cards', 'listen']).includes(a.id)), { misses })}${after}</div></details>` : html`<h2 id="h-menu" class="ask">What would you like to do?</h2>${subjectMenu(ctx, subject, own, { misses })}`}
    </section>
    ${start ? '' : after}`;
}

/** Where the weekly tests are (they stay in Tests, apart from practice). */
export const testsNote = (ctx, what) => html`<p class="hint menu-foot">${what} is in <a href="${ctx.link('tests')}">Tests</a>.</p>`;

/** The week's own illustrated lab for a subject, or '' (its address stays relative under production and /preview/). */
export function weekLabHref(week, subject) {
  const src = week?.labs?.[subject];
  return src && src === `labs/${week.id}-${subject}.html` ? src : '';
}
/** Test Prep (D40): the in-app address of a Test Prep card shows one button to the week's own lab. */
export function testPrepPage(ctx, subject, card) {
  const name = subject === 'spelling' ? 'Spelling' : 'Vocabulary', href = weekLabHref(ctx.week, card.weekLab);
  return html`
    ${subBar(ctx, { tone: subject, title: card.label, goal: card.about,
      trail: [{ label: name, href: ctx.link(subject) }, { label: card.label }], back: [{ href: ctx.link(subject), label: `‹ Back to ${name}` }] })}
    ${href ? html`<p class="menu-foot"><a class="btn btn-primary" href="${href}">Open ${card.label} ›</a></p>`
      : html`<p class="menu-foot">This week does not have a ${name} Lab. Use the activities on the ${name} page to practice.</p>`}`;
}
/** Optional weekly illustrated lab button. */
export function illustratedLab(ctx, subject) {
  const src = weekLabHref(ctx.week, subject);
  if (!src) return '';
  return html`<p class="menu-foot"><a class="btn btn-primary" href="${src}">Open Illustrated ${subject === 'spelling' ? 'Spelling' : 'Vocabulary'} Lab</a></p>`;
}

/** Keeps each written fact such as "(3 × 7)" or "6 × 7 = 42" on one line. */
export const facts = (text) => String(text).split(/(\(?\d+ × \d+\)?(?: = \d+)?)/).map((p, k) => (k % 2 ? html`<span class="nobr">${p}</span>` : p));

/** "18 out of 20 right on the first try (90%)", then how many were answered and missed: every results screen. */
export function scoreLine(right, total, answered, firstTry = true) {
  const pct = total ? Math.round((right / total) * 100) : 0;
  return html`<p class="summary-score">${right} out of ${total} right${firstTry ? ' on the first try' : ''} <span class="pct">(${pct}%)</span></p>
    <p class="score-facts"><span>Answered: ${answered} of ${total}</span> · <span>Missed: ${total - right}</span></p>`;
}

/** The top of Spelling and Vocabulary (redesign 2026-11-28): Study or Practice first, then the test and printables
 *  as smaller actions. Every original activity stays on the menu below ("More practice"). */
export function subjectStart(ctx, subject, { study, practice, actions }) {
  const card = ([href, label, about, icon], main) => html`<li><a class="menu-card${main ? ' start-main' : ''}" href="${href}">
    <span class="mc-icon">${ICONS[icon]}</span><span class="mc-text"><span class="mc-title">${label}</span><span class="mc-about">${about}</span></span>
    </a></li>`;
  return html`<section class="subject-start" aria-labelledby="h-start">
    <h2 id="h-start" class="sr-only">Choose how to learn</h2>
    <ul class="start-cards subject-${subject}">${card(study, true)}${card(practice, false)}</ul>
    <p class="side-actions">${actions.filter(Boolean).map(([href, label, icon]) => html`<a class="btn" href="${href}">${ICONS[icon] || ''}<span>${label}</span></a>`)}</p>
  </section>`;
}

/** D40: the printer icon on the Print study cards buttons. */
export const PRINTER = html`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>`;

