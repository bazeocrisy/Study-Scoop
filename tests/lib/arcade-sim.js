// A simulated learner for the Math Arcade engine: plays the daily challenge the way the page does (the practice parts
// in order, a missed fact coached and brought back later, then the quick check), one session a day, on pretend days.
// Everything is seeded, so a run can be repeated exactly. Used by tests/unit/math-arcade-plan.test.js and
// scripts/math-arcade-simulate.js.
import * as E from '../../games/math-arcade/engine.js';

const DAY = 86400000;
export const START = new Date(2026, 11, 19, 10, 0, 0).getTime();   // a fixed first morning

/**
 * size       'standard' | 'short'
 * days       how many days to play
 * accuracy   chance that a first answer is right (1 = a perfect learner, 0 = a learner who misses every first try)
 * ms         answer time in ms (keyMs, the time to the first digit, is ms minus typing)
 * skip       plan days (1-based) with no practice
 * start      the first morning (ms); a fixed date unless given
 */
export function simulate({ size = 'standard', days = 14, seed = 1, accuracy = 1, ms = 3000, skip = [], cfg = E.CONFIG, start = START } = {}) {
  const state = E.blankState();
  const rand = E.rng(seed * 7919 + 13);
  const daily = [];
  for (let d = 0; d < days; d++) {
    let now = start + d * DAY;
    if (skip.includes(d + 1)) { daily.push({ day: d + 1, skipped: true, practice: 0, check: 0, questions: 0, seen: E.seenCount(state), mastered: E.masteredCount(state) }); continue; }
    E.ensureGoal(state, now, cfg);
    const missedAtStart = E.groups(state, now, cfg).missed.length;
    const s = E.buildSession(state, now, { size, seed: seed * 1000 + d }, cfg);
    const built = s.queue.length;   // the practice part as built, before any missed fact is brought back
    const answer = (id, mixed, coached) => {
      now += ms + 1500;
      const right = accuracy >= 1 || rand() < accuracy;
      const fact = E.getFact(id);
      const res = E.submit(state, id, { answer: right ? fact.answer : fact.answer + 1, first: true, mixed, ms, keyMs: Math.max(200, ms - 900), coached, game: coached ? 'derby' : 'check', now }, cfg);
      if (!right && coached) {
        E.requeue(s, id, rand, cfg);
        now += 8000;
        E.submit(state, id, { answer: fact.answer, first: false, helped: true, mixed, ms: 8000, coached: true, game: 'derby', now }, cfg);
      }
      return res;
    };
    let practice = 0;
    for (s.index = 0; s.index < s.queue.length; s.index++) { const q = s.queue[s.index]; answer(q.id, q.mixed, true); practice++; }
    for (const id of s.check) answer(id, true, false);
    E.dayLog(state, now).sessions++;
    daily.push({ day: d + 1, skipped: false, practice, check: s.check.length, questions: practice + s.check.length, fresh: s.queue.filter((q) => q.part === 'fresh').length, built, missedAtStart, seen: E.seenCount(state), mastered: E.masteredCount(state) });
  }
  return { state, daily, mastered: E.masteredCount(state), seen: E.seenCount(state), end: start + (days - 1) * DAY + 3600000 };
}

/** Several seeded runs of one setting: the mastered count of each, and the first day every fact was mastered. */
export function sweep(options, seeds = 30) {
  const runs = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const r = simulate({ ...options, seed });
    const done = r.daily.find((x) => x.mastered >= 144);
    runs.push({ seed, mastered: r.mastered, seen: r.seen, doneDay: done ? done.day : null, minQuestions: Math.min(...r.daily.filter((x) => !x.skipped).map((x) => x.questions)), daily: r.daily });
  }
  const m = runs.map((r) => r.mastered);
  return { runs, min: Math.min(...m), max: Math.max(...m), mean: Math.round((m.reduce((a, b) => a + b, 0) / m.length) * 10) / 10, allDone: runs.every((r) => r.mastered >= 144), latestDoneDay: runs.every((r) => r.doneDay) ? Math.max(...runs.map((r) => r.doneDay)) : null };
}
