// Fraction Championship (Inning 7, Butterfly Method): exact math, question bank and fresh-question checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../games/fraction-championship/math.js';
import * as B from '../../games/fraction-championship/butterfly.js';
import { recordFirstAttempt, blankSection } from '../../games/fraction-championship/store.js';

const F = M.frac;

test('teacher example: 4/6 vs 3/7 puts 28 above the left fraction and 18 above the right', () => {
  assert.deepEqual(M.butterfly(F(4, 6), F(3, 7)), { left: 28, right: 18 });
  assert.equal(M.symbolFor(F(4, 6), F(3, 7)), '>');
  assert.equal(M.comparisonSentence(F(4, 6), F(3, 7)), 'four sixths is greater than three sevenths');
});

test('equality and the missing-pieces counterexample', () => {
  assert.equal(M.symbolFor(F(2, 4), F(3, 6)), '=');
  assert.deepEqual(M.butterfly(F(3, 4), F(7, 9)), { left: 27, right: 28 });
  assert.equal(M.symbolFor(F(3, 4), F(7, 9)), '<');
  assert.ok(M.shortcutFails(F(3, 4), F(7, 9)), 'subtracting top from bottom gives the wrong answer here');
});

test('cross multiplication agrees with the common-denominator method for every proper fraction pair up to tenths (and zero)', () => {
  let n = 0;
  for (let b = 1; b <= 12; b++) for (let a = 0; a <= b; a++) for (let d = 1; d <= 12; d++) for (let c = 0; c <= d; c++) {
    assert.equal(M.compare(F(a, b), F(c, d)), M.compareByCommonDenominator(F(a, b), F(c, d)), `${a}/${b} vs ${c}/${d}`); n++;
  }
  assert.ok(n > 5000);
  assert.equal(M.symbolFor(F(0, 3), F(0, 8)), '=', 'zero numerators are equal');
});

test('fractions refuse zero or negative denominators and non-integers', () => {
  assert.throws(() => F(1, 0)); assert.throws(() => F(1, -4)); assert.throws(() => F(-1, 4)); assert.throws(() => F(1.5, 4));
});

test('fractions are read as words, never as slashes', () => {
  assert.equal(M.fractionWords(F(1, 2)), 'one half');
  assert.equal(M.fractionWords(F(2, 2)), 'two halves');
  assert.equal(M.fractionWords(F(3, 7)), 'three sevenths');
  assert.equal(M.fractionWords(F(1, 4)), 'one fourth');
  assert.equal(M.fractionWords(F(28, 42)), 'twenty-eight forty-seconds');
  assert.equal(M.fractionWords(F(18, 42)), 'eighteen forty-seconds');
  assert.equal(M.fractionWords(F(9, 36)), 'nine thirty-sixths');
  assert.equal(M.fractionWords(F(7, 90)), 'seven ninetieths');
  assert.equal(M.fractionWords(F(5, 20)), 'five twentieths');
});

test('Inning 7 has 10 practice and 10 test questions, all valid, with unique IDs and no shared pairs', () => {
  assert.equal(M.S7_PRACTICE.length, 10);
  assert.equal(M.S7_TEST.length, 10);
  const all = [...M.S7_PRACTICE, ...M.S7_TEST];
  assert.equal(new Set(all.map((q) => q.id)).size, 20);
  const pairKey = (q) => [M.text(M.reduce(q.L)), M.text(M.reduce(q.R))].sort().join('|');
  const prac = new Set(M.S7_PRACTICE.map(pairKey));
  for (const q of M.S7_TEST) assert.ok(!prac.has(pairKey(q)), `${q.id} repeats a practice pair (even in other names)`);
  for (const q of all) {
    assert.ok(M.validQuestion(q), `${q.id} is valid`);
    assert.notEqual(q.L.n, q.R.n); assert.notEqual(q.L.d, q.R.d);
  }
  const syms = M.S7_TEST.filter((q) => q.kind === 'compare').map((q) => M.symbolFor(q.L, q.R));
  for (const s of ['>', '<', '=']) assert.ok(syms.includes(s), `test has a ${s} case`);
});

test('every answer is exact and every question has a prompt, feedback and a working tutor path', () => {
  for (const q of [...M.S7_PRACTICE, ...M.S7_TEST]) {
    const a = M.answerFor(q);
    assert.ok(B.isCorrect(q, a), q.id);
    const P = B.prompt(q);
    assert.ok(P.text.length > 10);
    if (P.input.type === 'choice') {
      assert.ok(P.input.options.some((o) => o.v === a), `${q.id}: answer is a choice`);
      for (const o of P.input.options.filter((o) => o.v !== a)) { assert.ok(!B.isCorrect(q, o.v)); assert.ok(B.feedback(q, o.v).length > 10); }
    }
    const steps = B.tutorFor(q);
    assert.ok(steps.length >= 1);
    for (const s of steps) {
      assert.ok(s.coach && s.coach.length > 10);
      if (s.ask) {
        assert.ok(s.ask.answer != null);
        if (s.ask.type === 'choice') assert.ok(s.ask.options.some((o) => String(o.v) === String(s.ask.answer)), `${q.id}: tutor answer is a choice`);
        const w = s.wrong('0', 1); assert.ok(w.coach.length > 10, 'a wrong answer always gets a reason');
      }
    }
    const neutral = B.neutralSpeech(q, 1);
    assert.ok(!/butterfly says|multiply|wing number|Coach/i.test(neutral.replace('with the Butterfly Method', '')), `${q.id}: test speech gives no hint: ${neutral}`);
  }
});

test('the tutor never opens by giving the answer: its first step asks a question', () => {
  for (const q of [...M.S7_PRACTICE, ...M.S7_TEST]) {
    const first = B.tutorFor(q)[0];
    assert.ok(first.ask, `${q.id}: first tutor step waits for the child`);
    assert.ok(first.coach.trim().endsWith('?'), `${q.id}: first tutor step is a question`);
  }
});

test('multiplication help adapts to the mistake: adding, the other wing, wrong pair, one group off', () => {
  const q = M.S7_PRACTICE.find((x) => x.kind === 'leftProduct'); // 5/6 vs 3/4 -> 20
  const step = B.tutorFor(q)[1];
  assert.equal(step.ask.answer, 20);
  assert.match(step.wrong('9', 1).coach, /added/);
  assert.match(step.wrong('18', 1).coach, /other wing/);
  assert.match(step.wrong('15', 1).coach, /wrong pair/);
  assert.match(step.wrong('16', 1).coach, /one group away/);
  assert.ok(step.wrong('7', 2).visual, 'second miss shows equal groups');
  assert.match(step.wrong('7', 3).coach, /Type 20/);
});

test('teach has the teacher example, an equal case and the subtraction-shortcut trap, each interactive', () => {
  const ids = B.TEACH.map((t) => t.id);
  assert.deepEqual(ids, ['rules', 'ex1', 'ex2', 'ex3']);
  for (const ex of B.TEACH.slice(1)) assert.ok(ex.steps.some((s) => s.ask), `${ex.id} asks the child something`);
  const ex1 = B.TEACH[1].steps;
  assert.equal(ex1.find((s) => s.ask?.type === 'number').ask.answer, 28, 'first product the child types is 28');
  assert.equal(ex1.filter((s) => s.ask?.type === 'number')[1].ask.answer, 18);
  assert.equal(M.symbolFor(B.TEACH[2].L, B.TEACH[2].R), '=');
  assert.equal(M.symbolFor(B.TEACH[3].L, B.TEACH[3].R), '<');
});

for (const kind of ['compare', 'leftProduct', 'rightProduct', 'greater', 'shortcut', 'place']) {
  test(`fresh questions (${kind}): 150 variants are valid, new and the same kind`, () => {
    const bases = [...M.S7_PRACTICE, ...M.S7_TEST].filter((q) => q.kind === kind);
    const all = [...M.S7_PRACTICE, ...M.S7_TEST];
    const key = (q) => `${q.kind}:${M.text(q.L)}:${M.text(q.R)}`;
    const seen = new Set(all.map(key));
    for (let i = 0; i < 150; i++) {
      const base = bases[i % bases.length];
      const f = M.freshLike(base, 1000 + i * 31, all);
      assert.ok(M.validQuestion(f), `${f.id} valid`);
      assert.equal(f.kind, kind);
      assert.ok(!seen.has(key(f)), `${f.id} differs from every bank question`);
      if (kind === 'compare') assert.equal(M.symbolFor(f.L, f.R), M.symbolFor(base.L, base.R), 'same kind of answer');
      assert.ok(f.L.d >= 2 && f.L.d <= 10 && f.R.d >= 2 && f.R.d <= 10);
      assert.ok(B.isCorrect(f, M.answerFor(f)));
      assert.ok(B.tutorFor(f).length >= 1);
    }
  });
}

test('fresh questions are reproducible from their seed (resume after reload)', () => {
  const q = M.S7_TEST[0];
  assert.deepEqual(M.freshLike(q, 42), M.freshLike(q, 42));
});

test('first-attempt score is recorded once and never overwritten', () => {
  const sec = blankSection();
  const items = M.S7_TEST;
  const answers = Object.fromEntries(items.map((q) => [q.id, M.answerFor(q)]));
  answers['S7-T01'] = '<'; answers['S7-T04'] = '6';
  const first = recordFirstAttempt(sec, items, answers, B.isCorrect);
  assert.equal(first.score, 8); assert.deepEqual(first.missed, ['S7-T01', 'S7-T04']);
  assert.equal(sec.test.mastered, false);
  const again = recordFirstAttempt(sec, items, Object.fromEntries(items.map((q) => [q.id, M.answerFor(q)])), B.isCorrect);
  assert.equal(again.score, 8, 'a second submission cannot replace the first score');
  assert.throws(() => { 'use strict'; first.score = 10; });
});

test('asset manifest: every entry is complete, pending art is labelled, no remote files', () => {
  const j = JSON.parse(fs.readFileSync(new URL('../../games/fraction-championship/asset-manifest.json', import.meta.url)));
  for (const a of j.assets) {
    for (const k of ['id', 'file', 'screens', 'width', 'height', 'ratio', 'transparent', 'pose', 'safeTextArea', 'alt', 'status', 'fallback']) assert.ok(k in a, `${a.id}.${k}`);
    assert.ok(!/^https?:/.test(a.file));
    assert.ok(['pending', 'approved'].includes(a.status));
    if (a.status === 'approved') assert.ok(fs.existsSync(new URL('../../games/fraction-championship/' + a.file, import.meta.url)), `${a.file} exists`);
  }
});

test('no remote requests, no eval, no innerHTML in the Fraction Championship code', () => {
  for (const f of ['app.js', 'math.js', 'butterfly.js', 'diagrams.js', 'voice.js', 'store.js', 'fc.css']) {
    const src = fs.readFileSync(new URL('../../games/fraction-championship/' + f, import.meta.url), 'utf8');
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(src), `${f} has no remote URL`);
    assert.ok(!/\beval\(|new Function|innerHTML|outerHTML|insertAdjacentHTML/.test(src), `${f} builds DOM safely`);
  }
});
