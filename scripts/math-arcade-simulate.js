#!/usr/bin/env node
// Math Arcade: the seeded simulations reported in docs/MATH-ARCADE.md. Run: node scripts/math-arcade-simulate.js
// Nothing here is published; it uses the same engine file the page loads and the simulated learner the unit tests use.
// "End of plan" is the count on the last day, after any mastered fact that was later missed has lost its mastery.
import * as E from '../games/math-arcade/engine.js';
import { simulate } from '../tests/lib/arcade-sim.js';

const SEEDS = 30;
const stat = (list) => `${Math.min(...list)} / ${Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10} / ${Math.max(...list)}`;
function row(label, o) {
  const end = [], peak = [], lapses = [], fluent = [], doneDays = [];
  let ended144 = 0, ever144 = 0, shortest = Infinity;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = simulate({ ...o, seed });
    end.push(r.mastered);
    peak.push(Math.max(...r.daily.map((d) => d.mastered)));
    lapses.push(Object.values(r.state.facts).reduce((n, f) => n + (f.lapses || 0), 0));
    fluent.push(E.fluentCount(r.state));
    const first = r.daily.find((d) => d.mastered >= 144);
    if (first) { ever144++; doneDays.push(first.day); }
    if (r.mastered >= 144) ended144++;
    shortest = Math.min(shortest, ...r.daily.filter((d) => !d.skipped).map((d) => d.questions));
  }
  console.log(`| ${label} | ${stat(end)} | ${ended144} of ${SEEDS} | ${ever144 ? `${ever144} of ${SEEDS} (day ${Math.min(...doneDays)} to ${Math.max(...doneDays)})` : 'never'} | ${stat(peak)} | ${stat(lapses)} | ${stat(fluent)} | ${shortest} |`);
}
console.log(`Each row is ${SEEDS} seeded runs. Three numbers are lowest / average / highest.\n`);
console.log('| Learner and schedule | Mastered at the end of the plan | Runs ending with all 144 | Runs that reached 144 on some day | Highest count on any day | Mastered facts later missed (lapses) | Automatic at the 3-second goal, at the end | Shortest session (questions) |');
console.log('|---|---|---|---|---|---|---|---|');
row('Perfect, standard, 14 days', { size: 'standard' });
row('Perfect, short, 14 days', { size: 'short' });
row('Perfect, standard, misses days 4 and 9', { size: 'standard', skip: [4, 9] });
row('Perfect, standard, misses days 2, 5, 6, 10 and 13', { size: 'standard', skip: [2, 5, 6, 10, 13] });
row('Perfect, short, misses days 4 and 9', { size: 'short', skip: [4, 9] });
row('Perfect but slow (6 s to start typing), standard', { size: 'standard', ms: 6900 });
row('Perfect but slow (9 s), standard', { size: 'standard', ms: 9900 });
row('95% first-try accuracy, standard', { size: 'standard', accuracy: 0.95 });
row('90% first-try accuracy, standard', { size: 'standard', accuracy: 0.9 });
row('80% first-try accuracy, standard', { size: 'standard', accuracy: 0.8 });
row('70% first-try accuracy, standard', { size: 'standard', accuracy: 0.7 });
row('50% first-try accuracy, standard', { size: 'standard', accuracy: 0.5 });
row('20% first-try accuracy, standard', { size: 'standard', accuracy: 0.2 });
row('0% first-try accuracy, standard', { size: 'standard', accuracy: 0 });
row('90% accuracy, standard, misses days 4 and 9', { size: 'standard', accuracy: 0.9, skip: [4, 9] });
row('90% accuracy and slow (6 s), standard', { size: 'standard', accuracy: 0.9, ms: 6900 });
row('90% first-try accuracy, short', { size: 'short', accuracy: 0.9 });
row('80% first-try accuracy, short', { size: 'short', accuracy: 0.8 });
row('50% first-try accuracy, short', { size: 'short', accuracy: 0.5 });
row('20% first-try accuracy, short', { size: 'short', accuracy: 0.2 });
row('0% first-try accuracy, short', { size: 'short', accuracy: 0 });
console.log('\nLonger plans for learners who make mistakes (standard sessions, every day):\n');
console.log('| Learner and schedule | Mastered at the end of the plan | Runs ending with all 144 | Runs that reached 144 on some day | Highest count on any day | Mastered facts later missed (lapses) | Automatic at the 3-second goal, at the end | Shortest session (questions) |');
console.log('|---|---|---|---|---|---|---|---|');
for (const [acc, days] of [[0.9, 21], [0.9, 28], [0.8, 21], [0.8, 28]]) row(`${acc * 100}% accuracy, ${days} days`, { size: 'standard', accuracy: acc, days });

// How the challenge adapts to a learner who misses a lot: the session keeps its fixed size (54 practice questions in
// a standard session, 28 in a short one, before any missed fact is brought back), and new facts wait while the missed
// group is larger than CONFIG.plan.holdNewAbove.
function pacing(label, o) {
  const seen = [], hi = [], newFacts = [];
  let low = Infinity, high = 0, held = 0, played = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = simulate({ ...o, seed });
    seen.push(r.seen);
    const days = r.daily.filter((d) => !d.skipped);
    hi.push(Math.max(...days.map((d) => d.missedAtStart)));
    newFacts.push(days.reduce((n, d) => n + d.fresh, 0));
    for (const d of days) { low = Math.min(low, d.built); high = Math.max(high, d.built); played++; if (d.fresh === 0 && d.seen < 144) held++; }
  }
  console.log(`| ${label} | ${low === high ? low : `${low} to ${high}`} | ${stat(seen)} | ${stat(newFacts)} | ${held} of ${played} | ${stat(hi)} |`);
}
console.log('\nSession size and the pace of new facts, 14 days, every day:\n');
console.log('| Learner | Practice questions built each day | Facts started by the end | New facts in the "new facts" part, whole plan | Days with no new facts while some were still unstarted | Largest missed group at the start of a day |');
console.log('|---|---|---|---|---|---|');
for (const size of ['standard', 'short']) for (const acc of [1, 0.95, 0.9, 0.8, 0.7, 0.5, 0.2, 0]) pacing(`${acc * 100}% first-try accuracy, ${size}`, { size, accuracy: acc });

const one = simulate({ size: 'standard', seed: 1 }), two = simulate({ size: 'standard', seed: 1, accuracy: 0.9 });
console.log('\nDay by day, standard sessions, seed 1 (perfect learner, then a 90% learner):\n');
console.log('| Day | Questions | New facts | Facts started | Mastered (perfect) | Mastered (90%) |');
console.log('|---|---|---|---|---|---|');
one.daily.forEach((d, i) => console.log(`| ${d.day} | ${d.questions} | ${d.fresh} | ${d.seen} | ${d.mastered} | ${two.daily[i].mastered} |`));
