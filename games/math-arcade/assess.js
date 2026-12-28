// Independent assessment: one fact at a time, a typed number, no hints, no answer choices and no right-or-wrong
// feedback until the end. Used for the short check that ends the daily challenge, for each part of the full
// 144-fact assessment, and for the optional timed fluency round.
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';
import { paintQuestion } from './question.js';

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
  const db = store.book();   // the book of the operation being tested (multiplication or division)
  const timed = !!run.seconds, limit = timed ? run.seconds * 1000 : Infinity, cap = E.CONFIG.responseCapMs;
  run.elapsed = Math.max(0, Number(run.elapsed) || 0); run.qMs = Math.max(0, Number(run.qMs) || 0);
  const S = { input: '', keyAt: NaN, said: -1, byKeyboard: false, closed: false, locked: false, running: false, last: 0, sinceSave: 0, timer: 0 };
  const qFact = h('span', { class: 'q-fact' });
  const qAns = h('output', { class: 'q-ans' });
  const count = h('p', { class: 'quiz-count' });
  const clock = h('p', { class: 'quiz-clock', role: 'timer', 'aria-live': 'off' });
  const saved = h('p', { class: 'quiz-saved', role: 'status', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Number pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']) pad.append(h('button', { type: 'button', class: `key key-${k}`, dataset: { k }, 'aria-label': k === 'del' ? 'Erase' : k === 'go' ? 'Enter answer' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'go' ? 'GO' : k));
  // After a click or tap on "I don't know yet" focus goes back to the question, so the button cannot be pressed again
  // by accident from the keyboard. (Pressed from the keyboard it keeps focus: that child is moving by keyboard.)
  const skip = h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'skip' }, onclick: (e) => { answer(null); if (e.detail > 0 && !S.closed) qLine.focus({ preventScroll: true }); } }, 'I don\'t know yet');
  const qLine = h('div', { class: 'q-line', role: 'group', 'aria-label': 'Question', tabindex: '-1' }, qFact, h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='), qAns);
  // Each new question is announced to a screen reader ("Question 3 of 10: 7 times 8"); the page never says right or wrong.
  const live = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite', dataset: { live: 'question' } });
  const gate = h('div', { class: 'overlay', hidden: true });
  const view = h('section', { class: 'quiz', dataset: { kind: run.kind, clock: 'stopped' } },
    h('header', { class: 'quiz-head' }, h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'leave' }, onclick: () => { close(); onExit(); } }, 'Save and leave'), h('h1', {}, title), timed ? clock : h('span', {})),
    h('p', { class: 'quiz-rule' }, 'On your own: no hints here. Just show what you know.'),
    count,
    h('div', { class: 'quiz-card' }, qLine, saved),
    pad, skip, live, gate);
  clear(root).append(view);
  // The compact layout (smaller keys, tighter lines: `.is-tight` in arcade.css) is used only when the roomy one does not
  // fit this screen (W2-07, X-04). It is measured, so it follows the window, a turned phone and the "not saving" strip.
  const fit = () => { view.classList.remove('is-tight'); if (view.scrollHeight > view.clientHeight + 1) view.classList.add('is-tight'); };
  new ResizeObserver(fit).observe(view, { box: 'border-box' });   // the screen's room, not the padding the layout itself changes
  document.fonts?.ready.then(() => { if (!S.closed) fit(); });

  const left = () => Math.max(0, limit - run.elapsed);
  function paintClock() { if (!timed) return; const l = Math.ceil(left() / 1000); clock.textContent = `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; view.dataset.left = String(Math.round(left())); }
  function paint() {
    const i = run.answers.length;
    if (i >= run.items.length) return;
    const f = E.getFact(run.items[i]);
    paintQuestion(qLine, f, qAns);
    view.dataset.fact = f.id;
    qAns.textContent = S.input || '\u00a0'; qAns.classList.toggle('empty', !S.input);
    count.textContent = run.kind === 'fluency' ? `Answered: ${i}` : `Question ${i + 1} of ${run.items.length}`;
    pad.querySelector('.key-go').disabled = !S.input;
    if (S.said !== i) {
      S.said = i;
      const words = `${run.kind === 'fluency' ? '' : `Question ${i + 1} of ${run.items.length}: `}${E.factWords(f)}`;
      // Written a moment later (and emptied first), so the first question and a repeated fact are announced too.
      live.textContent = '';
      setTimeout(() => { if (!S.closed && S.said === i) live.textContent = words; }, 60);
    }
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
      h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'start-clock' }, onclick: () => { audio.unlock(); gate.hidden = true; delete view.dataset.gate; start(); qLine.focus({ preventScroll: true }); } }, again ? 'Keep going' : 'Start the clock')));
    gate.hidden = false;
    gate.querySelector('button').focus();
  }

  function press(k) {
    audio.unlock();
    if (S.locked || S.closed || !S.running) return;
    unhint();
    if (k === 'go') { const a = E.parseAnswer(S.input); if (a !== null) answer(a); return; }
    // Recall time is taken at the first digit of the answer that is sent: erasing everything starts it again.
    if (k === 'del') { S.input = S.input.slice(0, -1); if (!S.input) S.keyAt = NaN; }
    else if (S.input.length < 3) { if (!S.input && Number.isNaN(S.keyAt)) { advance(); S.keyAt = Math.max(1, run.qMs); } S.input = S.input === '0' ? k : S.input + k; }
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
    run.qMs = 0; S.keyAt = NaN; S.sinceSave = 0;
    persist();
    S.input = '';
    delete saved.dataset.hint;
    saved.textContent = 'Saved.';
    if (run.answers.length >= run.items.length) { finish(); return; }
    setTimeout(() => { if (S.closed) return; S.locked = false; saved.textContent = ''; paint(); }, 180);
  }
  function finish() { close(); onDone(); }
  // Keys. Enter with an answer typed ALWAYS sends that typed answer, whatever has focus ("I don't know yet", "Save and
  // leave" and a number-pad key included): it can never press a button instead. Enter with nothing typed does nothing,
  // unless the learner moved to a button with Tab: then Enter (or Space) presses that button, as on any page; holding
  // the key down presses it once, not again and again. A number-pad key reached with Tab is pressed by Space, and by
  // Enter while nothing is typed; a pad key that only has focus because it was clicked or tapped never captures Enter
  // (click 5, click 6, press Enter means "send 56").
  // The one rule for "I don't know yet" and "Save and leave" (W1-02): Enter and Space press a focused button ONLY while
  // no digits are typed. While digits are typed a key never throws the answer away: Enter sends it (as everywhere),
  // and Space does not press the button but says why, on the screen and to a screen reader: "Press GO to send your
  // answer, or clear it first." (the line under the question; it goes with the next key or tap). A click or tap on
  // the button always presses it.
  function onKey(e) {
    if (e.key === 'Tab') S.byKeyboard = true;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!gate.hidden) return;                            // the ready card uses its own button
    const t = e.target, button = t instanceof HTMLButtonElement, padKey = button && t.dataset.k;
    if (padKey && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();                                // handled here, once (the browser's own click is cancelled)
      if (!e.repeat) press(e.key === 'Enter' && (S.input || !S.byKeyboard) ? 'go' : padKey);
      return;
    }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter') {
      // a button chosen with Tab, nothing typed: Enter presses it (the browser's own click), once however long it is held
      if (button && !S.input && S.byKeyboard) { if (e.repeat) e.preventDefault(); return; }
      e.preventDefault(); if (!e.repeat) press('go');    // (with nothing typed, GO does nothing)
    } else if (e.key === ' ' && button && S.input) { e.preventDefault(); S.spaceHeld = true; if (!e.repeat) hint(); }
  }
  const HINT = 'Press GO to send your answer, or clear it first.';
  function hint() { if (S.locked || S.closed) return; saved.textContent = ''; saved.dataset.hint = 'true'; requestAnimationFrame(() => { if (saved.dataset.hint) saved.textContent = HINT; }); }
  function unhint() { if (saved.dataset.hint) { delete saved.dataset.hint; saved.textContent = ''; } }
  // Some browsers click a focused button when Space is let go: for a pad key that press was already handled on key
  // down, and for another button with digits typed it is not a press at all.
  function onKeyUp(e) {
    if (e.key !== ' ' || !gate.hidden || !(e.target instanceof HTMLButtonElement)) return;
    if (e.target.dataset.k || S.spaceHeld) e.preventDefault();
    S.spaceHeld = false;
  }
  function onPointer() { S.byKeyboard = false; }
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
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('pointerdown', onPointer, true); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pagehide', onHide);
    persist(); store.save();
    delete window.__arcadeQuiz;
  }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointer, true);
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
    missed.length ? h('div', {}, h('h2', {}, 'Facts to practice'), h('ul', { class: 'result-list' }, missed.map((i) => { const f = E.getFact(i.id); return h('li', {}, h('b', {}, E.factFull(f)), h('span', {}, i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`)); })))
      : h('p', { class: 'result-all' }, 'Every answer was correct. Fantastic!'),
    h('details', {}, h('summary', {}, `All ${a.total} answers`), h('ul', { class: 'result-list all' }, a.items.map((i) => { const f = E.getFact(i.id); return h('li', { class: i.ok ? 'ok' : 'no' }, `${i.ok ? '✓' : '✗'} ${E.factFull(f)}`, i.ok ? '' : i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`); }))),
    h('button', { class: 'btn btn-go', type: 'button', onclick: onBack }, backLabel));
}
