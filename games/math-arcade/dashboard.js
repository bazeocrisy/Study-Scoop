// The grown-up dashboard: every number here is read from the same saved learning records the games write.
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { now, shifted, shiftDays } from './clock.js';
import { h, clear, fmtTime, fmtDay } from './dom.js';
import { GAME_NAMES } from './rewards.js';
import { fmtClock } from './assess.js';

const BREAK_DAYS = 14;
const STATUS = {
  new: { name: 'Not started', mark: '' },
  learning: { name: 'Needs help', mark: '!' },
  practicing: { name: 'Getting it', mark: '•' },
  mastered: { name: 'Mastered', mark: '★' },
};
const KIND = { i: 'Correct, independent', a: 'Correct with help', x: 'Missed' };
const WHERE = { derby: 'Home Run Derby', galaxy: 'Math Galaxy', racers: 'Math Racers', hoops: 'Basketball Shootout', check: 'Daily check', part: 'Assessment', fluency: 'Timed fluency' };
const when = (t) => (t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–');

function tile(label, value, note, key) { return h('div', { class: 'tile', dataset: { tile: key } }, h('small', {}, label), h('b', {}, value), note ? h('span', {}, note) : null); }

// Nothing on this page is ever put into the document as HTML: every value goes in as text or as an attribute through
// the DOM, so text from saved data or from a backup file can never become markup.
const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const kid of kids) el.append(kid && kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const r1 = (n) => Math.round(n * 10) / 10;
/** A small chart drawn as SVG: bars or a line, with the value printed on each point so it also reads in black and white. */
function chart(title, rows, value, { kind = 'bar', unit = '', max } = {}) {
  const Wd = 560, Ht = 170, pad = 28;
  // Only real numbers are charted; anything else in the saved data counts as "no practice".
  const vals = rows.map(value).map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null));
  const top = max || Math.max(1, ...vals.filter((v) => v !== null));
  const step = (Wd - pad * 2) / rows.length;
  const label = `${title}: ${rows.map((r, i) => `${r.day} ${vals[i] === null ? 'no practice' : vals[i]}`).join(', ')}`;
  const pic = svg('svg', { viewBox: `0 0 ${Wd} ${Ht}`, role: 'img', 'aria-label': label },
    svg('line', { x1: pad, y1: Ht - 30, x2: Wd - pad, y2: Ht - 30, stroke: '#94a3b8', 'stroke-width': 1.5 }));
  const pts = [];
  vals.forEach((v, i) => {
    const x = r1(pad + step * i + step / 2);
    pic.append(svg('text', { x, y: Ht - 12, 'font-size': 11, 'text-anchor': 'middle', fill: '#475569' }, String(rows[i].day).slice(8)));
    if (v === null) return;
    const y = r1(Ht - 30 - (Math.min(v, top) / top) * (Ht - 62));
    if (kind === 'bar') pic.append(svg('rect', { x: r1(x - step * 0.32), y, width: r1(step * 0.64), height: r1(Ht - 30 - y), rx: 3, fill: '#2563eb' }));
    else pts.push([x, y]);
    pic.append(svg('text', { x, y: y - 5, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', fill: '#0f172a' }, r1(v)));
  });
  if (kind === 'line' && pts.length) {
    pic.append(svg('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: '#2563eb', 'stroke-width': 3 }));
    for (const p of pts) pic.append(svg('circle', { cx: p[0], cy: p[1], r: 4.5, fill: '#2563eb' }));
  }
  const has = vals.some((v) => v !== null && v > 0);
  return h('figure', { class: 'chart' }, h('figcaption', {}, title, unit ? ` (${unit})` : ''), h('div', {}, pic),
    has ? null : h('p', { class: 'muted' }, 'No practice recorded yet.'));
}
/** A wide table scrolls sideways inside its own labelled box (reachable by keyboard), so the page itself never does. */
const scrollBox = (label, table, cls = '') => h('div', { class: `table-scroll${cls ? ` ${cls}` : ''}`, role: 'region', tabindex: '0', 'aria-label': `${label}. Scroll sideways to see all of it.` }, table);
const WARN = {
  blocked: 'This browser is not saving progress (private mode or a blocked setting). The numbers below last only for this visit.',
  full: 'This device is out of room, so new progress is not being saved. Free up some space on the device (for example, clear other saved site data), then come back. The numbers below include what was done on this visit.',
};

/**
 * The grown-up dashboard for one operation's book (multiplication or division, D64; the one chosen on the home screen
 * unless `op` says). The two are reported apart; printing adds the other operation's report after this one.
 */
export function dashboardView(root, { onBack, tools, op = store.opNow() }) {
  const db = store.book(op);
  const t = now(), sum = E.summary(db, t), ps = E.planStatus(db, t);
  const goalSec = Math.round(sum.goalMs / 100) / 10;
  const again = () => dashboardView(root, { onBack, tools, op });
  const notice = store.loadNotice();
  const mine = opReport(db, op, t), showFact = mine.showFact;
  // Printing adds the other operation's report, so the paper copy holds both (it is not on the screen).
  const otherOp = op === 'div' ? 'mul' : 'div';
  const printOther = () => { if (!body.isConnected || body.querySelector('[data-print-op]')) return; body.insertBefore(h('div', { class: 'print-other', dataset: { printOp: otherOp } }, h('h2', { class: 'print-other-title' }, otherOp === 'div' ? 'Division report' : 'Multiplication report'), opReport(store.book(otherOp), otherOp, t).nodes), settingsBox); };
  const dropOther = () => { body.querySelector('[data-print-op]')?.remove(); };
  const name = db.profile.nickname || 'Your learner';
  let settingsBox = null;
  const body = h('section', { class: 'dash', dataset: { reportOp: op } },
    h('header', { class: 'dash-head' },
      h('button', { class: 'btn btn-quiet no-print', type: 'button', onclick: onBack }, '⌂ Arcade home'),
      h('h1', {}, 'Grown-up Dashboard'),
      h('button', { class: 'btn no-print', type: 'button', dataset: { act: 'print' }, onclick: () => window.print() }, '🖨 Print report')),
    h('p', { class: 'dash-sub' }, `${name}'s ${op === 'div' ? 'division' : 'multiplication'} facts, 1 to 12. Report made ${fmtDay(E.dayKey(t))}. Saved only in this browser.`),
    h('div', { class: 'op-switch no-print', role: 'group', 'aria-label': 'Which report' }, ['mul', 'div'].map((o) => h('button', { class: `btn btn-small${o === op ? ' on' : ''}`, type: 'button', 'aria-pressed': String(o === op), dataset: { report: o }, onclick: () => { dashboardView(root, { onBack, tools, op: o }); root.querySelector(`[data-report="${o}"]`)?.focus(); } }, o === 'div' ? '÷ Division report' : '× Multiplication report'))),
    WARN[store.saveState()] ? h('p', { class: 'warn', dataset: { save: store.saveState() } }, WARN[store.saveState()]) : null,
    notice ? h('div', { class: 'warn', dataset: { notice: 'aside' } },
      h('p', {}, notice.copied ? 'Some saved progress on this device could not be read and was left out. A copy of the saved data as it was is kept on this device, so nothing is lost without a trace.' : 'Some saved progress on this device could not be read and was left out. There was no room to keep a copy of it.'),
      notice.copied ? h('div', { class: 'row no-print' },
        h('button', { class: 'btn btn-small', type: 'button', dataset: { act: 'aside-file' }, onclick: () => saveFile(store.asideText(), 'math-arcade-old-data.txt', 'text/plain') }, 'Save the old data as a file'),
        h('button', { class: 'btn btn-small', type: 'button', dataset: { act: 'aside-clear' }, onclick: () => { store.clearAside(); again(); } }, 'Remove the old copy')) : null) : null,

    ...mine.nodes,
    settingsBox = h('div', { class: 'no-print' },
      h('h2', {}, 'Settings for grown-ups'),
      h('div', { class: 'settings-grid' },
        h('label', {}, 'Nickname shown in the arcade (stays on this device) ', h('input', { type: 'text', maxlength: '16', value: db.profile.nickname, dataset: { act: 'nickname' }, autocomplete: 'off', onchange: (e) => { db.profile.nickname = store.cleanNickname(e.target.value); store.save(); again(); root.querySelector('[data-act="nickname"]')?.focus(); } })),
        h('label', {}, 'Daily challenge length ', h('select', { dataset: { act: 'size' }, onchange: (e) => { db.settings.size = e.target.value; store.save(); } },
          h('option', { value: 'standard', selected: db.settings.size === 'standard' }, 'Standard (about 15 to 20 minutes)'), h('option', { value: 'short', selected: db.settings.size === 'short' }, 'Short (about 8 minutes)'))),
        h('label', {}, 'Recall-time goal for "automatic" facts (a report only: practice is never timed) ', h('select', { dataset: { act: 'goal' }, onchange: (e) => { db.settings.fluencyGoalMs = Number(e.target.value); store.save(); again(); } },
          E.CONFIG.fluency.goalChoicesMs.map((ms) => h('option', { value: String(ms), selected: ms === sum.goalMs }, `${ms / 1000} seconds`)))),
        h('label', {}, 'Mastery plan length ', h('select', { dataset: { act: 'plan-days' }, onchange: (e) => { E.ensureGoal(db, now()); db.goal.days = Number(e.target.value); store.save(); again(); } },
          [10, 14, 21, 28].map((n) => h('option', { value: String(n), selected: n === ps.days }, `${n} days`)))),
        confirmButton({ act: 'plan-restart', label: 'Start the plan again today (progress is kept)', ask: 'Start the plan again with today as day 1? All progress is kept. Only the plan\'s day count starts over. ', yes: 'Yes, start again today', no: 'Keep the plan as it is', run: () => { db.goal = { startDay: E.dayKey(now()), days: ps.days }; store.save(); again(); } }),
        backupButton(),
        restorePanel({ onDone: again }),
        resetButton(again)),
      tools ? h('div', { class: 'tools', dataset: { tools: 'true' } }, h('h3', {}, 'Testing tools'), h('p', {}, `For checking the two-day mastery rule. This tab's pretend date: ${fmtDay(E.dayKey(now()))}${shifted() ? ` (moved ${Math.round(shifted() / 86400000)} days ahead)` : ''}. It resets when the tab closes.`),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'tomorrow' }, onclick: () => { shiftDays(1); dashboardView(root, { onBack, tools }); } }, 'Pretend it is one day later'),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'realtime' }, onclick: () => { shiftDays(0); dashboardView(root, { onBack, tools }); } }, 'Back to the real date')) : null));
  clear(root).append(body);
  window.onbeforeprint = printOther; window.onafterprint = dropOther;
  return { showFact };
}
/** One operation's report: tiles, plan, mastery grid with fact histories, review list, charts, sessions, assessments. */
function opReport(db, op, t) {
  const sum = E.summary(db, t), ps = E.planStatus(db, t);
  const goalSec = Math.round(sum.goalMs / 100) / 10;
  const hold = E.newFactHold(db, t, db.settings.size);
  const from = new Date(`${ps.startDay}T12:00:00`).getTime();
  const rows = E.dayRows(db, from, from + (Math.max(BREAK_DAYS, ps.days) - 1) * 86400000);
  const today = E.dayRows(db, t, t)[0];
  const detail = h('div', { class: 'fact-detail', role: 'region', 'aria-live': 'polite', 'aria-label': 'Fact history' }, h('p', { class: 'muted' }, 'Choose a fact in the grid to see its history.'));

  function showFact(id) {
    const f = E.getFact(id), r = db.facts[id] || E.blankRecord(id), st = E.statusOf(r);
    clear(detail).append(
      h('h3', {}, E.factFull(f)), h('p', { class: `pill st-${st}` }, STATUS[st].name),
      h('dl', { class: 'facts-dl' },
        ...[['Times asked', r.attempts], ['Right on the first try', r.attempts ? `${r.firstCorrect} (${Math.round((r.firstCorrect / r.attempts) * 100)}%)` : '0'],
          ['Correct, independent', r.independentCorrect], ['Correct with help', r.assisted], ['Wrong answers', r.incorrect],
          ['Independent answers in a row', r.streak], [r.indDays.length >= store.CAPS.factDays ? `Days with an independent answer (the latest ${store.CAPS.factDays})` : 'Days with an independent answer', r.indDays.length ? r.indDays.map(fmtDay).join(', ') : '–'], ['Independent answers in mixed practice', r.mixedCorrect],
          ['Average time', fmtTime(r.rtCount ? r.rtTotal / r.rtCount : null)], ['Last time', fmtTime(r.rtLast || null)], ['Best time', fmtTime(r.rtBest || null)],
          ['Average recall time (typing taken out)', fmtTime(r.recallCount ? r.recallTotal / r.recallCount : null)], [`Automatic (last ${E.CONFIG.fluency.run} answers alone, each within ${goalSec} s)`, E.isFluent(r, sum.goalMs) ? 'Yes' : 'Not yet'],
          ['Last practiced', when(r.lastPracticed)], ['Next review', r.attempts ? (r.nextReview <= t ? 'Due now' : fmtDay(E.dayKey(r.nextReview))) : '–'], ['Times mastery was lost', r.lapses],
        ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
      r.history.length ? scrollBox(`Answer history for ${E.factWords(f)}`, h('table', { class: 'table' }, h('caption', {}, `Last ${r.history.length} answers (newest first)`),
        h('thead', {}, h('tr', {}, ['When', 'Result', 'Answer', 'Time', 'Recall', 'Where', 'Mixed'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, r.history.slice().reverse().map(([at, k, ms, game, mixed, given, recall]) => h('tr', {}, h('td', {}, when(at)), h('td', {}, KIND[k]), h('td', {}, given === -1 ? 'skipped' : String(given)), h('td', {}, fmtTime(ms)), h('td', {}, k === 'i' ? fmtTime(Number.isFinite(recall) ? recall : E.recallMs(ms, given)) : '–'), h('td', {}, (Object.hasOwn(WHERE, game) ? WHERE[game] : game) || '–'), h('td', {}, mixed ? 'Yes' : 'No'))))))
        : h('p', { class: 'muted' }, 'This fact has not been practiced yet.'));
    grid.querySelectorAll('[aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    grid.querySelector(`[data-fact="${id}"]`)?.setAttribute('aria-pressed', 'true');
  }

  const grid = h('table', { class: 'grid' }, h('caption', { class: 'sr-only' }, op === 'div' ? 'Division mastery grid: each row is one divisor, 1 to 12, and each cell shows the number divided' : 'Multiplication mastery grid, 1 to 12'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, op === 'div' ? '÷' : '×'), Array.from({ length: 12 }, (_, i) => h('th', { scope: 'col' }, i + 1)))),
    h('tbody', {}, Array.from({ length: 12 }, (_, i) => h('tr', {}, h('th', { scope: 'row' }, i + 1), Array.from({ length: 12 }, (_, j) => {
      const id = E.gridId(op, i + 1, j + 1), st = E.statusOf(db.facts[id]), quick = E.isFluent(db.facts[id], sum.goalMs);
      return h('td', {}, h('button', { type: 'button', class: `cell st-${st}${quick ? ' is-fluent' : ''}`, dataset: { fact: id, status: st, fluent: String(quick) }, 'aria-pressed': 'false', 'aria-label': `${E.factWords(E.getFact(id))}: ${STATUS[st].name}${quick ? ', automatic' : ''}`, onclick: () => showFact(id) }, h('span', { class: 'cell-n' }, (i + 1) * (j + 1)), h('span', { class: 'cell-m', 'aria-hidden': 'true' }, STATUS[st].mark + (quick ? '⚡' : ''))));
    })))));

  const review = E.needsReview(db, t, 24);
  const nodes = [
    h('div', { class: 'tiles' },
      tile('Overall mastery', `${sum.masteryPercent}%`, `${sum.counts.mastered} of 144 facts`, 'mastery'),
      tile('Facts practiced', `${144 - sum.counts.new}`, `of 144 (${sum.seenPercent}%)`, 'seen'),
      tile('Right on the first try', sum.firstTryPercent === null ? '–' : `${sum.firstTryPercent}%`, `${sum.firstCorrect} of ${sum.attempts} questions`, 'firsttry'),
      tile('Independent / with help', `${sum.independent} / ${sum.assisted}`, `${sum.incorrect} wrong answers`, 'indep'),
      tile('Average answer time', fmtTime(sum.avgMs), 'independent correct answers', 'avg'),
      tile('Recall accuracy', `${sum.accuratePercent}%`, `${sum.accurate} of 144 facts answered alone the last time`, 'accuracy'),
      tile('Automatic facts', `${sum.fluent} of 144`, `recalled within ${goalSec} s, ${E.CONFIG.fluency.run} times running`, 'fluent'),
      tile('Average recall time', fmtTime(sum.avgRecallMs), 'time to start typing a correct answer', 'recall'),
      tile('Retention checks', ps.retention.checks ? `${ps.retention.kept} of ${ps.retention.checks}` : '–', 'mastered facts still answered alone', 'retention'),
      tile('Today', `${today.minutes} min`, `${today.attempts} questions${today.accuracy === null ? '' : `, ${today.accuracy}% first try`}`, 'today'),
      tile('Due for review', String(sum.dueNow), 'facts ready to practice again', 'due')),

    h('h2', {}, `${ps.days}-day mastery plan`),
    h('p', { class: 'plan-status', dataset: { planDay: String(ps.day), onTrack: String(ps.onTrack), finished: String(ps.finished) } },
      ps.finished ? 'All 144 facts are mastered. Daily challenges now keep them fresh with retention checks.'
        : !ps.seen ? 'The plan starts with the first daily challenge.'
          : `${ps.over ? `Day ${ps.day} (the ${ps.days}-day plan has ended)` : `Day ${ps.day} of ${ps.days}`}. Facts started: ${ps.seen} of 144 (target by today ${ps.targetSeen}). Mastered: ${ps.mastered} of 144 (target by today ${ps.targetMastered}). ${ps.onTrack ? 'On track.' : 'Behind the plan: a standard daily challenge each day is the fastest way to catch up.'}`),
    // New facts are being slowed (CONFIG.plan.holdNewAbove): say so, with the number, so a grown-up knows why.
    hold.held ? h('p', { class: 'plan-hold', dataset: { hold: String(hold.missed) } }, `New facts are slowed while ${hold.missed} missed facts get extra practice. A few new facts are still added every few days. Missed facts are listed under "Facts needing review" below.`) : null,
    h('p', { class: 'muted' }, `The plan introduces every fact by day ${ps.introduceByDay} and leaves the remaining days for finishing mastery and re-checking mastered facts. Targets assume one standard daily challenge a day; the short challenge covers less each day.`),
    scrollBox('Plan, day by day', h('table', { class: 'table', dataset: { table: 'plan' } }, h('caption', {}, 'Plan, day by day'),
      h('thead', {}, h('tr', {}, ['Day', 'Practiced', 'Facts started', 'Target', 'Mastered', 'Target', 'Retention checks', 'Minutes'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ps.rows.map((r) => h('tr', { dataset: { planRow: String(r.n) }, class: r.n === ps.day ? 'is-today' : '' }, h('th', { scope: 'row' }, `Day ${r.n} · ${fmtDay(r.day)}`),
        h('td', {}, r.future ? '' : r.practiced ? `${r.questions} questions${r.sessions ? `, ${r.sessions} session${r.sessions === 1 ? '' : 's'}` : ''}` : 'No practice'),
        h('td', {}, r.seen === null ? '–' : r.seen), h('td', {}, r.targetSeen), h('td', {}, r.mastered === null ? '–' : r.mastered), h('td', {}, r.targetMastered),
        h('td', {}, r.retChecks ? `${r.retKept} of ${r.retChecks} kept` : '–'), h('td', {}, r.practiced ? r.minutes : '–')))))),

    h('h2', {}, 'Mastery grid'),
    h('p', { class: 'muted' }, 'Mastered means at least 3 correct answers in a row with no help, on at least 2 different days, with at least 1 during mixed practice. Choose a fact for its history. Speed is reported separately: ⚡ marks a fact that is also automatic, and it never changes mastery.'),
    h('ul', { class: 'legend' }, Object.entries(STATUS).map(([k, v]) => h('li', {}, h('span', { class: `cell st-${k} sample`, 'aria-hidden': 'true' }, v.mark), ` ${v.name} (${sum.counts[k]})`))),
    h('div', { class: 'grid-wrap' }, scrollBox('Mastery grid', grid, 'grid-scroll'), detail),

    h('h2', {}, 'Facts needing review'),
    review.length ? h('ul', { class: 'review-list' }, review.map((id) => { const f = E.getFact(id), r = db.facts[id]; return h('li', {}, h('button', { type: 'button', class: 'linkish', onclick: () => { showFact(id); detail.scrollIntoView({ block: 'nearest' }); } }, E.factFull(f)), h('span', {}, r.incorrect + r.assisted ? ` missed ${r.incorrect}, helped ${r.assisted}` : ' due for review')); }))
      : h('p', { class: 'muted' }, sum.attempts ? 'No facts need extra review right now.' : 'No practice recorded yet.'),

    h('h2', {}, 'Two-week progress'),
    h('p', { class: 'muted' }, `Day 1 is the first day of practice (${fmtDay(rows[0].day)}).`),
    h('div', { class: 'charts' },
      chart('Facts mastered, running total', rows, (r) => (r.attempts || r.mastered ? r.mastered : null), { kind: 'line', max: 144 }),
      chart('Daily first-try accuracy', rows, (r) => r.accuracy, { unit: '%', max: 100 }),
      chart('Answer time trend', rows, (r) => (r.avgMs === null ? null : Math.round(r.avgMs / 100) / 10), { kind: 'line', unit: 'seconds' }),
      chart(`Independent answers recalled within ${goalSec} s`, rows, (r) => r.fastPercent, { unit: '%', max: 100 }),
      chart('Daily practice time', rows, (r) => (r.activeMs ? r.minutes : null), { unit: 'minutes' })),
    scrollBox('Day by day', h('table', { class: 'table', dataset: { table: 'days' } }, h('caption', {}, 'Day by day'),
      h('thead', {}, h('tr', {}, ['Day', 'Minutes', 'Questions', 'First try', 'Independent', 'With help', 'Wrong answers', 'Avg time', 'Within goal', 'Mastered'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map((r, i) => h('tr', { dataset: { day: r.day } }, h('th', { scope: 'row' }, `Day ${i + 1} · ${fmtDay(r.day)}`), h('td', {}, r.minutes), h('td', {}, r.attempts), h('td', {}, r.accuracy === null ? '–' : `${r.accuracy}%`), h('td', {}, r.independent), h('td', {}, r.assisted), h('td', {}, r.incorrect), h('td', {}, fmtTime(r.avgMs)), h('td', {}, r.fastPercent === null ? '–' : `${r.fastPercent}%`), h('td', {}, r.attempts || r.mastered ? r.mastered : '–')))))),

    h('h2', {}, 'Session history'),
    db.sessions.length ? scrollBox('Session history', h('table', { class: 'table', dataset: { table: 'sessions' } },
      h('thead', {}, h('tr', {}, ['When', 'Session', 'Game', 'Questions', 'First try', 'With help', 'Check', 'Minutes'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, db.sessions.slice().reverse().map((s) => h('tr', {}, h('td', {}, when(s.at)), h('td', {}, s.type === 'daily' ? (s.unfinished ? 'Daily challenge (not finished)' : 'Daily challenge') : 'Free play'), h('td', {}, Object.hasOwn(GAME_NAMES, s.game) ? GAME_NAMES[s.game] : '–'), h('td', {}, s.asked), h('td', {}, s.asked ? `${s.firstCorrect} (${Math.round((s.firstCorrect / s.asked) * 100)}%)` : '–'), h('td', {}, s.assisted), h('td', {}, s.check ? `${s.check.correct} of ${s.check.total}` : '–'), h('td', {}, Math.round(s.activeMs / 6000) / 10))))))
      : h('p', { class: 'muted' }, 'No sessions finished yet.'),

    h('h2', {}, 'Assessment scores'),
    db.assessments.length ? h('p', { class: 'muted', dataset: { note: 'assessment-history' } }, `This list keeps about the latest ${store.CAPS.parts} parts of the full assessment (fewer when the parts are long: ${store.CAPS.partItems} answers in all), about the latest ${store.CAPS.timed} timed rounds (fewer when the rounds are long: ${store.CAPS.timedItems} answers in all) and about the latest ${store.CAPS.assessments} daily Quick Checks. Each kind is counted on its own, so none crowds out another. Older ones are let go, oldest first, so the saved data stays small.`) : null,
    db.assessments.length ? scrollBox('Assessment scores', h('table', { class: 'table', dataset: { table: 'assessments' } },
      h('thead', {}, h('tr', {}, ['When', 'Assessment', 'Score', 'Percent', 'Time', 'Correct per minute', 'Missed facts'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, db.assessments.slice().reverse().map((a) => h('tr', { dataset: { assessment: a.id } }, h('td', {}, when(a.at)), h('td', {}, a.label), h('td', {}, `${a.correct} of ${a.total}`), h('td', {}, `${a.percent}%`), h('td', {}, Number.isFinite(a.seconds) ? fmtClock(a.seconds) : '–'), h('td', {}, a.perMinute ?? '–'), h('td', {}, a.missed.length ? a.missed.map((id) => E.factText(E.getFact(id)).replace(/ /g, '')).join(', ') : 'None'))))))
      : h('p', { class: 'muted' }, 'No assessments yet. The daily challenge ends with a short check, and the full assessment is on the Math Arcade home screen.'),

  ];
  return { nodes, showFact };
}


function saveFile(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function backupButton() {
  return h('button', { class: 'btn', type: 'button', dataset: { act: 'backup' }, onclick: () => saveFile(store.exportText(), 'math-arcade-progress.json', 'application/json') }, 'Save a backup file');
}
/** A button that asks before it acts: the question and two answers take its place, and focus follows. */
function confirmButton({ act, label, ask, yes, no, run, danger = false }) {
  const wrap = h('span', { class: 'confirm' });
  const first = h('button', { class: `btn${danger ? ' btn-danger' : ''}`, type: 'button', dataset: { act }, onclick: () => {
    const keep = h('button', { class: 'btn', type: 'button', dataset: { act: `${act}-no` }, onclick: () => { clear(wrap).append(first); first.focus(); } }, no);
    clear(wrap).append(h('span', { role: 'alert' }, ask), h('button', { class: `btn${danger ? ' btn-danger' : ''}`, type: 'button', dataset: { act: `${act}-yes` }, onclick: run }, yes), keep);
    keep.focus();
  } }, label);
  wrap.append(first);
  return wrap;
}
export function resetButton(after) {
  // Two steps, so progress cannot be erased by one stray tap. The sound engine follows the settings that come back.
  return confirmButton({ act: 'reset', label: 'Erase all progress', ask: 'Erase all Math Arcade progress on this device? ', yes: 'Yes, erase it', no: 'Keep it', danger: true,
    run: () => { const db = store.reset(); store.save(); audio.configure(db.settings); after(); } });
}

const fmtInfoDay = (key) => (key ? fmtDay(key) : 'none');
/**
 * Restore from a backup file, in two steps. Choosing a file changes nothing: the file is read and checked, and a file
 * that is not a usable backup is refused with the reason. A usable one is shown beside what is on this device, and
 * only "Replace" swaps the progress. Everything is on the page (no pop-up), and focus moves with each step.
 */
export function restorePanel({ onDone }) {
  const msg = h('p', { class: 'restore-msg', role: 'alert' });
  const box = h('div', { class: 'restore-confirm', hidden: true });
  const input = h('input', { type: 'file', accept: 'application/json,.json', dataset: { act: 'restore' } });
  const say = (text, bad) => { msg.textContent = text; msg.dataset.kind = bad ? 'error' : 'ok'; input.setCustomValidity(bad ? text : ''); };
  const cancel = (text = '') => { clear(box); box.hidden = true; input.value = ''; say(text, false); input.focus(); };
  input.addEventListener('change', async () => {
    const file = input.files[0];
    // A previous selection can finish reading after the next one, especially on cloud drives.
    const current = () => input.isConnected && input.files[0] === file;
    clear(box); box.hidden = true; say('', false);
    if (!file) return;
    let read;
    try {
      if (file.size > store.CAPS.backupChars * 4) throw new Error('That file is too big to be a Math Arcade backup. Nothing was changed.');
      const text = await file.text();
      if (!current()) return;
      read = store.readBackup(text);
    } catch (err) {
      if (!current()) return;
      say(err && err.message ? err.message : 'That file is not a Math Arcade backup.', true);
      input.value = ''; input.focus(); return;
    }
    const here = store.describe(store.load()), there = read.info;
    const row = (label, a, b) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, String(a)), h('td', {}, String(b)));
    const title = h('h3', { tabindex: '-1' }, 'Replace the progress on this device?');
    clear(box).append(title,
      h('p', {}, 'Restoring swaps everything saved here for what is in the file. This cannot be undone, so save a backup file of this device first if you may want it back.'),
      scrollBox('What is in the file and what is on this device', h('table', { class: 'table restore-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'In the file'), h('th', { scope: 'col' }, 'On this device now'))),
        h('tbody', {}, row('Facts practiced', there.practiced, here.practiced), row('Facts mastered', there.mastered, here.mastered), there.divPracticed || here.divPracticed ? [row('Division facts practiced', there.divPracticed || 0, here.divPracticed || 0), row('Division facts mastered', there.divMastered || 0, here.divMastered || 0)] : null, row('Stars', there.stars, here.stars), row('Sessions', there.sessions, here.sessions),
          row('Days practiced', there.daysPracticed, here.daysPracticed), row('Last day practiced', fmtInfoDay(there.lastDay), fmtInfoDay(here.lastDay)), row('Nickname', there.nickname || 'none', here.nickname || 'none')))),
      read.fixed ? h('p', { dataset: { note: 'fixed' } }, 'Some values in the file were not valid (for example, a number written as text). They will be set right as the file is restored.') : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-danger', type: 'button', dataset: { act: 'restore-yes' }, onclick: () => {
          let db;
          try { db = store.restore(read.state); } catch (err) { cancel(''); say(err && err.message ? err.message : 'The backup could not be restored. Nothing was changed.', true); return; }
          audio.configure(db.settings);   // the sound engine follows the restored settings at once
          onDone();
        } }, 'Replace the progress on this device'),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'restore-no' }, onclick: () => cancel('Nothing was changed.') }, 'Keep what is here')));
    box.hidden = false;
    // The comparison table wraps to fit; its box is a Tab stop only when it really has to be scrolled (a very long
    // nickname on a narrow phone), so the keyboard goes from the question straight to its two buttons.
    const tbox = box.querySelector('.table-scroll');
    if (tbox.scrollWidth <= tbox.clientWidth + 1) tbox.removeAttribute('tabindex');
    title.focus();
  });
  return h('div', { class: 'restore' }, h('label', {}, 'Restore from a backup file ', input), msg, box);
}
