// Math Arcade learning engine: one shared, pure module (no page, no storage) used by every arcade game, the daily
// challenge, the assessment and the grown-up dashboard. Every function takes the time as a number (`now`, in ms), so the
// rules can be tested across pretend days.
//
// A fact is ordered: 7 × 8 and 8 × 7 are two facts with their own records (the reversed fact is practiced on its own;
// teaching may point at its turnaround partner). `op` is kept on every fact so division can join later without a new shape.

export const CONFIG = {
  minFactor: 1,
  maxFactor: 12,
  // Mastery (a project requirement, change it here): at least this many independent correct answers, on at least this
  // many separate days, with at least this many of them answered during mixed practice. With `consecutive`, the answers
  // must be an unbroken run (a miss starts the count again).
  mastery: { independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true },
  // Spaced review: days until the next review after an independent correct answer, by review level (0 to 5).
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
};

const DAY = 86400000;

export const factId = (a, b, op = 'mul') => (op === 'mul' ? `${a}x${b}` : `${op}:${a}:${b}`);
export function parseFact(id) {
  const m = /^(\d+)x(\d+)$/.exec(id);
  if (!m) return null;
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
export const FACTS = allFacts();
const BY_ID = new Map(FACTS.map((f) => [f.id, f]));
export const getFact = (id) => BY_ID.get(id) || null;
export const turnaround = (id) => { const f = getFact(id); return factId(f.b, f.a); };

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
    history: [],            // newest last: [time, kind code, ms, game code, mixed 0/1, answer given]
  };
}

export function blankState() {
  return { schema: 1, facts: {}, days: {}, sessions: [], current: null, assessments: [], plan: null, assessRun: null };
}

export function record(state, id) {
  if (!getFact(id)) throw new Error(`unknown fact ${id}`);
  return state.facts[id] || (state.facts[id] = blankRecord(id));
}
const peek = (state, id) => state.facts[id] || blankRecord(id);

export function blankDay() {
  return { attempts: 0, firstCorrect: 0, independent: 0, assisted: 0, incorrect: 0, rtTotal: 0, rtCount: 0, activeMs: 0, mastered: 0, sessions: 0 };
}
export function dayLog(state, now) { const k = dayKey(now); return state.days[k] || (state.days[k] = blankDay()); }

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
 *   blank    an assessment question skipped on purpose
 * Returns { ok, valid, kind, correctAnswer, newlyMastered, lostMastery }. An answer that is not a whole number changes nothing.
 */
export function submit(state, id, { answer, first = true, helped = false, mixed = false, ms = 0, game = '', now, blank = false }, cfg = CONFIG) {
  const fact = getFact(id);
  if (!fact) throw new Error(`unknown fact ${id}`);
  if (!Number.isFinite(now)) throw new Error('submit needs the time');
  // `blank`: an assessment question left unanswered ("I don't know yet"). It counts as a miss and is stored as -1.
  const given = blank ? -1 : typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 ? answer : parseAnswer(answer);
  if (given === null) return { ok: false, valid: false, kind: null, correctAnswer: fact.answer, newlyMastered: false, lostMastery: false };
  const r = record(state, id), day = dayLog(state, now), today = dayKey(now);
  const ok = given === fact.answer;
  const kind = !ok ? 'incorrect' : helped || !first ? 'assisted' : 'independent';
  const time = Math.max(0, Math.min(cfg.responseCapMs, Math.round(ms) || 0));
  const wasNew = r.attempts === 0;
  let newlyMastered = false, lostMastery = false;
  if (first) { r.attempts++; day.attempts++; if (ok) { r.firstCorrect++; day.firstCorrect++; } }
  r.lastPracticed = now;
  r.lastKind = kind;
  if (kind === 'independent') {
    r.independentCorrect++; day.independent++;
    r.streak++;
    if (!r.runDays.includes(today)) r.runDays.push(today);
    if (!r.indDays.includes(today)) r.indDays.push(today);
    if (mixed) { r.runMixed++; r.mixedCorrect++; }
    r.rtCount++; r.rtTotal += time; r.rtLast = time; r.rtBest = r.rtBest ? Math.min(r.rtBest, time) : time;
    day.rtCount++; day.rtTotal += time;
    const top = cfg.intervalsDays.length - 1;
    r.level = wasNew && time <= cfg.knownOnSightMs ? Math.min(top, cfg.knownOnSightLevel) : Math.min(top, r.level + 1);
    r.nextReview = cfg.intervalsDays[r.level] > 0 ? addDays(now, cfg.intervalsDays[r.level]) : now;
    if (!r.mastered && meetsMastery(r, cfg)) { r.mastered = true; r.masteredAt = now; newlyMastered = true; }
  } else {
    if (kind === 'assisted') { r.assisted++; day.assisted++; } else { r.incorrect++; day.incorrect++; }
    // Help or a miss ends the run: mastery must be earned again from independent answers.
    r.streak = 0; r.runDays = []; r.runMixed = 0;
    r.level = 0;
    r.nextReview = now;   // due again: it returns later in this session and stays due until answered independently
    if (r.mastered) { r.mastered = false; r.masteredAt = 0; r.lapses++; lostMastery = true; }
  }
  r.history.push([now, KIND[kind], time, game, mixed ? 1 : 0, given]);
  if (r.history.length > cfg.historyCap) r.history.splice(0, r.history.length - cfg.historyCap);
  day.mastered = masteredCount(state);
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
export function introOrder(cfg = CONFIG) {
  const rank = (n) => { const i = cfg.tableOrder.indexOf(n); return i < 0 ? 99 : i; };
  return FACTS.slice().sort((p, q) => {
    const kp = [Math.max(rank(p.a), rank(p.b)), Math.min(rank(p.a), rank(p.b)), p.a <= p.b ? 0 : 1];
    const kq = [Math.max(rank(q.a), rank(q.b)), Math.min(rank(q.a), rank(q.b)), q.a <= q.b ? 0 : 1];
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
 */
export function groups(state, now, cfg = CONFIG) {
  const missed = [], due = [], fresh = [], mastered = [], resting = [];
  for (const id of introOrder(cfg)) {
    const r = peek(state, id);
    if (r.attempts === 0) fresh.push(id);
    else if (!r.mastered && (r.level === 0 || r.lastKind !== 'independent')) missed.push(id);
    else if (r.nextReview <= now) due.push(id);
    else if (r.mastered) mastered.push(id);
    else resting.push(id);
  }
  const rec = (id) => peek(state, id);
  missed.sort((p, q) => (rec(q).incorrect + rec(q).assisted) - (rec(p).incorrect + rec(p).assisted) || rec(p).lastPracticed - rec(q).lastPracticed);
  due.sort((p, q) => rec(p).nextReview - rec(q).nextReview);
  mastered.sort((p, q) => rec(p).lastPracticed - rec(q).lastPracticed);
  resting.sort((p, q) => rec(p).nextReview - rec(q).nextReview);
  return { missed, due, fresh, mastered, resting };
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

/**
 * Today's personalized challenge. Parts, in order:
 *   warmup  facts the learner is strongest on (a confident start)
 *   missed  facts missed or helped before
 *   fresh   new or not-yet-assessed facts
 *   mixed   due reviews, a second look at today's missed and new facts, and some mastered facts, shuffled together
 *   check   a short independent check (no hints) on today's facts
 */
export function buildSession(state, now, { size = 'standard', seed } = {}, cfg = CONFIG) {
  const n = cfg.session[size] || cfg.session.standard;
  const rand = rng(seed);
  const g = groups(state, now, cfg);
  const used = new Set();
  const take = (list, count) => { const out = []; for (const id of list) { if (out.length >= count) break; if (!used.has(id)) { used.add(id); out.push(id); } } return out; };

  const strongest = [...g.mastered, ...g.resting].sort((p, q) => peek(state, q).level - peek(state, p).level || peek(state, q).streak - peek(state, p).streak);
  let warmup = take(shuffle(strongest.slice(0, n.warmup * 3), rand), n.warmup);
  const missed = take(g.missed, n.missed);
  // Room left by a short "missed" list goes to new facts, so early days cover more ground.
  const fresh = take(g.fresh, n.fresh + (n.missed - missed.length));
  if (warmup.length < n.warmup) warmup = warmup.concat(take([...g.due, ...g.fresh], n.warmup - warmup.length));

  const masteredShare = Math.round(n.mixed * cfg.masteredReviewShare);
  const mixedPool = [...take(g.due, n.mixed - masteredShare), ...take(g.mastered, masteredShare)];
  // Second look, mixed together: this is where a fact can earn its "mixed practice" success.
  const again = shuffle([...missed, ...fresh, ...warmup], rand);
  let mixed = mixedPool.slice();
  for (const id of again) { if (mixed.length >= n.mixed) break; if (!mixed.includes(id)) mixed.push(id); }
  if (mixed.length < n.mixed) mixed = mixed.concat(take([...g.due, ...g.resting, ...g.mastered], n.mixed - mixed.length));

  const todays = [...new Set([...missed, ...fresh, ...mixed, ...warmup])];
  const check = shuffle(todays, rand).slice(0, n.check);

  const part = (key, ids, isMixed) => ({ key, items: noNeighbors(ids, rand).map((id) => ({ id, part: key, mixed: isMixed })) });
  // Warm-up and "missed" are drawn across tables, so they count as mixed; a block of brand-new facts from one table does not.
  const parts = [part('warmup', warmup, true), part('missed', missed, true), part('fresh', fresh, false), part('mixed', mixed, true)].filter((p) => p.items.length);
  return {
    id: `s${now}`, day: dayKey(now), size, game: '', startedAt: now, finishedAt: 0, activeMs: 0,
    queue: parts.flatMap((p) => p.items), index: 0, requeues: {},
    check: noNeighbors(check, rand), checkIndex: 0, checkAnswers: [],
    tally: { asked: 0, firstCorrect: 0, assisted: 0, incorrect: 0, checkCorrect: 0 },
    done: false,
  };
}

/** After a miss, put the fact back a few questions later (among other questions), a limited number of times. */
export function requeue(session, id, rand = Math.random, cfg = CONFIG) {
  const count = session.requeues[id] || 0;
  if (count >= cfg.maxRequeues) return false;
  session.requeues[id] = count + 1;
  const [lo, hi] = cfg.requeueGap;
  const gap = lo + Math.floor(rand() * (hi - lo + 1));
  const at = Math.min(session.queue.length, session.index + 1 + gap);
  session.queue.splice(at, 0, { id, part: 'again', mixed: true });
  return true;
}

/** Free play: the next fact by the same priorities (missed, due, new, then mastered review), avoiding recent repeats. */
export function pickNext(state, now, { recent = [], rand = Math.random } = {}, cfg = CONFIG) {
  const g = groups(state, now, cfg);
  const skip = new Set(recent.flatMap((id) => [id, turnaround(id)]));
  const ok = (list) => list.filter((id) => !skip.has(id));
  const missed = ok(g.missed), due = ok(g.due), fresh = ok(g.fresh), mastered = ok(g.mastered), resting = ok(g.resting);
  const roll = rand();
  if (mastered.length && roll < 0.1) return { id: mastered[0], why: 'mastered-review' };
  if (missed.length && roll < 0.6) return { id: missed[Math.floor(rand() * Math.min(4, missed.length))], why: 'missed' };
  if (due.length) return { id: due[0], why: 'due' };
  if (missed.length) return { id: missed[0], why: 'missed' };
  if (fresh.length) return { id: fresh[Math.floor(rand() * Math.min(4, fresh.length))], why: 'new' };
  const rest = [...resting, ...mastered];
  if (rest.length) return { id: rest[Math.floor(rand() * rest.length)], why: 'review' };
  const any = FACTS[Math.floor(rand() * FACTS.length)].id;
  return { id: any, why: 'review' };
}

// ---- Assessment ---------------------------------------------------------------------------------------------------

/** Split all 144 facts, in a random order, into equal parts. Finishing every part covers every fact exactly once. */
export function buildPlan(now, { parts = CONFIG.assessment.parts, seed } = {}) {
  const order = shuffle(FACTS.map((f) => f.id), rng(seed));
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

export function summary(state, now) {
  const counts = { new: 0, learning: 0, practicing: 0, mastered: 0 };
  let attempts = 0, firstCorrect = 0, independent = 0, assisted = 0, incorrect = 0, rtTotal = 0, rtCount = 0, dueNow = 0;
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
  };
}

/** Facts that need review most: missed or helped, most trouble first. */
export function needsReview(state, now, limit = 20) {
  return FACTS.map((f) => peek(state, f.id))
    .filter((r) => r.attempts > 0 && !r.mastered && (r.incorrect + r.assisted > 0 || isDue(r, now)))
    .sort((p, q) => (q.incorrect + q.assisted) - (p.incorrect + p.assisted) || p.nextReview - q.nextReview)
    .slice(0, limit).map((r) => r.id);
}

/** One row per calendar day from `from` to `to` (inclusive), blank days included. */
export function dayRows(state, fromMs, toMs) {
  const rows = [];
  for (let t = startOfDay(fromMs), i = 0; t <= toMs && i < 400; t = addDays(t, 1), i++) {
    const key = dayKey(t), d = state.days[key] || blankDay();
    rows.push({ day: key, ...d, accuracy: d.attempts ? Math.round((d.firstCorrect / d.attempts) * 100) : null, avgMs: d.rtCount ? Math.round(d.rtTotal / d.rtCount) : null, minutes: Math.round(d.activeMs / 6000) / 10 });
  }
  return rows;
}
