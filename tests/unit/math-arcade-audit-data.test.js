// Math Arcade audit corrections (data, store and rewards): regression tests for R-01, R-29, R-06, R-32, R-33 and R-43.
// Synthetic data only. The store is loaded against a stand-in for the browser's storage, so "what is saved" can be read
// back exactly and a full store can be pretended.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../games/math-arcade/engine.js';
import { simulate } from '../lib/arcade-sim.js';
import { TROPHIES, checkTrophies, shopArtId, SHOP } from '../../games/math-arcade/rewards.js';

const KEY = 'studyscoop-math-arcade-v1';
/** A stand-in for localStorage. `limit` is the most characters it holds (a full store throws as a browser does). */
function fakeStorage(limit = Infinity) {
  const map = new Map();
  const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    map, limit,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      v = String(v);
      const next = used() - (map.has(k) ? k.length + map.get(k).length : 0) + k.length + v.length;
      if (next > this.limit) { const e = new Error('quota'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
      map.set(k, v);
    },
    removeItem: (k) => { map.delete(k); },
  };
}
let n = 0;
/** A fresh copy of the store module (its own memory), reading `saved` from a fresh stand-in storage. */
async function freshStore(saved, limit) {
  const ls = fakeStorage(limit);
  if (saved !== undefined) ls.map.set(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));
  globalThis.localStorage = ls;
  const store = await import(`../../games/math-arcade/store.js?copy=${++n}`);
  return { store, ls };
}
const base = (extra = {}) => ({ schema: 1, facts: {}, days: {}, sessions: [], ...extra });
/** Real progress: a simulated learner, with a profile, as the page saves it. */
async function realProgress(days = 6) {
  const keep = globalThis.localStorage;
  const { store } = await freshStore();
  globalThis.localStorage = keep;   // the caller's storage stays the one in use
  const sim = simulate({ days, accuracy: 0.8, seed: 3 });
  const state = { ...store.blank(), ...sim.state };
  state.profile.nickname = 'Tester'; state.profile.stars = 321; state.profile.starsEarned = 500;
  return JSON.parse(JSON.stringify(state));
}

// Every damaged file the auditors used (original-code.md CODE-01 and CODE-06, original-func.md FUNC-02 and FUNC-04), and more.
const DAMAGED = {
  'sessions holds null': base({ sessions: [null] }),
  'a fact record is text': base({ facts: { '7x8': 'hello' } }),
  'a fact record is null': base({ facts: { '7x8': null } }),
  'a fact history is text': base({ facts: { '7x8': { attempts: 1, history: 'zzz', runDays: 5, indDays: null } } }),
  'a fact history row is not a row': base({ facts: { '7x8': { attempts: 1, history: [[1, 'i', 900, 'derby', 1, 56, 600], 'x'] } } }),
  'an assessment names fact 99x99': base({ assessments: [{ id: 'a1', at: 1, kind: 'part', label: 'x', items: [{ id: '99x99', ok: false, answer: 1 }], missed: ['99x99'], correct: 0, total: 1, percent: 0 }] }),
  'assessments is not a list': base({ assessments: { a: 1 } }),
  'an assessment is null': base({ assessments: [null] }),
  'goal start day is not a day': base({ goal: { startDay: 'banana', days: 14 } }),
  'current has no questions': base({ current: { day: '2026-12-18', done: false, index: 0 } }),
  'current has a broken queue': base({ current: { day: '2026-12-18', done: false, index: 0, queue: [{ id: 'zz' }], check: ['2x2'], tally: {} } }),
  'current is text': base({ current: 'yes' }),
  'plan has no parts': base({ plan: { parts: [] } }),
  'plan part has no facts': base({ plan: { createdAt: 1, parts: [{ items: [], assessmentId: null }] } }),
  'a test in progress points at nothing': base({ assessRun: { kind: 'part', part: 99, items: ['zz'], answers: [] } }),
  'a test in progress is cut short': base({ plan: { parts: [] }, assessRun: { kind: 'part' } }),
  'a day row is text': base({ days: { '2026-12-18': 'x', 'not-a-day': null } }),
  'a day row is null': base({ days: { '2026-12-18': null } }),
  'a day is not a date': base({ days: { 'not-a-day': { attempts: 1 } } }),
  'free play round names no fact list': base({ freeRun: { game: 'derby', day: '2026-12-18', at: 1, n: 0, cur: 'zz', tally: {}, first: 'x', returns: [], recent: [] } }),
  'free play round for a game that is not a game': base({ freeRun: { game: 'constructor', day: '2026-12-18', tally: {} } }),
  'profile is text': base({ profile: 'abc' }),
  'profile lists are the wrong type': base({ profile: { stars: 'lots', owned: 'x', equipped: 7 } }),
  'settings is a list': base({ settings: [] }),
  'unknown facts marked mastered': base({ facts: { '13x13': { id: '13x13', attempts: 5, mastered: true }, '99x99': { attempts: 1, mastered: true } } }),
  '200 junk fact keys marked mastered': base({ facts: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`junk${i}`, { attempts: 3, mastered: true }])) }),
  'a real fact marked mastered with nothing behind it': base({ facts: { '7x8': { attempts: 1, mastered: true } } }),
  'facts is a list': base({ facts: [] }),
  'days is missing': { schema: 1, facts: {}, sessions: [] },
  'sessions is an object': base({ sessions: {} }),
};
const NOT_A_BACKUP = { 'empty file': '', 'not JSON': 'hello this is not json', 'cut-off JSON': '{"schema":1,"facts":{', 'the word null': 'null', 'a number': '42', 'a list': '[]', 'a web page': '<html></html>', 'another object': '{"hello": 1}', 'schema 0': '{"schema":0,"facts":{},"days":{},"sessions":[]}', 'schema as text': '{"schema":"1","facts":{},"days":{},"sessions":[]}' };

test('R-01: every damaged backup is refused before anything changes, in memory and in storage', async () => {
  const progress = await realProgress();
  const { store, ls } = await freshStore(progress);
  const db = store.load();
  store.save();
  const savedBefore = ls.getItem(KEY), memoryBefore = JSON.stringify(db);
  assert.ok(E.seenCount(db) > 20 && db.profile.nickname === 'Tester', 'there is real progress to protect');
  for (const [name, payload] of Object.entries(DAMAGED)) {
    assert.throws(() => store.readBackup(JSON.stringify(payload)), /damaged\. Nothing was changed\.|not a Math Arcade backup/, `${name}: refused`);
    assert.throws(() => store.importText(JSON.stringify(payload)), Error, `${name}: importText refuses too`);
    assert.equal(ls.getItem(KEY), savedBefore, `${name}: saved progress is byte-identical`);
    assert.equal(JSON.stringify(db), memoryBefore, `${name}: progress in memory is unchanged`);
  }
  for (const [name, text] of Object.entries(NOT_A_BACKUP)) {
    assert.throws(() => store.importText(text), { message: 'That file is not a Math Arcade backup.' }, `${name}: not a backup`);
    assert.equal(ls.getItem(KEY), savedBefore, `${name}: saved progress is byte-identical`);
  }
  assert.throws(() => store.importText(JSON.stringify({ ...progress, schema: 2 })), /newer Math Arcade/, 'a backup from a newer version says so');
  // a huge file (6 MB, as the auditors used) is refused by its size, without being parsed into memory
  const huge = JSON.stringify(base({ profile: { nickname: 'x'.repeat(6 * 1024 * 1024) } }));
  assert.throws(() => store.importText(huge), /too big/, 'a 6 MB file is refused');
  assert.equal(ls.getItem(KEY), savedBefore, 'after all of that, saved progress is byte-identical');
  assert.equal(store.save(), true, 'and saving still works');
  assert.equal(ls.getItem(KEY), savedBefore, 'a save after the refusals writes the same progress');
});

test('R-01: a refused file is a refusal of the whole file (nothing is half-restored), and restore() checks again', async () => {
  const { store, ls } = await freshStore(await realProgress());
  store.load(); store.save();
  const before = ls.getItem(KEY);
  const mixed = { ...(await realProgress(3)), sessions: [null] };   // good facts, one bad row
  assert.throws(() => store.importText(JSON.stringify(mixed)), /damaged/);
  assert.equal(ls.getItem(KEY), before);
  assert.throws(() => store.restore({ schema: 1, facts: { '7x8': 'junk' }, days: {}, sessions: [] }), /damaged/, 'restore() does not trust its caller');
  assert.throws(() => store.restore(null), Error);
  assert.equal(ls.getItem(KEY), before);
});

test('R-01: a valid backup, an older backup and an empty backup still restore, and the arcade can use each', async () => {
  const progress = await realProgress();
  // a valid backup, exactly as "Save a backup file" writes it
  {
    const a = await freshStore(progress); a.store.load();
    const file = a.store.exportText();
    const b = await freshStore(base());
    const db = b.store.load();
    const read = b.store.readBackup(file);
    assert.deepEqual(read.info, { practiced: E.seenCount(progress), mastered: E.masteredCount(progress), stars: 321, sessions: progress.sessions.length, daysPracticed: Object.keys(progress.days).length, lastDay: Object.keys(progress.days).sort().pop(), nickname: 'Tester' });
    assert.deepEqual(b.store.load().facts, {}, 'reading a file changes nothing');
    b.store.restore(read.state);
    assert.equal(b.store.load(), db, 'the same object is kept (every screen holds it)');
    assert.deepEqual(db.facts, progress.facts, 'every fact record comes back exactly');
    assert.deepEqual(db.days, progress.days, 'and the daily totals');
    assert.deepEqual([db.profile.nickname, db.profile.stars], ['Tester', 321]);
    assert.deepEqual(JSON.parse(b.ls.getItem(KEY)).facts, progress.facts, 'and it is in storage');
    assert.deepEqual(E.summary(db, Date.now()), E.summary(progress, Date.now()), 'the dashboard numbers are the same');
  }
  // an older backup: the first version's fields only (no fluency totals, no plan, no day count for the trophies)
  {
    const old = JSON.parse(JSON.stringify(progress));
    for (const r of Object.values(old.facts)) { delete r.recallCount; delete r.recallTotal; delete r.recallLast; delete r.openHelp; for (const e of r.history) e.length = 6; }
    for (const d of Object.values(old.days)) { delete d.fast; delete d.recallTotal; delete d.retChecks; delete d.retKept; delete d.seen; }
    delete old.goal; delete old.freeRun; delete old.plan; delete old.assessRun; delete old.settings.fluencyGoalMs;
    old.profile.counters = { correct: 40, bestStreak: 7, challenges: 3 };
    old.sessions.push({ id: 's1', type: 'daily', day: '2026-12-19', at: 1, game: 'derby', asked: 5, firstCorrect: 5, assisted: 0, incorrect: 0, check: { correct: 6, total: 6, assessmentId: null }, activeMs: 1 },
      { id: 's2', type: 'daily', day: '2026-12-19', at: 2, game: 'derby', asked: 5, firstCorrect: 5, assisted: 0, incorrect: 0, check: { correct: 6, total: 6, assessmentId: null }, activeMs: 1 },
      { id: 's3', type: 'daily', day: '2026-12-20', at: 3, game: 'derby', asked: 5, firstCorrect: 5, assisted: 0, incorrect: 0, check: { correct: 6, total: 6, assessmentId: null }, activeMs: 1 });
    const b = await freshStore(base());
    const db = b.store.load();
    b.store.importText(JSON.stringify(old));
    assert.equal(E.masteredCount(db), E.masteredCount(progress), 'mastery is unchanged by the older shape');
    assert.equal(E.seenCount(db), E.seenCount(progress));
    assert.equal(db.days[Object.keys(old.days)[0]].fast, undefined, 'totals the old save never had stay "not recorded"');
    assert.deepEqual([db.profile.counters.challenges, db.profile.counters.challengeDays, db.profile.counters.lastChallengeDay], [3, 2, '2026-12-20'], 'the day count for the trophies is worked out from the sessions');
    assert.equal(db.settings.fluencyGoalMs, 3000);
    E.planStatus(db, Date.now()); E.buildSession(db, Date.now());
  }
  // an empty backup
  {
    const b = await freshStore(progress);
    const db = b.store.load();
    b.store.importText('{"schema":1,"facts":{},"days":{},"sessions":[]}');
    assert.deepEqual([E.seenCount(db), db.sessions.length, db.profile.stars, db.profile.owned.length], [0, 0, 0, 8], 'an empty backup restores to a clean start');
    assert.deepEqual(JSON.parse(b.ls.getItem(KEY)), JSON.parse(JSON.stringify(b.store.blank())));
  }
});

test('R-29: wrong types are set right, only known fields are copied, and nothing reaches the prototype', async () => {
  const { store } = await freshStore();
  const N = (o) => store.normalize(JSON.parse(JSON.stringify(o)));
  // numbers written as text are numbers again; out-of-range and non-numbers fall back
  let r = N(base({ profile: { stars: '5', starsEarned: '5' } }));
  assert.deepEqual([r.state.profile.stars, typeof r.state.profile.stars, r.bad], [5, 'number', 0]);
  r = store.normalize(JSON.parse('{"schema":1,"facts":{},"days":{},"sessions":[],"profile":{"stars":1e999,"starsEarned":-5e30}}'));
  assert.deepEqual([r.state.profile.stars, r.state.profile.starsEarned], [0, 0], 'Infinity and negative totals are not kept');
  r = N(base({ profile: { stars: 999999999 } }));
  assert.equal(r.state.profile.stars, 999999999, 'a large real number is still a number');
  // settings of any type become the known choices
  r = N(base({ settings: { volume: 'loud', size: 'weird', pace: 5, motion: {}, fluencyGoalMs: -1, narration: 'no', muted: 1 } }));
  assert.deepEqual(r.state.settings, { volume: 0.7, muted: false, narration: false, motion: 'auto', pace: 'relaxed', size: 'standard', fluencyGoalMs: 500 });
  // the nickname rule is applied to a file as it is to the field
  r = N(base({ profile: { nickname: `<img id="pwn" src=x onerror="window.__pwned=1">${'A'.repeat(200)}` } }));
  assert.equal(r.state.profile.nickname, 'img idpwn srcx o');
  assert.ok(r.state.profile.nickname.length <= 16 && !/[<>="]/.test(r.state.profile.nickname));
  assert.equal(N(base({ profile: { nickname: 12345 } })).state.profile.nickname, '');
  // unknown fields are not copied
  r = N(base({ evil: { a: 1 }, facts: { '7x8': { attempts: 2, extra: '<b>', nested: { x: 1 } } }, profile: { owned: ['stadium-city', 'not-an-item', 5], equipped: { stadium: 'stadium-dome', bat: 'bat-wood', nope: 'x' }, trophies: { 'first-hit': 5, hacked: 1 } } }));
  assert.equal('evil' in r.state, false);
  assert.deepEqual(Object.keys(r.state.facts['7x8']).sort(), Object.keys(E.blankRecord('7x8')).sort(), 'a fact record has exactly the engine\'s fields');
  assert.deepEqual(r.state.profile.owned.filter((x) => x === 'stadium-city' || x === 'not-an-item'), ['stadium-city']);
  assert.equal(r.state.profile.equipped.stadium, 'stadium-sandlot', 'an item that is not owned cannot be in use');
  assert.deepEqual(r.state.profile.trophies, { 'first-hit': 5 });
  // "__proto__" as a key in a file: refused as a backup, and never becomes the prototype of anything
  const proto = '{"schema":1,"facts":{"__proto__":{"mastered":true,"attempts":5}},"days":{},"sessions":[],"__proto__":{"polluted":"yes","stale":1},"profile":{"__proto__":{"x":1},"counters":{"__proto__":{"correct":999}}}}';
  assert.throws(() => store.readBackup(proto), /damaged/);
  const softer = '{"schema":1,"facts":{},"days":{},"sessions":[],"__proto__":{"polluted":"yes"},"profile":{"__proto__":{"x":1},"counters":{"__proto__":{"correct":999},"constructor":7}},"settings":{"__proto__":{"muted":true},"constructor":"x","prototype":1}}';
  const s2 = store.readBackup(softer).state;
  assert.equal(Object.getPrototypeOf(s2), Object.prototype); assert.equal(Object.getPrototypeOf(s2.profile), Object.prototype);
  assert.equal(Object.getPrototypeOf(s2.profile.counters), Object.prototype); assert.equal(Object.getPrototypeOf(s2.settings), Object.prototype);
  assert.deepEqual([s2.polluted, s2.profile.x, s2.profile.counters.correct, s2.settings.muted, ({}).polluted], [undefined, undefined, 0, false, undefined]);
  assert.ok(!Object.hasOwn(s2.settings, 'constructor') && !Object.hasOwn(s2.profile.counters, 'constructor') && !Object.hasOwn(s2.settings, 'prototype'));
  // a script-looking string where a number belongs (the dashboard chart value of CODE-03) becomes a number
  r = N(base({ days: { '2026-12-18': { attempts: 1, firstCorrect: 1, independent: 1, activeMs: 1, mastered: '"><img src=x onerror=1>' } } }));
  assert.equal(r.state.days['2026-12-18'].mastered, 0);
  // the address text of a free-play round is never kept; a plain new field from another module is
  r = N(base({ freeRun: { game: 'derby', day: '2026-12-18', at: 5, startedAt: 5, n: 2, cur: '7x8', first: [], recent: ['2x2'], returns: [], tally: { asked: 2, firstCorrect: 2, assisted: 0, incorrect: 0 }, query: 'x'.repeat(20000), named: true, blob: { a: 1 } } }));
  assert.deepEqual([r.state.freeRun.query, r.state.freeRun.named, r.state.freeRun.blob, r.bad], [undefined, true, undefined, 0]);
});

test('R-29: valid saved data comes out of the check equal to what went in', async () => {
  const progress = await realProgress(10);
  const { store } = await freshStore();
  const r = store.normalize(JSON.parse(JSON.stringify(progress)));
  assert.deepEqual([r.bad, r.fixed], [0, 0], 'nothing in real data is flagged');
  assert.deepEqual(r.state.facts, progress.facts); assert.deepEqual(r.state.days, progress.days);
  assert.deepEqual(r.state.sessions, progress.sessions); assert.deepEqual(r.state.assessments, progress.assessments);
  assert.deepEqual(r.state.goal, progress.goal);
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(r.state))).state, r.state, 'and checking twice changes nothing');
  // a live challenge, a check in progress, a test in progress and a free-play round all survive
  const t = new Date(2026, 11, 20, 10).getTime();
  const live = JSON.parse(JSON.stringify(progress));
  live.current = { ...E.buildSession(live, t, { size: 'short', seed: 5 }), intros: { warmup: 1 }, pending: '0:2x2', round: { solo: 1, best: 1, saves: 0, answered: 1 }, missionMet: false };
  live.current.game = 'galaxy'; live.current.index = 3;
  live.current.checkRun = { kind: 'check', items: live.current.check, answers: [{ id: live.current.check[0], answer: null, ms: 900 }], elapsed: 1234.5, qMs: 20.25 };
  live.plan = E.buildPlan(t, { seed: 2 });
  live.assessRun = { kind: 'part', part: 1, items: live.plan.parts[1].items, answers: [{ id: live.plan.parts[1].items[0], answer: 12, ms: 800 }], elapsed: 800, qMs: 0 };
  live.freeRun = { game: 'racers', startedAt: t, at: t, day: E.dayKey(t), n: 4, cur: '6x7', first: [], recent: ['2x2', '3x3'], returns: [{ id: '7x8', at: 6 }], tally: { asked: 4, firstCorrect: 3, assisted: 1, incorrect: 1 }, activeMs: 40000.5, missed: false, missionMet: false, seed: 77 };
  const back = store.normalize(JSON.parse(JSON.stringify(live)));
  assert.equal(back.bad, 0);
  assert.deepEqual(back.state.current, JSON.parse(JSON.stringify(live.current)));
  assert.deepEqual(back.state.assessRun, live.assessRun); assert.deepEqual(back.state.freeRun, live.freeRun); assert.deepEqual(back.state.plan, JSON.parse(JSON.stringify(live.plan)));
});

test('R-06: damaged saved data never stops the arcade: unusable parts are left out, the text is kept aside, and every number still works', async () => {
  for (const [name, payload] of Object.entries(DAMAGED)) {
    if (['facts is a list', 'days is missing'].includes(name)) continue;   // these are wholly unreadable: next test
    const raw = JSON.stringify(payload);
    const { store, ls } = await freshStore(raw);
    const db = store.load(), t = Date.now();
    assert.equal(store.problem(), null, `${name}: the arcade starts`);
    assert.deepEqual(store.loadNotice(), { copied: true }, `${name}: the grown-up is told`);
    assert.equal(ls.getItem(`${KEY}-unreadable`), raw, `${name}: the saved text as it was is kept aside`);
    assert.doesNotThrow(() => { E.summary(db, t); E.planStatus(db, t); E.buildSession(db, t); E.pickNext(db, t); E.latestAssessed(db); E.needsReview(db, t); E.dayRows(db, t, t); }, `${name}: every screen's numbers work`);
    assert.equal(E.masteredCount(db), 0, `${name}: nothing is counted as mastered that was not earned`);
    assert.ok(Object.keys(db.facts).every((id) => E.getFact(id)), `${name}: only the 144 facts`);
    assert.equal(store.save(), true, `${name}: and the arcade saves again`);
    assert.equal(store.normalize(JSON.parse(ls.getItem(KEY))).bad, 0, `${name}: what is saved now is clean`);
  }
});

test('R-06: unreadable or other-version saved data is never overwritten silently', async () => {
  const future = JSON.stringify({ schema: 2, facts: { '7x8': { attempts: 9 } }, days: {}, sessions: [], somethingNew: true });
  for (const [raw, kind] of [[future, 'newer'], ['{"schema":1,"facts":{', 'damaged'], ['[]', 'damaged'], ['42', 'damaged'], ['', 'damaged'], ['{"schema":1,"facts":[],"days":{},"sessions":[]}', 'damaged']]) {
    const { store, ls } = await freshStore(raw);
    const db = store.load();
    assert.deepEqual(store.problem(), { kind, copied: true }, `${JSON.stringify(raw.slice(0, 24))}: reported as ${kind}`);
    assert.equal(store.saveState(), 'ok', 'this is not "private mode": storage works');
    assert.equal(store.isStale(), false, 'and it is not "another tab"');
    assert.equal(store.save(), false, 'nothing is saved over it');
    db.profile.stars = 50;
    assert.equal(store.save(), false);
    assert.equal(ls.getItem(KEY), raw, 'the saved text is untouched until a choice is made');
    assert.equal(ls.getItem(`${KEY}-unreadable`), raw, 'and a copy is kept aside');
    assert.equal(store.asideText(), raw);
    // choice 1: start fresh
    assert.equal(store.startFresh(), true);
    assert.equal(store.problem(), null);
    assert.equal(store.save(), true, 'after the choice, saving works');
    assert.deepEqual(JSON.parse(ls.getItem(KEY)).facts, {});
    assert.equal(ls.getItem(`${KEY}-unreadable`), raw, 'the copy stays after starting fresh');
    store.clearAside();
    assert.equal(ls.getItem(`${KEY}-unreadable`), null, 'until a grown-up removes it');
  }
  // choice 2: restore a backup over the unreadable data
  const { store, ls } = await freshStore(future);
  store.load();
  store.importText(JSON.stringify(await realProgress(3)));
  assert.equal(store.problem(), null);
  assert.ok(E.seenCount(JSON.parse(ls.getItem(KEY))) > 10, 'the backup is saved');
  assert.equal(ls.getItem(`${KEY}-unreadable`), future, 'and the unreadable text is still kept aside');
  // erase removes the copy too
  store.reset();
  assert.deepEqual([ls.getItem(KEY), ls.getItem(`${KEY}-unreadable`)], [null, null], '"Erase all progress" erases the copy as well');
});

test('R-33: a full store is its own state, save() reports the failure, and a restore that cannot be written is refused', async () => {
  const progress = await realProgress();
  const text = JSON.stringify(progress);
  const { store, ls } = await freshStore(progress, text.length + 400);
  const db = store.load();
  assert.equal(store.save(), true, 'there is room for a small change');
  const before = ls.getItem(KEY);
  // the store fills up (other pages of the site share it)
  ls.limit = before.length + KEY.length + 60;
  db.sessions.push(...Array.from({ length: 40 }, (_, i) => ({ id: `f${i}`, type: 'free', day: '2026-12-20', at: i, game: 'derby', asked: 10, firstCorrect: 10, assisted: 0, incorrect: 0, check: null, activeMs: 1000 })));
  const seen = [];
  store.onSaveState((s) => seen.push(s));
  assert.equal(store.save(), false, 'a save that could not be written reports false');
  assert.deepEqual([store.saveState(), store.persistent, store.isStale(), seen], ['full', false, false, ['full']], 'the state is "full", not "another tab" and not "private mode"');
  assert.equal(ls.getItem(KEY), before, 'the last good save is untouched');
  // a restore that does not fit is refused, and nothing changes
  const big = await realProgress(12);
  const memory = JSON.stringify(db);
  assert.throws(() => store.importText(JSON.stringify(big)), /not enough room on this device/, 'restore says why');
  assert.equal(JSON.stringify(db), memory, 'progress in memory is unchanged');
  assert.equal(ls.getItem(KEY), before, 'and so is the saved progress');
  // room comes back: saving works again and the state clears
  ls.limit = Infinity;
  assert.equal(store.save(), true);
  assert.deepEqual([store.saveState(), store.persistent, seen], ['ok', true, ['full', 'ok']]);
  // erase works while full (it frees room)
  ls.limit = 10;
  store.reset();
  assert.equal(ls.getItem(KEY), null);

  // full from the very first moment: the tab still is not "another tab"
  const b = await freshStore(undefined, 0);
  b.store.load();
  assert.deepEqual([b.store.saveState(), b.store.isStale(), b.store.save(), b.store.isStale()], ['full', false, false, false]);
  // storage that cannot be read at all is "blocked"
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const c = await import(`../../games/math-arcade/store.js?copy=${++n}`);
  const mem = c.load();
  assert.deepEqual([c.saveState(), c.persistent, c.save(), c.isStale()], ['blocked', false, false, false]);
  c.importText(JSON.stringify(progress));
  assert.ok(E.seenCount(mem) > 10, 'with storage blocked a restore still works for this visit');
});

test('R-02 (store): only another tab\'s marker stops a tab; a missing marker does not', async () => {
  const { store, ls } = await freshStore(base());
  store.load();
  const mine = ls.getItem(`${KEY}-tab`);
  assert.ok(mine, 'the tab claims the progress when it loads');
  assert.equal(store.checkOwner(), true);
  ls.removeItem(`${KEY}-tab`);
  assert.deepEqual([store.checkOwner(), store.save(), store.isStale(), ls.getItem(`${KEY}-tab`)], [true, true, false, mine], 'no marker: the tab claims it again and saves');
  let told = 0; store.onStale(() => told++);
  ls.setItem(`${KEY}-tab`, 'another-tab');
  const saved = ls.getItem(KEY);
  store.load().profile.stars = 999;
  assert.deepEqual([store.checkOwner(), store.isStale(), told], [false, true, 1], 'another tab\'s marker stops this tab at the next look');
  assert.equal(store.save(), false);
  assert.equal(ls.getItem(KEY), saved, 'a stopped tab writes nothing');
  assert.throws(() => store.importText('{"schema":1,"facts":{},"days":{},"sessions":[]}'), /another tab/);
  store.reset();
  assert.equal(ls.getItem(KEY), saved, 'and erases nothing');
  ls.setItem(`${KEY}-tab`, mine);
  assert.deepEqual([store.checkOwner(), store.save()], [false, false], 'it stays stopped until it is reloaded');
});

// ---- R-32: bounded size -------------------------------------------------------------------------------------------
/** Heavy use, as in the auditor's size.mjs: a standard challenge and its check, three free rounds, weekly assessments. */
function heavyUse(state, days, { each } = {}) {
  let now = new Date(2026, 0, 5, 16).getTime();
  for (let day = 1; day <= days; day++) {
    now += 86400000;
    const s = E.buildSession(state, now, { size: 'standard', seed: day });
    for (const it of s.queue) E.submit(state, it.id, { answer: E.getFact(it.id).answer, first: true, mixed: it.mixed, ms: 2500, keyMs: 1800, game: 'derby', coached: true, now: now++ });
    const answers = s.check.map((id) => { E.submit(state, id, { answer: E.getFact(id).answer, mixed: true, ms: 2500, game: 'check', now: now++ }); return { id, answer: E.getFact(id).answer, ms: 2500 }; });
    state.assessments.push({ id: `a${now}`, at: now, kind: 'check', label: 'Daily check', part: null, ...E.scoreAssessment(answers), answered: answers.length, skipped: 0, unanswered: 0, seconds: 25, elapsedMs: 25000, limitSeconds: null, perMinute: 24 });
    state.sessions.push({ id: s.id, type: 'daily', day: s.day, at: now, game: 'derby', size: 'standard', asked: s.queue.length, firstCorrect: s.queue.length, assisted: 0, incorrect: 0, check: { correct: answers.length, total: answers.length, assessmentId: `a${now}` }, activeMs: 600000 });
    const rand = E.rng(day);
    for (let r = 0; r < 3; r++) {
      for (let q = 0; q < 10; q++) { const id = E.pickNext(state, now, { rand }).id; E.submit(state, id, { answer: E.getFact(id).answer, mixed: true, ms: 2500, keyMs: 1800, game: 'galaxy', coached: true, now: now++ }); }
      state.sessions.push({ id: `f${now}`, type: 'free', day: s.day, at: now, game: 'galaxy', asked: 10, firstCorrect: 10, assisted: 0, incorrect: 0, check: null, activeMs: 90000 });
    }
    if (day % 7 === 0) for (const count of [24, 60]) { const a = E.shuffle(E.FACTS.map((f) => f.id), E.rng(day + count)).slice(0, count).map((id) => ({ id, answer: id === '7x8' && day % 14 === 0 ? 54 : E.getFact(id).answer, ms: 2500 })); state.assessments.push({ id: `a${now++}`, at: now, kind: 'part', label: 'x', part: 0, ...E.scoreAssessment(a), answered: count, skipped: 0, unanswered: 0, seconds: 60, elapsedMs: 60000, limitSeconds: null, perMinute: 24 }); }
    if (each) each(day, now);
  }
  return now;
}

test('R-32: the saved object stays bounded over two years of heavy use, with mastery and the reports unchanged', { timeout: 240000 }, async () => {
  const { store } = await freshStore();
  // Two learners with the same days: one never trimmed, one trimmed after every day (as every save does).
  const free = store.blank(), capped = store.blank();
  const sizes = {};
  let end = 0;
  heavyUse(free, 730);
  end = heavyUse(capped, 730, { each: (day) => { store.compact(capped); if ([14, 30, 90, 180, 365, 730].includes(day)) sizes[day] = JSON.stringify(capped).length; } });
  const freeSize = JSON.stringify(free).length, cappedSize = JSON.stringify(capped).length;
  console.log(`R-32 size simulation (KB by day, trimmed): ${Object.entries(sizes).map(([d, n]) => `day ${d} ${Math.round(n / 1024)}`).join(', ')}; never trimmed at day 730: ${Math.round(freeSize / 1024)} KB`);
  assert.ok(freeSize > 3000000, 'untrimmed, the object passes 3 MB (the audit finding)');
  assert.ok(cappedSize < 800000, `trimmed, it stays under 800 KB (it is ${cappedSize})`);
  assert.ok(sizes[730] < sizes[365] * 1.05, 'and it has stopped growing: the second year adds nothing to speak of');
  // the caps hold
  assert.ok(capped.sessions.length <= store.CAPS.sessions && Object.keys(capped.days).length <= store.CAPS.days + 60);
  assert.ok(Object.values(capped.facts).every((r) => r.indDays.length <= store.CAPS.factDays && r.runDays.length <= store.CAPS.factDays && r.history.length <= E.CONFIG.historyCap));
  assert.ok(capped.assessments.length < 200, `assessments are bounded (${capped.assessments.length})`);
  // mastery: identical, fact by fact, although the day lists were trimmed all along
  for (const f of E.FACTS) {
    const a = free.facts[f.id], b = capped.facts[f.id];
    assert.deepEqual([b.mastered, b.masteredAt, b.streak, b.level, b.nextReview, b.lapses, b.attempts, b.independentCorrect, b.mixedCorrect, b.runMixed, b.lastKind], [a.mastered, a.masteredAt, a.streak, a.level, a.nextReview, a.lapses, a.attempts, a.independentCorrect, a.mixedCorrect, a.runMixed, a.lastKind], `${f.id}: the learning record is the same`);
    assert.equal(E.meetsMastery(b), E.meetsMastery(a), `${f.id}: the mastery rule gives the same answer`);
    assert.deepEqual(b.history, a.history);
    assert.equal(E.statusOf(b), E.statusOf(a));
  }
  // the dashboard: every number the same
  assert.deepEqual(E.summary(capped, end), E.summary(free, end), 'summary tiles');
  assert.deepEqual(E.groups(capped, end), E.groups(free, end), 'what is practiced next');
  assert.deepEqual(E.needsReview(capped, end), E.needsReview(free, end));
  assert.deepEqual(E.latestAssessed(capped), E.latestAssessed(free), 'the newest assessment result of every fact');
  const ps1 = E.planStatus(capped, end), ps0 = E.planStatus(free, end);
  assert.deepEqual(ps1, ps0, 'the plan report, row by row (the plan\'s own days are never trimmed)');
  assert.deepEqual(E.dayRows(capped, end - 13 * 86400000, end), E.dayRows(free, end - 13 * 86400000, end), 'the last two weeks, day by day');
  assert.deepEqual(capped.sessions, free.sessions.slice(-store.CAPS.sessions), 'the newest sessions are the ones kept');
  // and the trimmed object is valid saved data
  const again = store.normalize(JSON.parse(JSON.stringify(capped)));
  assert.equal(again.bad, 0);
  assert.equal(E.masteredCount(again.state), E.masteredCount(free));
});

test('R-32: trimming cannot change a mastery decision (the rule reads at most the last days of a run)', async () => {
  const { store } = await freshStore();
  assert.ok(store.CAPS.factDays > E.CONFIG.mastery.distinctDays, 'the cap is above the number of days mastery needs');
  // a fact answered alone on 200 different days, then missed, then earned again
  const mk = () => store.blank();
  const a = mk(), b = mk();
  let t = new Date(2026, 0, 5, 16).getTime();
  const both = (opts) => { for (const s of [a, b]) E.submit(s, '7x8', { first: true, mixed: true, ms: 2000, game: 'derby', coached: true, ...opts }); store.compact(b); assert.deepEqual([b.facts['7x8'].mastered, b.facts['7x8'].streak, E.meetsMastery(b.facts['7x8'])], [a.facts['7x8'].mastered, a.facts['7x8'].streak, E.meetsMastery(a.facts['7x8'])]); };
  for (let d = 0; d < 200; d++) { t += 86400000; both({ answer: 56, now: t }); }
  assert.equal(a.facts['7x8'].indDays.length, 200); assert.equal(b.facts['7x8'].indDays.length, store.CAPS.factDays);
  assert.equal(b.facts['7x8'].mastered, true);
  both({ answer: 55, now: t + 1000 });
  assert.equal(b.facts['7x8'].mastered, false, 'a miss still ends mastery');
  both({ answer: 56, first: false, helped: true, now: t + 2000 });
  both({ answer: 56, now: t + 3000 }); both({ answer: 56, now: t + 4000 }); both({ answer: 56, now: t + 5000 });
  assert.equal(b.facts['7x8'].mastered, false, 'three answers on one day are still not mastery');
  both({ answer: 56, now: t + 86400000 });
  assert.equal(b.facts['7x8'].mastered, true, 'the second day earns it back, trimmed or not');
});

// ---- R-43: trophies match the work ---------------------------------------------------------------------------------
test('R-43: day trophies need different days, and the wording says what is counted', async () => {
  const { store } = await freshStore();
  const p = store.blankProfile();
  const got = () => Object.keys(p.trophies);
  // five challenges in one day: "Challenge Accepted" only
  p.counters.challenges = 5; p.counters.challengeDays = 1;
  checkTrophies(p, 0, 1);
  assert.deepEqual(got(), ['daily-1'], 'five challenges in one day do not earn Five-Day Star');
  p.counters.challenges = 30; p.counters.challengeDays = 4; checkTrophies(p, 0, 2);
  assert.ok(!p.trophies['daily-5']);
  p.counters.challengeDays = 5; checkTrophies(p, 0, 3);
  assert.ok(p.trophies['daily-5'] && !p.trophies['daily-10'], 'the fifth different day earns it');
  p.counters.challengeDays = 10; checkTrophies(p, 0, 4);
  assert.ok(p.trophies['daily-10']);
  // a save from before the day count existed still loads and cannot crash the test
  const old = store.blankProfile(); delete old.counters.challengeDays; old.counters.challenges = 9;
  assert.doesNotThrow(() => checkTrophies(old, 0, 1));
  assert.ok(!old.trophies['daily-5']);
  const how = Object.fromEntries(TROPHIES.map((t) => [t.id, t.how]));
  assert.match(how['daily-5'], /5 different days/); assert.match(how['daily-10'], /10 different days/);
  for (const id of ['first-hit', 'hundred', 'five-hundred']) assert.match(how[id], /on your own/, `${id} says it counts answers given alone`);
  // the shop picture of every item with artwork has a name (the thumbnails are checked in math-arcade.test.js)
  assert.equal(SHOP.filter((it) => shopArtId(it)).length, 24);
  assert.equal(shopArtId({ slot: 'constructor', id: 'constructor-x' }), '');
});
