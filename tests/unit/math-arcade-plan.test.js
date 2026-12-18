// Math Arcade audit corrections (D61): the 14-day mastery plan proved by seeded simulations, fluency kept apart from
// accuracy, coaching that cannot be escaped by restarting a question, retention checks and the plan report.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../games/math-arcade/engine.js';
import { simulate, sweep, START } from '../lib/arcade-sim.js';

const DAY = 86400000;
const T0 = new Date(2026, 11, 21, 10, 0, 0).getTime();
const right = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer, now, ms: 2500, ...o });
const wrong = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer + 1, now, ms: 2500, ...o });

/** Mastery re-derived from the answer history alone, without trusting the engine's own flags. */
function provenMastered(r) {
  const run = [];
  for (let i = r.history.length - 1; i >= 0 && r.history[i][1] === 'i'; i--) run.push(r.history[i]);
  return run.length >= 3 && new Set(run.map((e) => E.dayKey(e[0]))).size >= 2 && run.some((e) => e[4] === 1);
}

test('the mastery rule itself is unchanged', () => {
  assert.deepEqual(E.CONFIG.mastery, { independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true });
  const s = E.blankState();
  right(s, '7x8', T0, { mixed: true }); right(s, '7x8', T0 + 1000, { mixed: true }); right(s, '7x8', T0 + 2000, { mixed: true });
  assert.equal(s.facts['7x8'].mastered, false, 'three answers on one day are not mastery');
  right(s, '7x8', T0 + DAY);
  assert.equal(s.facts['7x8'].mastered, true);
});

test('a perfect learner masters all 144 facts within 14 standard daily sessions (30 seeded runs)', () => {
  const r = sweep({ size: 'standard', days: 14, accuracy: 1, ms: 3000 }, 30);
  assert.equal(r.min, 144, `every run reaches 144 (lowest ${r.min})`);
  assert.ok(r.latestDoneDay <= 14, `done by day ${r.latestDoneDay}`);
  assert.ok(r.latestDoneDay <= 9, `with days to spare for retention checks (day ${r.latestDoneDay})`);
  for (const run of r.runs) {
    assert.equal(run.minQuestions, 64, 'no session shrinks: 54 practice questions and a 10-question check every day');
    const again = simulate({ size: 'standard', seed: run.seed });
    assert.deepEqual(again.daily, run.daily, 'the same seed repeats the same two weeks exactly');
  }
});

test('simulated mastery is genuine: re-derived from each fact\'s history', () => {
  for (const seed of [1, 7, 19]) {
    const { state } = simulate({ size: 'standard', seed });
    for (const f of E.FACTS) {
      const r = state.facts[f.id];
      assert.ok(r && r.mastered, `${f.id} mastered (seed ${seed})`);
      assert.ok(provenMastered(r), `${f.id}: at least 3 independent answers in a row, on 2 days, 1 in mixed practice`);
      assert.equal(r.assisted + r.incorrect, 0);
    }
  }
});

test('the short session also finishes the plan for a perfect learner, and missed days are absorbed', () => {
  const short = sweep({ size: 'short', days: 14 }, 30);
  assert.equal(short.min, 144, `short sessions: lowest ${short.min}`);
  assert.ok(short.runs.every((x) => x.minQuestions === 34), 'short sessions keep their full length too');
  const gaps = sweep({ size: 'standard', days: 14, skip: [4, 9] }, 30);
  assert.equal(gaps.min, 144, 'two missed days still leave time');
});

test('a learner who makes mistakes keeps full sessions and is never marked mastered without proof', () => {
  const r = simulate({ size: 'standard', seed: 5, accuracy: 0.85 });
  assert.ok(r.daily.every((d) => d.practice >= 54), 'missed facts add questions, never remove them');
  assert.ok(r.mastered > 100 && r.mastered <= 144);
  for (const f of E.FACTS) { const rec = r.state.facts[f.id]; if (rec && rec.mastered) assert.ok(provenMastered(rec), f.id); }
});

test('unused room goes to facts approaching mastery, overdue reviews and retention checks', () => {
  const { state, end } = simulate({ size: 'standard', seed: 3, days: 4 });
  const now = START + 4 * DAY;
  const g = E.groups(state, now);
  assert.ok(g.advance.length > 0 && g.fresh.length > 0 && g.mastered.length + g.masteredDue.length > 0);
  const s = E.buildSession(state, now, { seed: 9 });
  const ids = (key) => s.queue.filter((q) => q.part === key).map((q) => q.id);
  assert.equal(s.queue.length, 54);
  assert.ok(g.advance.every((id) => s.queue.some((q) => q.id === id && q.mixed)), 'every fact one day from mastery is asked today, among other facts');
  assert.ok(ids('warmup').every((id) => g.advance.includes(id)), 'the warm-up is made of facts close to mastery');
  const retention = ids('mixed').filter((id) => state.facts[id]?.mastered);
  assert.ok(retention.length >= Math.round(16 * E.CONFIG.plan.retentionShare), `retention checks on mastered facts (${retention.length})`);
  assert.ok(ids('fresh').length >= 20 && ids('fresh').every((id) => !state.facts[id]), 'new facts keep coming at the planned pace');
  assert.ok(end < now);
  // Everything mastered: the session is all retention checks, still full length.
  const all = simulate({ size: 'standard', seed: 3, days: 10 });
  const late = E.buildSession(all.state, START + 10 * DAY, { seed: 2 });
  assert.equal(late.queue.length, 54);
  assert.ok(late.queue.every((q) => all.state.facts[q.id].mastered));
});

test('the plan is configurable and reports coverage, mastery and retention day by day', () => {
  const { state } = simulate({ size: 'standard', seed: 2, days: 6 });
  const now = START + 5 * DAY + 3600000;
  const ps = E.planStatus(state, now);
  assert.deepEqual([ps.days, ps.introduceByDay, ps.day, ps.daysLeft, ps.rows.length], [14, 8, 6, 8, 14]);
  assert.equal(ps.startDay, E.dayKey(START));
  assert.equal(ps.seen, E.seenCount(state)); assert.equal(ps.mastered, E.masteredCount(state));
  assert.deepEqual([ps.targetSeen, ps.targetMastered], [108, Math.ceil((144 * 5) / 13)]);
  assert.equal(ps.onTrack, true);
  assert.deepEqual(ps.rows.slice(0, 6).map((r) => r.practiced), [true, true, true, true, true, true]);
  assert.ok(ps.rows.slice(6).every((r) => r.future && !r.practiced && r.seen === null));
  for (const r of ps.rows.slice(0, 6)) { const d = state.days[r.day]; assert.deepEqual([r.seen, r.mastered, r.questions, r.sessions], [d.seen, d.mastered, d.attempts, 1]); }
  assert.ok(ps.rows[5].seen >= ps.rows[5].targetSeen && ps.rows[5].mastered >= ps.rows[5].targetMastered);
  assert.equal(ps.rows[13].targetSeen, 144); assert.equal(ps.rows[13].targetMastered, 144); assert.equal(ps.rows[7].targetSeen, 144);
  const checks = Object.values(state.days).reduce((n, d) => n + d.retChecks, 0), kept = Object.values(state.days).reduce((n, d) => n + d.retKept, 0);
  assert.ok(checks > 0);
  assert.deepEqual(ps.retention, { checks, kept, percent: 100 });
  // A learner who stopped after two days is behind by day 6.
  const slow = simulate({ size: 'short', seed: 2, days: 2 }).state;
  const behind = E.planStatus(slow, now);
  assert.equal(behind.onTrack, false); assert.equal(behind.daysPracticed, 2);
  // Another length, chosen by a grown-up.
  state.goal = { startDay: E.dayKey(START), days: 21 };
  const longer = E.planStatus(state, now);
  assert.deepEqual([longer.days, longer.introduceByDay, longer.rows.length], [21, 12, 21]);
  const cfg = { ...E.CONFIG, plan: { ...E.CONFIG.plan, days: 10, introduceByDay: 6 } };
  assert.equal(E.planStatus(E.blankState(), now, cfg).days, 10);
  assert.equal(sweep({ size: 'standard', days: 10, cfg }, 5).min, 144, 'a 10-day plan is reachable at the standard size');
  // The plan begins on the first day of practice for progress saved before the plan existed.
  const old = E.blankState(); right(old, '2x2', T0 - 3 * DAY);
  assert.equal(E.planDay(old, T0), 4);
  assert.deepEqual(E.ensureGoal(old, T0), { startDay: E.dayKey(T0 - 3 * DAY), days: 14 });
});

test('a missed retention check is counted and removes mastery', () => {
  const s = E.blankState();
  right(s, '6x7', T0, { mixed: true }); right(s, '6x7', T0 + 1000, { mixed: true }); right(s, '6x7', T0 + DAY, { mixed: true });
  assert.equal(s.facts['6x7'].mastered, true);
  right(s, '6x7', T0 + 3 * DAY, { mixed: true });
  wrong(s, '6x7', T0 + 5 * DAY, { mixed: true });
  assert.deepEqual([E.dayLog(s, T0 + 3 * DAY).retChecks, E.dayLog(s, T0 + 3 * DAY).retKept], [1, 1]);
  assert.deepEqual([E.dayLog(s, T0 + 5 * DAY).retChecks, E.dayLog(s, T0 + 5 * DAY).retKept], [1, 0]);
  assert.equal(s.facts['6x7'].mastered, false);
  assert.ok(E.groups(s, T0 + 5 * DAY + 1000).missed.includes('6x7'), 'and the fact goes back to the top of the list');
});

test('fluency is tracked apart from accuracy and never changes mastery', () => {
  const slow = E.blankState(), fast = E.blankState();
  for (const [s, ms, keyMs] of [[slow, 9000, 8200], [fast, 2600, 1800]]) {
    right(s, '7x8', T0, { mixed: true, ms, keyMs }); right(s, '7x8', T0 + 60000, { mixed: true, ms, keyMs }); right(s, '7x8', T0 + DAY, { mixed: true, ms, keyMs });
  }
  assert.equal(slow.facts['7x8'].mastered, true, 'a slow, correct learner still masters the fact');
  assert.equal(fast.facts['7x8'].mastered, true);
  assert.equal(E.isFluent(slow.facts['7x8'], 3000), false);
  assert.equal(E.isFluent(fast.facts['7x8'], 3000), true);
  const a = E.summary(slow, T0 + DAY), b = E.summary(fast, T0 + DAY);
  assert.deepEqual([a.counts.mastered, a.accurate, a.fluent, a.avgRecallMs, a.avgMs], [1, 1, 0, 8200, 9000]);
  assert.deepEqual([b.counts.mastered, b.accurate, b.fluent, b.avgRecallMs, b.avgMs], [1, 1, 1, 1800, 2600]);
  assert.deepEqual([E.dayLog(slow, T0).fast, E.dayLog(fast, T0).fast], [0, 2]);
  // The goal is configurable, and applies to answers already recorded.
  slow.settings = { fluencyGoalMs: 9000 };
  assert.equal(E.fluencyGoal(slow), 9000);
  assert.equal(E.summary(slow, T0 + DAY).fluent, 1);
  fast.settings = { fluencyGoalMs: 1000 };
  assert.equal(E.summary(fast, T0 + DAY).fluent, 0);
  assert.equal(E.fluencyGoal({ settings: { fluencyGoalMs: 'soon' } }), E.CONFIG.fluency.goalMs, 'a bad setting falls back to the default');
  // One slow or missed answer ends "automatic" without touching accuracy counts.
  fast.settings = {};
  right(fast, '7x8', T0 + 2 * DAY, { ms: 9000, keyMs: 8000 });
  assert.equal(E.isFluent(fast.facts['7x8'], 3000), false);
  assert.equal(fast.facts['7x8'].mastered, true);
});

test('recall time takes the typing out of the answer time', () => {
  // The first key press is the measure when it was recorded.
  assert.equal(E.recallMs(4000, 56, 2100), 2100);
  assert.equal(E.recallMs(4000, 56, 9999), 4000, 'never more than the whole answer time');
  // Otherwise an allowance for each key: the digits and GO.
  const k = E.CONFIG.fluency.inputMsPerKey;
  assert.equal(E.recallMs(4000, 7, NaN), 4000 - 2 * k);
  assert.equal(E.recallMs(4000, 56, NaN), 4000 - 3 * k);
  assert.equal(E.recallMs(4000, 144, NaN), 4000 - 4 * k);
  assert.equal(E.recallMs(500, 144, NaN), 0);
  // A three-digit answer typed at the same thinking speed is as "automatic" as a one-digit one.
  const s = E.blankState();
  for (let i = 0; i < 3; i++) { right(s, '12x12', T0 + i * 1000, { ms: 2900 + 4 * k }); right(s, '2x3', T0 + i * 1000, { ms: 2900 + 2 * k }); }
  assert.ok(E.isFluent(s.facts['12x12'], 3000) && E.isFluent(s.facts['2x3'], 3000));
  assert.equal(s.facts['12x12'].history[0][6], 2900, 'recall time is stored with each answer');
  // Answers saved before recall time existed are read with the same allowance.
  const old = E.blankState(); right(old, '3x3', T0, { ms: 2000 }); right(old, '3x3', T0 + 1, { ms: 2000 }); right(old, '3x3', T0 + 2, { ms: 2000 });
  for (const e of old.facts['3x3'].history) e.length = 6;
  delete old.facts['3x3'].recallCount; delete old.facts['3x3'].recallTotal; delete old.facts['3x3'].recallLast; delete old.facts['3x3'].openHelp;
  assert.equal(E.isFluent(old.facts['3x3'], 3000), true);
  right(old, '3x3', T0 + DAY, { ms: 2000, mixed: true });
  assert.deepEqual([old.facts['3x3'].recallCount, old.facts['3x3'].openHelp, old.facts['3x3'].mastered], [1, 0, true], 'an older record gains the new fields and keeps its progress');
});

test('coaching left open cannot become an independent answer by restarting the question', () => {
  const s = E.blankState();
  wrong(s, '7x8', T0, { coached: true });
  assert.equal(E.helpOpen(s, '7x8', T0 + 5000), true);
  // The page is refreshed and the same fact is asked as if new: first answer, no "helped" flag.
  const res = right(s, '7x8', T0 + 20000, { first: true, helped: false, mixed: true });
  assert.equal(res.kind, 'assisted');
  const r = s.facts['7x8'];
  assert.deepEqual([r.independentCorrect, r.assisted, r.streak, r.attempts, r.firstCorrect], [0, 1, 0, 2, 1]);
  assert.equal(E.helpOpen(s, '7x8', T0 + 21000), false, 'answering closes the coaching');
  assert.equal(right(s, '7x8', T0 + 60000).kind, 'independent', 'the next time it is asked, it can be earned alone');
  // The same holds in any game, in the checks and in the assessment, inside the window.
  wrong(s, '6x7', T0, { coached: true });
  assert.equal(E.submit(s, '6x7', { answer: 42, now: T0 + 60000, mixed: true, game: 'part' }).kind, 'assisted');
  // After the window the answer shown has had time to fade: the fact is still due, and may be earned alone.
  wrong(s, '9x9', T0, { coached: true });
  assert.equal(E.helpOpen(s, '9x9', T0 + E.CONFIG.helpWindowMs + 1), false);
  assert.equal(right(s, '9x9', T0 + E.CONFIG.helpWindowMs + 1).kind, 'independent');
  // A miss where no coach appears (an assessment) opens nothing.
  wrong(s, '8x8', T0, { coached: false });
  assert.equal(E.helpOpen(s, '8x8', T0 + 1000), false);
  // A second wrong answer keeps it open; a normal coached retry closes it as assisted.
  wrong(s, '4x7', T0, { coached: true }); wrong(s, '4x7', T0 + 1000, { first: false, helped: true, coached: true });
  assert.equal(E.helpOpen(s, '4x7', T0 + 2000), true);
  assert.equal(right(s, '4x7', T0 + 3000, { first: false, helped: true }).kind, 'assisted');
  assert.equal(E.helpOpen(s, '4x7', T0 + 4000), false);
});

test('free play also brings forward facts that are one answer from moving on', () => {
  const { state } = simulate({ size: 'standard', seed: 4, days: 1 });
  const now = START + DAY;
  const seen = {};
  const rand = E.rng(5);
  for (let i = 0; i < 300; i++) { const p = E.pickNext(state, now, { rand }); seen[p.why] = (seen[p.why] || 0) + 1; }
  assert.ok(seen.advance > 100, JSON.stringify(seen));
  assert.ok((seen.new || 0) > 0, 'new facts still appear');
});

test('progress saved by the first version opens unchanged and gains the new fields', () => {
  // A record and a state exactly as production commit 7f4149c saved them: no recall fields, no goal, six-item history rows.
  const s = E.blankState();
  delete s.goal; delete s.freeRun;
  const t = T0 - 3 * DAY;
  s.facts['7x8'] = {
    id: '7x8', attempts: 3, firstCorrect: 3, independentCorrect: 3, incorrect: 0, assisted: 0,
    rtCount: 3, rtTotal: 7500, rtLast: 2400, rtBest: 2400, lastPracticed: t + DAY, nextReview: t + 5 * DAY, level: 3,
    streak: 3, runDays: [E.dayKey(t), E.dayKey(t + DAY)], runMixed: 1, indDays: [E.dayKey(t), E.dayKey(t + DAY)], mixedCorrect: 1,
    mastered: true, masteredAt: t + DAY, lapses: 0, lastKind: 'independent',
    history: [[t, 'i', 2500, 'derby', 0, 56], [t + 1000, 'i', 2600, 'derby', 1, 56], [t + DAY, 'i', 2400, 'galaxy', 0, 56]],
  };
  const before = JSON.parse(JSON.stringify(s.facts['7x8']));
  assert.equal(E.summary(s, T0).counts.mastered, 1, 'the mastered fact is still mastered');
  assert.equal(E.planStatus(s, T0).day >= 1, true, 'the plan reads a state with no goal');
  assert.equal(E.isFluent(s.facts['7x8'], 3000), true, 'speed is read from the old history (answer time less typing time)');
  const r = right(s, '7x8', T0, { mixed: true });
  assert.equal(r.kind, 'independent');
  const now = s.facts['7x8'];
  for (const k of ['independentCorrect', 'attempts', 'streak']) assert.equal(now[k], before[k] + 1, `${k} carries on from the saved value`);
  assert.equal(now.mastered, true);
  assert.equal(now.history.length, 4);
  assert.equal(Number.isFinite(now.recallTotal) && now.openHelp === 0, true, 'the new fields were added');
});
