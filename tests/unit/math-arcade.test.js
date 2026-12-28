// Math Arcade: the shared learning engine and the coaching strategies (games/math-arcade/engine.js, strategies.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as E from '../../games/math-arcade/engine.js';
import { strategiesFor, equationsIn } from '../../games/math-arcade/strategies.js';
import { starsFor, tier, SHOP, TROPHIES, buy, equip, checkTrophies } from '../../games/math-arcade/rewards.js';
import { visualSvg } from '../../games/math-arcade/visuals.js';
import { proofreadText } from '../../scripts/proofread.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DAY = 86400000;
const T0 = new Date(2026, 11, 21, 10, 0, 0).getTime();   // first Monday of winter break, 10:00 local
const right = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer, now, ms: 3000, ...o });
const wrong = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer + 1, now, ms: 5000, ...o });

test('all 144 ordered facts exist once and every product is correct', () => {
  assert.equal(E.FACTS.length, 144);
  assert.equal(new Set(E.FACTS.map((f) => f.id)).size, 144);
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) {
    const f = E.getFact(`${a}x${b}`);
    assert.ok(f, `${a}x${b}`);
    // The product is checked by repeated addition, not by the same multiplication the engine uses.
    let sum = 0; for (let i = 0; i < a; i++) sum += b;
    assert.equal(f.answer, sum, `${a} x ${b}`);
    assert.equal(f.op, 'mul');
    assert.equal(E.turnaround(f.id), `${b}x${a}`);
  }
  assert.notEqual(E.record(E.blankState(), '7x8'), E.record(E.blankState(), '8x7'));
});

test('every coaching strategy is mathematically true for all 144 facts', () => {
  let lines = 0;
  for (const f of E.FACTS) {
    const list = strategiesFor(f.a, f.b);
    assert.ok(list.length >= 2, `${f.id} has at least two strategies`);
    for (const s of list) {
      assert.ok(s.title && s.say && s.steps.length && s.visual, `${f.id} ${s.type} is complete`);
      assert.equal(s.final, `So ${f.a} × ${f.b} = ${f.answer}.`);
      // The steps a learner sees first never give the final answer away as "a × b = answer".
      for (const st of s.steps) assert.ok(!st.text.includes(`${f.a} × ${f.b} = ${f.answer}`) || f.a === 1 || f.b === 1 || s.type === 'commutative' && f.a === f.b, `${f.id} ${s.type}: ${st.text}`);
      for (const eq of equationsIn(s)) {
        if (eq.result !== null) assert.equal(eq.result, eq.value, `${f.id} ${s.type}: ${eq.text}`);
        // A "?" line always works out to the fact's answer.
        else assert.equal(eq.value, f.answer, `${f.id} ${s.type}: ${eq.text}`);
        lines++;
      }
      if (s.visual.kind === 'array') assert.ok(s.visual.cols === f.b && (s.visual.rows === f.a || s.visual.fadeAfter && s.visual.splitRows === f.a));
      if (s.visual.kind === 'groups') assert.equal(s.visual.groups * s.visual.size, f.answer);
      if (s.visual.kind === 'skip') assert.equal(s.visual.by * s.visual.count, f.answer);
    }
  }
  assert.ok(lines > 800, `${lines} equations checked`);
  // The Product Architect's example: 7 x 8 by 5 x 8 and 2 x 8.
  const s78 = strategiesFor(7, 8)[0];
  assert.deepEqual(s78.steps.map((s) => s.text), ['5 × 8 = 40', '2 × 8 = 16', '40 + 16 = ?']);
  assert.equal(s78.solved, '40 + 16 = 56');
  assert.equal(s78.final, 'So 7 × 8 = 56.');
  const types = new Set(E.FACTS.flatMap((f) => strategiesFor(f.a, f.b).map((s) => s.type)));
  for (const t of ['array', 'groups', 'skip', 'known', 'commutative', 'distributive']) assert.ok(types.has(t), `${t} strategy is used`);
});

test('answers must be whole numbers; anything else changes nothing', () => {
  assert.equal(E.parseAnswer('56'), 56); assert.equal(E.parseAnswer(' 7 '), 7); assert.equal(E.parseAnswer('0'), 0);
  for (const bad of ['', ' ', '5.6', '-3', 'abc', '1e2', '1234', '5 6', null, undefined]) assert.equal(E.parseAnswer(bad), null, String(bad));
  const s = E.blankState();
  const r = E.submit(s, '7x8', { answer: 'abc', now: T0 });
  assert.equal(r.valid, false);
  assert.deepEqual(s.facts, {});
  assert.throws(() => E.submit(s, '13x2', { answer: 26, now: T0 }));
  assert.throws(() => E.submit(s, '7x8', { answer: 56 }));
});

test('each answer is counted in the right place: independent, incorrect and assisted', () => {
  const s = E.blankState();
  assert.equal(right(s, '3x4', T0).kind, 'independent');
  let r = s.facts['3x4'];
  assert.deepEqual([r.attempts, r.firstCorrect, r.independentCorrect, r.incorrect, r.assisted, r.streak], [1, 1, 1, 0, 0, 1]);
  assert.equal(r.rtLast, 3000); assert.equal(r.lastPracticed, T0);
  // A miss, coaching, then a correct retry: one attempt, one incorrect, one assisted, no independent credit.
  assert.equal(wrong(s, '7x8', T0).kind, 'incorrect');
  assert.equal(wrong(s, '7x8', T0 + 1000, { first: false, helped: true }).kind, 'incorrect');
  assert.equal(right(s, '7x8', T0 + 2000, { first: false, helped: true }).kind, 'assisted');
  r = s.facts['7x8'];
  assert.deepEqual([r.attempts, r.firstCorrect, r.independentCorrect, r.incorrect, r.assisted, r.streak], [1, 0, 0, 2, 1, 0]);
  assert.equal(r.rtCount, 0, 'response time is kept for independent answers only');
  assert.equal(E.statusOf(r), 'learning');
  assert.ok(E.isDue(r, T0 + 3000), 'a helped fact stays due for an independent review');
  assert.equal(r.history.length, 3);
  const d = s.days[E.dayKey(T0)];
  assert.deepEqual([d.attempts, d.firstCorrect, d.independent, d.assisted, d.incorrect], [2, 1, 1, 1, 2]);
});

test('assisted answers never count toward mastery', () => {
  const s = E.blankState();
  for (let d = 0; d < 6; d++) {
    wrong(s, '6x7', T0 + d * DAY, { mixed: true });
    right(s, '6x7', T0 + d * DAY + 1000, { first: false, helped: true, mixed: true });
  }
  const r = s.facts['6x7'];
  assert.equal(r.assisted, 6); assert.equal(r.independentCorrect, 0);
  assert.equal(r.mastered, false); assert.equal(E.masteredCount(s), 0);
  // A correct answer marked as helped is assisted even when it is the first answer (a hint was open).
  assert.equal(right(s, '2x2', T0, { helped: true }).kind, 'assisted');
});

test('mastery needs three independent answers on two or more days, one of them in mixed practice', () => {
  // Three in one day: not mastered.
  let s = E.blankState();
  for (let i = 0; i < 5; i++) right(s, '4x6', T0 + i * 60000, { mixed: true });
  assert.equal(s.facts['4x6'].mastered, false, 'one day is not enough');
  const res = right(s, '4x6', T0 + DAY, { mixed: true });
  assert.equal(res.newlyMastered, true); assert.equal(s.facts['4x6'].mastered, true);
  assert.equal(E.statusOf(s.facts['4x6']), 'mastered');

  // Two days, three answers, none in mixed practice: not mastered until one mixed success.
  s = E.blankState();
  right(s, '8x7', T0); right(s, '8x7', T0 + DAY); right(s, '8x7', T0 + 2 * DAY);
  assert.equal(s.facts['8x7'].mastered, false, 'needs a success in mixed practice');
  assert.equal(right(s, '8x7', T0 + 3 * DAY, { mixed: true }).newlyMastered, true);

  // Two answers on two days: not enough answers.
  s = E.blankState();
  right(s, '9x9', T0, { mixed: true }); right(s, '9x9', T0 + DAY, { mixed: true });
  assert.equal(s.facts['9x9'].mastered, false);

  // A miss in the middle starts the run again.
  s = E.blankState();
  right(s, '6x8', T0, { mixed: true }); right(s, '6x8', T0 + 1000, { mixed: true });
  wrong(s, '6x8', T0 + DAY, { mixed: true });
  right(s, '6x8', T0 + DAY + 5000, { mixed: true });
  assert.equal(s.facts['6x8'].mastered, false, 'the earlier answers no longer count after a miss');
  right(s, '6x8', T0 + 2 * DAY, { mixed: true });
  assert.equal(s.facts['6x8'].mastered, false);
  right(s, '6x8', T0 + 2 * DAY + 1000, { mixed: true });
  assert.equal(s.facts['6x8'].mastered, true);

  // The reversed fact is separate.
  assert.equal(s.facts['8x6'], undefined);
});

test('the mastery threshold is configurable', () => {
  const cfg = { ...E.CONFIG, mastery: { independentCorrect: 2, distinctDays: 1, mixedCorrect: 0, consecutive: false } };
  const s = E.blankState();
  E.submit(s, '3x3', { answer: 9, now: T0 }, cfg);
  assert.equal(s.facts['3x3'].mastered, false);
  E.submit(s, '3x3', { answer: 9, now: T0 + 1000 }, cfg);
  assert.equal(s.facts['3x3'].mastered, true);
  assert.deepEqual(E.CONFIG.mastery, { independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true });
});

test('mastered facts are reassessed: a later miss removes mastery and makes the fact due', () => {
  const s = E.blankState();
  right(s, '5x5', T0, { mixed: true }); right(s, '5x5', T0 + 1000, { mixed: true }); right(s, '5x5', T0 + DAY, { mixed: true });
  const r = s.facts['5x5'];
  assert.equal(r.mastered, true);
  assert.ok(r.nextReview > T0 + DAY, 'a mastered fact still has a review date');
  const res = wrong(s, '5x5', T0 + 9 * DAY, { mixed: true });
  assert.equal(res.lostMastery, true);
  assert.deepEqual([r.mastered, r.lapses, r.level, r.streak], [false, 1, 0, 0]);
  assert.ok(E.isDue(r, T0 + 9 * DAY));
  assert.equal(s.days[E.dayKey(T0 + 9 * DAY)].mastered, 0);
});

test('spaced repetition: each independent success pushes the review further out; a miss brings it back', () => {
  const s = E.blankState();
  right(s, '7x7', T0, { ms: 20000 });   // slow first answer: level 1, due tomorrow
  const r = s.facts['7x7'];
  assert.equal(r.level, 1);
  assert.equal(r.nextReview, E.startOfDay(T0 + DAY));
  assert.equal(E.isDue(r, T0 + 3600000), false); assert.equal(E.isDue(r, T0 + DAY), true);
  const gaps = [];
  let now = T0;
  for (let i = 0; i < 5; i++) { now = r.nextReview + 36000000; right(s, '7x7', now); gaps.push(Math.round((r.nextReview - E.startOfDay(now)) / DAY)); }
  assert.deepEqual(gaps, [2, 4, 7, 14, 14]);
  wrong(s, '7x7', now + DAY);
  assert.equal(r.level, 0); assert.equal(r.nextReview, now + DAY);
  // A new fact answered quickly the first time is treated as probably known (level 2, review in 2 days).
  right(s, '2x3', T0, { ms: 2000 });
  assert.equal(s.facts['2x3'].level, 2);
});

test('adaptive practice puts missed, due and new facts first and still reviews mastered ones', () => {
  const s = E.blankState();
  // Mastered: the whole 1 table. Missed: 7x8, 6x7 (twice). Due: 3x4 (answered yesterday). Resting: 2x9.
  for (let b = 1; b <= 12; b++) { right(s, `1x${b}`, T0 - 2 * DAY, { mixed: true }); right(s, `1x${b}`, T0 - 2 * DAY + 1000, { mixed: true }); right(s, `1x${b}`, T0 - DAY, { mixed: true }); }
  wrong(s, '7x8', T0 - DAY); wrong(s, '6x7', T0 - DAY); wrong(s, '6x7', T0 - DAY + 1000, { first: false, helped: true });
  right(s, '3x4', T0 - DAY, { ms: 20000 });
  right(s, '2x9', T0 - 1000, { ms: 20000 });
  const g = E.groups(s, T0);
  assert.deepEqual(g.missed, ['6x7', '7x8'], 'most-missed first');
  assert.deepEqual(g.due, ['3x4']);
  assert.deepEqual(g.resting, ['2x9']);
  assert.equal(g.mastered.length, 12);
  assert.equal(g.fresh.length, 144 - 16);
  assert.equal(g.fresh[0], '2x1', 'new facts start with the easiest table');

  const sess = E.buildSession(s, T0, { seed: 7 });
  const ids = (key) => sess.queue.filter((q) => q.part === key).map((q) => q.id);
  assert.deepEqual(ids('missed').sort(), ['6x7', '7x8']);
  assert.equal(ids('warmup').length, 6);
  assert.ok(ids('warmup').every((id) => s.facts[id] && s.facts[id].independentCorrect > 0), 'warm-up uses facts already answered alone');
  assert.ok(ids('fresh').length >= 20, 'new facts come at least at the daily pace');
  assert.equal(sess.queue.length, 6 + 12 + 20 + 16, 'room left by a short part goes to other practice: the session keeps its full length');
  assert.ok(ids('fresh').every((id) => !s.facts[id]), 'new facts were never asked before');
  const mixed = ids('mixed');
  assert.equal(mixed.length, 54 - 6 - 2 - ids('fresh').length);
  assert.ok(ids('fresh').filter((id) => mixed.includes(id)).length >= 16, 'new facts get a second look in mixed practice');
  assert.ok(ids('fresh').filter((id) => !mixed.includes(id)).every((id) => sess.check.includes(id)), 'and the rest are in the check');
  assert.ok(sess.queue.some((q) => q.id === '3x4' && q.mixed), 'a due review is asked among other facts');
  assert.ok(mixed.some((id) => s.facts[id]?.mastered), 'a mastered fact is reviewed');
  assert.ok(mixed.includes('7x8') || mixed.includes('6x7'), 'missed facts get a second, mixed look');
  assert.ok(sess.queue.filter((q) => q.part === 'mixed').every((q) => q.mixed));
  assert.equal(sess.check.length, 10);
  assert.ok(sess.check.every((id) => sess.queue.some((q) => q.id === id)), 'the check covers today\'s facts');
  assert.deepEqual(E.buildSession(s, T0, { seed: 7 }).queue, sess.queue, 'the same seed gives the same session');
  const short = E.buildSession(s, T0, { size: 'short', seed: 7 });
  assert.ok(short.queue.length < sess.queue.length && short.check.length === 6);
  for (let i = 1; i < sess.queue.length; i++) if (sess.queue[i].part === sess.queue[i - 1].part) assert.notEqual(sess.queue[i].id, sess.queue[i - 1].id, 'no fact twice in a row');

  // Free play follows the same priorities.
  const seen = { missed: 0, due: 0, new: 0, advance: 0, 'mastered-review': 0, review: 0 };
  const rand = E.rng(11);
  for (let i = 0; i < 400; i++) seen[E.pickNext(s, T0, { rand }).why]++;
  assert.ok(seen.missed > seen.due && seen.missed > 150, JSON.stringify(seen));
  assert.ok(seen.due > 0 && seen['mastered-review'] > 0);
  assert.equal(seen.new, 0, 'new facts wait while missed and due facts remain');
  assert.notEqual(E.pickNext(s, T0, { recent: ['6x7', '7x8'], rand: () => 0.3 }).id, '6x7', 'recent facts are not repeated at once');
});

test('a brand-new learner gets a full first session of the easiest facts', () => {
  const s = E.blankState();
  const sess = E.buildSession(s, T0, { seed: 3 });
  assert.equal(sess.queue.length, 6 + 32 + 16);
  const firstTable = new Set(sess.queue.map((q) => q.id.split('x')).flat());
  assert.ok(!firstTable.has('7') && !firstTable.has('8'), 'day one starts with the easier tables');
  // With everything mastered, a session still reviews.
  for (const f of E.FACTS) { right(s, f.id, T0, { mixed: true }); right(s, f.id, T0 + 1, { mixed: true }); right(s, f.id, T0 + DAY, { mixed: true }); }
  assert.equal(E.summary(s, T0 + DAY).masteryPercent, 100);
  const later = E.buildSession(s, T0 + DAY + 1000, { seed: 3 });
  assert.ok(later.queue.length >= 16, 'mastered facts are still reviewed');
});

test('a missed fact comes back a few questions later, a limited number of times', () => {
  const s = E.blankState();
  const sess = E.buildSession(s, T0, { seed: 5 });
  const id = sess.queue[0].id, before = sess.queue.length;
  assert.equal(E.requeue(sess, id, () => 0), true);
  assert.equal(sess.queue.length, before + 1);
  assert.equal(sess.queue[4].id, id, 'three other questions first');
  assert.deepEqual(sess.queue[4], { id, part: 'again', mixed: true });
  assert.equal(E.requeue(sess, id, () => 0.99), true);
  assert.equal(sess.queue[6].id, id, 'up to five other questions first');
  assert.equal(E.requeue(sess, id), false, 'no more than two returns in one session');
  // Near the end of the queue it is added at the end, after at least one other question.
  sess.index = sess.queue.length - 2;
  const late = sess.queue[sess.index].id;
  assert.equal(E.requeue(sess, late, () => 0), true);
  assert.deepEqual(sess.queue[sess.queue.length - 1], { id: late, part: 'again', mixed: true });
  // A miss on the very last question is not asked again straight away (audit R-44: never the same fact twice in a row).
  sess.index = sess.queue.length - 2;
  const end = sess.queue.length;
  sess.index = end - 1;
  assert.equal(E.requeue(sess, sess.queue[sess.index].id, () => 0), false);
  assert.equal(sess.queue.length, end);
});

test('the assessment plan covers all 144 facts exactly once, and scoring matches the answers', () => {
  const plan = E.buildPlan(T0, { seed: 9 });
  assert.equal(plan.parts.length, 6);
  const all = plan.parts.flatMap((p) => p.items);
  assert.equal(all.length, 144); assert.equal(new Set(all).size, 144);
  assert.ok(plan.parts.every((p) => p.items.length === 24));
  assert.notDeepEqual(all, E.FACTS.map((f) => f.id), 'the order is shuffled');
  assert.equal(E.buildPlan(T0, { parts: 12, seed: 1 }).parts.length, 12);
  assert.equal(E.planCoverage(plan), 0);
  plan.parts[0].assessmentId = 'a1';
  assert.equal(E.planCoverage(plan), 24);

  const res = E.scoreAssessment([{ id: '7x8', answer: 56 }, { id: '6x7', answer: 43 }, { id: '9x9', answer: null }, { id: '12x12', answer: '144' }]);
  assert.deepEqual([res.correct, res.total, res.percent], [2, 4, 50]);
  assert.deepEqual(res.missed, ['6x7', '9x9']);
  assert.equal(E.scoreAssessment([]).percent, 0);
  const s = E.blankState();
  s.assessments.push({ id: 'a1', at: T0, items: res.items });
  s.assessments.push({ id: 'a2', at: T0 + DAY, items: E.scoreAssessment([{ id: '6x7', answer: 42 }]).items });
  const latest = E.latestAssessed(s);
  assert.equal(latest['6x7'].ok, true, 'the newest assessment answer wins');
  assert.equal(latest['9x9'].ok, false);
});

test('dashboard numbers are the sums of what was recorded', () => {
  const s = E.blankState();
  right(s, '2x2', T0, { mixed: true }); right(s, '2x3', T0, { mixed: true });
  wrong(s, '7x8', T0); right(s, '7x8', T0 + 1000, { first: false, helped: true });
  wrong(s, '9x6', T0 + DAY);
  right(s, '2x2', T0 + DAY, { mixed: true, ms: 1000 });
  const sum = E.summary(s, T0 + DAY);
  assert.deepEqual(sum.counts, { new: 140, learning: 2, practicing: 2, mastered: 0 });
  assert.deepEqual([sum.attempts, sum.firstCorrect, sum.independent, sum.assisted, sum.incorrect], [5, 3, 3, 1, 2]);
  assert.equal(sum.firstTryPercent, 60);
  assert.equal(sum.avgMs, Math.round((3000 + 3000 + 1000) / 3));
  assert.equal(sum.seenPercent, Math.round((4 / 144) * 100));
  assert.deepEqual(E.needsReview(s, T0 + DAY).slice(0, 2).sort(), ['7x8', '9x6']);
  E.dayLog(s, T0).activeMs = 12 * 60000;
  const rows = E.dayRows(s, T0, T0 + 2 * DAY);
  assert.equal(rows.length, 3);
  assert.deepEqual([rows[0].attempts, rows[0].accuracy, rows[0].independent, rows[0].assisted, rows[0].incorrect, rows[0].minutes], [3, 67, 2, 1, 1, 12]);
  assert.deepEqual([rows[1].attempts, rows[1].accuracy, rows[1].avgMs], [2, 50, 1000]);
  assert.equal(rows[2].attempts, 0); assert.equal(rows[2].accuracy, null);
  // Totals across days equal the per-fact totals.
  const tot = rows.reduce((t, r) => ({ a: t.a + r.attempts, i: t.i + r.independent, h: t.h + r.assisted, x: t.x + r.incorrect }), { a: 0, i: 0, h: 0, x: 0 });
  assert.deepEqual(tot, { a: sum.attempts, i: sum.independent, h: sum.assisted, x: sum.incorrect });
});

test('history is capped and the engine is ready for another operation', () => {
  const s = E.blankState();
  for (let i = 0; i < 60; i++) right(s, '2x2', T0 + i);
  assert.equal(s.facts['2x2'].history.length, E.CONFIG.historyCap);
  assert.equal(E.factId(56, 7, 'div'), '56/7', 'a division fact has its own id and record (D64)');
  assert.equal(JSON.parse(JSON.stringify(s)).facts['2x2'].attempts, 60, 'state is plain data (it can be saved as JSON)');
});

test('Math Arcade keeps to Study Scoop rules: one progress key, no network, no personal names', () => {
  const dir = path.join(ROOT, 'games/math-arcade');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
  const NAMES = /\bChris\b|Chris's|Christopher|Bazemore/;
  for (const f of [...files.map((x) => `games/math-arcade/${x}`), 'games/math-arcade.html', 'games/math-arcade/arcade.css', 'games/math-arcade/asset-manifest.json']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!NAMES.test(src), `${f} has no personal name`);
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(code), `${f} loads nothing from another site`);
    assert.ok(!/indexedDB|document\.cookie|serviceWorker|sendBeacon|XMLHttpRequest|gtag|analytics/i.test(code), `${f} has no tracking or other storage`);
    if (f.endsWith('.js') && !/\/(store|clock)\.js$/.test(f)) assert.ok(!/localStorage|sessionStorage/.test(code), `${f} leaves storage to store.js`);
    if (f.endsWith('.js') && !f.endsWith('/assets.js')) assert.ok(!/\bfetch\(/.test(code), `${f} makes no requests`);
  }
  const store = fs.readFileSync(path.join(dir, 'store.js'), 'utf8');
  assert.deepEqual([...new Set(store.match(/'studyscoop-math-arcade[^']*'/g))], ["'studyscoop-math-arcade-v1'"]);
  // Besides the progress itself, store.js writes two tiny markers under the same name: "-probe" (can this browser save?)
  // and "-tab" (which tab owns the progress, a random id). Neither holds anything about the learner. "-unreadable" keeps
  // a copy of saved progress the page could not read (audit R-06), in the same browser, until a grown-up removes it.
  assert.deepEqual([...new Set(store.match(/KEY \+ '[^']*'/g))].sort(), ["KEY + '-probe'", "KEY + '-tab'", "KEY + '-unreadable'"]);
  assert.match(store, /localStorage\.setItem\(TAB_KEY, TAB\)/);
  for (const f of ['engine.js', 'strategies.js']) assert.ok(!/document\.|window\./.test(fs.readFileSync(path.join(dir, f), 'utf8')), `${f} is pure`);
});

test('the artwork manifest names every picture slot with a path, size, ratio and transparency', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'games/math-arcade/asset-manifest.json'), 'utf8'));
  assert.equal(m.assets.length, 51, 'the 40 slots are kept, and Basketball Shootout adds 11');
  const size = (file) => {
    const b = fs.readFileSync(file);
    if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20), b[25] === 6 || b[25] === 4];
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff, false];
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1, !!((v >> 28) & 1)]; }
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1, !!(b[20] & 0x10)];
  };
  // Shop thumbnails (thumb-<picture>.webp, audit R-25) are small copies, not slots: one for each of the 24 shop pictures.
  const inArt = fs.readdirSync(path.join(ROOT, 'games/math-arcade/art')).filter((f) => f !== 'README.md').sort();
  const thumbs = inArt.filter((f) => f.startsWith('thumb-'));
  const shopPictures = m.assets.filter((a) => /^(derby-stadium|derby-bat|derby-batter|galaxy-ship|racers-car|racers-bg)-/.test(a.id)).map((a) => a.id).sort();
  assert.equal(shopPictures.length, 24, 'the shop shows 24 pictures');
  assert.deepEqual(thumbs, shopPictures.map((id) => `thumb-${id}.webp`), 'every shop picture has its thumbnail, and there are no others');
  for (const f of thumbs) {
    const file = path.join(ROOT, 'games/math-arcade/art', f);
    assert.deepEqual(size(file).slice(0, 2), [160, 112], `${f} is 160 x 112`);
    assert.ok(fs.statSync(file).size <= 20000, `${f} is small (20 KB at most)`);
  }
  const onDisk = inArt.filter((f) => !f.startsWith('thumb-'));
  assert.deepEqual(onDisk, m.assets.filter((a) => a.status === 'installed').map((a) => a.file.replace('art/', '')).sort(), 'every picture in art/ is an installed slot, and every installed slot has its picture');
  assert.equal(onDisk.length, 40, 'all 40 pictures are delivered');
  // Basketball Shootout's slots wait for artwork (the game draws its own pictures); every other slot is installed.
  assert.ok(m.assets.every((x) => x.status === (/^(hoops-|card-hoops$)/.test(x.id) ? 'pending' : 'installed')), 'every slot is installed, apart from the 11 Basketball Shootout slots (pending)');
  assert.equal(m.assets.filter((x) => x.status === 'pending').length, 11);
  const ids = new Set();
  for (const a of m.assets) {
    assert.ok(!ids.has(a.id), a.id); ids.add(a.id);
    assert.match(a.file, /^art\/[a-z0-9-]+\.(webp|png)$/, a.id);
    assert.equal(a.file, `art/${a.id}.${a.file.split('.').pop()}`, 'the file is named after its id');
    assert.ok(a.width > 0 && a.height > 0 && /^\d+:\d+$/.test(a.ratio) && typeof a.transparent === 'boolean' && a.placement && a.purpose, a.id);
    const [rw, rh] = a.ratio.split(':').map(Number);
    assert.ok(Math.abs(a.width / a.height - rw / rh) < 0.02, `${a.id} ratio matches its size`);
    assert.ok(['pending', 'installed'].includes(a.status), a.id);
    if (a.status === 'installed') {
      const [w, h, alpha] = size(path.join(ROOT, 'games/math-arcade', a.file));
      assert.deepEqual([w, h], [a.width, a.height], `${a.file} is the size the manifest gives`);
      assert.equal(alpha, a.transparent, `${a.file} transparency matches the manifest`);
    }
    if (a.noTint) assert.ok(a.noTint.every((b) => b.length === 4 && b[0] + b[2] <= a.width && b[1] + b[3] <= a.height), `${a.id} no-paint boxes are inside the picture`);
    if (a.frames) assert.ok(a.frames.count > 1 && a.frames.frameWidth * a.frames.count === a.width, `${a.id} sprite sheet adds up`);
  }
});

test('coaching pictures match their facts (dots are counted)', () => {
  for (const f of E.FACTS) for (const s of strategiesFor(f.a, f.b)) {
    const svg = visualSvg(s.visual), dots = (svg.match(/class="dot"/g) || []).length;
    if (s.visual.kind === 'array') assert.equal(dots, s.visual.rows * s.visual.cols, `${f.id} array`);
    if (s.visual.kind === 'groups') { assert.equal(dots, f.answer, `${f.id} groups`); assert.equal((svg.match(/class="group"/g) || []).length, s.visual.groups); }
    if (s.visual.kind === 'skip') { assert.equal((svg.match(/class="hop"/g) || []).length, s.visual.count); assert.ok(svg.includes('>?</text>'), `${f.id}: the last hop is left as a question`); assert.ok(visualSvg(s.visual, true).includes(`>${f.answer}</text>`)); }
    if (s.visual.kind === 'turn') assert.equal(dots, 2 * f.answer, `${f.id} turnaround`);
    assert.ok(!/style=|<script|onload/i.test(svg), 'pictures carry no inline styles or scripts');
  }
});

test('rewards: independent answers and streaks earn the most; buying and trophies follow the rules', () => {
  assert.deepEqual([starsFor({ kind: 'independent', streak: 1 }), starsFor({ kind: 'independent', streak: 3 }), starsFor({ kind: 'independent', streak: 30 }), starsFor({ kind: 'assisted', streak: 0 }), starsFor({ kind: 'incorrect', streak: 0 })], [10, 12, 20, 2, 0]);
  assert.deepEqual([0, 2, 3, 5, 10].map(tier), [0, 0, 1, 2, 3]);
  const p = { stars: 150, owned: ['stadium-sandlot'], equipped: { stadium: 'stadium-sandlot' }, trophies: {}, counters: { correct: 1, bestStreak: 5, homeRuns: 0, asteroids: 0, races: 0, wins: 0, challenges: 0, sectors: 0 } };
  assert.equal(buy(p, 'stadium-night'), false, 'not enough stars');
  assert.equal(buy(p, 'stadium-city'), true);
  assert.deepEqual([p.stars, p.equipped.stadium], [0, 'stadium-city']);
  assert.equal(buy(p, 'stadium-city'), false, 'cannot buy twice');
  assert.equal(equip(p, 'stadium-night'), false, 'cannot use what is not owned');
  assert.equal(equip(p, 'stadium-sandlot'), true);
  assert.deepEqual(checkTrophies(p, 12, 1).map((t) => t.id), ['first-hit', 'streak-5', 'master-12']);
  assert.deepEqual(checkTrophies(p, 12, 2), [], 'a trophy is awarded once');
  assert.equal(new Set(SHOP.map((i) => i.id)).size, SHOP.length);
  for (const g of ['derby', 'galaxy', 'racers', 'hoops']) assert.ok(SHOP.filter((i) => i.game === g && i.cost > 0).length >= 5, `${g} has things to unlock`);
  assert.ok(TROPHIES.length >= 12);
});

test('Math Arcade text passes the proofreading gate', () => {
  const dir = path.join(ROOT, 'games/math-arcade');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(,])\/\/[^\n]*/g, '$1');
    for (const m of src.matchAll(/'([^'\n]{8,}?)'|`([^`]{8,}?)`/g)) {
      const str = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, 'N');
      if (!/[a-z]{2,} [a-z]{2,}/i.test(str) || /[<>{}=]/.test(str)) continue;
      const bad = proofreadText(str).filter((x) => ['one-plural', 'one-verb', 'doubled', 'british', 'misspelled'].includes(x.rule));
      assert.deepEqual(bad, [], `${f}: ${str}`);
    }
  }
});
