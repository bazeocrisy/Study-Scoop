// Independent assessment: one fact at a time, a typed number, no hints, no answer choices and no right-or-wrong
// feedback until the end. Used for the short check that ends the daily challenge, for each part of the full
// 144-fact assessment, and for the optional timed fluency round.
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';

/**
 * run = { kind: 'check' | 'part' | 'fluency', items: [ids], answers: [{ id, answer, ms }], seconds?, startedAt }
 * The run object is saved after every answer by `persist`, so a refresh continues at the same question.
 */
export function runQuiz(root, { title, run, persist, onDone, onExit }) {
  const db = store.load();
  const S = { input: '', askedAt: performance.now(), closed: false, locked: false, timer: 0, endsAt: run.seconds ? performance.now() + Math.max(0, run.seconds * 1000 - (run.elapsed || 0)) : 0 };
  const qFact = h('span', { class: 'q-fact' });
  const qAns = h('output', { class: 'q-ans' });
  const count = h('p', { class: 'quiz-count' });
  const clock = h('p', { class: 'quiz-clock', role: 'timer', 'aria-live': 'off' });
  const saved = h('p', { class: 'quiz-saved', role: 'status', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Number pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']) pad.append(h('button', { type: 'button', class: `key key-${k}`, dataset: { k }, 'aria-label': k === 'del' ? 'Erase' : k === 'go' ? 'Enter answer' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'go' ? 'GO' : k));
  const skip = h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'skip' }, onclick: () => answer(null) }, 'I don\'t know yet');
  const view = h('section', { class: 'quiz', dataset: { kind: run.kind } },
    h('header', { class: 'quiz-head' }, h('button', { class: 'btn btn-quiet', type: 'button', dataset: { act: 'leave' }, onclick: () => { close(); onExit(); } }, 'Save and leave'), h('h1', {}, title), run.seconds ? clock : h('span', {})),
    h('p', { class: 'quiz-rule' }, 'On your own: no hints here. Just show what you know.'),
    count,
    h('div', { class: 'quiz-card' }, h('div', { class: 'q-line' }, qFact, h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='), qAns), saved),
    pad, skip);
  clear(root).append(view);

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
  function press(k) {
    audio.unlock();
    if (S.locked || S.closed) return;
    if (k === 'go') { const a = E.parseAnswer(S.input); if (a !== null) answer(a); return; }
    if (k === 'del') S.input = S.input.slice(0, -1);
    else if (S.input.length < 3) S.input = S.input === '0' ? k : S.input + k;
    audio.sfx('tap');
    paint();
  }
  function answer(value) {
    if (S.locked || S.closed) return;
    S.locked = true;   // one answer per question, however fast the taps come
    const id = run.items[run.answers.length], ms = Math.min(E.CONFIG.responseCapMs, performance.now() - S.askedAt);
    // Every assessment answer also updates the fact's learning record: independent when right, a miss when wrong or blank.
    E.submit(db, id, { answer: value, blank: value === null, first: true, helped: false, mixed: true, ms, game: run.kind, now: now() });
    run.answers.push({ id, answer: value, ms: Math.round(ms) });
    E.dayLog(db, now()).activeMs += ms;
    run.elapsed = (run.elapsed || 0) + ms;
    persist();
    S.input = '';
    saved.textContent = 'Saved.';
    if (run.answers.length >= run.items.length) { finish(); return; }
    setTimeout(() => { if (S.closed) return; S.locked = false; S.askedAt = performance.now(); saved.textContent = ''; paint(); }, 180);
  }
  function finish() { close(); onDone(); }
  function tick() {
    if (S.closed || !run.seconds) return;
    const left = Math.max(0, S.endsAt - performance.now());
    clock.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
    if (left <= 0) { finish(); return; }
    S.timer = setTimeout(tick, 250);
  }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) { if (e.target.dataset.k) e.preventDefault(); else return; }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press('go'); }
  }
  function close() { if (S.closed) return; S.closed = true; clearTimeout(S.timer); window.removeEventListener('keydown', onKey); store.save(); }
  window.addEventListener('keydown', onKey);
  paint(); tick();
  return { close };
}

/** Turn a finished run into a stored assessment result. */
export function finishRun(db, run, label) {
  const result = E.scoreAssessment(run.answers);
  const minutes = (run.elapsed || 0) / 60000;
  const a = { id: `a${now()}`, at: now(), kind: run.kind, label, part: run.part ?? null, ...result,
    seconds: Math.round((run.elapsed || 0) / 1000), perMinute: run.kind === 'fluency' && minutes > 0 ? Math.round((result.correct / Math.max(minutes, run.seconds / 60)) * 10) / 10 : null };
  db.assessments.push(a);
  return a;
}

/** The results page for one assessment: score, what was right, and what to practice. */
export function resultView(a, { onBack, backLabel = 'Done' }) {
  const missed = a.items.filter((i) => !i.ok);
  return h('section', { class: 'result' },
    h('h1', {}, a.label),
    h('p', { class: 'result-score' }, h('b', {}, `${a.correct} of ${a.total}`), ` correct (${a.percent}%)`, a.perMinute !== null ? ` · ${a.perMinute} correct per minute` : ''),
    missed.length ? h('div', {}, h('h2', {}, 'Facts to practice'), h('ul', { class: 'result-list' }, missed.map((i) => { const f = E.getFact(i.id); return h('li', {}, h('b', {}, `${f.a} × ${f.b} = ${f.answer}`), h('span', {}, i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`)); })))
      : h('p', { class: 'result-all' }, 'Every answer was correct. Fantastic!'),
    h('details', {}, h('summary', {}, `All ${a.total} answers`), h('ul', { class: 'result-list all' }, a.items.map((i) => { const f = E.getFact(i.id); return h('li', { class: i.ok ? 'ok' : 'no' }, `${i.ok ? '✓' : '✗'} ${f.a} × ${f.b} = ${f.answer}`, i.ok ? '' : i.answer === null ? ' (skipped)' : ` (answered ${i.answer})`); }))),
    h('button', { class: 'btn btn-go', type: 'button', onclick: onBack }, backLabel));
}
