// Math Arcade division (D64): the 144 division facts, their coaching, the division book kept apart from multiplication,
// table choice, and saved data that older and newer versions both read safely.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as E from '../../games/math-arcade/engine.js';
import { divStrategiesFor, coachStrategies, divEquationsIn, strategiesFor } from '../../games/math-arcade/strategies.js';
import { visualSvg } from '../../games/math-arcade/visuals.js';
import { simulate } from '../lib/arcade-sim.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DAY = 86400000;
const T0 = new Date(2026, 11, 28, 10, 0, 0).getTime();
const KEY = 'studyscoop-math-arcade-v1';
const numbers = (text) => (text.match(/\d+/g) || []).map(Number);
const right = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer, now, ms: 2500, ...o });
const wrong = (s, id, now, o = {}) => E.submit(s, id, { answer: E.getFact(id).answer + 1, now, ms: 2500, ...o });

function fakeStorage() {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); }, key: (i) => [...map.keys()][i] ?? null, get length() { return map.size; } };
}
let copies = 0;
async function freshStore(saved, dir = '../../games/math-arcade/store.js') {
  const ls = fakeStorage();
  if (saved !== undefined) ls.map.set(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved));
  globalThis.localStorage = ls;
  const store = await import(`${dir}?div=${++copies}`);
  return { store, ls };
}

test('division: exactly 144 facts, each a whole-number fact made from the multiplication table', () => {
  assert.equal(E.DIV_FACTS.length, 144);
  const ids = new Set(E.DIV_FACTS.map((f) => f.id));
  assert.equal(ids.size, 144, 'ids are unique');
  for (const f of E.FACTS) assert.ok(!ids.has(f.id), `${f.id} is not a division id`);
  for (const f of E.DIV_FACTS) {
    assert.equal(f.op, 'div');
    assert.match(f.id, /^\d+\/\d+$/);
    assert.equal(f.id, `${f.a}/${f.b}`);
    assert.ok(f.b >= 1 && f.b <= 12 && f.answer >= 1 && f.answer <= 12, `${f.id}: divisor and quotient 1 to 12 (no zero)`);
    assert.ok(Number.isInteger(f.answer) && f.answer * f.b === f.a, `${f.id}: no remainder, no decimal`);
    // checked by repeated subtraction, not by the division the engine uses
    let left = f.a, times = 0; while (left > 0) { left -= f.b; times++; }
    assert.equal(left, 0); assert.equal(times, f.answer);
    assert.equal(E.getFact(f.id), f);
    assert.ok(E.getFact(`${f.b}x${f.answer}`), 'it comes from a multiplication fact');
    const partner = E.getFact(E.turnaround(f.id));
    assert.equal(partner.a, f.a, 'the turnaround partner is the other division of the same fact family');
    assert.deepEqual([partner.b, partner.answer], [f.answer, f.b]);
  }
  // every multiplication fact gives exactly one division fact with its first factor as the divisor
  for (const m of E.FACTS) assert.equal(E.DIV_FACTS.filter((f) => f.a === m.answer && f.b === m.a && f.answer === m.b).length, 1);
  assert.equal(E.factText(E.getFact('56/7')), '56 ÷ 7');
  assert.equal(E.factWords(E.getFact('56/7')), '56 divided by 7');
  assert.equal(E.factFull(E.getFact('56/7')), '56 ÷ 7 = 8');
  assert.equal(E.factText(E.getFact('7x8')), '7 × 8');
  assert.equal(E.getFact('0/7'), null); assert.equal(E.getFact('7/0'), null); assert.equal(E.getFact('57/7'), null); assert.equal(E.getFact('156/13'), null);
  // grid: a row is one divisor
  assert.equal(E.gridId('div', 7, 8), '56/7'); assert.equal(E.gridId('mul', 7, 8), '7x8');
  const gridIds = new Set(); for (let r = 1; r <= 12; r++) for (let c = 1; c <= 12; c++) gridIds.add(E.gridId('div', r, c));
  assert.deepEqual([...gridIds].sort(), [...ids].sort(), 'the 12 x 12 grid shows every division fact once');
});

/** Pre-reveal leak check (as for multiplication): the quotient never appears, except where it is in the question itself. */
function leaks(text, f) {
  const q = f.answer;
  if (q !== f.a && q !== f.b) return numbers(text).includes(q);
  // an equation with a "?" leaves the answer to the learner: its "= n" is the dividend, not the answer
  text = text.replace(/[^.:]*\?[^.]*/g, '');
  return new RegExp(`(=|\\bis|\\bequals|\\bmakes|\\bgives|\\bhas)\\s*${q}\\b(?! (group|groups|times|rows|tens|divided)\\b)`).test(text);
}

test('division coaching: every strategy is true, never gives the quotient before the reveal, and reveals it after, for all 144 facts', () => {
  let lines = 0, eqs = 0;
  for (const f of E.DIV_FACTS) {
    const list = divStrategiesFor(f.a, f.b);
    assert.deepEqual(coachStrategies(f), list);
    assert.ok(list.length >= 3);
    const types = list.map((s) => s.type);
    for (const t of ['family', 'missing', 'share']) assert.ok(types.includes(t), `${f.id} teaches with ${t}`);
    for (const s of list) {
      for (const [where, text] of [['title', s.title], ['say', s.say], ...s.steps.map((st, i) => [`step ${i + 1}`, st.text])]) {
        assert.equal(leaks(text, f), false, `${f.id} ${s.type} ${where} gives the answer away: "${text}"`);
        lines++;
      }
      const last = s.steps[s.steps.length - 1].text;
      assert.ok(/\?/.test(last) || !/=/.test(last), `${f.id} ${s.type}: the last step is the learner's ("${last}")`);
      assert.ok(numbers(s.final).includes(f.answer) && numbers(s.solved).includes(f.answer), `${f.id} ${s.type}: the reveal shows the answer`);
      assert.ok(s.final.startsWith(`So ${f.a} ÷ ${f.b} = ${f.answer}.`), `${f.id} ${s.type}: final line`);
      // Every equation is true; a "?" stands for the quotient wherever it is.
      for (const e of divEquationsIn(s)) {
        const val = (x) => (x === '?' ? f.answer : Number(x));
        const l = val(e.left), r = val(e.right), res = val(e.result);
        assert.equal(e.op === '×' ? l * r : l / r, res, `${f.id} ${s.type}: "${e.text}"`);
        eqs++;
      }
      // the picture: its words never give the quotient early, and it matches the fact
      const pic = visualSvg(s.visual, false), label = /aria-label="([^"]*)"/.exec(pic)[1];
      if (f.answer !== f.a && f.answer !== f.b) assert.ok(!numbers(label).includes(f.answer), `${f.id} ${s.type} picture label: ${label}`);
      if (s.visual.kind === 'share') { assert.equal((pic.match(/class="dot"/g) || []).length, f.a, `${f.id}: ${f.a} dots`); assert.equal((pic.match(/class="group"/g) || []).length, s.visual.groups); }
      if (s.visual.kind === 'hops') assert.equal((pic.match(/class="hop"/g) || []).length, f.answer, `${f.id}: one hop for each ${f.b}`);
      if (s.visual.kind === 'family') { assert.ok(pic.includes('>?<'), `${f.id}: the triangle hides the missing number`); assert.ok(visualSvg(s.visual, true).includes(`>${f.answer}<`)); }
    }
    // the fact family, in full, is revealed by the family strategy
    const fam = list.find((s) => s.type === 'family');
    for (const line of [`${f.b} × ${f.answer} = ${f.a}`, `${f.a} ÷ ${f.b} = ${f.answer}`]) assert.ok(fam.final.includes(line), `${f.id}: ${line}`);
  }
  assert.ok(lines > 2000 && eqs > 1500, `${lines} lines and ${eqs} equations checked`);
  // multiplication coaching is untouched
  assert.deepEqual(coachStrategies(E.getFact('7x8')), strategiesFor(7, 8));
  const s = divStrategiesFor(56, 7);
  assert.deepEqual(s.map((x) => x.type), ['family', 'missing', 'share']);
  assert.deepEqual(s[0].steps.map((x) => x.text), ['7 × ? = 56', '? × 7 = 56', '56 ÷ ? = 7', '56 ÷ 7 = ?']);
  assert.equal(s[0].final, 'So 56 ÷ 7 = 8. The fact family: 7 × 8 = 56, 8 × 7 = 56, 56 ÷ 7 = 8, 56 ÷ 8 = 7.');
  assert.equal(s[1].steps[0].text, '56 ÷ 7 asks: 7 × ? = 56');
  assert.match(visualSvg(s[2].visual), /aria-label="56 dots in 7 equal groups"/);
});

test('division has its own book: separate records, same mastery rule and intervals, and multiplication never changes', () => {
  const mul = E.blankState(), div = E.blankState('div');
  assert.equal(E.opOf(mul), 'mul'); assert.equal(E.opOf(div), 'div');
  assert.throws(() => right(mul, '56/7', T0), /unknown fact/); assert.throws(() => right(div, '7x8', T0), /unknown fact/);
  assert.throws(() => E.record(mul, '56/7')); assert.throws(() => E.record(div, '7x8'));
  // The mastery rule on division: 3 independent in a row, 2 days, 1 mixed; intervals as multiplication.
  const id = '56/7', m = E.blankState();
  for (const [s, fid] of [[div, id], [m, '7x8']]) {
    right(s, fid, T0, { ms: 9000 });
    right(s, fid, T0 + 60000, { mixed: true });
    assert.equal(s.facts[fid].mastered, false, 'one day is not enough');
    const r = right(s, fid, T0 + DAY);
    assert.equal(r.newlyMastered, true);
  }
  const strip = (r) => { const { id: _, history, recallLast, recallTotal, ...rest } = r; return { ...rest, kinds: history.map((x) => x[1]) }; };   // (recall time depends on how many digits were typed)
  assert.deepEqual(strip(div.facts[id]), strip(m.facts['7x8']), 'the same answers give the same record in either book');
  wrong(div, id, T0 + 2 * DAY);
  assert.deepEqual([div.facts[id].mastered, div.facts[id].lapses, div.facts[id].level], [false, 1, 0]);
  // a helped answer is assisted, never independent
  const h = E.submit(div, '24/6', { answer: 4, helped: true, first: false, now: T0, ms: 3000 });
  assert.equal(h.kind, 'assisted'); assert.equal(div.facts['24/6'].independentCorrect, 0); assert.equal(div.facts['24/6'].assisted, 1);
  assert.deepEqual(Object.keys(mul.facts), [], 'nothing was written to the multiplication book');
  assert.ok(Object.keys(div.facts).every((k) => k.includes('/')));
  // sessions, the plan, free play, summary and the assessment plan stay inside the division book
  const d2 = E.blankState('div');
  const sess = E.buildSession(d2, T0, { seed: 7 });
  assert.equal(sess.queue.length, 54); assert.ok(sess.queue.every((q) => E.getFact(q.id).op === 'div') && sess.check.every((x) => x.includes('/')));
  assert.equal(E.buildSession(d2, T0, { seed: 7, size: 'short' }).queue.length, 28);
  assert.equal(E.groups(d2, T0).fresh.length, 144);
  assert.deepEqual(E.introOrder(E.CONFIG, 'div').slice(0, 4), ['1/1', '2/1', '2/2', '4/2'], 'easier tables first, as for multiplication');
  assert.equal(E.summary(d2, T0).total, 144); assert.equal(E.planStatus(d2, T0).finished, false);
  const plan = E.buildPlan(T0, { op: 'div', seed: 3 });
  assert.deepEqual(plan.parts.flatMap((p) => p.items).sort(), E.DIV_FACTS.map((f) => f.id).sort());
  for (let i = 0; i < 30; i++) assert.equal(E.getFact(E.pickNext(d2, T0, { rand: E.rng(i + 1) }).id).op, 'div');
  // multiplication: unchanged by the op argument defaults
  assert.deepEqual(E.introOrder(), E.introOrder(E.CONFIG, 'mul'));
  assert.deepEqual(E.buildPlan(T0, { seed: 3 }), E.buildPlan(T0, { seed: 3, op: 'mul' }));
});

test('a simulated division learner reaches mastery under the same plan as multiplication', () => {
  // the daily challenge loop on the division book, answered correctly every time, by day 8 everything is started
  const s = E.blankState('div');
  for (let d = 0; d < 14; d++) {
    const now = T0 + d * DAY, sess = E.buildSession(s, now, { seed: d + 1 });
    for (const q of sess.queue) right(s, q.id, now, { mixed: q.mixed });
    for (const id of sess.check) right(s, id, now + 1000, { mixed: true });
  }
  assert.equal(E.seenCount(s), 144);
  assert.equal(E.masteredCount(s), 144);
  // the multiplication simulator is untouched by division
  assert.equal(simulate({ days: 14, accuracy: 1, seed: 1 }).state.op, undefined);
});

test('table choice: one table, or all tables mixed, for each operation', () => {
  const s = E.blankState('div');
  const seven = new Set(E.DIV_FACTS.filter((f) => E.inTable(f, 7)).map((f) => f.id));
  assert.equal(seven.size, 12); assert.ok([...seven].every((id) => E.getFact(id).b === 7));
  for (let i = 0; i < 40; i++) {
    const id = E.pickNext(s, T0 + i, { pool: seven, rand: E.rng(i + 3), recent: [] }).id;
    assert.ok(seven.has(id), id); right(s, id, T0 + i);
  }
  const mul7 = E.FACTS.filter((f) => E.inTable(f, 7));
  assert.equal(mul7.length, 23, 'the 7s table: every fact with a 7 in it');
  const m = E.blankState(), pool = new Set(mul7.map((f) => f.id));
  for (let i = 0; i < 40; i++) assert.ok(pool.has(E.pickNext(m, T0, { pool, rand: E.rng(i + 9) }).id));
  // with no pool, pickNext draws exactly as before (the same random numbers, the same facts)
  const a = E.blankState(), b = E.blankState();
  for (let i = 0; i < 50; i++) assert.equal(E.pickNext(a, T0, { rand: E.rng(i + 1) }).id, E.pickNext(b, T0, { rand: E.rng(i + 1), pool: null }).id);
});

test('saved data: division is an optional book; old saves load unchanged; multiplication keeps every value', async () => {
  const sim = simulate({ days: 5, accuracy: 0.85, seed: 4 });
  const { store: s0 } = await freshStore();
  const old = { ...s0.blank(), ...sim.state, profile: { ...s0.blank().profile, stars: 321 } };
  const oldText = JSON.stringify(old);
  // 1. an older save (no division) loads with the multiplication data exactly as saved, and no division book
  const { store } = await freshStore(oldText);
  const db = store.load();
  assert.equal(store.loadNotice(), null);
  assert.equal(db.div, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(db)), store.normalize(JSON.parse(oldText)).state);
  for (const k of ['facts', 'days', 'sessions', 'assessments', 'goal']) assert.deepEqual(db[k], store.normalize(old).state[k], k);
  assert.equal(store.opNow(), 'mul'); assert.equal(store.book(), db, 'the multiplication book is the saved object itself');
  // 2. division play creates its book; profile and settings are shared, not copied
  db.settings.op = 'div';
  const dv = store.book();
  assert.equal(dv, db.div); assert.equal(dv.op, 'div'); assert.equal(dv.profile, db.profile); assert.equal(dv.settings, db.settings);
  right(dv, '56/7', T0); wrong(dv, '24/6', T0 + 1000, { coached: true }); dv.profile.stars += 5;
  E.dayLog(dv, T0).activeMs += 1000;
  assert.equal(store.save(), true);
  const savedText = localStorage.getItem(KEY), saved = JSON.parse(savedText);
  assert.ok(!('profile' in saved.div) && !('settings' in saved.div), 'the shared parts are saved once, at the top');
  assert.deepEqual(Object.keys(saved.div.facts).sort(), ['24/6', '56/7']);
  for (const k of ['facts', 'days', 'sessions', 'assessments', 'goal']) assert.deepEqual(saved[k], JSON.parse(JSON.stringify(store.normalize(old).state[k])), `multiplication ${k} unchanged by division play`);
  assert.equal(saved.profile.stars, 326, 'one wallet');
  // 3. read back: both books, nothing left out
  const { store: again } = await freshStore(savedText);
  const db2 = again.load();
  assert.equal(again.loadNotice(), null);
  assert.equal(again.opNow(), 'div');
  assert.deepEqual(JSON.parse(JSON.stringify(db2)), saved);
  assert.equal(db2.div.facts['56/7'].independentCorrect, 1); assert.equal(db2.div.facts['24/6'].incorrect, 1);
  // 4. a backup with division data restores; a division book holding a multiplication fact is damaged
  assert.equal(again.readBackup(savedText).state.div.facts['56/7'].attempts, 1);
  const bad = JSON.parse(savedText); bad.div.facts['7x8'] = bad.facts['7x8'] || E.blankRecord('7x8');
  assert.throws(() => again.readBackup(JSON.stringify(bad)), /damaged/);
  const bad2 = JSON.parse(savedText); bad2.facts['56/7'] = bad2.div.facts['56/7'];
  assert.throws(() => again.readBackup(JSON.stringify(bad2)), /damaged/);
  const bad3 = JSON.parse(savedText); bad3.div = 'x';
  assert.throws(() => again.readBackup(JSON.stringify(bad3)), /damaged/);
  const odd = JSON.parse(savedText); odd.settings.op = 'pow';
  assert.equal(again.normalize(odd).state.settings.op, 'mul');
});

test('rollback: the production store (main) reads a save with division data without trouble, multiplication intact', async (t) => {
  // production is the newest main this copy knows (origin/main, else main) that holds the arcade
  const show = (ref, f) => execFileSync('git', ['show', `${ref}:games/math-arcade/${f}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let src, ref;
  for (const r of ['origin/main', 'main']) { try { src = show(r, 'store.js'); ref = r; break; } catch { /* not here */ } }
  if (!src) { t.skip('no production copy of the arcade in this checkout'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-main-'));
  for (const f of ['store.js', 'engine.js', 'rewards.js']) fs.writeFileSync(path.join(dir, f), show(ref, f));
  assert.ok(src.length > 1000);
  const sim = simulate({ days: 4, accuracy: 0.8, seed: 9 });
  const { store: cur } = await freshStore();
  const state = { ...cur.blank(), ...sim.state, settings: { ...cur.blank().settings, op: 'div' }, div: { ...E.blankState('div') } };
  right(state.div, '56/7', T0); right(state.div, '81/9', T0);
  const text = JSON.stringify(cur.normalize(state).state);
  const { store: prod } = await freshStore(text, pathToFileURL(path.join(dir, 'store.js')).href);
  const db = prod.load();
  assert.equal(prod.problem(), null, 'not refused'); assert.equal(prod.loadNotice(), null, 'nothing reported as left out');
  const mine = cur.normalize(JSON.parse(text)).state;
  for (const k of ['facts', 'days', 'sessions', 'assessments', 'goal', 'current']) assert.deepEqual(db[k], mine[k], `multiplication ${k} intact in production`);
  // (the shop items production does not know, such as a newer game's, are its own business: stars and trophies are kept)
  for (const k of ['stars', 'starsEarned', 'trophies', 'nickname']) assert.deepEqual(db.profile[k], mine.profile[k], `profile ${k}`);
  assert.equal(db.div, undefined, 'production leaves the division book out (it does not know it)');
  fs.rmSync(dir, { recursive: true, force: true });
});
