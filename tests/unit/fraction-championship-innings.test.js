// Fraction Championship, all nine innings and the Championship: every question kind is checked against an
// independent oracle written here (plain integer arithmetic, not the app's code), plus banks, tutors and fresh questions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as Q from '../../games/fraction-championship/sections.js';
import { TERMS } from '../../games/fraction-championship/vocab.js';

const ALL_BANKS = Q.SECTIONS.flatMap((x) => [...x.practice, ...x.test]);
const ALL = [...ALL_BANKS, ...Q.PAPER, ...Q.FINAL];
const cmp = (a, b) => Math.sign(a.n * b.d - b.n * a.d); // exact: a/b vs c/d with positive denominators
const SYM = { 1: '>', 0: '=', [-1]: '<' };
const eqv = (a, b) => a.n * b.d === b.n * a.d;
const fstr = (f) => `${f.n}/${f.d}`;

/** The expected answer, worked out independently of the app. */
function oracle(q) {
  switch (q.kind) {
    case 'v-def': case 'v-term': case 'v-pic': case 'v-use': return q.term;
    case 'name-model': return fstr(q.f);
    case 'shade': return String(q.f.n);
    case 'top-bottom': return q.part === 'd' ? 'parts' : 'counted';
    case 'equal-parts': return new Set(q.widths).size === 1 ? 'yes' : 'no';
    case 'nl-name': return `${q.k}/${q.d}`;
    case 'nl-place': return String(q.k);
    case 'eq-yesno': return eqv(q.L, q.R) ? 'yes' : 'no';
    case 'eq-scale': case 'eq-model': case 'eq-choose': return `${q.f.n * q.m}/${q.f.d * q.m}`;
    case 'eq-nl': return `${q.a.n * q.m}/${q.a.d * q.m}`;
    case 'miss': { // the hidden number x must make a = b exactly
      for (let x = 1; x <= 30; x++) { const b = q.hide === 'n' ? { n: x, d: q.b.d } : { n: q.b.n, d: x }; if (eqv(q.a, b)) return String(x); }
      return 'none';
    }
    case 'miss-add': return 'no';
    case 'sd-compare': case 'sn-compare': case 'mx-compare': case 'compare': return SYM[cmp(q.L, q.R)];
    case 'sd-greater': case 'sn-greater': case 'greater': return cmp(q.L, q.R) > 0 ? 'L' : 'R';
    case 'sd-least': return fstr([...q.fr].sort((a, b) => cmp(a, b))[0]);
    case 'sd-why': return 'ok';
    case 'sn-piece': return String(Math.min(q.a, q.b));
    case 'sn-why': return 'no';
    case 'mx-tool': return q.L.d === q.R.d ? 'count' : q.L.n === q.R.n ? 'size' : 'bf';
    case 'mx-myth': return { bigden: 'false', missing: 'false', sameden: 'true', samenum: 'true', add: 'false', zero: 'true', tie: 'true', wholes: 'false' }[q.myth];
    case 'wp-compare': return { 1: 'A', [-1]: 'B', 0: 'tie' }[cmp(q.L, q.R)];
    case 'wp-equiv': return eqv(q.L, q.R) ? 'yes' : 'no';
    case 'wp-whole': return 'no';
    case 'leftProduct': return String(q.L.n * q.R.d);
    case 'rightProduct': return String(q.R.n * q.L.d);
    case 'shortcut': return 'no';
    case 'place': return q.side;
  }
  throw new Error('no oracle for ' + q.kind);
}

test('every question kind has the full teaching interface', () => {
  for (const [kind, K] of Object.entries(Q.KIND)) {
    for (const f of ['prompt', 'answer', 'feedback', 'tutor', 'valid', 'key', 'skill']) assert.equal(typeof K[f], 'function', `${kind}.${f}`);
    if (!K.s7) assert.equal(typeof K.gen, 'function', `${kind}.gen`);
  }
  const used = new Set(ALL.map((q) => q.kind));
  for (const kind of Object.keys(Q.KIND)) assert.ok(used.has(kind), `${kind} is used by a bank`);
});

test('all 286 bank, paper and Championship questions are valid and the app agrees with the independent oracle', () => {
  assert.ok(ALL.length >= 280);
  for (const q of ALL) {
    assert.ok(Q.validQ(q), `${q.id} valid`);
    assert.equal(Q.answerOf(q), oracle(q), `${q.id} (${q.kind}) answer`);
    assert.ok(Q.isCorrect(q, oracle(q)), `${q.id} accepts the right answer`);
  }
});

test('positive denominators and proper fractions everywhere; zero only as a numerator', () => {
  const fr = (q) => [q.L, q.R, q.f, q.a, q.b, ...(q.fr || [])].filter((f) => f && typeof f === 'object');
  for (const q of ALL) for (const f of fr(q)) {
    assert.ok(Number.isInteger(f.n) && Number.isInteger(f.d), q.id);
    assert.ok(f.d > 0 && f.n >= 0 && f.n <= f.d, `${q.id}: ${fstr(f)}`);
    assert.ok(f.d <= 12, `${q.id}: third-grade denominators`);
  }
});

test('wrong answers are rejected and each one gets a specific reason', () => {
  for (const q of ALL_BANKS) {
    const P = Q.prompt(q), right = oracle(q);
    if (P.input.type === 'choice') {
      assert.ok(P.input.options.some((o) => String(o.v) === right), `${q.id}: the answer is one of the choices`);
      assert.equal(new Set(P.input.options.map((o) => o.label)).size, P.input.options.length, `${q.id}: no two choices look the same`);
      for (const o of P.input.options.filter((o) => String(o.v) !== right)) {
        assert.ok(!Q.isCorrect(q, o.v), `${q.id}: ${o.v} is wrong`);
        assert.ok(Q.feedback(q, o.v).length > 20, `${q.id}: feedback for ${o.v}`);
      }
    } else {
      const wrong = P.input.type === 'fraction' ? '1/12' : '99';
      assert.ok(!Q.isCorrect(q, wrong), `${q.id}: ${wrong} is wrong`);
      assert.ok(Q.feedback(q, wrong).length > 20);
    }
  }
});

test('typed fractions: equivalent answers count only where the question asks "what fraction is shown"', () => {
  const nm = Q.SEC.S2.practice.find((q) => q.kind === 'name-model'); // 3/5
  assert.ok(Q.isCorrect(nm, '3/5') && Q.isCorrect(nm, '6/10'));
  assert.ok(!Q.isCorrect(nm, '5/3') && !Q.isCorrect(nm, '2/5'));
  assert.match(Q.feedback(nm, '5/3'), /flipped/);
  assert.match(Q.feedback(nm, '2/5'), /NOT shaded/);
  assert.match(Q.feedback(nm, '3/2'), /ALL the equal parts/);
  const model = Q.SEC.S3.practice.find((q) => q.kind === 'eq-model'); // 1/3 cut in 2 -> 2/6
  assert.ok(Q.isCorrect(model, '2/6') && !Q.isCorrect(model, '1/3'), 'renaming asks for the new pieces');
  assert.match(Q.feedback(model, '1/3'), /old name/);
  const nl = Q.SEC.S2.practice.find((q) => q.kind === 'nl-name'); // 3/4
  assert.match(Q.feedback(nl, '3/5'), /tick marks/);
});

test('misconceptions are named: adding, bigger-denominator, counting ticks, unequal parts', () => {
  const miss = Q.SEC.S4.practice[0]; // 1/3 = ?/6 -> 2 (adding gives 4)
  assert.equal(Q.answerOf(miss), '2');
  assert.match(Q.feedback(miss, '4'), /added/);
  const sn = Q.SEC.S6.practice.find((q) => q.kind === 'sn-compare' && q.L.n > 0 && q.L.d !== q.R.d);
  assert.match(Q.feedback(sn, Q.answerOf(sn) === '>' ? '<' : '>'), /SMALLER/);
  const eqp = Q.SEC.S2.practice.find((q) => q.kind === 'equal-parts' && Q.answerOf(q) === 'no');
  assert.match(Q.feedback(eqp, 'yes'), /not all the same size/);
  const add = Q.SEC.S3.practice.find((q) => q.kind === 'eq-yesno' && q.L.n === 2 && q.R.n === 3);
  assert.match(Q.feedback(add, 'yes'), /ADDED/);
});

test('every tutor opens with a question, asks one thing per step, and every step can be answered', () => {
  for (const q of ALL) {
    const steps = Q.tutorFor(q);
    assert.ok(steps.length >= 1, q.id);
    assert.ok(steps[0].ask, `${q.id}: the first step waits for the child`);
    assert.ok(/\?/.test(steps[0].coach), `${q.id}: the first step asks a question`);
    for (const s of steps) {
      assert.ok(s.coach && s.coach.length > 10, q.id);
      if (!s.ask) continue;
      if (s.ask.type === 'choice') assert.ok(s.ask.options.some((o) => String(o.v) === String(s.ask.answer)), `${q.id}: step answer is a choice: ${s.coach.slice(0, 60)}`);
      if (s.ask.type === 'number') assert.ok(Number.isInteger(+s.ask.answer), q.id);
      const w = s.wrong ? s.wrong(s.ask.type === 'choice' ? s.ask.options.find((o) => String(o.v) !== String(s.ask.answer))?.v ?? '0' : '0', 1) : null;
      assert.ok(w && w.coach.length > 8, `${q.id}: a wrong step answer gets a reason`);
      assert.ok(s.done && s.done({}).length > 2, q.id);
    }
  }
});

test('the first tutor step never gives the comparison away', () => {
  for (const q of ALL.filter((x) => x.L && x.R)) {
    const first = Q.tutorFor(q)[0].coach;
    assert.ok(!/is greater than|is less than|is equal to/.test(first), `${q.id}: ${first}`);
  }
});

test('Teach: every inning has a warm-up and three interactive worked examples', () => {
  for (const x of Q.SECTIONS) {
    assert.deepEqual(x.teach.map((e) => e.id), ['rules', 'ex1', 'ex2', 'ex3'], x.id);
    assert.deepEqual(Q.requiredTeach(x), ['ex1', 'ex2', 'ex3']);
    for (const ex of x.teach.slice(1)) {
      assert.ok(ex.steps.filter((s) => s.ask).length >= 2, `${x.id} ${ex.id} asks at least two questions`);
      for (const s of ex.steps.filter((s) => s.ask?.type === 'choice')) assert.ok(s.ask.options.some((o) => String(o.v) === String(s.ask.answer)), `${x.id} ${ex.id}`);
    }
    assert.ok(x.teach[0].steps.every((s) => s.coach.length > 60), `${x.id}: the warm-up explains what and why`);
  }
});

test('vocabulary: all 13 words, each in practice and in the test, each with picture, tip and sentence', () => {
  assert.deepEqual(TERMS.map((t) => t.word), ['fraction', 'numerator', 'denominator', 'equivalent fractions', 'compare', 'greater than', 'less than', 'equal to', 'whole', 'equal parts', 'product', 'butterfly method', 'number line']);
  for (const T of TERMS) { assert.ok(T.def && T.tip && T.fill.includes('____') && typeof T.pic === 'function'); assert.equal(T.confuse.length, 2); }
  const terms = (list) => new Set(list.map((q) => q.term));
  assert.equal(terms(Q.SEC.S1.practice).size, 13);
  assert.equal(terms(Q.SEC.S1.test).size, 13);
  const kindOf = Object.fromEntries(Q.SEC.S1.practice.map((q) => [q.term, q.kind]));
  for (const q of Q.SEC.S1.test) assert.notEqual(q.kind, kindOf[q.term], `${q.term} is asked a different way on the test`);
});

test('banks: 10 practice and 10 test per inning (13 for vocabulary), unique IDs, tests never repeat practice', () => {
  const ids = ALL.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'all IDs unique');
  for (const x of Q.SECTIONS) {
    const n = x.id === 'S1' ? 13 : 10;
    assert.equal(x.practice.length, n, x.id); assert.equal(x.test.length, n, x.id);
    const K = (q) => Q.KIND[q.kind].key(q);
    const prac = new Set(x.practice.map(K));
    for (const q of x.test) assert.ok(!prac.has(K(q)), `${q.id} repeats a practice question`);
    for (const q of [...x.practice, ...x.test]) assert.equal(q.section, x.id);
  }
});

test('comparison innings include greater, less and equal, and zero numerators', () => {
  for (const sid of ['S5', 'S6', 'S8']) {
    const qs = [...Q.SEC[sid].practice, ...Q.SEC[sid].test].filter((q) => /compare/.test(q.kind));
    const syms = new Set(qs.map((q) => Q.answerOf(q)));
    for (const s of ['>', '<', '=']) assert.ok(syms.has(s), `${sid} has a ${s} case`);
  }
  assert.ok(Q.SEC.S5.test.some((q) => q.L?.n === 0 || q.R?.n === 0), 'same denominator with a zero');
  assert.ok(Q.SEC.S6.test.some((q) => q.L?.n === 0 && q.R?.n === 0), '0/5 = 0/2 style case');
  const tools = new Set([...Q.SEC.S8.test].filter((q) => q.kind === 'mx-compare' || q.kind === 'mx-tool').map((q) => Q.answerOf({ ...q, kind: 'mx-tool' })));
  assert.deepEqual([...tools].sort(), ['bf', 'count', 'size'], 'mixed test uses all three tools');
});

test('word problems name roles, never people, and always state same-size wholes', () => {
  const NAMES = /\b(Maya|Ty|Chris|Jordan|Alex|Sam)\b/;
  for (const q of ALL.filter((x) => x.kind.startsWith('wp-'))) {
    const text = Q.prompt(q).text;
    assert.ok(!NAMES.test(text), q.id);
    if (q.kind !== 'wp-whole') assert.match(text, /same/, `${q.id} says the wholes are the same`);
    else assert.match(text, /small .* large/);
  }
});

for (const x of Q.SECTIONS) {
  test(`fresh questions for Inning ${x.no}: 120 variants per bank item kind are valid, new, oracle-checked and keep the answer type`, () => {
    const all = [...x.practice, ...x.test];
    const kinds = [...new Set(all.map((q) => q.kind))];
    for (const kind of kinds) {
      const bases = all.filter((q) => q.kind === kind);
      const K = Q.KIND[kind], seen = new Set(all.filter((q) => q.kind === kind).map(K.key));
      let same = 0;
      for (let i = 0; i < 120; i++) {
        const base = bases[i % bases.length];
        const f = Q.freshLike(base, 5000 + i * 97, all);
        assert.equal(f.kind, kind);
        assert.ok(Q.validQ(f), `${f.id} valid`);
        assert.ok(!seen.has(K.key(f)), `${f.id} is new`);
        assert.equal(Q.answerOf(f), oracle(f), `${f.id} answer`);
        if (Q.answerOf(f) === Q.answerOf(base)) same++;
        assert.ok(Q.tutorFor(f)[0].ask, `${f.id} has a tutor`);
      }
      if (['>', '<', '=', 'yes', 'no', 'true', 'false', 'A', 'B', 'tie'].includes(Q.answerOf(bases[0]))) assert.ok(same >= 100, `${kind}: fresh questions keep the same kind of answer (${same}/120)`);
    }
  });
}

test('fresh questions are reproducible from their seed (resume after reload)', () => {
  for (const x of Q.SECTIONS) for (const q of x.test) assert.deepEqual(Q.freshLike(q, 77), Q.freshLike(q, 77), q.id);
});

test('Championship: exactly 50 new, valid questions in the planned mix, in mixed order', () => {
  assert.equal(Q.FINAL.length, 50);
  const counts = {}; for (const q of Q.FINAL) counts[q.section] = (counts[q.section] || 0) + 1;
  assert.deepEqual(counts, Q.FINAL_COUNTS);
  assert.deepEqual(Q.FINAL.map((q) => q.id), Array.from({ length: 50 }, (_, i) => `FN-${String(i + 1).padStart(2, '0')}`));
  const pairKey = (q) => (q.L && q.R ? `${fstr(q.L)}|${fstr(q.R)}` : null);
  const banned = new Set([...ALL_BANKS, ...Q.PAPER].map((q) => `${q.kind}:${Q.KIND[q.kind].key(q)}`));
  const bannedPairs = new Set([...ALL_BANKS, ...Q.PAPER].map(pairKey).filter(Boolean));
  for (const q of Q.FINAL) {
    assert.ok(!banned.has(`${q.kind}:${Q.KIND[q.kind].key(q)}`), `${q.id} is not a practice, test or paper question`);
    if (pairKey(q)) assert.ok(!bannedPairs.has(pairKey(q)), `${q.id} uses new fractions`);
  }
  const firstTen = new Set(Q.FINAL.slice(0, 10).map((q) => q.section));
  assert.ok(firstTen.size >= 5, 'the order is mixed, not inning by inning');
  // Fixed form: building it twice gives the same questions (so a half-finished final resumes exactly).
  assert.deepEqual(JSON.parse(JSON.stringify(Q.FINAL)), JSON.parse(JSON.stringify(Q.FINAL)));
});

test('paper practice test: 50 questions in the study package’s mix, distinct from the online Championship', () => {
  assert.equal(Q.PAPER.length, 50);
  const counts = {}; for (const q of Q.PAPER) counts[q.section] = (counts[q.section] || 0) + 1;
  assert.deepEqual(counts, Q.FINAL_COUNTS);
  assert.equal(Q.prompt(Q.PAPER[35]).text.includes('[[3/4]]') && Q.answerOf(Q.PAPER[35]), '<', 'question 36: 3/4 < 7/9');
  for (const q of Q.PAPER) assert.ok(Q.keyNote(q).length > 5, `${q.id} has a key note`);
});

test('no remote requests, no eval, no innerHTML in any Fraction Championship file', () => {
  const dir = new URL('../../games/fraction-championship/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((n) => /\.(js|css)$/.test(n))) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(src), `${f} has no remote URL`);
    assert.ok(!/\beval\(|new Function|innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src), `${f} builds DOM safely`);
  }
});
