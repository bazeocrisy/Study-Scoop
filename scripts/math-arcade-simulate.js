#!/usr/bin/env node
// Math Arcade: the seeded two-week simulations behind docs/MATH-ARCADE.md (D61). Run: node scripts/math-arcade-simulate.js
// Nothing here is published; it uses the same engine file the page loads and the simulated learner the unit tests use.
import { sweep } from '../tests/lib/arcade-sim.js';

const row = (label, o, seeds = 30) => {
  const r = sweep(o, seeds);
  const days = r.runs.map((x) => x.doneDay).filter(Boolean);
  console.log(`| ${label} | ${seeds} | ${r.min} | ${r.mean} | ${r.max} | ${r.allDone ? `${Math.min(...days)} to ${Math.max(...days)}` : `${days.length} of ${seeds} runs`} | ${Math.min(...r.runs.map((x) => x.minQuestions))} |`);
  return r;
};
console.log('| Learner and schedule | Runs | Fewest mastered | Average | Most | Day all 144 were mastered | Shortest session (questions) |');
console.log('|---|---|---|---|---|---|---|');
const std = row('Perfect, standard session, 14 days', { size: 'standard' });
row('Perfect, short session, 14 days', { size: 'short' });
row('Perfect, standard, misses days 4 and 9', { size: 'standard', skip: [4, 9] });
row('Perfect, standard, slow answers (9 s)', { size: 'standard', ms: 9000 });
row('95% first-try accuracy, standard', { size: 'standard', accuracy: 0.95 });
row('90% first-try accuracy, standard', { size: 'standard', accuracy: 0.9 });
row('80% first-try accuracy, standard', { size: 'standard', accuracy: 0.8 });
row('90% first-try accuracy, short', { size: 'short', accuracy: 0.9 });
console.log('\nOne standard run, day by day (seed 1):');
console.log('| Day | Questions | New facts | Facts started | Mastered |');
console.log('|---|---|---|---|---|');
for (const d of std.runs[0].daily) console.log(`| ${d.day} | ${d.questions} | ${d.fresh} | ${d.seen} | ${d.mastered} |`);
