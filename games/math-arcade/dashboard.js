// The grown-up dashboard: every number here is read from the same saved learning records the games write.
import * as E from './engine.js';
import * as store from './store.js';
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
const WHERE = { derby: 'Home Run Derby', galaxy: 'Math Galaxy', racers: 'Multiplication Racers', check: 'Daily check', part: 'Assessment', fluency: 'Timed fluency' };
const when = (t) => (t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–');

function tile(label, value, note, key) { return h('div', { class: 'tile', dataset: { tile: key } }, h('small', {}, label), h('b', {}, value), note ? h('span', {}, note) : null); }

/** A small chart drawn as SVG: bars or a line, with the value printed on each point so it also reads in black and white. */
function chart(title, rows, value, { kind = 'bar', unit = '', max } = {}) {
  const Wd = 560, Ht = 170, pad = 28, vals = rows.map(value), top = max || Math.max(1, ...vals.filter((v) => v !== null));
  const step = (Wd - pad * 2) / rows.length;
  let body = `<line x1="${pad}" y1="${Ht - 30}" x2="${Wd - pad}" y2="${Ht - 30}" stroke="#94a3b8" stroke-width="1.5"/>`, pts = [];
  vals.forEach((v, i) => {
    const x = pad + step * i + step / 2;
    body += `<text x="${x}" y="${Ht - 12}" font-size="11" text-anchor="middle" fill="#475569">${rows[i].day.slice(8)}</text>`;
    if (v === null) return;
    const y = Ht - 30 - (v / top) * (Ht - 62);
    if (kind === 'bar') body += `<rect x="${x - step * 0.32}" y="${y}" width="${step * 0.64}" height="${Ht - 30 - y}" rx="3" fill="#2563eb"/>`;
    else pts.push([x, y]);
    body += `<text x="${x}" y="${y - 5}" font-size="11" font-weight="700" text-anchor="middle" fill="#0f172a">${Math.round(v * 10) / 10}</text>`;
  });
  if (kind === 'line' && pts.length) body += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#2563eb" stroke-width="3"/>` + pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#2563eb"/>`).join('');
  const has = vals.some((v) => v !== null && v > 0);
  return h('figure', { class: 'chart' }, h('figcaption', {}, title, unit ? ` (${unit})` : ''),
    h('div', { html: `<svg viewBox="0 0 ${Wd} ${Ht}" role="img" aria-label="${title}: ${rows.map((r, i) => `${r.day} ${vals[i] === null ? 'no practice' : vals[i]}`).join(', ')}">${body}</svg>` }),
    has ? null : h('p', { class: 'muted' }, 'No practice recorded yet.'));
}

export function dashboardView(root, { onBack, tools }) {
  const db = store.load();
  const t = now(), sum = E.summary(db, t), ps = E.planStatus(db, t);
  const goalSec = Math.round(sum.goalMs / 100) / 10;
  const again = () => dashboardView(root, { onBack, tools });
  const from = new Date(`${ps.startDay}T12:00:00`).getTime();
  const rows = E.dayRows(db, from, from + (Math.max(BREAK_DAYS, ps.days) - 1) * 86400000);
  const today = E.dayRows(db, t, t)[0];
  const detail = h('div', { class: 'fact-detail', role: 'region', 'aria-live': 'polite', 'aria-label': 'Fact history' }, h('p', { class: 'muted' }, 'Choose a fact in the grid to see its history.'));

  function showFact(id) {
    const f = E.getFact(id), r = db.facts[id] || E.blankRecord(id), st = E.statusOf(r);
    clear(detail).append(
      h('h3', {}, `${f.a} × ${f.b} = ${f.answer}`), h('p', { class: `pill st-${st}` }, STATUS[st].name),
      h('dl', { class: 'facts-dl' },
        ...[['Times asked', r.attempts], ['Right on the first try', r.attempts ? `${r.firstCorrect} (${Math.round((r.firstCorrect / r.attempts) * 100)}%)` : '0'],
          ['Correct, independent', r.independentCorrect], ['Correct with help', r.assisted], ['Wrong answers', r.incorrect],
          ['Independent answers in a row', r.streak], ['Days with an independent answer', r.indDays.length ? r.indDays.map(fmtDay).join(', ') : '–'], ['Independent answers in mixed practice', r.mixedCorrect],
          ['Average time', fmtTime(r.rtCount ? r.rtTotal / r.rtCount : null)], ['Last time', fmtTime(r.rtLast || null)], ['Best time', fmtTime(r.rtBest || null)],
          ['Average recall time (typing taken out)', fmtTime(r.recallCount ? r.recallTotal / r.recallCount : null)], [`Automatic (last ${E.CONFIG.fluency.run} answers alone, each within ${goalSec} s)`, E.isFluent(r, sum.goalMs) ? 'Yes' : 'Not yet'],
          ['Last practiced', when(r.lastPracticed)], ['Next review', r.attempts ? (r.nextReview <= t ? 'Due now' : fmtDay(E.dayKey(r.nextReview))) : '–'], ['Times mastery was lost', r.lapses],
        ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
      r.history.length ? h('table', { class: 'table' }, h('caption', {}, `Last ${r.history.length} answers (newest first)`),
        h('thead', {}, h('tr', {}, ['When', 'Result', 'Answer', 'Time', 'Recall', 'Where', 'Mixed'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, r.history.slice().reverse().map(([at, k, ms, game, mixed, given, recall]) => h('tr', {}, h('td', {}, when(at)), h('td', {}, KIND[k]), h('td', {}, given === -1 ? 'skipped' : String(given)), h('td', {}, fmtTime(ms)), h('td', {}, k === 'i' ? fmtTime(Number.isFinite(recall) ? recall : E.recallMs(ms, given)) : '–'), h('td', {}, WHERE[game] || game || '–'), h('td', {}, mixed ? 'Yes' : 'No')))))
        : h('p', { class: 'muted' }, 'This fact has not been practiced yet.'));
    grid.querySelectorAll('[aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    grid.querySelector(`[data-fact="${id}"]`)?.setAttribute('aria-pressed', 'true');
  }

  const grid = h('table', { class: 'grid' }, h('caption', { class: 'sr-only' }, 'Multiplication mastery grid, 1 to 12'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '×'), Array.from({ length: 12 }, (_, i) => h('th', { scope: 'col' }, i + 1)))),
    h('tbody', {}, Array.from({ length: 12 }, (_, i) => h('tr', {}, h('th', { scope: 'row' }, i + 1), Array.from({ length: 12 }, (_, j) => {
      const id = E.factId(i + 1, j + 1), st = E.statusOf(db.facts[id]), quick = E.isFluent(db.facts[id], sum.goalMs);
      return h('td', {}, h('button', { type: 'button', class: `cell st-${st}${quick ? ' is-fluent' : ''}`, dataset: { fact: id, status: st, fluent: String(quick) }, 'aria-pressed': 'false', 'aria-label': `${i + 1} times ${j + 1}: ${STATUS[st].name}${quick ? ', automatic' : ''}`, onclick: () => showFact(id) }, h('span', { class: 'cell-n' }, (i + 1) * (j + 1)), h('span', { class: 'cell-m', 'aria-hidden': 'true' }, STATUS[st].mark + (quick ? '⚡' : ''))));
    })))));

  const review = E.needsReview(db, t, 24);
  const name = db.profile.nickname || 'Your learner';
  const body = h('section', { class: 'dash' },
    h('header', { class: 'dash-head' },
      h('button', { class: 'btn btn-quiet no-print', type: 'button', onclick: onBack }, '‹ Math Arcade'),
      h('h1', {}, 'Grown-up Dashboard'),
      h('button', { class: 'btn no-print', type: 'button', dataset: { act: 'print' }, onclick: () => window.print() }, '🖨 Print report')),
    h('p', { class: 'dash-sub' }, `${name}'s multiplication facts, 1 to 12. Report made ${fmtDay(E.dayKey(t))}. Saved only in this browser.`),
    store.persistent ? null : h('p', { class: 'warn' }, 'This browser is not saving progress (private mode or a blocked setting). The numbers below last only for this visit.'),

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
    h('p', { class: 'muted' }, `The plan introduces every fact by day ${ps.introduceByDay} and leaves the remaining days for finishing mastery and re-checking mastered facts. Targets assume one standard daily challenge a day; the short challenge covers less each day.`),
    h('table', { class: 'table', dataset: { table: 'plan' } }, h('caption', {}, 'Plan, day by day'),
      h('thead', {}, h('tr', {}, ['Day', 'Practiced', 'Facts started', 'Target', 'Mastered', 'Target', 'Retention checks', 'Minutes'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ps.rows.map((r) => h('tr', { dataset: { planRow: String(r.n) }, class: r.n === ps.day ? 'is-today' : '' }, h('th', { scope: 'row' }, `Day ${r.n} · ${fmtDay(r.day)}`),
        h('td', {}, r.future ? '' : r.practiced ? `${r.questions} questions${r.sessions ? `, ${r.sessions} session${r.sessions === 1 ? '' : 's'}` : ''}` : 'No practice'),
        h('td', {}, r.seen === null ? '–' : r.seen), h('td', {}, r.targetSeen), h('td', {}, r.mastered === null ? '–' : r.mastered), h('td', {}, r.targetMastered),
        h('td', {}, r.retChecks ? `${r.retKept} of ${r.retChecks} kept` : '–'), h('td', {}, r.practiced ? r.minutes : '–'))))),

    h('h2', {}, 'Mastery grid'),
    h('p', { class: 'muted' }, 'Mastered means at least 3 correct answers in a row with no help, on at least 2 different days, with at least 1 during mixed practice. Choose a fact for its history. Speed is reported separately: ⚡ marks a fact that is also automatic, and it never changes mastery.'),
    h('ul', { class: 'legend' }, Object.entries(STATUS).map(([k, v]) => h('li', {}, h('span', { class: `cell st-${k} sample`, 'aria-hidden': 'true' }, v.mark), ` ${v.name} (${sum.counts[k]})`))),
    h('div', { class: 'grid-wrap' }, grid, detail),

    h('h2', {}, 'Facts needing review'),
    review.length ? h('ul', { class: 'review-list' }, review.map((id) => { const f = E.getFact(id), r = db.facts[id]; return h('li', {}, h('button', { type: 'button', class: 'linkish', onclick: () => { showFact(id); detail.scrollIntoView({ block: 'nearest' }); } }, `${f.a} × ${f.b} = ${f.answer}`), h('span', {}, r.incorrect + r.assisted ? ` missed ${r.incorrect}, helped ${r.assisted}` : ' due for review')); }))
      : h('p', { class: 'muted' }, sum.attempts ? 'No facts need extra review right now.' : 'No practice recorded yet.'),

    h('h2', {}, 'Two-week progress'),
    h('p', { class: 'muted' }, `Day 1 is the first day of practice (${fmtDay(rows[0].day)}).`),
    h('div', { class: 'charts' },
      chart('Facts mastered, running total', rows, (r) => (r.attempts || r.mastered ? r.mastered : null), { kind: 'line', max: 144 }),
      chart('Daily first-try accuracy', rows, (r) => r.accuracy, { unit: '%', max: 100 }),
      chart('Answer time trend', rows, (r) => (r.avgMs === null ? null : Math.round(r.avgMs / 100) / 10), { kind: 'line', unit: 'seconds' }),
      chart(`Independent answers recalled within ${goalSec} s`, rows, (r) => r.fastPercent, { unit: '%', max: 100 }),
      chart('Daily practice time', rows, (r) => (r.activeMs ? r.minutes : null), { unit: 'minutes' })),
    h('table', { class: 'table', dataset: { table: 'days' } }, h('caption', {}, 'Day by day'),
      h('thead', {}, h('tr', {}, ['Day', 'Minutes', 'Questions', 'First try', 'Independent', 'With help', 'Wrong answers', 'Avg time', 'Within goal', 'Mastered'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map((r, i) => h('tr', { dataset: { day: r.day } }, h('th', { scope: 'row' }, `Day ${i + 1} · ${fmtDay(r.day)}`), h('td', {}, r.minutes), h('td', {}, r.attempts), h('td', {}, r.accuracy === null ? '–' : `${r.accuracy}%`), h('td', {}, r.independent), h('td', {}, r.assisted), h('td', {}, r.incorrect), h('td', {}, fmtTime(r.avgMs)), h('td', {}, r.fastPercent === null ? '–' : `${r.fastPercent}%`), h('td', {}, r.attempts || r.mastered ? r.mastered : '–'))))),

    h('h2', {}, 'Session history'),
    db.sessions.length ? h('table', { class: 'table', dataset: { table: 'sessions' } },
      h('thead', {}, h('tr', {}, ['When', 'Session', 'Game', 'Questions', 'First try', 'With help', 'Check', 'Minutes'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, db.sessions.slice().reverse().map((s) => h('tr', {}, h('td', {}, when(s.at)), h('td', {}, s.type === 'daily' ? 'Daily challenge' : 'Free play'), h('td', {}, GAME_NAMES[s.game] || '–'), h('td', {}, s.asked), h('td', {}, s.asked ? `${s.firstCorrect} (${Math.round((s.firstCorrect / s.asked) * 100)}%)` : '–'), h('td', {}, s.assisted), h('td', {}, s.check ? `${s.check.correct} of ${s.check.total}` : '–'), h('td', {}, Math.round(s.activeMs / 6000) / 10)))))
      : h('p', { class: 'muted' }, 'No sessions finished yet.'),

    h('h2', {}, 'Assessment scores'),
    db.assessments.length ? h('table', { class: 'table', dataset: { table: 'assessments' } },
      h('thead', {}, h('tr', {}, ['When', 'Assessment', 'Score', 'Percent', 'Time', 'Correct per minute', 'Missed facts'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, db.assessments.slice().reverse().map((a) => h('tr', { dataset: { assessment: a.id } }, h('td', {}, when(a.at)), h('td', {}, a.label), h('td', {}, `${a.correct} of ${a.total}`), h('td', {}, `${a.percent}%`), h('td', {}, Number.isFinite(a.seconds) ? fmtClock(a.seconds) : '–'), h('td', {}, a.perMinute ?? '–'), h('td', {}, a.missed.length ? a.missed.map((id) => { const f = E.getFact(id); return `${f.a}×${f.b}`; }).join(', ') : 'None')))))
      : h('p', { class: 'muted' }, 'No assessments yet. The daily challenge ends with a short check, and the full assessment is on the Math Arcade home screen.'),

    h('div', { class: 'no-print' },
      h('h2', {}, 'Settings for grown-ups'),
      h('div', { class: 'settings-grid' },
        h('label', {}, 'Nickname shown in the arcade (stays on this device) ', h('input', { type: 'text', maxlength: '16', value: db.profile.nickname, dataset: { act: 'nickname' }, autocomplete: 'off', onchange: (e) => { db.profile.nickname = e.target.value.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 16); store.save(); } })),
        h('label', {}, 'Daily challenge length ', h('select', { dataset: { act: 'size' }, onchange: (e) => { db.settings.size = e.target.value; store.save(); } },
          h('option', { value: 'standard', selected: db.settings.size === 'standard' }, 'Standard (about 15 to 20 minutes)'), h('option', { value: 'short', selected: db.settings.size === 'short' }, 'Short (about 8 minutes)'))),
        h('label', {}, 'Recall-time goal for "automatic" facts (a report only: practice is never timed) ', h('select', { dataset: { act: 'goal' }, onchange: (e) => { db.settings.fluencyGoalMs = Number(e.target.value); store.save(); again(); } },
          E.CONFIG.fluency.goalChoicesMs.map((ms) => h('option', { value: String(ms), selected: ms === sum.goalMs }, `${ms / 1000} seconds`)))),
        h('label', {}, 'Mastery plan length ', h('select', { dataset: { act: 'plan-days' }, onchange: (e) => { E.ensureGoal(db, now()); db.goal.days = Number(e.target.value); store.save(); again(); } },
          [10, 14, 21, 28].map((n) => h('option', { value: String(n), selected: n === ps.days }, `${n} days`)))),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'plan-restart' }, onclick: () => { db.goal = { startDay: E.dayKey(now()), days: ps.days }; store.save(); again(); } }, 'Start the plan again today (progress is kept)'),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'backup' }, onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })), download: 'math-arcade-progress.json' }); document.body.append(a); a.click(); a.remove(); } }, 'Save a backup file'),
        h('label', {}, 'Restore from a backup file ', h('input', { type: 'file', accept: 'application/json,.json', dataset: { act: 'restore' }, onchange: async (e) => { const file = e.target.files[0]; if (!file) return; try { store.importText(await file.text()); dashboardView(root, { onBack, tools }); } catch { e.target.setCustomValidity('That file is not a Math Arcade backup.'); e.target.reportValidity(); } } })),
        resetButton(() => dashboardView(root, { onBack, tools }))),
      tools ? h('div', { class: 'tools', dataset: { tools: 'true' } }, h('h3', {}, 'Testing tools'), h('p', {}, `For checking the two-day mastery rule. This tab's pretend date: ${fmtDay(E.dayKey(now()))}${shifted() ? ` (moved ${Math.round(shifted() / 86400000)} days ahead)` : ''}. It resets when the tab closes.`),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'tomorrow' }, onclick: () => { shiftDays(1); dashboardView(root, { onBack, tools }); } }, 'Pretend it is one day later'),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'realtime' }, onclick: () => { shiftDays(0); dashboardView(root, { onBack, tools }); } }, 'Back to the real date')) : null));
  clear(root).append(body);
  return { showFact };
}

function resetButton(after) {
  // Two steps, so progress cannot be erased by one stray tap.
  const wrap = h('span', { class: 'reset' });
  const first = h('button', { class: 'btn btn-danger', type: 'button', dataset: { act: 'reset' }, onclick: () => { clear(wrap).append(h('span', {}, 'Erase all Math Arcade progress on this device? '), h('button', { class: 'btn btn-danger', type: 'button', dataset: { act: 'reset-yes' }, onclick: () => { store.reset(); store.save(); after(); } }, 'Yes, erase it'), h('button', { class: 'btn', type: 'button', onclick: () => clear(wrap).append(first) }, 'Keep it')); } }, 'Erase all progress');
  wrap.append(first);
  return wrap;
}
