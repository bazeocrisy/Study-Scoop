// Independent assessment: one fact at a time, a typed number, no hints, no answer choices and no right-or-wrong
// feedback until the end. Used for the short check that ends the daily challenge, for each part of the full
// 144-fact assessment, and for the optional timed fluency round.
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';

/**
 * run = { kind: 'check' | 'part' | 'fluency', items: [ids], answers: [{ id, answer, ms }], seconds?, elapsed, qMs }
 *
 * Time. `run.elapsed` is the assessment's own clock, in ms: it runs only while a question is on the screen of a visible
 * page, and it is saved about once a second and whenever the page is hidden or left. So a refresh, a closed tab or
 * "Save and leave" continues from the saved time (a timed round cannot gain time that way), and time away from the
 * page is not counted. `run.qMs` is how long the question now showing has been up. In an untimed part a question
 * counts for at most CONFIG.responseCapMs, so a long walk away does not swell the total. A timed round shows a
 * "ready" card before the clock starts or restarts.
 * The run object is saved after every answer by `persist`, so a refresh continues at the same question.
 */
export function runQuiz(root, { title, run, persist, onDone, onExit }) {
  const db = store.load();
  const timed = !!run.seconds, limit = timed ? run.seconds * 1000 : Infinity, cap = E.CONFIG.responseCapMs;
  run.elapsed = Math.max(0, Number(run.elapsed) || 0); run.qMs = Math.max(0, Number(run.qMs) || 0);
  const S = { input: '', keyAt: 0, closed: false, locked: false, running: false, last: 0, sinceSave: 0, timer: 0 };
  const qFact = h('span', { class: 'q-fact' });
  const qAns = h('output', { class: 'q-ans' });
  const count = h('p', { class: 'quiz-count' });
  const clock = h('p', { class: 'quiz-clock', role: 'timer', 'aria-live': 'off' });
  const saved = h('p', { class: 'quiz-saved', role: 'status', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Number pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']) pad.append(h('button', { type: 'button', class: `key key-${k}`, dataset: { k }, 'aria-label': k === 'del' ? 'Erase' : k === 'go' ? 'Enter answer' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'go' ? 'GO' : k));
  const skip = h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'skip' }, onclick: () => answer(null) }, 'I don\'t know yet');
  const gate = h('div', { class: 'overlay', hidden: true });
  const view = h('section', { class: 'quiz', dataset: { kind: run.kind, clock: 'stopped' } },
    h('header', { class: 'quiz-head' }, h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'leave' }, onclick: () => { close(); onExit(); } }, 'Save and leave'), h('h1', {}, title), timed ? clock : h('span', {})),
    h('p', { class: 'quiz-rule' }, 'On your own: no hints here. Just show what you know.'),
    count,
    h('div', { class: 'quiz-card' }, h('div', { class: 'q-line' }, qFact, h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='), qAns), saved),
    pad, skip, gate);
  clear(root).append(view);

  const left = () => Math.max(0, limit - run.elapsed);
  function paintClock() { if (!timed) return; const l = Math.ceil(left() / 1000); clock.textContent = `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; view.dataset.left = String(Math.round(left())); }
  function paint() {
    const i = run.answers.length;
    if (i >= run.items.length) return;
    const f = E.getFact(run.items[i]);
    qFact.textContent = `${f.a} × ${f.b}`;
    view.dataset.fact = f.id;
    qAns.textContent = S.input || '\u00a0'; qAns.classList.toggle('empty', !S.input);
    count.textContent = run.kind === 'fluency' ? `Answered: ${i}` : `Question ${i + 1} of ${run.items.length}`;
    pad.querySelector('.key-go').disabled = !S.input;
  }

  // ---- the clock ----
  /** Add the time since the last look to the question and to the run, never past the limits. */
  function advance() {
    if (!S.running) return;
    const t = performance.now(), dt = Math.max(0, t - S.last); S.last = t;
    const room = timed ? left() : Math.max(0, cap - run.qMs);
    const add = Math.min(dt, room);
    run.qMs += add; run.elapsed += add; S.sinceSave += add;
    E.dayLog(db, now()).activeMs += add;
  }
  function start() { if (S.closed || S.running) return; S.running = true; S.last = performance.now(); view.dataset.clock = 'running'; tick(); }
  function stop() { advance(); S.running = false; clearTimeout(S.timer); view.dataset.clock = 'stopped'; }
  function tick() {
    if (S.closed || !S.running) return;
    advance(); paintClock();
    if (timed && left() <= 0) { finish(); return; }
    if (S.sinceSave >= 1000) { S.sinceSave = 0; persist(); }
    S.timer = setTimeout(tick, 200);
  }
  /** A timed round never starts or restarts its clock by itself: the learner says when they are ready. */
  function ready(again) {
    stop(); view.dataset.gate = 'true';
    clear(gate).append(h('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Timed round' },
      h('h2', {}, again ? 'Ready to keep going?' : 'Ready?'),
      h('p', {}, again ? `The clock is stopped. You have ${Math.ceil(left() / 1000)} seconds left.` : `You have ${Math.round(limit / 60000 * 10) / 10} minutes. The clock starts when you press the button.`),
      h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'start-clock' }, onclick: () => { audio.unlock(); gate.hidden = true; delete view.dataset.gate; start(); } }, again ? 'Keep going' : 'Start the clock')));
    gate.hidden = false;
    gate.querySelector('button').focus();
  }

  function press(k) {
    audio.unlock();
    if (S.locked || S.closed || !S.running) return;
    if (k === 'go') { const a = E.parseAnswer(S.input); if (a !== null) answer(a); return; }
    if (k === 'del') S.input = S.input.slice(0, -1);
    else if (S.input.length < 3) { if (!S.input && !S.keyAt) { advance(); S.keyAt = run.qMs; } S.input = S.input === '0' ? k : S.input + k; }
    audio.sfx('tap');
    paint();
  }
  function answer(value) {
    if (S.locked || S.closed || !S.running) return;
    advance();
    if (timed && left() <= 0) { finish(); return; }   // time was already up: this answer is not counted
    S.locked = true;   // one answer per question, however fast the taps come
    const id = run.items[run.answers.length], ms = Math.min(cap, run.qMs);
    // Every assessment answer also updates the fact's learning record: independent when right, a miss when wrong or blank.
    E.submit(db, id, { answer: value, blank: value === null, first: true, helped: false, mixed: true, ms, keyMs: value === null ? NaN : S.keyAt, game: run.kind, now: now() });
    run.answers.push({ id, answer: value, ms: Math.round(ms) });
    run.qMs = 0; S.keyAt = 0; S.sinceSave = 0;
    persist();
    S.input = '';
    saved.textContent = 'Saved.';
    if (run.answers.length >= run.items.length) { finish(); return; }
    setTimeout(() => { if (S.closed) return; S.locked = false; saved.textContent = ''; paint(); }, 180);
  }
  function finish() { close(); onDone(); }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!gate.hidden) return;                            // the ready card uses its own button
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) { if (e.target.dataset.k) e.preventDefault(); else return; }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press('go'); }
  }
  // Time away from the page is not assessment time.
  function onVisible() {
    if (S.closed) return;
    if (document.hidden) { stop(); persist(); }
    else if (timed) { if (gate.hidden) ready(true); } else start();
  }
  function onHide() { if (!S.closed) { stop(); persist(); } }
  function close() {
    if (S.closed) return;
    stop(); S.closed = true;
    window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pagehide', onHide);
    persist(); store.save();
    delete window.__arcadeQuiz;
  }
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pagehide', onHide);
  // For testers and auditors: the assessment clock as the page holds it.
  window.__arcadeQuiz = { state: () => ({ kind: run.kind, running: S.running, elapsed: run.elapsed, qMs: run.qMs, left: timed ? left() : null, answered: run.answers.length, total: run.items.length }) };
  paint(); paintClock();
  if (timed && left() <= 0) { setTimeout(() => { if (!S.closed) finish(); }, 0); }
  else if (timed) ready(run.elapsed > 0 || run.answers.length > 0);
  else if (!document.hidden) start();
  return { close };
}

/**
 * Turn a finished run into a stored assessment result.
 *   seconds    the assessment clock when it ended (time on screen; see runQuiz)
 *   perMinute  correct answers for each minute of that time
 *   answered / skipped / unanswered   typed answers, "I don't know yet", and facts the clock never reached
 */
export function finishRun(db, run, label) {
  const result = E.scoreAssessment(run.answers);
  const elapsed = Math.max(0, Number(run.elapsed) || 0), minutes = elapsed / 60000;
  const skipped = run.answers.filter((x) => x.answer === null || x.answer === undefined).length;
  const a = { id: `a${now()}`, at: now(), kind: run.kind, label, part: run.part ?? null, ...result,
    answered: result.total - skipped, skipped, unanswered: run.kind === 'fluency' ? 0 : Math.max(0, run.items.length - run.answers.length),
    seconds: Math.round(elapsed / 1000), elapsedMs: Math.round(elapsed), limitSeconds: run.seconds || null,
    perMinute: elapsed >= 5000 ? Math.round((result.correct / minutes) * 10) / 10 : null };
  db.assessments.push(a);
  return a;
}

export const fmtClock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;

/** The results page for one assessment: score, what was right, and what to practice. */
export function resultView(a, { onBack, backLabel = 'Done' }) {
  const missed = a.items.filter((i) => !i.ok);
  return h('section', { class: 'result' },
    h('h1', {}, a.label),
    h('p', { class: 'result-score' }, h('b', {}, `${a.correct} of ${a.total}`), ` correct (${a.percent}%)`),
    h('p', { class: 'result-time', dataset: { seconds: String(a.seconds), perMinute: String(a.perMinute ?? '') } },
      `Time: ${fmtClock(a.seconds)}${a.limitSeconds ? ` of ${fmtClock(a.limitSeconds)}` : ''}`,
      a.perMinute !== null && a.perMinute !== undefined ? ` · ${a.perMinute} correct per minute` : '',
      a.skipped ? ` · ${a.skipped} skipped` : ''),
    missed.length ? h('div', {}, h('h2', {}, 'Facts to practice'), h('ul', { class: 'result-list' }, missed.map((i) => { const f = E.getFact(i.id); return h('li', {}, h('b', {}, `${f.a} × ${f.b} = ${f.answer}`), h('span', {}, i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`)); })))
      : h('p', { class: 'result-all' }, 'Every answer was correct. Fantastic!'),
    h('details', {}, h('summary', {}, `All ${a.total} answers`), h('ul', { class: 'result-list all' }, a.items.map((i) => { const f = E.getFact(i.id); return h('li', { class: i.ok ? 'ok' : 'no' }, `${i.ok ? '✓' : '✗'} ${f.a} × ${f.b} = ${f.answer}`, i.ok ? '' : i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`); }))),
    h('button', { class: 'btn btn-go', type: 'button', onclick: onBack }, backLabel));
}
