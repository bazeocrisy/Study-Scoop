// Math Arcade internal audit, engine corrections: coaching that never says the answer early (R-08, R-38), 5 × b counted
// by 5s (R-39), a daily challenge that is never short (R-09), new facts held while many are missed (R-10), no fact twice
// in a row (R-44), honest mixed-practice credit and spacing (R-40), and a picture list of any shape (R-26).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as E from '../../games/math-arcade/engine.js';
import { strategiesFor, equationsIn } from '../../games/math-arcade/strategies.js';
import { simulate } from '../lib/arcade-sim.js';

const DAY = 86400000;
const T0 = new Date(2026, 11, 21, 10, 0, 0).getTime();
const right = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer, now, ms: 2500, ...o });
const wrong = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer + 1, now, ms: 2500, ...o });
const numbers = (text) => (text.match(/\d+/g) || []).map(Number);
const clash = (p, q) => p === q || p === E.turnaround(q);

/**
 * Does a line the learner reads or hears before the reveal state the product?
 * Ordinary facts: the product must not appear as a number at all.
 * Times-one facts: the product is one of the two factors, so it is in the question itself. There the line must not
 * give it as a result ("= 7", "is 7", "is just 7", "number: 7") and a counting list must not reach it.
 */
function leaks(text, f) {
  const p = f.answer;
  if (f.a !== 1 && f.b !== 1) return numbers(text).includes(p);
  if (new RegExp(`(=|\\bis|\\bis just|\\bequals|\\bmakes|\\bgives|number:)\\s*${p}\\b(?! (group|groups|times|rows|tens)\\b)`).test(text.replace(/is the same as \d+ (×|times) \d+/g, ''))) return true;
  const list = /(?<!\d)(\d+(?:, \d+)+)\b(?! times?\b)/.exec(text);   // "5, 10, 15", not the "1, 2" in "Count by 1, 2 times"
  return !!list && numbers(list[1]).includes(p);
}

test('R-08 R-38: no strategy says or shows the product before the reveal, for all 144 facts', () => {
  let checked = 0;
  for (const f of E.FACTS) for (const s of strategiesFor(f.a, f.b)) {
    // What the coach card shows and what the voice says on a first miss: title, steps, say. Only `solved` and `final` reveal.
    for (const [where, text] of [['title', s.title], ['say', s.say], ...s.steps.map((st, i) => [`step ${i + 1}`, st.text])]) {
      assert.equal(leaks(text, f), false, `${f.id} ${s.type} ${where} gives the answer away: "${text}"`);
      checked++;
    }
    // The reveal does state it.
    assert.ok(numbers(s.final).includes(f.answer) && numbers(s.solved).includes(f.answer), `${f.id} ${s.type}: the reveal shows the answer`);
    // The last step is the learner's: a question, or an instruction with no number worked out.
    const last = s.steps[s.steps.length - 1].text;
    assert.ok(/\?/.test(last) || !/=/.test(last), `${f.id} ${s.type}: the last step leaves the answer to the learner ("${last}")`);
  }
  assert.ok(checked > 1500, `${checked} lines checked`);
  // The finding itself: skip counting for 8 × 5 and 5 × 8 stops one short in the voice, as on the card.
  for (const [a, b] of [[8, 5], [5, 8], [3, 5], [5, 12]]) {
    const s = strategiesFor(a, b)[0];
    assert.equal(s.type, 'skip');
    assert.ok(!numbers(s.say).includes(a * b), `${a} × ${b} spoken: ${s.say}`);
    assert.ok(/What comes next\?$/.test(s.say));
    assert.equal(s.steps[s.steps.length - 1].text.endsWith(', ?'), true);
    assert.equal(numbers(s.solved).pop(), a * b);
  }
  assert.equal(strategiesFor(8, 5)[0].say, 'Count by 5, 8 times: 5, 10, 15, 20, 25, 30, 35. What comes next?');
});

test('R-38: times-one hints end in a question, and 1 × n reveal lines are sensible', () => {
  for (let n = 1; n <= 12; n++) for (const [a, b] of [[1, n], [n, 1]]) {
    const list = strategiesFor(a, b), first = list[0];
    assert.ok(list.length >= 2);
    assert.equal(first.type, 'known');
    assert.ok(first.say.endsWith('?') && first.steps[1].text.endsWith(`${a} × ${b} = ?`), `${a} × ${b}: ${first.say}`);
    assert.ok(!/is just|that same number: \d/.test(first.say + first.steps.map((s) => s.text).join(' ')));
    for (const s of list) {
      const lines = [...s.steps.map((x) => x.text), s.solved, s.final];
      for (const t of lines) {
        assert.ok(!/^\d+ = (\d+|\?)$/.test(t), `${a} × ${b} ${s.type}: no "7 = 7" line (${t})`);
        assert.ok(!/^\d+$/.test(t) && t !== '?', `${a} × ${b} ${s.type}: no line that is only a number (${t})`);
        assert.ok(!/, 1 time:/.test(t), `${a} × ${b} ${s.type}: no counting "1 time" (${t})`);
      }
      for (const eq of equationsIn(s)) assert.equal(eq.result === null ? a * b : eq.result, eq.value, `${a} × ${b}: ${eq.text}`);
    }
  }
  assert.deepEqual(strategiesFor(1, 7).map((s) => s.type), ['known', 'commutative', 'groups']);
  assert.equal(strategiesFor(1, 7)[2].solved, '1 group of 7 is 7.');
});

test('R-39: 5 × b is coached by counting by 5s, b times', () => {
  for (let b = 3; b <= 12; b++) {
    if (b === 10) continue;   // 5 × 10 is "tens"
    const s = strategiesFor(5, b)[0];
    assert.equal(s.type, 'skip', `5 × ${b}`);
    assert.deepEqual(s.visual, { kind: 'skip', by: 5, count: b });
    assert.equal(s.title, 'Skip count by 5');
    assert.equal(s.steps[s.steps.length - 2].text, `Count by 5s, ${b} times:`);
    assert.deepEqual(numbers(s.solved), Array.from({ length: b }, (_, i) => 5 * (i + 1)));
    if (b !== 5) assert.equal(s.steps[0].text, `5 × ${b} is the same as ${b} × 5.`, 'the turnaround is said first, so counting by 5s is true to the fact');
    assert.equal(s.final, `So 5 × ${b} = ${5 * b}.`);
    assert.ok(strategiesFor(5, b).length >= 2);
  }
  // b × 5 was already counted by 5s and still is.
  assert.deepEqual(strategiesFor(8, 5)[0].visual, { kind: 'skip', by: 5, count: 8 });
});

test('R-09: the daily challenge is never shorter than its fixed size, down to a learner who misses everything', () => {
  for (const [size, practice, check] of [['standard', 54, 10], ['short', 28, 6]]) {
    for (const accuracy of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) for (let seed = 1; seed <= 6; seed++) {
      const r = simulate({ size, seed, accuracy, days: 14 });
      for (const d of r.daily) {
        assert.equal(d.built, practice, `${size} ${accuracy * 100}% seed ${seed} day ${d.day}: ${d.built} practice questions built`);
        assert.equal(d.check, check);
        assert.ok(d.questions >= practice + check);
      }
    }
  }
  // Every fact started and every one of them missed: the case the audit found (24 questions instead of 54).
  const s = E.blankState();
  E.FACTS.forEach((f, i) => wrong(s, f.id, T0 + i * 1000, { coached: true }));
  const now = T0 + DAY;
  assert.equal(E.groups(s, now).missed.length, 144);
  for (const [size, practice] of [['standard', 54], ['short', 28]]) {
    const built = E.buildSession(s, now, { size, seed: 3 });
    assert.equal(built.queue.length, practice);
    assert.ok(built.queue.every((q) => E.groups(s, now).missed.includes(q.id)), 'the room goes to missed facts');
    assert.ok(new Set(built.queue.map((q) => q.id)).size >= practice / 2, 'each with a second look');
  }
  // Random histories: whatever the records look like, the size holds.
  const rand = E.rng(77);
  for (let n = 0; n < 400; n++) {
    const st = E.blankState(), seen = Math.floor(rand() * 145), miss = rand();
    E.shuffle(E.FACTS, rand).slice(0, seen).forEach((f, i) => {
      const day = T0 + Math.floor(rand() * 4) * DAY + i * 1000;
      if (rand() < miss) wrong(st, f.id, day, { coached: false }); else { right(st, f.id, day, { mixed: true }); if (rand() < 0.5) right(st, f.id, day + DAY, { mixed: true }); if (rand() < 0.5) right(st, f.id, day + 2 * DAY); }
    });
    for (const [size, practice] of [['standard', 54], ['short', 28]]) assert.equal(E.buildSession(st, T0 + 6 * DAY, { size, seed: n }).queue.length, practice, `history ${n} ${size}`);
  }
});

test('R-10: new facts are held while the missed group is large, and a learner who answers correctly is unaffected', () => {
  assert.deepEqual(E.CONFIG.plan.holdNewAbove, { standard: 24, short: 12 });
  assert.deepEqual(E.CONFIG.mastery, { independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true }, 'the mastery rule is untouched');
  assert.deepEqual(E.CONFIG.intervalsDays, [0, 1, 2, 4, 7, 14]);
  const withMissed = (n) => { const s = E.blankState(); E.introOrder().slice(0, n).forEach((id, i) => wrong(s, id, T0 + i * 1000, { coached: false })); return s; };
  const now = T0 + DAY;
  for (const [size, limit, practice] of [['standard', 24, 54], ['short', 12, 28]]) {
    const at = E.buildSession(withMissed(limit), now, { size, seed: 1 });
    assert.ok(at.queue.some((q) => q.part === 'fresh'), `${size}: ${limit} missed facts do not hold new facts back`);
    const over = withMissed(limit + 1), held = E.buildSession(over, now, { size, seed: 1 });
    assert.equal(held.queue.filter((q) => !over.facts[q.id]).length, 0, `${size}: with ${limit + 1} missed facts no new fact is asked, in any part`);
    assert.equal(held.queue.length, practice, 'and the session keeps its size');
    assert.ok(held.check.every((id) => over.facts[id]));
    const ids = new Set(held.queue.map((q) => q.id));
    assert.ok(E.groups(over, now).missed.every((id) => ids.has(id)) || ids.size * 2 >= practice, 'the room goes to the missed facts');
    // Working the backlog down lets new facts in again.
    E.groups(over, now).missed.slice(0, 2).forEach((id) => right(over, id, now + 60 * 60000));
    assert.ok(E.buildSession(over, now + 2 * 3600000, { size, seed: 1 }).queue.some((q) => q.part === 'fresh'));
  }
  // The audit's case: a learner who misses every first try no longer gets 20 new facts a day on top of 100 missed ones.
  // (After two held days a trickle of 2 new facts is let through: V3-01, tested below.)
  const zero = simulate({ size: 'standard', seed: 1, accuracy: 0, days: 6 });
  assert.deepEqual(zero.daily.slice(1).map((d) => d.fresh), [0, 0, 2, 0, 0], JSON.stringify(zero.daily.map((d) => d.fresh)));
  assert.ok(zero.seen <= 56);
  // A perfect learner: the same two weeks, question for question, with the hold switched off.
  const off = { ...E.CONFIG, plan: { ...E.CONFIG.plan, holdNewAbove: {} } };
  for (const size of ['standard', 'short']) for (const seed of [1, 2, 3]) {
    const a = simulate({ size, seed }), b = simulate({ size, seed, cfg: off });
    assert.deepEqual(a.daily, b.daily);
    assert.deepEqual(a.state.facts, b.state.facts, `${size} seed ${seed}: identical records`);
    assert.ok(a.daily.every((d) => d.missedAtStart === 0));
  }
  // Learners at 70% and above never reach the limit in the simulations, so the hold never acts on them.
  for (const accuracy of [0.95, 0.9, 0.8, 0.7]) for (const seed of [1, 2, 3, 4, 5]) {
    const r = simulate({ size: 'standard', seed, accuracy });
    assert.ok(Math.max(...r.daily.map((d) => d.missedAtStart)) <= 24, `${accuracy}`);
  }
});

test('V3-01: the hold on new facts is bounded: after 2 held practice days, 2 new facts are let through, then the count starts again', () => {
  assert.deepEqual(E.CONFIG.plan.holdRelease, { afterDays: 2, facts: 2 });
  // The verifier's learner: cannot yet answer 25 particular facts (13 in short sessions), perfect on everything else.
  const stuckRun = (size, stuckN, days, cfg = E.CONFIG) => {
    const state = E.blankState(), stuck = new Set(E.introOrder().slice(40, 40 + stuckN)), rows = [];
    for (let d = 0; d < days; d++) {
      let now = T0 + d * DAY;
      const before = E.seenCount(state), hold = E.newFactHold(state, now, size, cfg);
      const s = E.buildSession(state, now, { size, seed: d + 1 }, cfg);
      const fresh = s.queue.filter((q) => !state.facts[q.id]).map((q) => q.id);
      const ask = (id, mixed, coached) => {
        now += 4000; const f = E.getFact(id), ok = !stuck.has(id);
        E.submit(state, id, { answer: ok ? f.answer : f.answer + 1, mixed, ms: 2500, coached, now }, cfg);
        if (!ok && coached) { now += 6000; E.submit(state, id, { answer: f.answer, first: false, helped: true, mixed, ms: 6000, coached, now }, cfg); }
      };
      for (const q of s.queue) ask(q.id, q.mixed, true);
      for (const id of s.check) ask(id, true, false);
      rows.push({ d: d + 1, held: hold.held, release: hold.release, waited: hold.waited, newFacts: new Set(fresh).size, started: E.seenCount(state) - before, len: s.queue.length });
    }
    return { state, rows };
  };
  for (const [size, stuckN, practice] of [['standard', 25, 54], ['short', 13, 28]]) {
    const { state, rows } = stuckRun(size, stuckN, 60);
    const held = rows.filter((r) => r.held);
    assert.ok(held.length > 30, `${size}: this learner is held most days (${held.length})`);
    assert.ok(rows.every((r) => r.len === practice), 'the session keeps its size on release days too');
    // On a held day: nothing new, or exactly the trickle; and the trickle comes exactly every third held day.
    for (const r of held) assert.ok(r.newFacts === 0 || (r.newFacts <= 2 && r.release === r.newFacts && r.waited >= 2), JSON.stringify(r));
    let wait = 0;
    for (const r of rows.slice(rows.findIndex((x) => x.held))) {
      if (!r.held) { wait = 0; continue; }
      if (r.newFacts) { assert.ok(wait >= 2, `a release only after two held days: ${JSON.stringify(r)}`); wait = 0; } else { wait++; assert.ok(wait <= 2, `never more than two held days without a release: ${JSON.stringify(r)}`); }
    }
    // Bounded: the learner keeps meeting new facts (before the fix: stuck at 50 / 36 facts for good).
    const off = stuckRun(size, stuckN, 60, { ...E.CONFIG, plan: { ...E.CONFIG.plan, holdRelease: null } });
    assert.ok(E.seenCount(off.state) < E.seenCount(state), `${size}: ${E.seenCount(off.state)} facts started without the release, ${E.seenCount(state)} with it`);
    assert.ok(E.seenCount(state) >= E.seenCount(off.state) + 20);
  }
  // A second (bonus) challenge on a release day does not release again.
  const b = stuckRun('standard', 25, 12), day = b.rows.findIndex((r) => r.held && r.newFacts === 2);
  assert.ok(day > 0);
  const again = stuckRun('standard', 25, day + 1).state;
  assert.equal(E.newFactHold(again, T0 + day * DAY + 3600000, 'standard').release, 0);
  assert.equal(E.buildSession(again, T0 + day * DAY + 3600000, { seed: 9 }).queue.filter((q) => !again.facts[q.id]).length, 0);
  // Negative: a learner who is not held is never touched by the release (the same sessions with it switched off).
  const noRel = { ...E.CONFIG, plan: { ...E.CONFIG.plan, holdRelease: null } };
  for (const accuracy of [1, 0.95, 0.9, 0.8, 0.7]) for (const seed of [1, 2, 3]) {
    const x = simulate({ seed, accuracy }), y = simulate({ seed, accuracy, cfg: noRel });
    assert.deepEqual(x.daily, y.daily, `${accuracy} seed ${seed}`); assert.deepEqual(x.state.facts, y.state.facts);
  }
  // The dashboard's sentence reads the same function.
  const fresh = E.newFactHold(E.blankState(), T0, 'standard');
  assert.deepEqual([fresh.held, fresh.missed, fresh.release], [false, 0, 0]);
});

test('R-44: no fact or turnaround twice in a row across parts, after a miss comes back, or into the Quick Check', () => {
  let sessions = 0, questions = 0;
  for (const size of ['standard', 'short']) for (const accuracy of [1, 0.9, 0.7, 0.4, 0]) for (let seed = 1; seed <= 12; seed++) {
    // Play the way the page does, and write down every question in the order it was asked.
    const state = E.blankState(), rand = E.rng(seed * 31 + 7);
    for (let d = 0; d < 14; d++) {
      let now = T0 + d * DAY;
      E.ensureGoal(state, now);
      const s = E.buildSession(state, now, { size, seed: seed * 100 + d });
      for (let i = 1; i < s.queue.length; i++) assert.ok(!clash(s.queue[i].id, s.queue[i - 1].id), `built: ${s.queue[i - 1].part} ${s.queue[i - 1].id} then ${s.queue[i].part} ${s.queue[i].id} (${size} ${accuracy} seed ${seed} day ${d + 1})`);
      assert.ok(!clash(s.check[0], s.queue[s.queue.length - 1].id), `built: the check opens with the last practice fact (${size} ${accuracy} seed ${seed} day ${d + 1})`);
      const asked = [];
      for (s.index = 0; s.index < s.queue.length; s.index++) {
        const q = s.queue[s.index], f = E.getFact(q.id), ok = accuracy >= 1 || rand() < accuracy;
        asked.push(q.id); now += 4000;
        E.submit(state, q.id, { answer: ok ? f.answer : f.answer + 1, mixed: q.mixed, coached: true, now });
        if (!ok) { E.requeue(s, q.id, rand); now += 6000; E.submit(state, q.id, { answer: f.answer, first: false, helped: true, mixed: q.mixed, coached: true, now }); }
      }
      for (const id of s.check) { asked.push(id); now += 4000; E.submit(state, id, { answer: E.getFact(id).answer, mixed: true, now }); }
      for (let i = 1; i < asked.length; i++) assert.ok(!clash(asked[i], asked[i - 1]), `asked ${asked[i - 1]} then ${asked[i]} (question ${i + 1} of ${asked.length}; ${size} ${accuracy} seed ${seed} day ${d + 1})`);
      assert.equal(new Set(s.check).size, s.check.length, 'no fact twice in a Quick Check');
      sessions++; questions += asked.length;
    }
  }
  assert.equal(sessions, 1680);
  assert.ok(questions > 80000);
  // Every part still holds the same facts it was given (questions only trade places inside their own part).
  const { state } = simulate({ size: 'standard', seed: 3, days: 3 });
  const s = E.buildSession(state, T0 + 20 * DAY, { seed: 5 });
  let last = -1;
  const order = ['warmup', 'missed', 'fresh', 'mixed'];
  for (const q of s.queue) { const k = order.indexOf(q.part); assert.ok(k >= last, 'the parts stay in order'); last = k; }
});

test('R-40: in a round named by the address, the same fact again on the same day does not climb review levels', () => {
  const s = E.blankState();
  // Ten answers to one fact in one sitting (the audit used the ?facts= address): play.js sends `named` for those.
  for (let i = 0; i < 10; i++) right(s, '7x8', T0 + i * 5000, { mixed: false, named: true });
  const r = s.facts['7x8'];
  assert.equal(r.level, E.CONFIG.knownOnSightLevel, 'one step for the day (2: known on sight), not the 14-day level');
  assert.equal(r.nextReview, E.startOfDay(T0) + 2 * DAY);
  assert.deepEqual([r.streak, r.independentCorrect, r.mixedCorrect, r.runMixed], [10, 10, 0, 0], 'every answer is still counted; none of them was mixed practice');
  right(s, '7x8', T0 + DAY, { named: true });
  assert.equal(r.mastered, false, 'a fact asked only on its own is not mastered the next day');
  assert.equal(r.level, 3, 'a new day: one more step');
  right(s, '7x8', T0 + DAY + 5000, { mixed: true, named: true });
  assert.equal(r.mastered, true, 'one answer among other facts completes the unchanged rule');
  assert.equal(r.level, 3);
  // Edge: a miss in a named round, then right again the same day: level 1 once, and no further that day by address.
  wrong(s, '7x8', T0 + DAY + 9000, { named: true }); assert.equal(r.level, 0);
  right(s, '7x8', T0 + DAY + 600000 + E.CONFIG.helpWindowMs, { named: true }); assert.equal(r.level, 1);
  right(s, '7x8', T0 + DAY + 700000 + E.CONFIG.helpWindowMs, { named: true }); assert.equal(r.level, 1);
  // Only `named: true` limits: anything else (missing, false, a truthy text) is ordinary play.
  for (const named of [undefined, false, 'yes', 1]) {
    const o = E.blankState(); for (let i = 0; i < 4; i++) right(o, '7x8', T0 + i * 5000, { named });
    assert.equal(o.facts['7x8'].level, 5, `named: ${named}`);
  }
});

// The frozen rule (owner): in ordinary play (daily challenge, ordinary free play, assessment) every independent answer
// raises the review level by one, exactly as in 1fc7149. LEVEL_RULE is a frozen copy of that version's rule, kept here
// on purpose apart from the engine; FROZEN_DIGEST was produced by 1fc7149's own engine.js from the same answer streams
// (fix2-logic/frozen-digest.mjs in the audit record).
const FROZEN_DIGEST = 'c593d96e6bee513c55f0398cc23a3b68b81ebe924c25bc6841d75e53a15222bf';
function frozenStreams(submit, blankState, onAnswer) {
  const pool = E.FACTS.filter((f, i) => i % 9 === 0).map((f) => f.id);
  for (let seed = 1; seed <= 40; seed++) {
    const rand = E.rng(seed * 104729), state = blankState();
    let day = 0, clock = 10 * 3600000;
    for (let n = 0; n < 300; n++) {
      if (rand() < 0.06) { day += 1 + Math.floor(rand() * 3); clock = 9 * 3600000; }
      clock += 3000 + Math.floor(rand() * 60000);
      const now = new Date(2026, 11, 21 + day).getTime() + clock;
      const id = pool[Math.floor(rand() * pool.length)], f = E.getFact(id), roll = rand();
      const o = { now, ms: 800 + Math.floor(rand() * 12000), mixed: rand() < 0.6, game: 'derby', coached: rand() < 0.7 };
      if (roll < 0.62) o.answer = f.answer;
      else if (roll < 0.8) o.answer = f.answer + 1;
      else if (roll < 0.9) { o.answer = f.answer; o.first = false; o.helped = true; }
      else if (roll < 0.95) { o.answer = null; o.blank = true; }
      else o.answer = 'abc';
      const before = state.facts[id] ? JSON.parse(JSON.stringify(state.facts[id])) : null;
      const res = submit(state, id, o);
      onAnswer({ seed, n, id, o, res, before, r: state.facts[id] || null, t0: new Date(2026, 11, 21).getTime() });
    }
  }
}
// One line per answer, with every time written so that it does not depend on the time zone of the machine.
function frozenLine({ id, o, res, r, t0 }) {
  if (!r) return `${id}|none|${res.valid}`;
  const when = (t) => (t === 0 ? '0' : t === o.now ? 'now' : t === E.startOfDay(t) ? E.dayKey(t) : `t${t - t0}`);
  return [id, res.kind, res.newlyMastered, res.lostMastery, r.level, when(r.nextReview), r.streak, r.runDays.join(','), r.runMixed, r.indDays.join(','), r.mixedCorrect, r.mastered, when(r.masteredAt), r.lapses, r.lastKind,
    r.attempts, r.firstCorrect, r.independentCorrect, r.incorrect, r.assisted, r.rtCount, r.rtTotal, r.rtLast, r.rtBest, r.recallCount, r.recallTotal, r.recallLast, r.history.length].join('|');
}
test('frozen rule: in ordinary play levels, review dates and mastery fields are exactly those of 1fc7149, answer by answer', async () => {
  const { createHash } = await import('node:crypto');
  const LEVEL_RULE = { top: 5, knownOnSight: 2, knownOnSightMs: 8000, days: [0, 1, 2, 4, 7, 14] };
  const hash = createHash('sha256');
  let answers = 0, rises = 0, sameDayRises = 0;
  frozenStreams(E.submit, E.blankState, (x) => {
    hash.update(frozenLine(x) + '\n'); answers++;
    const { res, before, r, o } = x;
    if (!res.valid) { assert.deepEqual(r, before, 'an answer that is not a number changes nothing'); return; }
    const was = before || E.blankRecord(x.id), time = Math.min(60000, o.ms);
    if (res.kind === 'independent') {
      const level = was.attempts === 0 && time <= LEVEL_RULE.knownOnSightMs ? LEVEL_RULE.knownOnSight : Math.min(LEVEL_RULE.top, was.level + 1);
      assert.equal(r.level, level, `seed ${x.seed} answer ${x.n} ${x.id}: every independent answer raises the level by one`);
      const due = new Date(E.startOfDay(o.now)); due.setDate(due.getDate() + LEVEL_RULE.days[level]);
      assert.equal(r.nextReview, due.getTime(), 'and the review date follows the interval table from today');
      if (r.level > was.level) { rises++; if (was.runDays.includes(E.dayKey(o.now))) sameDayRises++; }
    } else {
      assert.deepEqual([r.level, r.nextReview, r.streak, r.runDays.length, r.runMixed], [0, o.now, 0, 0, 0], 'help or a miss: level 0, due now');
    }
    assert.equal(r.mastered, was.mastered && res.kind === 'independent' ? true : res.kind === 'independent' && r.streak >= 3 && r.runDays.length >= 2 && r.runMixed >= 1, 'mastery: 3 in a row, 2 days, 1 mixed');
  });
  assert.equal(answers, 12000);
  assert.ok(sameDayRises > 500, `the streams do raise levels twice in a day (${sameDayRises} of ${rises} rises), which is what the frozen rule allows`);
  assert.equal(hash.digest('hex'), FROZEN_DIGEST, 'the full record after every answer equals what 1fc7149 produced');
});

test('frozen rule: a daily challenge raises a fact once for every independent answer, the same day included', () => {
  // Normal daily play: three answers on day 1 (new facts, Mix-Up, Quick Check), one on day 2 (as in 1fc7149: 2, 3, 4, then 5).
  const d = E.blankState();
  right(d, '6x7', T0); right(d, '6x7', T0 + 60000, { mixed: true }); right(d, '6x7', T0 + 120000, { mixed: true });
  assert.deepEqual([d.facts['6x7'].mastered, d.facts['6x7'].streak, d.facts['6x7'].level, d.facts['6x7'].nextReview], [false, 3, 4, E.startOfDay(T0) + 7 * DAY]);
  assert.ok(E.groups(d, T0 + DAY).advance.includes('6x7'), 'it is brought forward the next day whatever its review date');
  assert.equal(right(d, '6x7', T0 + DAY, { mixed: true }).newlyMastered, true);
  assert.deepEqual([d.facts['6x7'].level, d.facts['6x7'].nextReview], [5, E.startOfDay(T0 + DAY) + 14 * DAY]);
  // One answer a day climbs exactly as documented: 1, 2, 4, 7, 14 days.
  const w = E.blankState(); let now = T0; const gaps = [];
  right(w, '9x9', now, { ms: 20000 }); gaps.push(Math.round((w.facts['9x9'].nextReview - E.startOfDay(now)) / DAY));
  for (let i = 0; i < 5; i++) { now = w.facts['9x9'].nextReview + 3600000; right(w, '9x9', now); gaps.push(Math.round((w.facts['9x9'].nextReview - E.startOfDay(now)) / DAY)); }
  assert.deepEqual(gaps, [1, 2, 4, 7, 14, 14]);
  // A miss and correct answers later the same day: level 1, then 2 (ordinary play is not limited to one step a day).
  wrong(w, '9x9', now + 1000); assert.equal(w.facts['9x9'].level, 0);
  right(w, '9x9', now + 600000 + E.CONFIG.helpWindowMs); assert.equal(w.facts['9x9'].level, 1);
  right(w, '9x9', now + 700000 + E.CONFIG.helpWindowMs); assert.equal(w.facts['9x9'].level, 2);
  // The simulated learner's two weeks (the whole challenge, check included) never send `named`.
  // Day 1 of a challenge: a new fact asked in New Facts, the Mix-Up or the Quick Check ends the day above level 2 (2, then 3, ...).
  const sim = simulate({ size: 'short', seed: 3, days: 1 });
  const levels = Object.values(sim.state.facts).map((r) => r.level - (r.streak - 1));
  assert.ok(Object.values(sim.state.facts).some((r) => r.streak >= 2 && r.level === r.streak + 1), 'levels climb within a day in the daily challenge');
  assert.ok(levels.every((x) => x === 2), 'known on sight (2), then one level for every further answer that day');
});

test('R-40: free play gives mixed-practice credit only among other facts', () => {
  assert.equal(E.freeMixed('7x8', [], false), true, 'the first question the engine chose: other facts follow');
  assert.equal(E.freeMixed('7x8', [], true), false, 'a fact named in the address, asked first');
  assert.equal(E.freeMixed('7x8', ['7x8'], true), false, 'the same fact again');
  assert.equal(E.freeMixed('7x8', ['7x8', '6x7'], false), false);
  assert.equal(E.freeMixed('6x7', ['7x8'], true), true, 'a different fact from the one before');
  assert.equal(E.freeMixed('7x8', ['6x7', '7x8'], false), true);
  // An ordinary free-play round (the engine picks, never the same fact twice running): every question is mixed, as before.
  const s = E.blankState(), rand = E.rng(4), recent = [];
  for (let i = 0; i < 40; i++) {
    const id = E.pickNext(s, T0 + i * 4000, { recent, rand }).id;
    assert.equal(E.freeMixed(id, recent, false), true);
    right(s, id, T0 + i * 4000, { mixed: true }); recent.unshift(id); recent.length = Math.min(recent.length, 5);
  }
});

test('R-26: a picture list of any shape gives no pictures and never an error', async () => {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'games', 'math-arcade', 'assets.js');
  const good = { id: 'coach', file: 'art/coach.webp', status: 'installed' };
  const shapes = [{}, [], { assets: null }, { assets: {} }, { assets: 'art' }, { assets: 7 }, null, 'text', 5, true,
    { assets: [null] }, { assets: [null, 3, 'x', [], {}, { id: 'a' }, { file: 'b.webp' }, { id: 5, file: 'c.webp' }, { id: 'd', file: '' }, { id: 'e', file: 9, status: 'installed' }] }];
  const realFetch = globalThis.fetch;
  try {
    let n = 0;
    for (const shape of [...shapes, 'reject', 'badjson']) {
      globalThis.fetch = async () => { if (shape === 'reject') throw new Error('offline'); return { json: async () => { if (shape === 'badjson') throw new SyntaxError('not json'); return shape; } }; };
      const art = await import(`${pathToFileURL(file).href}?shape=${n++}`);   // a fresh copy of the module each time
      const m = await art.loadManifest();
      assert.deepEqual(m, { assets: [] }, `shape ${JSON.stringify(shape)}`);
      assert.equal(art.url('coach'), ''); assert.equal(art.has('coach'), false); assert.equal(art.loading(), false);
      assert.equal(art.draw({}, 'coach', 0, 0, 1, 1), false, 'the games draw their own pictures');
    }
    // Good entries beside bad ones are kept.
    globalThis.fetch = async () => ({ json: async () => ({ assets: [null, good, { id: 'x' }, { ...good, id: 'later', status: 'pending' }] }) });
    const art = await import(`${pathToFileURL(file).href}?shape=mixed`);
    const m = await art.loadManifest();
    assert.deepEqual(m.assets.map((a) => a.id), ['coach', 'later']);
    assert.ok(art.url('coach').endsWith('/games/math-arcade/art/coach.webp'));
    assert.equal(art.url('later'), '', 'a pending slot has no address');
    assert.deepEqual(art.cleanManifest({ assets: [good] }), { assets: [good] });
  } finally { globalThis.fetch = realFetch; }
});
