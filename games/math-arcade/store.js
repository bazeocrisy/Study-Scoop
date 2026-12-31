// Math Arcade progress, saved only in this browser (one key per learner). Nothing is sent anywhere. If storage is blocked
// (private mode, a school policy) or full, everything still works for this visit and the screens say so.
//
// Saved data is never trusted as it is read: `normalize` builds a clean copy from known fields only (the 144 facts,
// numbers that are numbers, lists that are lists). The same check runs on a backup file before anything is replaced.
import * as E from './engine.js';
import { cleanPractice, practiceKey } from './practice.js';
import { SHOP, TROPHIES, GAME_NAMES } from './rewards.js';

// Learner 1 uses the original key in place. A tab's destination never changes, even during pagehide.
const BASE_KEY = 'studyscoop-math-arcade-v1';
const ACTIVE_KEY = BASE_KEY + '-active-learner';
export const LEARNER_LIMIT = 5;
const slots = Array.from({ length: LEARNER_LIMIT }, (_, i) => i + 1);
const learnerKey = id => id === 1 ? BASE_KEY : BASE_KEY + '-learner-' + id;
function activeLearner() {
  try {
    const id = Number(localStorage.getItem(ACTIVE_KEY));
    if (slots.includes(id) && localStorage.getItem(learnerKey(id)) !== null) return id;
  } catch { /* load() reports blocked storage */ }
  return 1;
}
export const learnerId = activeLearner();
export const KEY = learnerKey(learnerId);
export const SCHEMA = 1;
// Saved text this page could not read (damaged, or written by another version) is copied here before anything new is saved.
export const ASIDE_KEY = KEY + '-unreadable';

// How much history is kept, so the saved object stays a bounded size however long the arcade is used. None of these
// lists is read by the mastery rule beyond its newest entries (see compact).
// Assessments are capped by kind, each kind on its own so that none crowds out another (V2-01, W1-01):
//   `assessments` / `assessmentItems`  the daily Quick Checks (one a day);
//   `parts` / `partItems`              full-assessment parts: rare, and what a grown-up compares over a school year
//                                      (1296 answers is nine whole 144-fact assessments, or a 24-question part every
//                                      second week for two years; with 8 or 12 parts in a plan the 60-row cap
//                                      comes first: 7.5 and 5 whole assessments, so the dashboard states parts);
//   `timed` / `timedItems`             timed rounds (3750 answers is a round of 36 answers every week for two years;
//                                      a child who plays a 40-answer round every day keeps about the latest 93,
//                                      and never more than 110 rounds however short they are).
// The `...Items` numbers (answers kept in those rows, together) are what bound the saved size: an answer is about 70
// characters with its share of the row, and with everything else at its cap (about 660,000 characters after two
// years of daily use) there is room for about 5000 of them under 1 MB.
export const CAPS = { sessions: 500, assessments: 40, assessmentItems: 2500, parts: 60, partItems: 1296, timed: 110, timedItems: 3750, days: 400, factDays: 30, backupChars: 4000000 };

export function blankProfile() {
  return {
    nickname: '',
    stars: 0, starsEarned: 0,
    owned: ['stadium-sandlot', 'bat-wood', 'jersey-blue', 'ship-comet', 'blaster-spark', 'car-zip', 'track-meadow', 'paint-red', 'court-gym', 'uniform-home', 'ball-classic'],
    equipped: { stadium: 'stadium-sandlot', bat: 'bat-wood', jersey: 'jersey-blue', ship: 'ship-comet', blaster: 'blaster-spark', car: 'car-zip', track: 'track-meadow', paint: 'paint-red', court: 'court-gym', uniform: 'uniform-home', ball: 'ball-classic' },
    trophies: {},
    // challengeDays: different days with a finished daily challenge (lastChallengeDay is the newest of them).
    counters: { correct: 0, bestStreak: 0, homeRuns: 0, asteroids: 0, races: 0, wins: 0, challenges: 0, sectors: 0, challengeDays: 0, lastChallengeDay: '' },
  };
}
export function blankSettings() {
  // fluencyGoalMs: the recall-time goal a grown-up chose for "automatic" facts (reported apart from accuracy; never a timer).
  return { volume: 0.7, muted: false, narration: true, motion: 'auto', pace: 'relaxed', size: 'standard', fluencyGoalMs: 3000 };
}
export const blank = () => ({ ...E.blankState(), schema: SCHEMA, profile: blankProfile(), settings: blankSettings() });

// ---- one book of learning data per operation (D64) -------------------------------------------------------------------
// The saved object is the multiplication book itself (unchanged from every earlier save), with the division book in
// `div`. A book holds the learning data: facts, days, sessions, today's challenge, assessments and plans. Stars, the
// shop, trophies and settings are shared: the division book reaches them through two read-only links that are not
// saved (not enumerable), so every screen can use either book the same way.
export const BOOK_FIELDS = ['facts', 'days', 'sessions', 'current', 'assessments', 'plan', 'assessRun', 'goal', 'freeRun', 'namedPaid'];
function bookOf(state, op) { const b = { op }; for (const k of BOOK_FIELDS) if (state[k] !== undefined) b[k] = state[k]; b.schema = SCHEMA; return b; }
function link(root, op) {
  const d = root[op];
  if (!d || Object.prototype.hasOwnProperty.call(d, 'profile')) return d;
  Object.defineProperty(d, 'profile', { get: () => root.profile, enumerable: false, configurable: true });
  Object.defineProperty(d, 'settings', { get: () => root.settings, enumerable: false, configurable: true });
  return d;
}
/** The operation chosen on the home screen ('mul' or 'div'), remembered in the settings. */
export const opNow = (root = load()) => E.opOf(root.settings);
/** The book of learning data for an operation (default: the one chosen). The multiplication book is the saved object. */
export function book(op = opNow()) {
  const root = load();
  if (op === 'mul' || !E.OPS.includes(op)) return root;
  if (!root[op]) root[op] = { ...E.blankState(op), schema: SCHEMA };
  return link(root, op);
}


/** The nickname rule, used wherever a nickname comes in (the grown-up page and a backup file). */
export const cleanNickname = (text) => String(text ?? '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 16);

// ---- reading saved data safely -------------------------------------------------------------------------------------
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v) => typeof v === 'string' && DAY_RE.test(v) && !Number.isNaN(new Date(`${v}T12:00:00`).getTime());
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const BIG = 1e15;

/**
 * A clean copy of saved data: { state, bad, fixed }.
 *   bad    parts that were not what they must be and were left out (a fact record that is not a record, a session that
 *          is not a row, a fact that is not one of the 144). A backup file with any of these is refused.
 *   fixed  small repairs (a number saved as text, a value out of range, a field this version does not know).
 * Only the object's own, known fields are copied, so nothing in a file can add a field, change a type or reach the
 * prototype. Valid data comes out equal to what went in. Throws when the data is not arcade data at all.
 */
export function normalize(input, op = 'mul') {
  const tell = { bad: 0, fixed: 0 };
  // A fact of this book's operation (the division book, `div`, holds only division facts: see bookFields below).
  const factOk = (id) => { const f = E.getFact(id); return !!f && f.op === op; };
  const num = (v, { min = 0, max = BIG, int = false, def = 0 } = {}) => {
    let n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
    if (typeof v !== 'number' || !Number.isFinite(n)) tell.fixed++;
    if (!Number.isFinite(n)) return def;
    if (n < min || n > max) { tell.fixed++; n = Math.min(max, Math.max(min, n)); }
    if (int && !Number.isInteger(n)) { tell.fixed++; n = Math.round(n); }
    return n;
  };
  const count = (v, def = 0) => num(v, { int: true, def });
  const opt = (o, k, fn, def) => (has(o, k) && o[k] !== undefined ? fn(o[k]) : def);
  const bool = (v) => { if (typeof v !== 'boolean') tell.fixed++; return v === true; };
  const str = (v, max = 60) => { if (typeof v !== 'string') { tell.fixed++; return ''; } return v.slice(0, max); };
  const oneOf = (v, choices, def) => { if (choices.includes(v)) return v; tell.fixed++; return def; };
  const list = (v) => { if (Array.isArray(v)) return v; if (v !== undefined && v !== null) tell.bad++; return []; };
  const factIds = (v, max = 400) => { const out = []; for (const id of list(v)) { if (typeof id === 'string' && factOk(id)) out.push(id); else tell.bad++; } return out.slice(0, max); };
  const dayList = (v) => { const out = []; for (const d of list(v)) { if (isDay(d)) { if (!out.includes(d)) out.push(d); } else tell.bad++; } return out; };
  const game = (v) => (typeof v === 'string' && has(GAME_NAMES, v) ? v : '');
  const answerOk = (v) => v === null || v === undefined || Number.isInteger(v) && v >= 0 && v <= 999;
  // Fields another part of the arcade added that this list does not name: kept when they are plain small values.
  const extras = (from, into) => {
    let n = 0;
    for (const k of Object.keys(from)) {
      if (has(into, k) || UNSAFE.has(k) || n >= 20 || !/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(k)) continue;
      const v = from[k];
      if (typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v) || typeof v === 'string' && v.length <= 64) { into[k] = v; n++; }
    }
    return into;
  };

  if (!isObj(input) || input.schema !== SCHEMA) throw new Error('not arcade data');
  if (!isObj(input.facts) || !isObj(input.days)) throw new Error('not arcade data');
  const out = blank();
  if (op !== 'mul' && E.OPS.includes(op)) out.op = op;

  // facts: only the 144, every field the type the engine uses
  const BLANK = E.blankRecord('');
  for (const id of Object.keys(input.facts)) {
    const r = input.facts[id];
    if (!factOk(id) || !isObj(r)) { tell.bad++; continue; }
    const c = E.blankRecord(id);
    for (const k of Object.keys(BLANK)) {
      if (k === 'id' || k === 'history' || !has(r, k) || r[k] === undefined) continue;
      if (k === 'runDays' || k === 'indDays') c[k] = dayList(r[k]);
      else if (k === 'lastKind') c[k] = oneOf(r[k], ['', 'independent', 'assisted', 'incorrect'], '');
      else if (k === 'level') c[k] = num(r[k], { max: E.CONFIG.intervalsDays.length - 1, int: true });
      else if (Array.isArray(BLANK[k])) c[k] = list(r[k]).filter((x) => typeof x === 'string' && x.length <= 24 || typeof x === 'number' && Number.isFinite(x)).slice(0, 60);
      else if (typeof BLANK[k] === 'boolean') c[k] = bool(r[k]);
      else if (typeof BLANK[k] === 'string') c[k] = str(r[k], 24);
      else c[k] = count(r[k]);
    }
    for (const e of list(r.history)) {
      if (!Array.isArray(e) || !Number.isFinite(e[0]) || !['i', 'a', 'x'].includes(e[1]) || !Number.isFinite(e[2]) || !Number.isInteger(e[5]) || e[5] < -1) { tell.bad++; continue; }
      const row = [e[0], e[1], Math.max(0, e[2]), typeof e[3] === 'string' && /^[a-z]{0,12}$/.test(e[3]) ? e[3] : '', e[4] ? 1 : 0, e[5]];
      if (Number.isFinite(e[6])) row.push(Math.max(0, e[6]));
      c.history.push(row);
    }
    if (c.history.length > E.CONFIG.historyCap) c.history.splice(0, c.history.length - E.CONFIG.historyCap);
    // "Mastered" must be backed by the record: a mastered fact always still meets the mastery rule (a miss clears both).
    if (c.mastered && !E.meetsMastery(c)) { c.mastered = false; c.masteredAt = 0; tell.bad++; }
    out.facts[id] = c;
  }

  // days: one row of totals for each calendar day
  const DAYB = E.blankDay();
  for (const k of Object.keys(input.days)) {
    const d = input.days[k];
    if (!isDay(k) || !isObj(d)) { tell.bad++; continue; }
    const c = {};
    for (const f of Object.keys(DAYB)) {
      const there = has(d, f) && d[f] !== undefined;
      if (DAYB[f] === null) { if (there) c[f] = d[f] === null ? null : count(d[f]); continue; }
      // Totals that older saves do not have stay absent (the reports then read "not recorded", not zero).
      if (!there && ['fast', 'recallTotal', 'retChecks', 'retKept'].includes(f)) continue;
      c[f] = there ? num(d[f]) : 0;
    }
    out.days[k] = c;
  }

  // assessments first (sessions and the plan point at them)
  const known = new Set();
  for (const a of list(input.assessments)) {
    if (!isObj(a) || typeof a.id !== 'string' || !a.id || a.id.length > 40 || known.has(a.id) || !Array.isArray(a.items)) { tell.bad++; continue; }
    const items = [];
    for (const it of a.items) {
      if (!isObj(it) || !factOk(it.id) || !answerOk(it.answer)) { tell.bad++; continue; }
      items.push({ id: it.id, answer: it.answer ?? null, ms: opt(it, 'ms', (v) => num(v), 0) });
    }
    // Time and rate are checked against each other and against the score worked out from the answers: a file cannot
    // make the report show a rate its own answers and time do not give.
    const score = E.scoreAssessment(items);
    const elapsedMs = opt(a, 'elapsedMs', (v) => num(v, { max: 864e5 }), 0);
    let seconds = opt(a, 'seconds', (v) => num(v, { max: 86400 }), Math.round(elapsedMs / 1000));
    if (elapsedMs && Math.abs(seconds - elapsedMs / 1000) > 1) { seconds = Math.round(elapsedMs / 1000); tell.fixed++; }
    let perMinute = null;
    if (a.perMinute !== null && a.perMinute !== undefined) {
      const given = num(a.perMinute, { max: 1e6 });
      const lo = elapsedMs ? elapsedMs - 1 : (seconds - 0.5) * 1000, hi = elapsedMs ? elapsedMs + 1 : (seconds + 0.5) * 1000;
      if (hi < 4999) tell.fixed++;   // too short a time to have a rate (the page gives none under 5 seconds)
      else if (given >= score.correct / (hi / 60000) - 0.06 && given <= score.correct / (Math.max(lo, 4999) / 60000) + 0.06) perMinute = given;
      else { perMinute = Math.round((score.correct / ((elapsedMs || seconds * 1000) / 60000)) * 10) / 10; tell.fixed++; }
    }
    known.add(a.id);
    out.assessments.push({ id: a.id, at: num(a.at), kind: oneOf(a.kind, ['check', 'part', 'fluency'], 'check'), label: str(a.label, 60), part: Number.isInteger(a.part) && a.part >= 0 && a.part < 144 ? a.part : null,
      ...score,   // the score is always worked out again from the answers
      answered: opt(a, 'answered', count, items.length), skipped: opt(a, 'skipped', count, 0), unanswered: opt(a, 'unanswered', count, 0),
      seconds, elapsedMs,
      limitSeconds: a.limitSeconds === null || a.limitSeconds === undefined ? null : num(a.limitSeconds),
      perMinute });
  }

  const tally = (t, extra = []) => { const o = {}; let src = t; if (!isObj(t)) { tell.bad++; src = {}; } for (const k of ['asked', 'firstCorrect', 'assisted', 'incorrect', ...extra]) o[k] = opt(src, k, count, 0); return o; };
  const round = (r) => { if (!isObj(r)) return null; const c = { solo: opt(r, 'solo', count, 0), best: opt(r, 'best', count, 0), saves: opt(r, 'saves', count, 0), answered: opt(r, 'answered', count, 0) }; if (has(r, 'streak') && r.streak !== undefined) c.streak = num(r.streak, { max: 1000, int: true }); return c; };
  // The Racers race standing saved with a round (scene-racers.js save/load): plain small numbers only.
  const race = (v) => {
    if (!isObj(v) || !Array.isArray(v.rivals) || v.rivals.length !== 3) return null;
    return { race: num(v.race, { min: 1, max: 1e6, int: true, def: 1 }), wins: num(v.wins, { max: 1e6, int: true }), asked: num(v.asked, { max: 10, int: true }), over: v.over === true, me: num(v.me, { max: 3000 }), rivals: v.rivals.map((x) => num(x, { max: 3000 })) };
  };

  for (const s of list(input.sessions)) {
    if (!isObj(s) || !['daily', 'free'].includes(s.type) || !isDay(s.day)) { tell.bad++; continue; }
    const c = { id: str(s.id, 40), type: s.type, day: s.day, at: num(s.at), game: game(s.game), ...tally(s), check: null, activeMs: opt(s, 'activeMs', (v) => num(v), 0) };
    if (isObj(s.check)) c.check = { correct: count(s.check.correct), total: count(s.check.total), assessmentId: typeof s.check.assessmentId === 'string' && s.check.assessmentId.length <= 40 ? s.check.assessmentId : null };
    if (has(s, 'size') && s.size !== undefined) c.size = oneOf(s.size, ['standard', 'short'], 'standard');
    if (s.unfinished === true) c.unfinished = true;
    out.sessions.push(c);
  }

  // the assessment plan
  if (isObj(input.plan) && Array.isArray(input.plan.parts) && input.plan.parts.length && input.plan.parts.length <= 144) {
    const parts = [];
    for (const p of input.plan.parts) {
      const items = isObj(p) ? factIds(p.items, 144) : [];
      if (!items.length) { tell.bad++; continue; }
      parts.push({ items, assessmentId: typeof p.assessmentId === 'string' && p.assessmentId.length <= 40 ? p.assessmentId : null });
    }
    if (parts.length) { out.plan = { createdAt: num(input.plan.createdAt), parts }; if (has(input.plan, 'carried')) out.plan.carried = [...new Set(factIds(input.plan.carried, 144))]; }
  } else if (input.plan !== null && input.plan !== undefined) tell.bad++;

  // a test, a check or a timed round in progress
  const run = (r, kinds) => {
    if (!isObj(r) || !kinds.includes(r.kind) || !Array.isArray(r.items) || !Array.isArray(r.answers)) return null;
    const items = factIds(r.items, 200), answers = [];
    for (const x of r.answers) {
      if (!isObj(x) || !factOk(x.id) || !answerOk(x.answer)) return null;
      answers.push({ id: x.id, answer: x.answer ?? null, ms: opt(x, 'ms', (v) => num(v), 0) });
    }
    if (!items.length || answers.length > items.length) return null;
    const c = { kind: r.kind, items, answers, elapsed: opt(r, 'elapsed', (v) => num(v), 0), qMs: opt(r, 'qMs', (v) => num(v), 0) };
    if (r.kind === 'part') { if (!Number.isInteger(r.part) || !out.plan || !out.plan.parts[r.part]) return null; c.part = r.part; }
    if (r.kind === 'fluency') c.seconds = num(r.seconds, { min: 1, max: 3600, def: E.CONFIG.assessment.fluencySeconds });
    return c;
  };
  if (input.assessRun !== null && input.assessRun !== undefined) { out.assessRun = run(input.assessRun, ['part', 'fluency']); if (!out.assessRun) tell.bad++; }

  // the mastery plan a grown-up set
  if (isObj(input.goal) && isDay(input.goal.startDay)) out.goal = { startDay: input.goal.startDay, days: Number.isInteger(input.goal.days) && input.goal.days >= 5 && input.goal.days <= 60 ? input.goal.days : E.CONFIG.plan.days };
  else if (input.goal !== null && input.goal !== undefined) tell.bad++;

  // today's challenge in progress
  const cur = input.current;
  if (isObj(cur)) {
    const queue = [];
    for (const q of list(cur.queue).slice(0, 600)) { if (isObj(q) && factOk(q.id)) queue.push({ id: q.id, part: oneOf(q.part, ['warmup', 'missed', 'fresh', 'mixed', 'again'], 'mixed'), mixed: q.mixed === true }); else tell.bad++; }
    const check = factIds(cur.check, 40);
    if (isDay(cur.day) && queue.length && check.length && isObj(cur.tally)) {
      const c = { id: str(cur.id, 40), day: cur.day, size: oneOf(cur.size, ['standard', 'short'], 'standard'), game: game(cur.game), startedAt: num(cur.startedAt), finishedAt: opt(cur, 'finishedAt', (v) => num(v), 0),
        activeMs: opt(cur, 'activeMs', (v) => num(v), 0), planDay: opt(cur, 'planDay', (v) => num(v, { min: 1, int: true, def: 1 }), 1),
        queue, index: opt(cur, 'index', (v) => num(v, { max: queue.length, int: true }), 0), requeues: {}, check, checkIndex: 0, checkAnswers: [],
        tally: tally(cur.tally, ['checkCorrect']), done: cur.done === true, intros: {}, pending: typeof cur.pending === 'string' && cur.pending.length <= 24 ? cur.pending : null };
      if (isObj(cur.requeues)) for (const k of Object.keys(cur.requeues)) if (factOk(k)) c.requeues[k] = count(cur.requeues[k]);
      if (isObj(cur.intros)) for (const k of ['warmup', 'missed', 'fresh', 'mixed']) if (cur.intros[k]) c.intros[k] = 1;
      if (round(cur.round)) c.round = round(cur.round);
      if (cur.missionMet === true) c.missionMet = true;
      if (isObj(cur.scenes) && race(cur.scenes.racers)) c.scenes = { racers: race(cur.scenes.racers) };
      let ok = true;
      if (cur.checkRun !== null && cur.checkRun !== undefined) { const r = run(cur.checkRun, ['check']); if (r) c.checkRun = r; else ok = false; }
      if (Array.isArray(cur.trophies)) c.trophies = cur.trophies.filter((t) => typeof t === 'string').map((t) => t.slice(0, 40)).slice(0, 20);
      // A finished challenge must have its check on record; one without is left out (a new one is made when asked for).
      if (c.done && !c.checkRun) ok = false;
      if (ok) out.current = extras(cur, c); else tell.bad++;
    } else tell.bad++;
  } else if (cur !== null && cur !== undefined) tell.bad++;

  // a free-play round in progress
  const fr = input.freeRun;
  if (isObj(fr)) {
    if (game(fr.game) && isDay(fr.day) && isObj(fr.tally)) {
      const c = { game: fr.game, startedAt: num(fr.startedAt), at: num(fr.at), day: fr.day, n: opt(fr, 'n', (v) => num(v, { max: 10, int: true }), 0), cur: typeof fr.cur === 'string' && factOk(fr.cur) ? fr.cur : null,
        first: factIds(fr.first, 144), recent: factIds(fr.recent, 10), returns: [], tally: tally(fr.tally), activeMs: opt(fr, 'activeMs', (v) => num(v), 0),
        missed: fr.missed === true, missionMet: fr.missionMet === true, seed: opt(fr, 'seed', count, 0) };
      for (const r of list(fr.returns).slice(0, 20)) { if (isObj(r) && factOk(r.id)) c.returns.push({ id: r.id, at: count(r.at) }); else tell.bad++; }
      if (round(fr.round)) c.round = round(fr.round);
      if (race(fr.scene)) c.scene = race(fr.scene);
      if (typeof fr.named === 'boolean') c.named = fr.named;   // a first question named by the address (no mixed-practice credit)
      if (has(fr, 'solo') && fr.solo !== undefined) c.solo = [...new Set(factIds(fr.solo, 20))];
      const kept = extras(fr, c);
      delete kept.query;   // text from the address is never saved
      out.freeRun = kept;
    } else tell.bad++;
  } else if (fr !== null && fr !== undefined) tell.bad++;

  // facts that earned their first-answer stars today as facts named in the address (app.js freeSource); optional
  const np = input.namedPaid;
  if (isObj(np)) { if (isDay(np.day)) out.namedPaid = { day: np.day, ids: [...new Set(factIds(np.ids, 144))] }; else tell.bad++; }
  else if (np !== null && np !== undefined) tell.bad++;

  // rewards
  if (input.profile !== undefined && !isObj(input.profile)) tell.bad++;
  const p = isObj(input.profile) ? input.profile : {};
  const bp = out.profile;
  if (has(p, 'nickname')) { const clean = cleanNickname(typeof p.nickname === 'string' ? p.nickname : ''); if (clean !== p.nickname) tell.fixed++; bp.nickname = clean; }
  bp.stars = opt(p, 'stars', count, 0); bp.starsEarned = opt(p, 'starsEarned', count, 0);
  const item = (id) => (typeof id === 'string' ? SHOP.find((i) => i.id === id) : null);
  for (const k of ['owned']) if (has(p, k) && p[k] !== undefined && !Array.isArray(p[k])) tell.bad++;
  for (const k of ['equipped', 'trophies', 'counters']) if (has(p, k) && p[k] !== undefined && !isObj(p[k])) tell.bad++;
  for (const id of Array.isArray(p.owned) ? p.owned : []) { if (item(id)) { if (!bp.owned.includes(id)) bp.owned.push(id); } else tell.fixed++; }
  if (isObj(p.equipped)) for (const slot of Object.keys(bp.equipped)) { const it = item(p.equipped[slot]); if (it && it.slot === slot && bp.owned.includes(it.id)) bp.equipped[slot] = it.id; else if (has(p.equipped, slot)) tell.fixed++; }
  if (isObj(p.trophies)) for (const t of TROPHIES) if (has(p.trophies, t.id) && p.trophies[t.id]) bp.trophies[t.id] = Math.max(1, num(p.trophies[t.id]));   // earned stays earned: a date that is not a date becomes 1 (never 0, which reads as "not earned")
  const pc = isObj(p.counters) ? p.counters : {};
  for (const k of Object.keys(bp.counters)) if (k !== 'lastChallengeDay' && has(pc, k)) bp.counters[k] = count(pc[k]);
  if (isDay(pc.lastChallengeDay)) bp.counters.lastChallengeDay = pc.lastChallengeDay;
  extras(pc, bp.counters);
  // Saves from before the day count existed: work it out from the finished challenges on record.
  if (!has(pc, 'challengeDays')) {
    const done = [...new Set(out.sessions.filter((s) => s.type === 'daily' && !s.unfinished).map((s) => s.day))].sort();
    bp.counters.challengeDays = Math.min(bp.counters.challenges, Math.max(done.length, bp.counters.challenges ? 1 : 0));
    bp.counters.lastChallengeDay = done[done.length - 1] || '';
  }

  // settings
  if (input.settings !== undefined && !isObj(input.settings)) tell.bad++;
  const s = isObj(input.settings) ? input.settings : {}, bs = out.settings;
  bs.volume = opt(s, 'volume', (v) => num(v, { max: 1, def: 0.7 }), 0.7);
  bs.muted = opt(s, 'muted', bool, false); bs.narration = opt(s, 'narration', bool, true);
  bs.motion = opt(s, 'motion', (v) => oneOf(v, ['auto', 'on', 'off'], 'auto'), 'auto');
  bs.pace = opt(s, 'pace', (v) => oneOf(v, ['relaxed', 'arcade'], 'relaxed'), 'relaxed');
  bs.size = opt(s, 'size', (v) => oneOf(v, ['standard', 'short'], 'standard'), 'standard');
  bs.fluencyGoalMs = opt(s, 'fluencyGoalMs', (v) => num(v, { min: 500, max: 20000, def: 3000 }), 3000);
  if (has(s, 'op')) bs.op = oneOf(s.op, E.OPS, 'mul');
  for (const mode of E.OPS) {
    const key = practiceKey(mode);
    if (has(s,key)) bs[key] = cleanPractice(s[key],mode);
  }
  extras(s, bs);

  // Only the root owns optional skill books. Never recurse into books from an imported child.
  if (op === 'mul') for (const mode of E.OPS) {
    if (mode === 'mul' || input[mode] == null) continue;
    const child = input[mode];
    if (isObj(child) && isObj(child.facts) && isObj(child.days)) {
      const sub = normalize({ ...child, schema: SCHEMA, profile: undefined, settings: undefined }, mode);
      tell.bad += sub.bad; tell.fixed += sub.fixed;
      out[mode] = bookOf(sub.state, mode);
    } else tell.bad++;
  }
  compact(out);
  // Last, prove the clean copy can be used: the numbers every screen starts from must work on it.
  const t = Date.now();
  E.summary(out, t); E.planStatus(out, t); E.latestAssessed(out); E.groups(out, t); E.needsReview(out, t, 24);
  return { state: out, bad: tell.bad, fixed: tell.fixed };
}

/**
 * Keep the saved object a bounded size (it is written whole on every save). Only old history is let go:
 *   sessions      the newest CAPS.sessions rows
 *   assessments   by kind: the newest CAPS.assessments daily checks, the newest CAPS.parts full-assessment parts and
 *                 the newest CAPS.timed timed rounds (each kind also by its total answers), plus any the assessment
 *                 plan or a recent session points at, plus any that holds the newest result for some fact (so the
 *                 report of what was last answered correctly never changes). No kind pushes out another.
 *   days          the newest CAPS.days day rows, plus every day of the mastery plan in force
 *   each fact     the newest CAPS.factDays days in `indDays` and `runDays`
 * Mastery reads only whether a run covers at least CONFIG.mastery.distinctDays days and whether today is in it, so
 * these caps (far above that number) cannot change a mastery result. Returns true when something was let go.
 */
export function compact(state) {
  let cut = false;
  for (const op of E.OPS) if (op !== 'mul' && state[op] && state[op] !== state && compact(state[op])) cut = true;
  const keep = Math.max(CAPS.factDays, E.CONFIG.mastery.distinctDays + 1);
  for (const id of Object.keys(state.facts)) {
    const r = state.facts[id];
    for (const k of ['indDays', 'runDays']) if (Array.isArray(r[k]) && r[k].length > keep) { r[k].splice(0, r[k].length - keep); cut = true; }
  }
  if (state.sessions.length > CAPS.sessions) { state.sessions.splice(0, state.sessions.length - CAPS.sessions); cut = true; }
  if (state.assessments.length > CAPS.assessments) {
    const need = new Set();
    for (const p of state.plan ? state.plan.parts : []) if (p.assessmentId) need.add(p.assessmentId);
    for (const s of state.sessions.slice(-30)) if (s.check && s.check.assessmentId) need.add(s.check.assessmentId);
    const seen = new Set(), kept = [];
    const checks = { n: 0, items: 0, max: CAPS.assessments, maxItems: CAPS.assessmentItems }, parts = { n: 0, items: 0, max: CAPS.parts, maxItems: CAPS.partItems }, timed = { n: 0, items: 0, max: CAPS.timed, maxItems: CAPS.timedItems };
    for (let i = state.assessments.length - 1; i >= 0; i--) {
      const a = state.assessments[i], c = a.kind === 'part' ? parts : a.kind === 'fluency' ? timed : checks;
      const newest = a.items.some((it) => !seen.has(it.id));
      for (const it of a.items) seen.add(it.id);
      const recent = c.n < c.max && c.items + a.items.length <= c.maxItems;
      if (recent) { c.n++; c.items += a.items.length; }
      if (recent || newest || need.has(a.id)) kept.push(a);
    }
    if (kept.length < state.assessments.length) { kept.reverse(); state.assessments.splice(0, state.assessments.length, ...kept); cut = true; }
  }
  const dayKeys = Object.keys(state.days);
  if (dayKeys.length > CAPS.days) {
    dayKeys.sort();
    // The plan's first day is the first day of practice unless a grown-up set one: fix it before old days are let go.
    const goal = E.goalOf(state, Date.now());
    if (!state.goal || !state.goal.startDay) state.goal = { startDay: goal.startDay, days: goal.days };
    const from = new Date(`${goal.startDay}T12:00:00`).getTime(), plan = new Set();
    for (let i = 0; i < goal.days; i++) plan.add(E.dayKey(from + i * 86400000));
    for (const k of dayKeys.slice(0, dayKeys.length - CAPS.days)) if (!plan.has(k)) { delete state.days[k]; cut = true; }
  }
  return cut;
}

// ---- this tab's copy, and who may save ------------------------------------------------------------------------------
let memory = null;
/** False when progress is not being saved (storage blocked or full); `saveState()` says which. */
export let persistent = true;
let reason = 'ok';        // 'ok' | 'blocked' (private mode, a setting) | 'full' (no room left)
let held = null;          // saved text that could not be read: { kind: 'damaged' | 'newer', raw, copied }
let notice = null;        // parts were left out when the saved data was read, or a copy of old data is kept: { copied }
const stateListeners = new Set();
function setReason(r) { const was = reason; reason = r; persistent = r === 'ok'; if (was !== r) for (const fn of stateListeners) fn(r); }
/** 'ok', 'blocked' or 'full'. */
export const saveState = () => reason;
export function onSaveState(fn) { stateListeners.add(fn); return () => stateListeners.delete(fn); }
/** Saved data that could not be read at all ({ kind, copied }), until a grown-up chooses what to do; else null. */
export const problem = () => (held ? { kind: held.kind, copied: held.copied } : null);
/** Set when parts of the saved data were left out at load, or a copy of unreadable data is kept ({ copied }); else null. */
export const loadNotice = () => notice;
const isFull = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

// One tab at a time owns the saved progress. Every tab holds its own copy in memory and saves all of it, so two tabs
// would overwrite each other. The newest tab to open the arcade becomes the owner (a small marker, TAB_KEY, holding only
// a random tab id); any other tab then stops saving and asks to be reloaded, which reads the latest progress.
export const TAB_KEY = BASE_KEY + '-tab';
const TAB = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
let stale = false;
const staleListeners = new Set();
export const isStale = () => stale;
export function onStale(fn) { staleListeners.add(fn); if (stale) fn(); return () => staleListeners.delete(fn); }
function goStale() { if (stale) return; stale = true; for (const fn of staleListeners) fn(); }
function owner() { try { return localStorage.getItem(TAB_KEY); } catch { return TAB; } }
function claim() { try { localStorage.setItem(TAB_KEY, TAB); return true; } catch { return false; } }
/**
 * Look at the marker now. Returns true while this tab may still save. Another tab's id in the marker stops this tab
 * for good (only a reload, which reads the newest progress, makes it the owner again).
 */
export function checkOwner() {
  if (!memory || stale) return !stale;
  const o = owner();
  if (o && o !== TAB) goStale();
  return !stale;
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!memory) return;
    if (e.key === TAB_KEY && e.newValue && e.newValue !== TAB) goStale();
    // Progress written by something that did not claim the marker (an older copy of the page): still never overwrite it.
    if (e.key === KEY && owner() !== TAB) goStale();
  });
  // A page brought back from the browser's back-forward cache may no longer be the owner.
  window.addEventListener('pageshow', () => { checkOwner(); });
}

// A copy that is already kept is never overwritten: the first (older) copy stays at the front, and a later, different
// one is kept after it in the same entry (the newest of the later ones), divided by ASIDE_RULE, while the two together
// stay under ASIDE_MAX characters. So the file a grown-up saves holds both.
const ASIDE_MAX = 3000000, ASIDE_RULE = '\n\n----- a later copy of saved data that could not be read -----\n\n';
function setAside(raw) {
  try {
    const kept = localStorage.getItem(ASIDE_KEY);
    if (kept === null) { localStorage.setItem(ASIDE_KEY, raw); return true; }
    const cut = kept.indexOf(ASIDE_RULE), first = cut < 0 ? kept : kept.slice(0, cut), later = cut < 0 ? null : kept.slice(cut + ASIDE_RULE.length);
    if (first === raw || later === raw) return true;
    if (first.length + raw.length > ASIDE_MAX) return false;
    localStorage.setItem(ASIDE_KEY, first + ASIDE_RULE + raw);
    return true;
  } catch { return false; }
}
/** The saved text that was set aside ('' when there is none), for a grown-up to keep as a file. */
export function asideText() { if (held) return held.raw; try { return localStorage.getItem(ASIDE_KEY) || ''; } catch { return ''; } }
export function clearAside() { if (!checkOwner()) return; try { localStorage.removeItem(ASIDE_KEY); } catch { /* ignore */ } notice = null; }

export function load() {
  if (memory) return memory;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { setReason('blocked'); memory = blank(); return memory; }
  if (raw !== null) {
    let kind = '';
    try {
      const o = JSON.parse(raw);
      if (!isObj(o)) kind = 'damaged';
      else if (o.schema !== SCHEMA) kind = typeof o.schema === 'number' && o.schema > SCHEMA ? 'newer' : 'damaged';
      else {
        const res = normalize(o);
        memory = res.state;
        // Parts that could not be used were left out: keep the text as it was, so nothing is lost without a trace.
        if (res.bad) notice = { copied: setAside(raw) };
      }
    } catch { kind = 'damaged'; memory = null; }
    // Wholly unreadable: nothing is saved over it until a grown-up chooses (see problem, startFresh, restore).
    if (kind) { memory = blank(); held = { kind, raw, copied: setAside(raw) }; }
  } else memory = blank();
  if (!notice && !held) { try { if (localStorage.getItem(ASIDE_KEY) !== null) notice = { copied: true }; } catch { /* ignore */ } }
  // Can this browser save? A full store is told apart from a blocked one, and neither is "another tab".
  try { localStorage.setItem(KEY + '-probe', '1'); localStorage.removeItem(KEY + '-probe'); } catch (e) { setReason(isFull(e) ? 'full' : 'blocked'); }
  claim();
  return memory;
}
/**
 * Save everything. Returns true only when the progress was written. False (nothing written) when another tab has taken
 * over, when unreadable saved data is still waiting for a choice, or when storage is blocked or full (see saveState).
 */
export function save() {
  if (!memory || stale || held) return false;
  try {
    const o = owner();
    if (o && o !== TAB) { goStale(); return false; }
    compact(memory);
    const text = JSON.stringify(memory);
    // No marker yet (it could not be written before): that is not another tab. On a full device the marker may not
    // fit until the progress is written (new progress can be smaller than what it replaces), so it is tried again after.
    let marked = !!o;
    if (!marked) marked = claim();
    localStorage.setItem(KEY, text);
    if (!marked) claim();
  } catch (e) { setReason(isFull(e) ? 'full' : 'blocked'); return false; }
  setReason('ok');
  return true;
}
// Reset and restore change the one object in place, because every screen holds a reference to it.
function replace(next) { if (!memory) { memory = next; return memory; } for (const k of Object.keys(memory)) delete memory[k]; return Object.assign(memory, next); }
/** Erase all progress (and any copy of unreadable data that was set aside). Does nothing in a tab that was taken over. */
export function reset() {
  // A second tab may have claimed the save before its storage event arrived.
  if (!checkOwner()) return memory;
  replace(blank()); held = null; notice = null;
  try { localStorage.removeItem(KEY); localStorage.removeItem(ASIDE_KEY); } catch { /* ignore */ }
  return memory;
}
/**
 * Start again from nothing after unreadable saved data. The copy set aside at load stays until it is removed.
 * When no copy of the unreadable text can be kept on this device (no room even to move it aside), nothing is changed
 * and false is returned (`problem()` still reports it, with `copied: false`): the fresh start would destroy the only
 * copy, so the caller asks the grown-up first and then calls `startFresh(true)` (W1-03).
 */
export function startFresh(withoutCopy = false) {
  if (!checkOwner() || !held) return false;
  let copied = held.copied || setAside(held.raw);
  // No room for a second copy (a full device): the old text is moved aside instead of copied, so the fresh start can be
  // written and the text is still kept. If it cannot be moved either, it is put back where it was.
  if (!copied) {
    try { localStorage.removeItem(KEY); copied = setAside(held.raw); if (!copied) localStorage.setItem(KEY, held.raw); }
    catch { try { if (localStorage.getItem(ASIDE_KEY) !== null) return false; localStorage.setItem(ASIDE_KEY, held.raw); copied = true; } catch { return false; } }   // could not be put back or kept: stay on the recovery screen (the text is still in this page for "Save the old data as a file")
  }
  if (!copied && withoutCopy !== true) return false;
  held = null; notice = copied ? { copied: true } : null;
  replace(blank());
  save();
  return true;
}
/** A copy of everything saved, for the grown-up's backup file. */
export function exportText() { return JSON.stringify(load(), null, 1); }

/** What a state holds, in a few numbers a grown-up can compare. */
export function describe(state) {
  const days = Object.keys(state.days).filter((k) => state.days[k].attempts > 0).sort();
  // division numbers only where there is a division book (D64)
  const dv = state.div ? { divPracticed: E.seenCount(state.div), divMastered: E.masteredCount(state.div) } : {};
  return { practiced: E.seenCount(state), mastered: E.masteredCount(state), ...dv, stars: state.profile.stars, sessions: state.sessions.length, daysPracticed: days.length, lastDay: days[days.length - 1] || '', nickname: state.profile.nickname };
}
/**
 * Read a backup file without changing anything. Returns { state, info } or throws an Error whose message can be shown.
 * A file is refused unless every part of it is usable: nothing is ever half-restored.
 */
export function readBackup(text) {
  const NOT = 'That file is not a Math Arcade backup.', DAMAGED = 'That backup file is damaged. Nothing was changed.';
  if (typeof text !== 'string') throw new Error(NOT);
  if (text.length > CAPS.backupChars) throw new Error('That file is too big to be a Math Arcade backup. Nothing was changed.');
  let o;
  try { o = JSON.parse(text); } catch { throw new Error(NOT); }
  if (!isObj(o) || !has(o, 'schema') || !has(o, 'facts') || !has(o, 'days') || !has(o, 'sessions')) throw new Error(NOT);
  if (o.schema !== SCHEMA) throw new Error(typeof o.schema === 'number' && o.schema > SCHEMA ? 'That backup is from a newer Math Arcade and cannot be used here. Nothing was changed.' : NOT);
  if (!isObj(o.facts) || !isObj(o.days) || !Array.isArray(o.sessions)) throw new Error(DAMAGED);
  let res;
  try { res = normalize(o); } catch { throw new Error(DAMAGED); }
  if (res.bad) throw new Error(DAMAGED);
  return { state: res.state, info: describe(res.state), fixed: res.fixed };
}
/**
 * Replace the progress on this device with a state from readBackup. The new progress is written to storage first; if
 * that fails (no room), an Error is thrown and the progress in this tab and in storage stays as it was.
 */
export function restore(state) {
  const TAKEN = 'Math Arcade is open in another tab. Nothing was changed.';
  if (!memory) load();
  if (stale) throw new Error(TAKEN);
  const res = normalize(state);
  if (res.bad) throw new Error('That backup file is damaged. Nothing was changed.');
  if (reason !== 'blocked') {
    const o = owner();
    if (o && o !== TAB) { goStale(); throw new Error(TAKEN); }
    try { localStorage.setItem(KEY, JSON.stringify(res.state)); } catch (e) {
      throw new Error(isFull(e) ? 'There is not enough room on this device to restore that backup. Nothing was changed.' : 'This browser would not save the backup. Nothing was changed.');
    }
    if (!o) claim();
    setReason('ok');
  }
  // Restoring over unreadable data: the copy of that data set aside at load is still kept, and the grown-up page says so.
  if (held && held.copied) notice = { copied: true };
  held = null;
  return replace(res.state);
}
export function importText(text) { return restore(readBackup(text).state); }


// Read only display names from other saves. Unreadable saves still occupy their slot and can be recovered.
export function learners() {
  const result = [];
  for (const id of slots) {
    let raw;
    try { raw = localStorage.getItem(learnerKey(id)); } catch { raw = null; }
    if (id !== 1 && id !== learnerId && raw === null) continue;
    let name = '';
    try { name = cleanNickname(id === learnerId ? load().profile.nickname : JSON.parse(raw)?.profile?.nickname); }
    catch { /* use the numbered label */ }
    result.push({ id, name });
  }
  return result;
}
export function learnerLabel() {
  const nick = load().profile.nickname;
  return (nick ? nick + ' · ' : '') + 'Learner ' + learnerId;
}
// Commit the departing learner first. The caller reloads to detach all game callbacks and audio settings.
export function selectLearner(id, nickname = null) {
  if (!slots.includes(id) || id === learnerId || !checkOwner() || (!held && !save())) return false;
  try {
    const key = learnerKey(id), exists = localStorage.getItem(key) !== null;
    if (nickname !== null) {
      if (id === 1 || exists) return false;
      const fresh = blank();
      fresh.profile.nickname = cleanNickname(nickname);
      localStorage.setItem(key, JSON.stringify(fresh));
    } else if (id !== 1 && !exists) return false;
    localStorage.setItem(ACTIVE_KEY, String(id));
    return true;
  } catch { return false; }
}
