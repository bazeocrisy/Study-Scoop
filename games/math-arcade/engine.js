// Math Arcade learning engine: one shared, pure module (no page, no storage) used by every arcade game, the daily
// challenge, the assessment and the grown-up dashboard. Every function takes the time as a number (`now`, in ms), so the
// rules can be tested across pretend days.
//
// A fact is ordered: 7 × 8 and 8 × 7 are two facts with their own records (the reversed fact is practiced on its own;
// teaching may point at its turnaround partner). `op` is on every fact: 'mul' or 'div' (division, D64). Each operation
// has its own book of records (a state with `op: 'div'` is the division book); the same rules run on both.

export const CONFIG = {
  minFactor: 1,
  maxFactor: 12,
  // Mastery (a project requirement, change it here): at least this many independent correct answers, on at least this
  // many separate days, with at least this many of them answered during mixed practice. With `consecutive`, the answers
  // must be an unbroken run (a miss starts the count again).
  mastery: { independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true },
  // Spaced review: days until the next review after an independent correct answer, by review level (0 to 5). Every
  // independent answer raises the level by one (frozen rule). The one exception is a free-play round whose facts were
  // named in the address (#/play/derby?facts=7x8,7x8): there the same fact is repeated on purpose, so its level rises at
  // most once a calendar day (see `named` in submit).
  intervalsDays: [0, 1, 2, 4, 7, 14],
  // A brand-new fact answered correctly the first time it is ever seen starts higher (it is probably already known).
  knownOnSightLevel: 2,
  knownOnSightMs: 8000,
  // Daily challenge sizes (questions per part).
  session: {
    standard: { warmup: 6, missed: 12, fresh: 20, mixed: 16, check: 10 },
    short: { warmup: 4, missed: 6, fresh: 10, mixed: 8, check: 6 },
  },
  // A missed fact comes back after this many other questions, at most this many times per session.
  requeueGap: [3, 5],
  maxRequeues: 2,
  // Share of mixed practice kept for facts that are already mastered (so they are checked again from time to time).
  masteredReviewShare: 0.2,
  assessment: { parts: 6, fluencySeconds: 180 },
  historyCap: 40,
  responseCapMs: 60000,
  // The order new facts are introduced: easier tables first.
  tableOrder: [1, 2, 10, 5, 11, 3, 4, 6, 9, 7, 8, 12],
  // The mastery plan. `days` is the length of the plan; every fact should have been introduced by `introduceByDay`
  // (so the last days are for finishing mastery and checking that it lasts). `retentionShare` is the part of mixed
  // practice kept for re-checking mastered facts. A grown-up can choose another length (saved as state.goal.days).
  // `holdNewAbove`: no new facts are introduced in a daily challenge while more than this many facts are in the "missed"
  // group (last answer wrong or helped), by session size: two sessions' worth of the "missed" part. The room goes to the
  // missed facts instead. A learner with nothing in the missed group is never affected.
  // `holdRelease`: the hold never shuts new facts out for good. After `afterDays` practice days in a row on which no new
  // fact was started, the next challenge introduces up to `facts` new facts, and the count starts again.
  plan: { days: 14, introduceByDay: 8, retentionShare: 0.15, holdNewAbove: { standard: 24, short: 12 }, holdRelease: { afterDays: 2, facts: 2 } },
  // Fluency (automatic recall) is tracked apart from accuracy and never changes mastery. A fact is "automatic" when its
  // last `run` answers were all independent and recalled within `goalMs`. Recall time is the time until the first digit
  // was typed; where that was not recorded it is the whole answer time less `inputMsPerKey` for each key pressed.
  fluency: { goalMs: 3000, goalChoicesMs: [2000, 3000, 4000, 5000], inputMsPerKey: 350, run: 3 },
  // Coaching that was interrupted (a refresh, a closed tab) stays open this long: the next correct answer to that fact
  // inside the window counts as assisted, wherever it is asked.
  helpWindowMs: 30 * 60000,
};

const DAY = 86400000;

// Division (D64): all 144 ordered division facts made from the multiplication table. A division fact is read
// a ÷ b = answer: `a` is the dividend (a whole product of two factors 1 to 12), `b` the divisor, `answer` the quotient.
// Its id is "56/7", which can never be a multiplication id ("7x8"). No remainders, no zero, no fractions.
export const factId = (a, b, op = 'mul') => (op === 'mul' ? `${a}x${b}` : `${a}/${b}`);
export function parseFact(id) {
  const m = /^(\d+)x(\d+)$/.exec(id);
  if (!m) return getFact(id);
  const a = +m[1], b = +m[2];
  return { id, op: 'mul', a, b, answer: a * b };
}

/** All 144 ordered multiplication facts, 1 × 1 to 12 × 12. */
export function allFacts(cfg = CONFIG) {
  const out = [];
  for (let a = cfg.minFactor; a <= cfg.maxFactor; a++) for (let b = cfg.minFactor; b <= cfg.maxFactor; b++) {
    out.push({ id: factId(a, b), op: 'mul', a, b, answer: a * b });
  }
  return out;
}
/** All 144 ordered division facts: for divisor d and quotient q (both 1 to 12), (d × q) ÷ d = q. */
export function allDivFacts(cfg = CONFIG) {
  const out = [];
  for (let d = cfg.minFactor; d <= cfg.maxFactor; d++) for (let q = cfg.minFactor; q <= cfg.maxFactor; q++) {
    out.push({ id: factId(d * q, d, 'div'), op: 'div', a: d * q, b: d, answer: q });
  }
  return out;
}
export const FACTS = allFacts();
export const DIV_FACTS = allDivFacts();
// Stable skill IDs are also save keys. Keep each fact ID unique across the whole catalogue.
export const SKILLS = Object.freeze({
  mul: Object.freeze({
    name: 'Multiplication', sign: '×', spoken: 'times', example: '3 × 4 = 12', layout: 'inline',
    facts: FACTS, practice: 'practiceMul', legacyTable: 'tablesMul', table: f => f.a,
    includes: (f, t) => f.a === t || f.b === t, grid: (row, col) => factId(row, col),
    pair: f => [f.a, f.b], related: f => factId(f.b, f.a)
  }),
  div: Object.freeze({
    name: 'Division', sign: '÷', spoken: 'divided by', example: '12 ÷ 3 = 4', layout: 'long-division',
    facts: DIV_FACTS, practice: 'practiceDiv', legacyTable: 'tablesDiv', table: f => f.b,
    includes: (f, t) => f.b === t, grid: (row, col) => factId(row * col, row, 'div'),
    pair: f => [f.b, f.answer], related: f => factId(f.a, f.answer, 'div')
  })
});
export const OPS = Object.freeze(Object.keys(SKILLS));
export const skillFor = op => OPS.includes(op) ? SKILLS[op] : SKILLS.mul;
const BY_ID = new Map(OPS.flatMap(op => SKILLS[op].facts.map(f => [f.id, f])));
export const getFact = (id) => BY_ID.get(id) || null;
/** The operation a saved book is for: a book without `op` is the multiplication book (every save before division). */
export const opOf = (state) => (OPS.includes(state?.op) ? state.op : 'mul');
export const factsFor = (stateOrOp) => skillFor(typeof stateOrOp === 'string' ? stateOrOp : opOf(stateOrOp)).facts;
/** Multiplication: the reversed fact (7 × 8 and 8 × 7). Division: the other division of the same fact family (56 ÷ 7 and 56 ÷ 8). */
export const turnaround = (id) => { const f = getFact(id); return skillFor(f.op).related(f); };
/** The two factors of a fact's multiplication (division: divisor and quotient). */
export const factorsOf = (f) => skillFor(f.op).pair(f);
/** A fact of the `table` (1 to 12): multiplication, either factor; division, the divisor. */
export const inTable = (f, t) => skillFor(f.op).includes(f, t);
/** Grid cell (row, col), 1 to 12: multiplication row × col; division (row × col) ÷ row, so a row is one divisor. */
export const gridId = (op, row, col) => skillFor(op).grid(row, col);
/** "7 × 8" or "56 ÷ 7": the question as words on one line (coaching, lists, canvas tags; never the main question). */
export const factText = (f) => `${f.a} ${skillFor(f.op).sign} ${f.b}`;
export const factFull = (f) => `${factText(f)} = ${f.answer}`;
export const factWords = (f) => `${f.a} ${skillFor(f.op).spoken} ${f.b}`;

/** Local calendar day, e.g. "2026-12-21". Mastery days and daily totals use the family's own clock. */
export function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function startOfDay(now) { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); }
function addDays(now, n) { const d = new Date(startOfDay(now)); d.setDate(d.getDate() + n); return d.getTime(); }

export function blankRecord(id) {
  return {
    id,
    attempts: 0,            // times the fact was presented and answered
    firstCorrect: 0,        // presentations answered correctly on the first try
    independentCorrect: 0,  // correct with no help (first try, no coaching)
    incorrect: 0,           // wrong answers submitted (a presentation can add more than one)
    assisted: 0,            // correct only after coaching
    rtCount: 0, rtTotal: 0, rtLast: 0, rtBest: 0,   // response time of independent correct answers (ms)
    lastPracticed: 0,
    nextReview: 0,
    level: 0,               // spaced-review level, index into CONFIG.intervalsDays
    streak: 0,              // consecutive independent successes
    runDays: [],            // days in the current run of independent successes
    runMixed: 0,            // independent successes in the current run that were in mixed practice
    indDays: [],            // every day with an independent success
    mixedCorrect: 0,        // every independent success in mixed practice
    mastered: false,
    masteredAt: 0,
    lapses: 0,              // times a mastered fact was missed
    lastKind: '',           // 'independent' | 'assisted' | 'incorrect'
    recallCount: 0, recallTotal: 0, recallLast: 0,   // recall time of independent correct answers (ms, typing taken out)
    openHelp: 0,            // when coaching was opened and not yet finished (0 = none)
    history: [],            // newest last: [time, kind code, ms, game code, mixed 0/1, answer given, recall ms]
  };
}
const BLANK = blankRecord('');
/** Records saved by an earlier version gain the newer fields (as zeros) the first time they are read. */
function upgrade(r) { for (const k in BLANK) if (r[k] === undefined) r[k] = Array.isArray(BLANK[k]) ? [] : BLANK[k]; return r; }

/** A blank book of learning data. `op` 'div' makes the division book (kept apart from multiplication's: see store.js). */
export function blankState(op = 'mul') {
  const s = { schema: 1, facts: {}, days: {}, sessions: [], current: null, assessments: [], plan: null, assessRun: null, goal: null, freeRun: null };
  if (op !== 'mul' && OPS.includes(op)) s.op = op;
  return s;
}
const ofBook = (state, id) => { const f = getFact(id); return f && f.op === opOf(state) ? f : null; };

export function record(state, id) {
  if (!ofBook(state, id)) throw new Error(`unknown fact ${id}`);
  return state.facts[id] ? upgrade(state.facts[id]) : (state.facts[id] = blankRecord(id));
}
const peek = (state, id) => (state.facts[id] ? upgrade(state.facts[id]) : blankRecord(id));

export function blankDay() {
  // fast: independent answers recalled within the fluency goal. retChecks / retKept: mastered facts asked again, and
  // how many were still answered alone. seen: facts practiced at least once by the end of the day (null on older saves).
  return { attempts: 0, firstCorrect: 0, independent: 0, assisted: 0, incorrect: 0, rtTotal: 0, rtCount: 0, activeMs: 0, mastered: 0, sessions: 0, fast: 0, recallTotal: 0, retChecks: 0, retKept: 0, seen: null };
}
export function dayLog(state, now) {
  const k = dayKey(now), d = state.days[k] || (state.days[k] = blankDay());
  for (const f of ['fast', 'recallTotal', 'retChecks', 'retKept']) if (d[f] === undefined) d[f] = 0;
  if (d.seen === undefined) d.seen = null;
  return d;
}

// ---- Fluency (kept apart from accuracy) ----------------------------------------------------------------------------
export const fluencyGoal = (state, cfg = CONFIG) => {
  const g = Number(state && state.settings && state.settings.fluencyGoalMs);
  return Number.isFinite(g) && g >= 500 && g <= 20000 ? g : cfg.fluency.goalMs;
};
const keysFor = (given) => (given >= 0 ? String(given).length : 0) + 1;   // the digits and GO
/** Recall time of one answer: the time to the first digit when known, else the whole time less an allowance for typing. */
export function recallMs(ms, given, keyMs, cfg = CONFIG) {
  if (Number.isFinite(keyMs) && keyMs > 0) return Math.min(ms, Math.round(keyMs));
  return Math.max(0, ms - cfg.fluency.inputMsPerKey * keysFor(given));
}
const recallOf = (entry, cfg) => (Number.isFinite(entry[6]) ? entry[6] : recallMs(entry[2], entry[5], NaN, cfg));
/** Automatic: the last few answers were all independent and each recalled within the goal. Read from the history, so a new goal applies to old answers too. */
export function isFluent(r, goalMs = CONFIG.fluency.goalMs, cfg = CONFIG) {
  if (!r || !r.history || r.history.length < cfg.fluency.run) return false;
  return r.history.slice(-cfg.fluency.run).every((e) => e[1] === 'i' && recallOf(e, cfg) <= goalMs);
}
export function fluentCount(state, cfg = CONFIG) { const g = fluencyGoal(state, cfg); let n = 0; for (const id in state.facts) if (isFluent(state.facts[id], g, cfg)) n++; return n; }
export const seenCount = (state) => { let n = 0; for (const id in state.facts) if (state.facts[id].attempts > 0) n++; return n; };
/** True while coaching for this fact was opened and not finished (see CONFIG.helpWindowMs). */
export function helpOpen(state, id, now, cfg = CONFIG) {
  const r = state.facts[id];
  return !!(r && r.openHelp && now >= r.openHelp && now - r.openHelp <= cfg.helpWindowMs);
}

const KIND = { independent: 'i', assisted: 'a', incorrect: 'x' };
export const KIND_NAME = { i: 'independent', a: 'assisted', x: 'incorrect' };

export function meetsMastery(r, cfg = CONFIG) {
  const m = cfg.mastery;
  if (m.consecutive) return r.streak >= m.independentCorrect && r.runDays.length >= m.distinctDays && r.runMixed >= m.mixedCorrect;
  return r.independentCorrect >= m.independentCorrect && r.indDays.length >= m.distinctDays && r.mixedCorrect >= m.mixedCorrect;
}

/** Whole numbers only: "56", " 56 " are fine; "", "5.6", "-3", "abc" and anything over three digits are not. */
export function parseAnswer(text) {
  const s = String(text ?? '').trim();
  return /^\d{1,3}$/.test(s) ? Number(s) : null;
}

/**
 * Record one submitted answer.
 *   first    true for the first answer to this presentation of the fact (counts the attempt and first-try accuracy)
 *   helped   true once coaching was shown for this presentation; a correct answer then counts as assisted, never independent
 *   mixed    true when the fact was asked among other facts (mixed practice, a check or an assessment)
 *   ms       time taken; game a short code for where it happened
 *   keyMs    time until the first digit was typed (optional; used for fluency only)
 *   coached  true where a miss opens the coach (the games); false where it does not (the checks and assessments)
 *   blank    an assessment question skipped on purpose
 *   named    true only for a free-play question that the address named (?facts=...), never in the daily challenge,
 *            ordinary free play or an assessment. A named fact already answered alone today keeps its review level and
 *            review date (it still counts toward the run). Without `named` every independent answer raises the level.
 * Returns { ok, valid, kind, correctAnswer, newlyMastered, lostMastery }. An answer that is not a whole number changes nothing.
 */
export function submit(state, id, { answer, first = true, helped = false, mixed = false, ms = 0, keyMs = NaN, coached = false, game = '', now, blank = false, named = false }, cfg = CONFIG) {
  const fact = ofBook(state, id);
  if (!fact) throw new Error(`unknown fact ${id}`);
  if (!Number.isFinite(now)) throw new Error('submit needs the time');
  // `blank`: an assessment question left unanswered ("I don't know yet"). It counts as a miss and is stored as -1.
  const given = blank ? -1 : typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 ? answer : parseAnswer(answer);
  if (given === null) return { ok: false, valid: false, kind: null, correctAnswer: fact.answer, newlyMastered: false, lostMastery: false };
  const r = record(state, id), day = dayLog(state, now), today = dayKey(now);
  const ok = given === fact.answer;
  // Coaching that was opened for this fact and never finished (the page was refreshed or closed) still counts as help.
  const open = helpOpen(state, id, now, cfg);
  const kind = !ok ? 'incorrect' : helped || !first || open ? 'assisted' : 'independent';
  const time = Math.max(0, Math.min(cfg.responseCapMs, Math.round(ms) || 0));
  const recall = blank ? time : recallMs(time, given, keyMs, cfg);
  const wasNew = r.attempts === 0, wasMastered = r.mastered;
  if (first && wasMastered) { day.retChecks++; if (kind === 'independent') day.retKept++; }
  if (ok) r.openHelp = 0; else if (coached) r.openHelp = now;
  let newlyMastered = false, lostMastery = false;
  if (first) { r.attempts++; day.attempts++; if (ok) { r.firstCorrect++; day.firstCorrect++; } }
  r.lastPracticed = now;
  r.lastKind = kind;
  if (kind === 'independent') {
    r.independentCorrect++; day.independent++;
    r.streak++;
    const sameDayRepeat = named === true && r.runDays.includes(today) && r.level > 0;
    if (!r.runDays.includes(today)) r.runDays.push(today);
    if (!r.indDays.includes(today)) r.indDays.push(today);
    if (mixed) { r.runMixed++; r.mixedCorrect++; }
    r.rtCount++; r.rtTotal += time; r.rtLast = time; r.rtBest = r.rtBest ? Math.min(r.rtBest, time) : time;
    day.rtCount++; day.rtTotal += time;
    r.recallCount++; r.recallTotal += recall; r.recallLast = recall;
    day.recallTotal += recall; if (recall <= fluencyGoal(state, cfg)) day.fast++;
    // Spacing: every independent answer raises the review level (the frozen rule). Only in a round whose facts were
    // named in the address does a second independent answer on a day already in this run leave the level and the
    // review date alone (it still counts toward the run).
    if (!sameDayRepeat) {
      const top = cfg.intervalsDays.length - 1;
      r.level = wasNew && time <= cfg.knownOnSightMs ? Math.min(top, cfg.knownOnSightLevel) : Math.min(top, r.level + 1);
      r.nextReview = cfg.intervalsDays[r.level] > 0 ? addDays(now, cfg.intervalsDays[r.level]) : now;
    }
    if (!r.mastered && meetsMastery(r, cfg)) { r.mastered = true; r.masteredAt = now; newlyMastered = true; }
  } else {
    if (kind === 'assisted') { r.assisted++; day.assisted++; } else { r.incorrect++; day.incorrect++; }
    // Help or a miss ends the run: mastery must be earned again from independent answers.
    r.streak = 0; r.runDays = []; r.runMixed = 0;
    r.level = 0;
    r.nextReview = now;   // due again: it returns later in this session and stays due until answered independently
    if (r.mastered) { r.mastered = false; r.masteredAt = 0; r.lapses++; lostMastery = true; }
  }
  r.history.push([now, KIND[kind], time, game, mixed ? 1 : 0, given, recall]);
  if (r.history.length > cfg.historyCap) r.history.splice(0, r.history.length - cfg.historyCap);
  day.mastered = masteredCount(state);
  day.seen = seenCount(state);
  return { ok, valid: true, kind, correctAnswer: fact.answer, newlyMastered, lostMastery };
}

/** 'new' (never asked), 'learning' (missed or helped last time), 'practicing' (answered alone, not yet mastered), 'mastered'. */
export function statusOf(r) {
  if (!r || r.attempts === 0) return 'new';
  if (r.mastered) return 'mastered';
  if (r.level === 0 || r.lastKind !== 'independent') return 'learning';
  return 'practicing';
}
export const isDue = (r, now) => r.attempts > 0 && r.nextReview <= now;
export function masteredCount(state) { let n = 0; for (const id in state.facts) if (state.facts[id].mastered) n++; return n; }

// ---- Choosing what to practice ------------------------------------------------------------------------------------

/** A small seeded random source (so a test can repeat a session exactly). Pass nothing for ordinary randomness. */
export function rng(seed) {
  if (seed === undefined) return Math.random;
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export function shuffle(list, rand = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** New facts in teaching order: easier tables first, and a fact next to its turnaround partner. */
export function introOrder(cfg = CONFIG, op = 'mul') {
  const rank = (n) => { const i = cfg.tableOrder.indexOf(n); return i < 0 ? 99 : i; };
  // Division uses the same order on its two factors (divisor, quotient), so 10 ÷ 2 comes before 56 ÷ 7.
  return factsFor(op).slice().sort((fp, fq) => {
    const [pa, pb] = factorsOf(fp), [qa, qb] = factorsOf(fq);
    const kp = [Math.max(rank(pa), rank(pb)), Math.min(rank(pa), rank(pb)), pa <= pb ? 0 : 1];
    const kq = [Math.max(rank(qa), rank(qb)), Math.min(rank(qa), rank(qb)), qa <= qb ? 0 : 1];
    return kp[0] - kq[0] || kp[1] - kq[1] || kp[2] - kq[2];
  }).map((f) => f.id);
}

/**
 * Sort every fact into the groups the adaptive rules use.
 *   missed    seen, not mastered, and the last answer was wrong or needed help (most-missed first)
 *   due       seen, review date reached, answered alone last time (most overdue first)
 *   fresh     never asked (teaching order)
 *   mastered  mastered and not yet due (least recently practiced first)
 *   resting   answered alone, not mastered, review date not reached
 *   advance   answered alone last time, not mastered, and not yet answered alone today: one more answer today moves it
 *             toward mastery (closest to mastery first). It overlaps `due` and `resting`.
 *   masteredDue  mastered facts whose review date has come (a retention check). It overlaps `due`.
 */
export function groups(state, now, cfg = CONFIG) {
  const missed = [], due = [], fresh = [], mastered = [], resting = [], advance = [], masteredDue = [];
  const today = dayKey(now);
  for (const id of introOrder(cfg, opOf(state))) {
    const r = peek(state, id);
    if (r.attempts === 0) fresh.push(id);
    else if (!r.mastered && (r.level === 0 || r.lastKind !== 'independent')) missed.push(id);
    else {
      if (!r.mastered && !r.runDays.includes(today)) advance.push(id);
      if (r.mastered && r.nextReview <= now) masteredDue.push(id);
      if (r.nextReview <= now) due.push(id);
      else if (r.mastered) mastered.push(id);
      else resting.push(id);
    }
  }
  const rec = (id) => peek(state, id);
  advance.sort((p, q) => rec(q).streak - rec(p).streak || rec(p).nextReview - rec(q).nextReview);
  masteredDue.sort((p, q) => rec(p).nextReview - rec(q).nextReview);
  missed.sort((p, q) => (rec(q).incorrect + rec(q).assisted) - (rec(p).incorrect + rec(p).assisted) || rec(p).lastPracticed - rec(q).lastPracticed);
  due.sort((p, q) => rec(p).nextReview - rec(q).nextReview);
  mastered.sort((p, q) => rec(p).lastPracticed - rec(q).lastPracticed);
  resting.sort((p, q) => rec(p).nextReview - rec(q).nextReview);
  return { missed, due, fresh, mastered, resting, advance, masteredDue };
}

function noNeighbors(list, rand) {
  // Keep the same fact (or its turnaround partner) from landing twice in a row where another order exists.
  const a = shuffle(list, rand);
  for (let i = 1; i < a.length; i++) {
    if (a[i] !== a[i - 1] && a[i] !== turnaround(a[i - 1])) continue;
    const j = a.findIndex((x, k) => k > i && x !== a[i - 1] && x !== turnaround(a[i - 1]));
    if (j > 0) [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const clash = (p, q) => !!p && !!q && (p === q || p === turnaround(q));
/**
 * The same fact (or its turnaround partner) is never asked twice in a row across the whole challenge, part boundaries
 * included. A clashing question trades places with another question of its own part, so every part keeps its facts.
 * Where no trade is possible (a part made of one fact and its partner), the question moves to the nearest place that
 * fits and joins the part it lands in. Nothing random is used. Only a list with no other fact at all is left as it is.
 */
function separate(queue) {
  const q = queue.slice();
  const at = (i) => (i >= 0 && i < q.length ? q[i].id : null);
  const fine = (i) => !clash(at(i), at(i - 1)) && !clash(at(i), at(i + 1));
  const trade = (i) => {
    for (let j = 0; j < q.length; j++) {
      if (j === i || q[j].part !== q[i].part) continue;
      [q[i], q[j]] = [q[j], q[i]];
      if (fine(i) && fine(j)) return true;
      [q[i], q[j]] = [q[j], q[i]];
    }
    return false;
  };
  const move = (i) => {
    const [item] = q.splice(i, 1);
    // places in the shortened list, nearest later place first, then earlier ones
    const places = [];
    for (let j = i + 1; j <= q.length; j++) places.push(j);
    for (let j = i - 1; j >= 0; j--) places.push(j);
    const j = places.find((k) => !clash(at(k - 1), item.id) && !clash(at(k), item.id));
    if (j === undefined) { q.splice(i, 0, item); return false; }
    const host = q[j - 1] || q[j];
    q.splice(j, 0, { ...item, part: host.part });   // it keeps its own mixed-practice flag
    return true;
  };
  for (let i = 1, guard = 0; i < q.length; i++) {
    if (!clash(at(i), at(i - 1)) || trade(i) || trade(i - 1)) continue;
    if (move(i) && guard++ < q.length * 4) i = Math.max(0, i - 2);   // look again at the questions that are neighbors now
  }
  return q;
}
/** The Quick Check never opens with the fact that was asked last in practice (or its turnaround partner). */
function openCheck(list, lastId) {
  // First, no two neighbors inside the check itself (the shuffle cannot always mend its own last place).
  const check = separate(list.map((id) => ({ id, part: 'check' }))).map((q) => q.id);
  if (!check.length || !clash(check[0], lastId)) return check;
  const c = check.slice();
  for (let j = 1; j < c.length; j++) {
    if (clash(c[j], lastId)) continue;
    [c[0], c[j]] = [c[j], c[0]];
    const ok = (i) => !clash(c[i], c[i - 1]) && !clash(c[i], c[i + 1]);
    if (ok(0) && ok(j)) return c;
    [c[0], c[j]] = [c[j], c[0]];
  }
  // No clean trade: turn the list around if that opens with another fact.
  return clash(c[c.length - 1], lastId) ? c : c.reverse();
}

// ---- The mastery plan ---------------------------------------------------------------------------------------------

function daysBetween(dayA, dayB) { return Math.round((new Date(`${dayB}T12:00:00`) - new Date(`${dayA}T12:00:00`)) / DAY); }
/** The plan in force: saved by a grown-up (state.goal) or the default, starting on the first day of practice. */
export function goalOf(state, now, cfg = CONFIG) {
  const first = Object.keys(state.days || {}).sort()[0];
  const g = state.goal || {};
  const days = Number.isInteger(g.days) && g.days >= 5 && g.days <= 60 ? g.days : cfg.plan.days;
  return { startDay: g.startDay || first || dayKey(now), days, introduceByDay: Math.max(1, Math.round(days * cfg.plan.introduceByDay / cfg.plan.days)) };
}
/** Fix the plan's first day (called when the first daily challenge is made, or when a grown-up restarts the plan). */
export function ensureGoal(state, now, cfg = CONFIG) {
  if (!state.goal || !state.goal.startDay) { const g = goalOf(state, now, cfg); state.goal = { startDay: g.startDay, days: g.days }; }
  return state.goal;
}
export function planDay(state, now, cfg = CONFIG) { return Math.max(1, daysBetween(goalOf(state, now, cfg).startDay, dayKey(now)) + 1); }
/** Where the learner should be by the end of plan day d: every fact introduced by `introduceByDay`, every fact mastered by the last day. */
export function planTargets(d, goal) {
  const n = FACTS.length;   // 144 for either operation
  return {
    seen: Math.min(n, Math.ceil((n * d) / goal.introduceByDay)),
    mastered: d <= 1 ? 0 : Math.min(n, Math.ceil((n * (d - 1)) / Math.max(1, goal.days - 1))),
  };
}
/**
 * Progress against the plan, for the daily report: today's plan day, coverage and mastery against their targets,
 * retention checks (mastered facts asked again), and one row for every day of the plan.
 */
export function planStatus(state, now, cfg = CONFIG) {
  const goal = goalOf(state, now, cfg), day = planDay(state, now, cfg);
  const start = new Date(`${goal.startDay}T12:00:00`).getTime();
  const rows = [];
  let checks = 0, kept = 0, practiced = 0;
  for (let i = 0; i < goal.days; i++) {
    const key = dayKey(addDays(start, i)), d = state.days[key], t = planTargets(i + 1, goal);
    const row = { n: i + 1, day: key, future: i + 1 > day, practiced: !!(d && d.attempts), sessions: d ? d.sessions : 0, questions: d ? d.attempts : 0,
      seen: d && d.attempts ? (d.seen ?? null) : null, mastered: d && d.attempts ? d.mastered : null, targetSeen: t.seen, targetMastered: t.mastered,
      retChecks: d ? d.retChecks || 0 : 0, retKept: d ? d.retKept || 0 : 0, minutes: d ? Math.round(d.activeMs / 6000) / 10 : 0 };
    if (row.practiced) practiced++;
    checks += row.retChecks; kept += row.retKept;
    rows.push(row);
  }
  const seen = seenCount(state), mastered = masteredCount(state), t = planTargets(Math.min(day, goal.days), goal);
  // "On track" compares with where yesterday should have ended, so a day that has not been played yet is not "behind".
  const before = day <= 1 ? { seen: 0, mastered: 0 } : planTargets(Math.min(day - 1, goal.days), goal);
  return {
    startDay: goal.startDay, days: goal.days, introduceByDay: goal.introduceByDay, day, daysLeft: Math.max(0, goal.days - day),
    finished: mastered >= factsFor(state).length, over: day > goal.days,
    seen, mastered, fluent: fluentCount(state, cfg), targetSeen: t.seen, targetMastered: t.mastered,
    onTrack: seen >= before.seen && mastered >= before.mastered,
    retention: { checks, kept, percent: checks ? Math.round((kept / checks) * 100) : null },
    daysPracticed: practiced, rows,
  };
}

/**
 * Are new facts being held back today (see CONFIG.plan.holdNewAbove and holdRelease)? Read only from the saved records,
 * so it is the same answer for the challenge and for the grown-up dashboard.
 *   held      more facts are in the missed group than the limit for this session size, and some facts are still unstarted
 *   missed    how many facts are in the missed group
 *   release   how many new facts today's challenge still lets through (0 on most held days)
 *   waited    practice days in a row, before today, on which no new fact was started
 */
export function newFactHold(state, now, size = 'standard', cfg = CONFIG, g = groups(state, now, cfg)) {
  const limit = (cfg.plan.holdNewAbove || {})[size];
  const held = Number.isFinite(limit) && g.missed.length > limit && g.fresh.length > 0;
  const out = { held, missed: g.missed.length, limit: Number.isFinite(limit) ? limit : null, release: 0, waited: 0 };
  const rel = cfg.plan.holdRelease;
  if (!held || !rel || !(rel.afterDays >= 1) || !(rel.facts >= 1)) return out;
  // Each day's row holds the number of facts started by the end of that day: a practice day that did not raise it had no new fact.
  const today = dayKey(now);
  const rows = Object.keys(state.days || {}).filter((k) => k < today && state.days[k] && state.days[k].attempts > 0 && Number.isFinite(state.days[k].seen)).sort().map((k) => state.days[k].seen);
  for (let i = rows.length - 1; i >= 1 && rows[i] <= rows[i - 1]; i--) out.waited++;
  // Nothing new yet today (a second challenge on the same day does not release again).
  const startedToday = rows.length ? seenCount(state) - rows[rows.length - 1] : 0;
  if (out.waited >= rel.afterDays) out.release = Math.max(0, Math.min(Math.floor(rel.facts) - startedToday, g.fresh.length));
  return out;
}

/**
 * Today's personalized challenge. Parts, in order:
 *   warmup  facts that are close to mastery (a confident start that also finishes them off)
 *   missed  facts missed or helped before
 *   fresh   new facts, at the pace the plan needs
 *   mixed   everything else, shuffled together: facts approaching mastery, overdue reviews, retention checks on
 *           mastered facts, and a second look at today's new and missed facts
 *   check   a short independent check (no hints) on today's facts
 * The four practice parts always add up to the same number of questions: room that a short part leaves goes to the
 * facts that most need it (more missed facts first), never to a shorter session.
 * While the missed group is larger than CONFIG.plan.holdNewAbove, new facts are held back and the room goes to missed
 * facts; after CONFIG.plan.holdRelease.afterDays such practice days in a row a few new facts are let through (newFactHold).
 */
export function buildSession(state, now, { size = 'standard', seed } = {}, cfg = CONFIG) {
  const n = cfg.session[size] || cfg.session.standard;
  const budget = n.warmup + n.missed + n.fresh + n.mixed;
  const rand = rng(seed);
  const g = groups(state, now, cfg);
  const goal = goalOf(state, now, cfg), day = planDay(state, now, cfg);
  const used = new Set();
  const take = (list, count) => { const out = []; for (const id of list) { if (out.length >= count) break; if (!used.has(id)) { used.add(id); out.push(id); } } return out; };

  // Too many facts are being missed: hold the new ones back until the backlog is worked down.
  // The hold is never for good: after a few held days a small number of new facts is let through (newFactHold).
  const holding = newFactHold(state, now, size, cfg, g);
  const hold = holding.held;
  const missed = take(g.missed, n.missed);
  let warmup = take(g.advance, n.warmup);
  // The pace the plan needs: what is left to introduce, spread over the days left for introducing.
  const pace = Math.ceil(g.fresh.length / Math.max(1, goal.introduceByDay - day + 1));
  const freshMost = n.fresh + (n.missed - missed.length);   // room a short "missed" list leaves
  if (warmup.length < n.warmup) warmup = warmup.concat(take([...g.masteredDue, ...g.mastered, ...(hold ? [] : g.fresh)], n.warmup - warmup.length));
  const fresh = hold ? take(g.fresh, holding.release) : take(g.fresh, Math.min(Math.max(n.fresh, pace), freshMost));

  const room = () => budget - warmup.length - missed.length - fresh.length - mixed.length;
  const mixed = [];
  const add = (ids) => { for (const id of ids) { if (room() <= 0) break; if (!mixed.includes(id)) mixed.push(id); } };
  // 1. Retention checks: a share of the mixed part re-asks mastered facts (those due first, then the longest unseen).
  const retention = Math.round(Math.max(n.mixed, room()) * cfg.plan.retentionShare);
  add(take([...g.masteredDue, ...g.mastered], Math.min(retention, room())));
  // 2. Facts approaching mastery and overdue reviews: one more independent answer today moves each one on.
  add(take(g.advance, room()));
  // 3. A second look at today's new and missed facts, among other facts (this is where a fact earns its mixed-practice answer).
  add(shuffle([...fresh, ...missed], rand));
  // 4. Still room: more of the missed facts (beyond the "missed" part), each with its second look.
  while (room() >= 1) { const extra = take(g.missed, 1); if (!extra.length) break; missed.push(extra[0]); if (room() >= 1) mixed.push(extra[0]); }
  // 5. Then more new facts, each with its second look (not while new facts are held back).
  while (!hold && room() >= 2) { const extra = take(g.fresh, 1); if (!extra.length) break; fresh.push(extra[0]); mixed.push(extra[0]); }
  // 6. Then more retention checks, and last a second look at the warm-up or anything else already practiced.
  add(take([...g.masteredDue, ...g.mastered], room()));
  add(shuffle(warmup, rand));
  add(take([...g.due, ...g.resting], room()));
  // 7. The session is never short. One odd place left: a new fact (or, while new facts are held back, and when every
  // fact is already in today's list, one more look at the facts missed most).
  if (!hold) fresh.push(...take(g.fresh, room()));
  for (let i = 0, again = [...missed, ...warmup, ...fresh]; room() > 0 && again.length; i++) mixed.push(again[i % again.length]);

  // The check prefers facts that are not mastered and were asked only once today, so its answers also count for something.
  const todays = [...new Set([...missed, ...fresh, ...mixed, ...warmup])];
  const times = (id) => [warmup, missed, fresh, mixed].filter((l) => l.includes(id)).length;
  const done = (id) => { const r = peek(state, id); return r.mastered || (r.streak + times(id) >= cfg.mastery.independentCorrect && r.attempts > 0); };
  const rank = (id) => (done(id) ? 2 : times(id) > 1 ? 1 : 0);
  const check = shuffle(todays, rand).sort((p, q) => rank(p) - rank(q)).slice(0, n.check);

  const part = (key, ids, isMixed) => ({ key, items: noNeighbors(ids, rand).map((id) => ({ id, part: key, mixed: isMixed })) });
  // Warm-up and "missed" are drawn across tables, so they count as mixed; a block of brand-new facts from one table does not.
  const parts = [part('warmup', warmup, true), part('missed', missed, true), part('fresh', fresh, false), part('mixed', mixed, true)].filter((p) => p.items.length);
  const queue = separate(parts.flatMap((p) => p.items));
  return {
    id: `s${now}`, day: dayKey(now), size, game: '', startedAt: now, finishedAt: 0, activeMs: 0, planDay: day,
    queue, index: 0, requeues: {},
    check: openCheck(noNeighbors(check, rand), queue.length ? queue[queue.length - 1].id : null), checkIndex: 0, checkAnswers: [],
    tally: { asked: 0, firstCorrect: 0, assisted: 0, incorrect: 0, checkCorrect: 0 },
    done: false,
  };
}

/** After a miss, put the fact back a few questions later (among other questions), a limited number of times. */
export function requeue(session, id, rand = Math.random, cfg = CONFIG) {
  const count = session.requeues[id] || 0;
  if (count >= cfg.maxRequeues) return false;
  const [lo, hi] = cfg.requeueGap;
  const gap = lo + Math.floor(rand() * (hi - lo + 1));
  // Not right beside the same fact or its turnaround partner (a second look may already be waiting there): the nearest
  // free place after the chosen one, or else before it, with at least one other question in between. When the miss was
  // on the last question there is no such place: the fact is not echoed straight back (it stays in the missed group).
  const q = session.queue, beside = (i) => (i > 0 && clash(q[i - 1].id, id)) || (i < q.length && clash(q[i].id, id));
  const want = Math.min(q.length, session.index + 1 + gap), places = [];
  for (let i = want; i <= q.length; i++) places.push(i);
  for (let i = want - 1; i >= session.index + 2; i--) places.push(i);
  const at = places.find((i) => i >= session.index + 2 && !beside(i));
  if (at === undefined) return false;
  session.requeues[id] = count + 1;
  q.splice(at, 0, { id, part: 'again', mixed: true });
  // If it became the last practice question, the Quick Check (not yet begun) must not open with it.
  if (at === q.length - 1 && Array.isArray(session.check) && !session.checkIndex) session.check = openCheck(session.check, id);
  return true;
}

/**
 * Does a free-play question earn mixed-practice credit? Only when it is asked among other facts: the question before
 * it in this round was a different fact. The first question of a round counts when the engine chose it (other facts
 * follow), and does not when the address named it (one fact asked on its own, or the same fact over and over).
 *   recent   facts already answered in this round, newest first
 *   named    the fact came from the address (#/play/derby?facts=7x8), not from pickNext
 */
export function freeMixed(id, recent = [], named = false) {
  return recent.length ? recent[0] !== id : !named;
}

/** Free play: the next fact by the same priorities (missed, due, new, then mastered review), avoiding recent repeats. */
export function pickNext(state, now, { recent = [], rand = Math.random, pool = null } = {}, cfg = CONFIG) {
  const g = groups(state, now, cfg);
  // `pool`: the facts of the tables a learner chose (a Set of ids); without it, every fact (mixed practice).
  const skip = new Set(recent.flatMap((id) => [id, turnaround(id)]));
  const ok = pool ? (list) => list.filter((id) => pool.has(id) && !skip.has(id)) : (list) => list.filter((id) => !skip.has(id));
  const missed = ok(g.missed), due = ok(g.due), fresh = ok(g.fresh), mastered = ok(g.mastered), resting = ok(g.resting), advance = ok(g.advance);
  const roll = rand();
  if (mastered.length && roll < 0.1) return { id: mastered[0], why: 'mastered-review' };
  if (missed.length && roll < 0.6) return { id: missed[Math.floor(rand() * Math.min(4, missed.length))], why: 'missed' };
  if (due.length) return { id: due[0], why: 'due' };
  if (missed.length) return { id: missed[0], why: 'missed' };
  // Facts one answer away from moving on (answered alone before, not yet today) share the time with new facts.
  if (advance.length && (!fresh.length || roll < 0.8)) return { id: advance[Math.floor(rand() * Math.min(4, advance.length))], why: 'advance' };
  if (fresh.length) return { id: fresh[Math.floor(rand() * Math.min(4, fresh.length))], why: 'new' };
  const rest = [...resting, ...mastered];
  if (rest.length) return { id: rest[Math.floor(rand() * rest.length)], why: 'review' };
  const all = pool ? factsFor(state).filter((f) => pool.has(f.id)) : factsFor(state);
  const any = (all.length ? all : factsFor(state))[Math.floor(rand() * (all.length || 144))].id;
  return { id: any, why: 'review' };
}

// ---- Assessment ---------------------------------------------------------------------------------------------------

/** Split all 144 facts, in a random order, into equal parts. Finishing every part covers every fact exactly once. */
export function buildPlan(now, { parts = CONFIG.assessment.parts, seed, op = 'mul' } = {}) {
  const order = shuffle(factsFor(op).map((f) => f.id), rng(seed));
  const size = Math.ceil(order.length / parts);
  const out = [];
  for (let i = 0; i < order.length; i += size) out.push({ items: order.slice(i, i + size), assessmentId: null });
  return { createdAt: now, parts: out };
}
export const planCoverage = (plan) => new Set(plan.parts.filter((p) => p.assessmentId).flatMap((p) => p.items)).size;

/** Score a finished assessment from its recorded answers: [{ id, answer }] (answer null when left blank). */
export function scoreAssessment(answers) {
  const items = answers.map((x) => { const f = getFact(x.id); const given = x.answer === null || x.answer === undefined ? null : Number(x.answer); return { id: x.id, answer: given, correct: f.answer, ok: given === f.answer, ms: x.ms || 0 }; });
  const correct = items.filter((i) => i.ok).length;
  return { items, correct, total: items.length, percent: items.length ? Math.round((correct / items.length) * 100) : 0, missed: items.filter((i) => !i.ok).map((i) => i.id) };
}

/** The newest assessment answer for each fact: { id: { ok, at, answer } }. */
export function latestAssessed(state) {
  const out = {};
  for (const a of state.assessments) for (const it of a.items) out[it.id] = { ok: it.ok, at: a.at, answer: it.answer };
  return out;
}

// ---- Numbers for the dashboard -------------------------------------------------------------------------------------

function fluencyNumbers(state, cfg) {
  const goalMs = fluencyGoal(state, cfg);
  let total = 0, count = 0, fluent = 0, accurate = 0;
  const FACTS = factsFor(state);
  for (const f of FACTS) {
    const r = peek(state, f.id);
    total += r.recallTotal; count += r.recallCount;
    if (isFluent(r, goalMs, cfg)) fluent++;
    if (r.attempts > 0 && r.lastKind === 'independent') accurate++;
  }
  return { goalMs, avgRecallMs: count ? Math.round(total / count) : null, fluent, fluentPercent: Math.round((fluent / FACTS.length) * 100), accurate, accuratePercent: Math.round((accurate / FACTS.length) * 100) };
}

export function summary(state, now, cfg = CONFIG) {
  const counts = { new: 0, learning: 0, practicing: 0, mastered: 0 };
  let attempts = 0, firstCorrect = 0, independent = 0, assisted = 0, incorrect = 0, rtTotal = 0, rtCount = 0, dueNow = 0;
  const FACTS = factsFor(state);
  for (const f of FACTS) {
    const r = peek(state, f.id);
    counts[statusOf(r)]++;
    attempts += r.attempts; firstCorrect += r.firstCorrect; independent += r.independentCorrect; assisted += r.assisted; incorrect += r.incorrect;
    rtTotal += r.rtTotal; rtCount += r.rtCount;
    if (isDue(r, now)) dueNow++;
  }
  return {
    total: FACTS.length, counts, attempts, firstCorrect, independent, assisted, incorrect, dueNow,
    masteryPercent: Math.round((counts.mastered / FACTS.length) * 100),
    seenPercent: Math.round(((FACTS.length - counts.new) / FACTS.length) * 100),
    firstTryPercent: attempts ? Math.round((firstCorrect / attempts) * 100) : null,
    avgMs: rtCount ? Math.round(rtTotal / rtCount) : null,
    // Fluency, apart from accuracy: recall time with typing taken out, and how many facts are automatic at the goal.
    ...fluencyNumbers(state, cfg),
  };
}

/** Facts that need review most: missed or helped, most trouble first. */
export function needsReview(state, now, limit = 20) {
  return factsFor(state).map((f) => peek(state, f.id))
    .filter((r) => r.attempts > 0 && !r.mastered && (r.incorrect + r.assisted > 0 || isDue(r, now)))
    .sort((p, q) => (q.incorrect + q.assisted) - (p.incorrect + p.assisted) || p.nextReview - q.nextReview)
    .slice(0, limit).map((r) => r.id);
}

/** One row per calendar day from `from` to `to` (inclusive), blank days included. */
export function dayRows(state, fromMs, toMs) {
  const rows = [];
  for (let t = startOfDay(fromMs), i = 0; t <= toMs && i < 400; t = addDays(t, 1), i++) {
    const key = dayKey(t), d = state.days[key] || blankDay();
    rows.push({ day: key, ...d, fastPercent: d.independent && d.fast !== undefined ? Math.round((d.fast / d.independent) * 100) : null, avgRecallMs: d.rtCount && d.recallTotal ? Math.round(d.recallTotal / d.rtCount) : null, accuracy: d.attempts ? Math.round((d.firstCorrect / d.attempts) * 100) : null, avgMs: d.rtCount ? Math.round(d.rtTotal / d.rtCount) : null, minutes: Math.round(d.activeMs / 6000) / 10 });
  }
  return rows;
}
