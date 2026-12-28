// Math Arcade audit corrections (data, store and rewards): regression tests for R-01, R-29, R-06, R-32, R-33 and R-43.
// Synthetic data only. The store is loaded against a stand-in for the browser's storage, so "what is saved" can be read
// back exactly and a full store can be pretended.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
test('W1-04: the list of named facts paid today is kept as valid data only (a day and real fact ids)', async () => {
  const { store } = await freshStore();
  const N = (extra) => store.normalize(base(extra));
  let r = N({ namedPaid: { day: '2026-12-19', ids: ['7x8', '6x7', '7x8', '13x13', 5, '__proto__'] } });
  assert.deepEqual([r.state.namedPaid, r.bad], [{ day: '2026-12-19', ids: ['7x8', '6x7'] }, 3], 'real fact ids once each; three bad entries are left out and counted');
  r = N({ namedPaid: { day: 'yesterday', ids: ['7x8'] } });
  assert.deepEqual([r.state.namedPaid, r.bad], [undefined, 1], 'no valid day: left out');
  r = N({ namedPaid: 'x' }); assert.deepEqual([r.state.namedPaid, r.bad], [undefined, 1]);
  r = N({}); assert.deepEqual(['namedPaid' in r.state, r.bad], [false, 0], 'absent stays absent: data saved by earlier versions is unchanged');
  r = N({ namedPaid: null }); assert.deepEqual(['namedPaid' in r.state, r.bad], [false, 0]);
});

test('W1-03: "Start fresh" on a completely full store never destroys the only copy of the unreadable text without being told to', async () => {
  const RAW = 'damaged '.repeat(2000);
  for (const free of [0, 5, 10]) {
    // Full to the last character (the aside entry's name alone is 11 characters longer than the main one).
    const { store, ls } = await freshStore(RAW, KEY.length + RAW.length + free);
    store.load();
    assert.deepEqual(store.problem(), { kind: 'damaged', copied: false }, `free ${free}: no copy could be made at load`);
    assert.equal(store.startFresh(), false, `free ${free}: "Start fresh" does not go ahead on its own`);
    assert.equal(ls.getItem(KEY), RAW, `free ${free}: the unreadable text is still the saved entry, untouched`);
    assert.deepEqual(store.problem(), { kind: 'damaged', copied: false }, `free ${free}: the recovery screen stays`);
    assert.equal(store.asideText(), RAW, `free ${free}: and the text can still be saved as a file`);
    assert.equal(store.startFresh(false), false); assert.equal(store.startFresh('yes'), false, 'only `true` is the explicit confirmation');
    assert.equal(ls.getItem(KEY), RAW);
    // the grown-up confirmed in words: now the fresh start is written (the text is gone, as they were told)
    assert.equal(store.startFresh(true), true, `free ${free}: after the explicit confirmation it starts fresh`);
    assert.equal(store.problem(), null);
    assert.equal(JSON.parse(ls.getItem(KEY)).schema, 1);
    assert.equal(ls.getItem(`${KEY}-unreadable`), null);
    assert.equal(store.loadNotice(), null, 'no notice claims a copy is kept');
  }
  // Negative: with room to move the text aside (11 characters or more) no confirmation is needed and the text is kept.
  for (const free of [11, 60]) {
    const { store, ls } = await freshStore(RAW, KEY.length + RAW.length + free);
    store.load();
    assert.equal(store.startFresh(), true, `free ${free}`);
    assert.equal(ls.getItem(`${KEY}-unreadable`), RAW, `free ${free}: moved aside, not destroyed`);
    assert.deepEqual(store.loadNotice(), { copied: true });
  }
  // Edge: a copy was kept at load: `true` changes nothing about that.
  const { store, ls } = await freshStore(RAW);
  store.load(); assert.equal(store.startFresh(true), true);
  assert.equal(ls.getItem(`${KEY}-unreadable`), RAW);
});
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
    assert.deepEqual([E.seenCount(db), db.sessions.length, db.profile.stars, db.profile.owned.length], [0, 0, 0, 11], 'an empty backup restores to a clean start (the 11 free items: 8 from the first three games, 3 from Basketball Shootout)');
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
function heavyUse(state, days, { each, tests = null } = {}) {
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
    // `tests(day)`: another schedule of full-assessment parts and timed rounds, as [[kind, answers], ...].
    for (const [kind, count] of tests ? tests(day) : []) { const a = E.shuffle(E.FACTS.map((f) => f.id), E.rng(day * 3 + count)).slice(0, count).map((id) => ({ id, answer: id === '7x8' && day % 28 === 0 ? 54 : E.getFact(id).answer, ms: 2500 })); state.assessments.push({ id: `a${now++}`, at: now, kind, label: kind === 'part' ? 'Full assessment, part 1' : 'Timed fluency round', part: kind === 'part' ? 0 : null, ...E.scoreAssessment(a), answered: count, skipped: 0, unanswered: 0, seconds: 180, elapsedMs: 180000, limitSeconds: kind === 'part' ? null : 180, perMinute: 15 }); }
    if (!tests && day % 7 === 0) for (const count of [24, 60]) { const a = E.shuffle(E.FACTS.map((f) => f.id), E.rng(day + count)).slice(0, count).map((id) => ({ id, answer: id === '7x8' && day % 14 === 0 ? 54 : E.getFact(id).answer, ms: 2500 })); state.assessments.push({ id: `a${now++}`, at: now, kind: 'part', label: 'x', part: 0, ...E.scoreAssessment(a), answered: count, skipped: 0, unanswered: 0, seconds: 60, elapsedMs: 60000, limitSeconds: null, perMinute: 24 }); }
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
  end = heavyUse(capped, 730, { each: (day) => { store.compact(capped); if ([14, 30, 90, 180, 365, 545, 730].includes(day)) sizes[day] = JSON.stringify(capped).length; } });
  const freeSize = JSON.stringify(free).length, cappedSize = JSON.stringify(capped).length;
  console.log(`R-32 size simulation (KB by day, trimmed): ${Object.entries(sizes).map(([d, n]) => `day ${d} ${Math.round(n / 1024)}`).join(', ')}; never trimmed at day 730: ${Math.round(freeSize / 1024)} KB`);
  assert.ok(freeSize > 3000000, 'untrimmed, the object passes 3 MB (the audit finding)');
  // (V2-01: full-assessment parts and timed rounds are now kept apart from the daily checks, up to CAPS.testItems
  // answers; this heavy schedule, two tests a week, fills that room, so the bound is 1 MB where it was 800 KB.)
  assert.ok(cappedSize < 1000000, `trimmed, it stays under 1 MB (it is ${cappedSize})`);
  // (V2-01: the room for tests fills during the second year of this schedule; after that nothing grows.)
  assert.ok(sizes[730] < sizes[365] * 1.1 && sizes[730] < sizes[545] * 1.02, 'and it has stopped growing: the second year adds little, its second half nothing to speak of');
  // the caps hold
  assert.ok(capped.sessions.length <= store.CAPS.sessions && Object.keys(capped.days).length <= store.CAPS.days + 60);
  assert.ok(Object.values(capped.facts).every((r) => r.indDays.length <= store.CAPS.factDays && r.runDays.length <= store.CAPS.factDays && r.history.length <= E.CONFIG.historyCap));
  // (V2-01: parts and timed rounds have their own cap now, so the bound is the two caps together, with a little room
  // for rows that hold the newest result of some fact.)
  assert.ok(capped.assessments.length <= store.CAPS.parts + store.CAPS.timed + store.CAPS.assessments + 20, `assessments are bounded (${capped.assessments.length})`);
  assert.ok(capped.assessments.filter((a) => a.kind === 'check').length <= store.CAPS.assessments + 20);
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

test('V2-01: daily checks are capped on their own: every full-assessment part and timed round of two years is kept, under 1 MB', { timeout: 240000 }, async () => {
  const { store } = await freshStore();
  // Realistic steady use for two years: a challenge and its check every day, three free rounds, a full-assessment part
  // every second week and a timed round (36 answers in its 3 minutes) every week. That is 52 parts and 104 timed rounds.
  const tests = (day) => [...(day % 7 === 0 ? [['fluency', 36]] : []), ...(day % 14 === 0 ? [['part', 24]] : [])];
  const free = store.blank(), capped = store.blank(), sizes = {};
  heavyUse(free, 730, { tests });
  const end = heavyUse(capped, 730, { tests, each: (day) => { store.compact(capped); if ([365, 730].includes(day)) sizes[day] = JSON.stringify(capped).length; } });
  const kinds = (st) => { const n = { check: 0, part: 0, fluency: 0 }; for (const a of st.assessments) n[a.kind]++; return n; };
  console.log(`V2-01 two years of realistic use: kept ${JSON.stringify(kinds(capped))} of ${JSON.stringify(kinds(free))}; saved size ${Math.round(sizes[365] / 1024)} KB at one year, ${Math.round(sizes[730] / 1024)} KB at two`);
  assert.deepEqual([kinds(free).part, kinds(free).fluency, kinds(free).check], [52, 104, 730]);
  assert.deepEqual(capped.assessments.filter((a) => a.kind !== 'check'), free.assessments.filter((a) => a.kind !== 'check'), 'every part and every timed round is still there, unchanged and in order');
  assert.ok(kinds(capped).check >= store.CAPS.assessments && kinds(capped).check <= store.CAPS.assessments + 20, `daily checks are capped on their own (${kinds(capped).check})`);
  assert.ok(sizes[730] < 1000000, `under 1 MB at two years (${sizes[730]})`);
  // the dashboard's numbers are the same with and without trimming
  assert.deepEqual(E.summary(capped, end), E.summary(free, end));
  assert.deepEqual(E.latestAssessed(capped), E.latestAssessed(free), 'the newest assessment result of every fact');
  assert.deepEqual(E.planStatus(capped, end), E.planStatus(free, end));
  assert.deepEqual(E.needsReview(capped, end), E.needsReview(free, end));
  assert.equal(store.normalize(JSON.parse(JSON.stringify(capped))).bad, 0);
  // Edge: far beyond realistic use the tests have their own bound too (the oldest go first), so the size stays bounded.
  const many = store.blank();
  for (let i = 0; i < 400; i++) { const a = E.FACTS.slice(i % 100, (i % 100) + 24).map((f) => ({ id: f.id, answer: f.answer, ms: 2000 })); many.assessments.push({ id: `t${i}`, at: i, kind: i % 2 ? 'part' : 'fluency', label: 'x', part: null, ...E.scoreAssessment(a) }); }
  for (let i = 0; i < 100; i++) many.assessments.push({ id: `c${i}`, at: 1000 + i, kind: 'check', label: 'Daily check', part: null, ...E.scoreAssessment([{ id: '2x2', answer: 4, ms: 900 }]) });
  const before = E.latestAssessed(many);
  store.compact(many);
  const left = many.assessments.filter((a) => a.kind !== 'check');
  // (W1-01: parts and timed rounds each have their own cap now, so the bound is the two together.)
  const room = { part: Math.min(store.CAPS.parts, Math.floor(store.CAPS.partItems / 24)), fluency: Math.min(store.CAPS.timed, Math.floor(store.CAPS.timedItems / 24)) };
  assert.ok(left.length >= room.part + room.fluency && left.length <= room.part + room.fluency + 30, String(left.length));
  assert.deepEqual([left.filter((a) => a.kind === 'part').length >= room.part, left.filter((a) => a.kind === 'fluency').length >= room.fluency], [true, true]);
  assert.equal(left[left.length - 1].id, 't399');
  assert.equal(many.assessments.filter((a) => a.kind === 'check').length, store.CAPS.assessments, '100 daily checks: the newest 40 stay, and they pushed out no test');
  assert.deepEqual(E.latestAssessed(many), before);
});

test('W1-01: timed rounds and full-assessment parts are capped apart: a daily timed round crowds out no part, under 1 MB', { timeout: 480000 }, async () => {
  const { store } = await freshStore();
  const kinds = (st) => { const n = { check: 0, part: 0, fluency: 0 }; for (const a of st.assessments) n[a.kind]++; return n; };
  const run = (tests, days = 730) => { const free = store.blank(), capped = store.blank(); heavyUse(free, days, { tests }); const end = heavyUse(capped, days, { tests, each: () => store.compact(capped) }); return { free, capped, end, size: JSON.stringify(capped).length }; };
  // The verifier's cases: a timed round every day (40 answers, then 25) and a part every second week; under the shared
  // cap only 10 (then 14) of the first year's 27 parts were left.
  for (const [answers, every] of [[40, 1], [25, 1], [70, 7]]) {
    const tests = (day) => [...(day % every === 0 ? [['fluency', answers]] : []), ...(day % 14 === 0 ? [['part', 24]] : [])];
    const { free, capped, end, size } = run(tests);
    const parts = (st) => st.assessments.filter((a) => a.kind === 'part'), timed = (st) => st.assessments.filter((a) => a.kind === 'fluency');
    console.log(`W1-01 two years, a ${answers}-answer timed round every ${every} day(s) + a part every 14: kept ${JSON.stringify(kinds(capped))} of ${JSON.stringify(kinds(free))}; saved size ${Math.round(size / 1024)} KB`);
    assert.deepEqual(parts(capped), parts(free), `${answers}/${every}: every full-assessment part of two years is still there, in order`);
    assert.equal(parts(free).length, 52);
    // timed rounds: the newest are the ones kept, up to their own cap (rows and answers); the oldest are let go
    const t = timed(capped), all = timed(free), recent = Math.min(store.CAPS.timed, Math.floor(store.CAPS.timedItems / answers), all.length);
    assert.deepEqual(t.slice(-recent), all.slice(-recent), `${answers}/${every}: the newest ${recent} timed rounds are kept`);
    assert.ok(t.length >= recent && t.length <= recent + 20, `${answers}/${every}: and hardly any more (${t.length}; a few extra rows hold the newest result of a fact)`);
    assert.ok(size < 1000000, `${answers}/${every}: under 1 MB (${size})`);
    assert.deepEqual(E.latestAssessed(capped), E.latestAssessed(free));
    assert.deepEqual(E.summary(capped, end), E.summary(free, end));
    assert.equal(store.normalize(JSON.parse(JSON.stringify(capped))).bad, 0);
  }
  // The heaviest use: a 40-answer timed round every day AND a part every third day (243 parts, ten times a realistic number): both kinds reach their
  // caps, neither takes room from the other, and the saved size is still under 1 MB.
  const heavy = run((day) => [['fluency', 40], ...(day % 3 === 0 ? [['part', 24]] : [])]);
  const k = kinds(heavy.capped);
  console.log(`W1-01 heaviest: kept ${JSON.stringify(k)} of ${JSON.stringify(kinds(heavy.free))}; saved size ${Math.round(heavy.size / 1024)} KB at two years`);
  const roomP = Math.min(store.CAPS.parts, Math.floor(store.CAPS.partItems / 24)), roomT = Math.min(store.CAPS.timed, Math.floor(store.CAPS.timedItems / 40));
  assert.ok(k.part >= roomP && k.part <= roomP + 20 && k.fluency >= roomT && k.fluency <= roomT + 20, JSON.stringify(k));
  assert.deepEqual(heavy.capped.assessments.filter((a) => a.kind === 'part').slice(-roomP), heavy.free.assessments.filter((a) => a.kind === 'part').slice(-roomP), 'the newest parts (nine whole assessments) are the ones kept');
  assert.ok(heavy.size < 1000000, `heaviest use: under 1 MB (${heavy.size})`);
  // Negative: with one shared cap again (as in round 2: 5200 answers for both kinds) the daily timed round does crowd parts out.
  const shared = store.blank();
  heavyUse(shared, 365, { tests: (day) => [['fluency', 40], ...(day % 14 === 0 ? [['part', 24]] : [])] });
  const old = { n: 0, items: 0 }, keptParts = [];
  for (let i = shared.assessments.length - 1; i >= 0; i--) { const a = shared.assessments[i]; if (a.kind === 'check') continue; if (old.n < 200 && old.items + a.items.length <= 5200) { old.n++; old.items += a.items.length; if (a.kind === 'part') keptParts.push(a); } }
  assert.ok(keptParts.length < 15, `negative: under one shared cap only ${keptParts.length} of 26 parts of a year would be left`);
  store.compact(shared);
  assert.equal(shared.assessments.filter((a) => a.kind === 'part').length, 26, 'with the caps apart all 26 are kept');
});

// X-05: what the dashboard says about kept parts is true for every plan a grown-up can choose (4, 6, 8 or 12 parts).
test('X-05 (W1-01): for 4-, 6-, 8- and 12-part plans the kept parts are the newest, within the two numbers the dashboard states', async () => {
  const { store } = await freshStore();
  const src = fs.readFileSync(new URL('../../games/math-arcade/dashboard.js', import.meta.url), 'utf8');
  assert.match(src, /about the latest \$\{store\.CAPS\.parts\} parts of the full assessment \(fewer when the parts are long: \$\{store\.CAPS\.partItems\} answers in all\)/, 'the sentence states the row cap and the answer cap');
  assert.doesNotMatch(src, /whole assessments/, 'and no longer a number of whole assessments (true only for 4- and 6-part plans)');
  const kept = {};
  for (const n of [4, 6, 8, 12]) {
    const q = 144 / n, plan = E.buildPlan(Date.UTC(2026, 0, 5), { parts: n });
    assert.deepEqual([plan.parts.length, ...new Set(plan.parts.map((p) => p.items.length))], [n, q], `a ${n}-part plan has parts of ${q}`);
    const st = store.blank(), all = [];
    // two years of a part every third day (243 parts: 20 to 60 whole runs through the plan), every answer right
    for (let i = 0; i < 243; i++) { const a = plan.parts[i % n].items.map((id) => ({ id, answer: E.getFact(id).answer, ms: 2000 })); const row = { id: `p${i}`, at: 1000 + i, kind: 'part', label: `Full assessment, part ${(i % n) + 1}`, part: i % n, ...E.scoreAssessment(a) }; st.assessments.push(row); all.push(JSON.parse(JSON.stringify(row))); }
    const before = E.latestAssessed(st);
    store.compact(st);
    const left = st.assessments.filter((a) => a.kind === 'part'), answers = left.reduce((t, a) => t + a.items.length, 0);
    const room = Math.min(store.CAPS.parts, Math.floor(store.CAPS.partItems / q));
    kept[n] = [left.length, answers];
    assert.equal(left.length, room, `${n} parts of ${q}: the newest ${room} parts are kept`);
    assert.deepEqual(left, all.slice(-room), `${n} parts of ${q}: an unbroken run of the newest, unchanged`);
    assert.ok(left.length <= store.CAPS.parts && answers <= store.CAPS.partItems, `${n} parts of ${q}: at most ${store.CAPS.parts} parts and ${store.CAPS.partItems} answers, as the dashboard says (${left.length}, ${answers})`);
    assert.deepEqual(E.latestAssessed(st), before, 'the newest result of every fact is unchanged');
  }
  // the edge the old sentence missed: with 8 or 12 parts the row cap bites first, so fewer than nine whole assessments stay
  assert.deepEqual(kept, { 4: [36, 1296], 6: [54, 1296], 8: [60, 1080], 12: [60, 720] });
  assert.ok(kept[8][1] / 144 < 9 && kept[12][1] / 144 < 9, 'negative: "the latest 9 whole assessments" would be false for 8- and 12-part plans');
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
  // 24 for the first three games, and 8 for Basketball Shootout (its 4 courts and 4 basketballs, slots still pending)
  assert.equal(SHOP.filter((it) => shopArtId(it)).length, 32);
  assert.equal(shopArtId({ slot: 'constructor', id: 'constructor-x' }), '');
});

// ---- Round 2 (independent verification): V1-02, V1-03, V2-04, V2-06 ---------------------------------------------
test('V1-02: a trophy whose date is not a number stays earned, and reading the result again changes nothing', async () => {
  const { store } = await freshStore();
  for (const bad of ['x', -1, true, '2026-12-01', 1e300, {}]) {
    const res = store.normalize(base({ profile: { trophies: { 'first-hit': bad, checkered: 1766000000000, 'streak-5': 0, 'not-a-trophy': 5 } } }));
    assert.ok(res.state.profile.trophies['first-hit'] >= 1, `${JSON.stringify(bad)}: still earned`);
    assert.equal(res.state.profile.trophies.checkered, 1766000000000, 'a real date is kept');
    assert.deepEqual(Object.keys(res.state.profile.trophies).sort(), ['checkered', 'first-hit'], 'a trophy not earned (0) and an unknown one are not added');
    const again = store.normalize(JSON.parse(JSON.stringify(res.state)));
    assert.deepEqual(again.state.profile.trophies, res.state.profile.trophies, 'idempotent: the trophy does not disappear on the next load');
    assert.equal(again.fixed, 0);
  }
});

test('V1-03: an assessment row\'s time and rate must agree with its own answers; a file cannot make the report show 1000000000 per minute', async () => {
  const { store } = await freshStore();
  const items = ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7'].map((id, i) => ({ id, answer: i < 5 ? E.getFact(id).answer : 1, ms: 2000 }));
  const row = (extra) => ({ id: `a${Math.random()}`, at: 5, kind: 'fluency', label: 'Timed fluency round', items, ...extra });
  const read = (extra) => { const r = store.normalize(base({ assessments: [row(extra)] })); return { a: r.state.assessments[0], fixed: r.fixed, bad: r.bad }; };
  // 5 right in 30 s is 10 a minute. The verifier's file: a made-up rate and time.
  let x = read({ elapsedMs: 30000, seconds: 30, perMinute: 1000000000 });
  assert.deepEqual([x.a.perMinute, x.a.seconds, x.a.correct, x.bad], [10, 30, 5, 0]); assert.ok(x.fixed > 0, 'and the file is marked as set right');
  x = read({ elapsedMs: 30000, seconds: 999999999, perMinute: 10 });
  assert.deepEqual([x.a.perMinute, x.a.seconds], [10, 30]);
  x = read({ seconds: 30, perMinute: 0.001 });   // an older row with no elapsedMs
  assert.deepEqual([x.a.perMinute, x.a.seconds], [10, 30]);
  x = read({ elapsedMs: 2000, seconds: 2, perMinute: 150 });
  assert.equal(x.a.perMinute, null, 'under 5 seconds there is no rate (as the page itself does)');
  x = read({ elapsedMs: 9e15, seconds: 9e15, perMinute: null });
  assert.ok(x.a.seconds <= 86400 && x.a.elapsedMs <= 864e5, 'an absurd time is bounded');
  // Negative: what the page itself writes is kept exactly as it is (rounded and unrounded time, no rate, no time).
  for (const good of [{ elapsedMs: 30000, seconds: 30, perMinute: 10 }, { elapsedMs: 31234, seconds: 31, perMinute: 9.6 }, { elapsedMs: 17499, seconds: 17, perMinute: 17.1 }, { seconds: 30, perMinute: 10 }, { seconds: 29, perMinute: 10.2 }, { elapsedMs: 3000, seconds: 3, perMinute: null }, { elapsedMs: 180000, seconds: 180, perMinute: 1.7, limitSeconds: 180 }]) {
    x = read(good);
    assert.deepEqual([x.a.perMinute, x.a.seconds, x.fixed], [good.perMinute, good.seconds, 0], JSON.stringify(good));
  }
  // and every rate the page can compute passes its own check (finishRun uses unrounded time; the row stores it rounded)
  for (let i = 0; i < 3000; i++) {
    const elapsed = 5000 + ((i * 7919.37) % 600000), correct = i % 145, perMinute = Math.round((correct / (elapsed / 60000)) * 10) / 10;
    const r = store.normalize(base({ assessments: [{ id: 'a1', at: 1, kind: 'fluency', label: 'x', items: E.FACTS.slice(0, correct).map((f) => ({ id: f.id, answer: f.answer, ms: 1 })), elapsedMs: Math.round(elapsed), seconds: Math.round(elapsed / 1000), perMinute }] }));
    assert.equal(r.fixed, 0, `elapsed ${elapsed}, ${correct} right, ${perMinute} a minute`);
    assert.equal(r.state.assessments[0].perMinute, perMinute);
  }
});

test('V2-04: a second unreadable save never replaces the first copy set aside; both are kept and handed over together', async () => {
  const A = '{"schema":1,"facts":{"7x8":"first damaged save"', B = 'second damaged save, not JSON at all';
  const AS = `${KEY}-unreadable`, RULE = '\n\n----- a later copy of saved data that could not be read -----\n\n';
  let { store, ls } = await freshStore(A);
  store.load();
  assert.equal(ls.getItem(AS), A);
  assert.equal(store.startFresh(), true);
  assert.ok(JSON.parse(ls.getItem(KEY)).schema === 1, 'started fresh');
  const again = async (raw) => { ls.map.set(KEY, raw); globalThis.localStorage = ls; store = await import(`../../games/math-arcade/store.js?copy=${++n}`); store.load(); };
  // later the saved data is unreadable again
  await again(B);
  assert.ok(ls.getItem(AS).startsWith(A), 'the first (older) copy is still there, at the front');
  assert.equal(ls.getItem(AS), A + RULE + B, 'and the later one is kept after it');
  assert.deepEqual(store.problem(), { kind: 'damaged', copied: true });
  assert.equal(store.asideText(), B, 'on the recovery screen the file is the data that could not be read now');
  store.startFresh();
  assert.equal(store.asideText(), A + RULE + B, 'afterwards the grown-up page hands over both copies in one file');
  // the same text again is not stored twice, and a third different one replaces only the later copy
  await again(B); assert.equal(ls.getItem(AS), A + RULE + B);
  store.startFresh();
  await again(A); assert.equal(ls.getItem(AS), A + RULE + B, 'the first text again: nothing changes');
  store.startFresh();
  await again('third'); assert.equal(ls.getItem(AS), A + RULE + 'third');
  // size limit: the copies together stay under 3,000,000 characters; the older one wins
  store.startFresh();
  await again('x'.repeat(3000000));
  assert.equal(ls.getItem(AS), A + RULE + 'third');
  assert.deepEqual(store.problem(), { kind: 'damaged', copied: false }, 'too big to keep beside the first: the screen says no copy was kept');
  // "Remove the old copy" removes it all
  store.clearAside();
  assert.equal(ls.getItem(AS), null);
  assert.deepEqual([...ls.map.keys()].filter((k) => !k.startsWith(KEY)), [], 'nothing is stored under any other name');
});

test('V2-04 note: after a restore from the recovery screen the grown-up page says at once that a copy of the old data is kept', async () => {
  const { store, ls } = await freshStore('not json');
  store.load();
  assert.equal(store.loadNotice(), null, 'on the recovery screen itself the notice is the screen');
  store.restore(store.readBackup(JSON.stringify(base())).state);
  assert.equal(store.problem(), null);
  assert.deepEqual(store.loadNotice(), { copied: true }, 'right after the restore, with no reload');
  assert.equal(ls.getItem(`${KEY}-unreadable`), 'not json');
  // negative: an ordinary restore (nothing was unreadable) sets no notice
  const plain = await freshStore(base());
  plain.store.load(); plain.store.restore(plain.store.readBackup(JSON.stringify(base())).state);
  assert.equal(plain.store.loadNotice(), null);
});

test('V2-06: "Start fresh" takes effect on a full device, and the unreadable data is still kept', async () => {
  const RAW = 'damaged '.repeat(2000);   // 16,000 characters that cannot be read
  // (a) Full with room for nothing more: the copy at load fails. Start fresh moves the old text aside instead.
  let { store, ls } = await freshStore(RAW, KEY.length + RAW.length + 60);   // room for a key name, not for a second copy
  store.load();
  assert.deepEqual(store.problem(), { kind: 'damaged', copied: false });
  assert.equal(store.startFresh(), true);
  assert.equal(ls.getItem(`${KEY}-unreadable`), RAW, 'the old text is kept (moved aside), not destroyed');
  assert.notEqual(ls.getItem(KEY), RAW, 'and it is no longer the saved progress: the recovery screen does not come back');
  assert.deepEqual(store.loadNotice(), { copied: true });
  // (b) The copy fitted at load, then the store filled up (the verifier's case: the tab marker could not be written).
  ({ store, ls } = await freshStore(RAW));
  store.load();
  ls.map.delete(`${KEY}-tab`);
  ls.limit = [...ls.map].reduce((sum, [k, v]) => sum + k.length + v.length, 0);   // exactly full now
  assert.equal(store.startFresh(), true);
  const now = ls.getItem(KEY);
  assert.ok(now !== RAW && JSON.parse(now).schema === 1, 'the fresh start is written although the store was full (it is smaller than what it replaces)');
  assert.equal(ls.getItem(`${KEY}-unreadable`), RAW);
  assert.equal(store.saveState(), 'ok');
  assert.equal(typeof ls.getItem(`${KEY}-tab`), 'string', 'and this tab holds the marker again');
  assert.equal(store.save(), true);
  // negative: with room, nothing is different from before (the copy is a copy, the fresh start is saved)
  ({ store, ls } = await freshStore(RAW));
  store.load(); store.startFresh();
  assert.deepEqual([ls.getItem(`${KEY}-unreadable`), JSON.parse(ls.getItem(KEY)).schema], [RAW, 1]);
  // R-02 still holds: another tab's marker stops a save, full or not
  ls.setItem(`${KEY}-tab`, 'someone-else');
  assert.equal(store.save(), false);
});
