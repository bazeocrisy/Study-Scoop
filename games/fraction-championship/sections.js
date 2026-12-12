// The nine innings and the Championship: one registry of question kinds, one bank per inning, one 50-question final.
import * as M from './math.js';
import * as B from './butterfly.js';
import * as V1 from './vocab.js';
import * as S2 from './basics.js';
import * as EQ from './equiv.js';
import * as CP from './compare.js';
import { hash, shuffle, fs } from './kit.js';
import { butterflySVG } from './diagrams.js';

/* ---------- Inning 7 kinds, adapted to the shared interface ---------- */
const S7_SKILL = { compare: 'Butterfly comparisons', greater: 'Butterfly comparisons', leftProduct: 'Butterfly products', rightProduct: 'Butterfly products', shortcut: 'The missing-pieces trap', place: 'Where butterfly products go' };
const S7K = {};
for (const kind of Object.keys(S7_SKILL)) {
  S7K[kind] = { s7: true, prompt: B.prompt, answer: M.answerFor, feedback: B.feedback, tutor: B.tutorFor, valid: M.validQuestion,
    key: (q) => `${q.kind}:${fs(q.L)}:${fs(q.R)}`, skill: () => S7_SKILL[kind],
    solved: ['compare', 'greater', 'shortcut'].includes(kind) ? (q) => { const p = M.butterfly(q.L, q.R); return butterflySVG(q.L, q.R, { left: p.left, right: p.right, symbol: M.symbolFor(q.L, q.R) }); } : null };
}
export const KIND = { ...V1.KINDS, ...S2.KINDS, ...EQ.KINDS, ...EQ.MISS_KINDS, ...CP.KINDS, ...S7K };

export const prompt = (q) => KIND[q.kind].prompt(q);
export const answerOf = (q) => String(KIND[q.kind].answer(q));
export function isCorrect(q, v) {
  if (v == null || String(v).trim() === '') return false;
  const K = KIND[q.kind];
  return K.check ? !!K.check(q, String(v).trim()) : String(v).trim() === answerOf(q);
}
export const feedback = (q, v) => KIND[q.kind].feedback(q, String(v ?? '').trim());
export const tutorFor = (q) => KIND[q.kind].tutor(q);
export const skillOf = (q) => KIND[q.kind].skill(q);
export const validQ = (q) => !!KIND[q.kind] && KIND[q.kind].valid(q);

/** Two questions about the very same pair of fractions count as the same problem, whatever the kind. */
const pairKey = (x) => (x.L && x.R ? `${fs(x.L)}|${fs(x.R)}` : null);
/** A fresh question like `q` (same kind, same kind of answer), different from everything in `avoid`. */
export function freshLike(q, seed, avoid = []) {
  const K = KIND[q.kind];
  const pairs = new Set([q, ...avoid].map(pairKey).filter(Boolean));
  if (K.s7) {
    // Same seed, same question; if that pair of fractions is already used anywhere, step to the next seed.
    for (let k = 0; k < 60; k++) { const nq = M.freshLike(q, seed + k * 7907, avoid.filter((x) => KIND[x.kind]?.s7)); if (!pairs.has(pairKey(nq))) return k ? { ...nq, id: `${q.id}~${seed}` } : nq; }
    return M.freshLike(q, seed, avoid.filter((x) => KIND[x.kind]?.s7));
  }
  const r = M.rng(seed);
  const seen = new Set([q, ...avoid].filter((x) => x.kind === q.kind).map(K.key));
  const want = answerOf(q), symbolic = ['>', '<', '=', 'yes', 'no', 'true', 'false', 'A', 'B', 'tie'].includes(want);
  for (let i = 0; i < 600; i++) {
    const p = K.gen(r, q);
    if (!p) continue;
    const nq = { ...q, ...p, id: `${q.id}~${seed}`, fresh: true };
    if (!K.valid(nq) || seen.has(K.key(nq)) || (pairKey(nq) && pairs.has(pairKey(nq)))) continue;
    // Keep the same kind of answer (a "less than" question gets a "less than" fresh one), but never the same choice letter pattern by force.
    if (symbolic && answerOf(nq) !== want && i < 450) continue;
    return nq;
  }
  throw new Error('no fresh question for ' + q.id);
}

export const SECTIONS = [
  { id: 'S1', no: 1, title: 'Math Vocabulary', blurb: 'All 13 test words, from numerator to number line.', teach: V1.TEACH, practice: V1.PRACTICE, test: V1.TEST },
  { id: 'S2', no: 2, title: 'Understanding Fractions', blurb: 'Equal parts of a whole, on bars, circles and number lines.', teach: S2.TEACH, practice: S2.PRACTICE, test: S2.TEST },
  { id: 'S3', no: 3, title: 'Equivalent Fractions', blurb: 'Different names for the same amount.', teach: EQ.S3_TEACH, practice: EQ.S3_PRACTICE, test: EQ.S3_TEST },
  { id: 'S4', no: 4, title: 'Missing Numbers', blurb: 'Find the missing top or bottom number.', teach: EQ.S4_TEACH, practice: EQ.S4_PRACTICE, test: EQ.S4_TEST },
  { id: 'S5', no: 5, title: 'Same Denominator', blurb: 'Same-size pieces: count them.', teach: CP.S5_TEACH, practice: CP.S5_PRACTICE, test: CP.S5_TEST },
  { id: 'S6', no: 6, title: 'Same Numerator', blurb: 'Same number of pieces: compare their size.', teach: CP.S6_TEACH, practice: CP.S6_PRACTICE, test: CP.S6_TEST },
  { id: 'S7', no: 7, title: 'Butterfly Method', blurb: 'The teacher’s cheat code when nothing matches.', teach: B.TEACH, practice: M.S7_PRACTICE, test: M.S7_TEST },
  { id: 'S8', no: 8, title: 'Mixed Comparisons', blurb: 'Pick the right tool, then compare.', teach: CP.S8_TEACH, practice: CP.S8_PRACTICE, test: CP.S8_TEST },
  { id: 'S9', no: 9, title: 'Word Problems', blurb: 'Fractions of same-size wholes in real stories.', teach: CP.S9_TEACH, practice: CP.S9_PRACTICE, test: CP.S9_TEST },
];
export const SEC = Object.fromEntries(SECTIONS.map((x) => [x.id, x]));
export const requiredTeach = (x) => x.teach.filter((e) => e.id !== 'rules').map((e) => e.id);

/* ---------- the paper practice test: a separate form, based on the study package's 50-item starter bank ---------- */
const F = M.frac, LR = (a, b, c, d) => ({ L: F(a, b), R: F(c, d) });
const pp = (n, kind, x) => ({ id: `PT-${String(n).padStart(2, '0')}`, section: x.section, kind, ...x });
export const PAPER = [
  ...['numerator', 'denominator', 'equivalent', 'compare', 'greater', 'less', 'equal', 'butterfly'].map((term, i) => pp(i + 1, 'v-def', { section: 'S1', term })),
  ...[[3, 5], [2, 7], [4, 8], [5, 6]].map(([n, d], i) => pp(9 + i, 'name-model', { section: 'S2', f: F(n, d), shape: 'bar' })),
  ...[[1, 2, 3, 6], [2, 3, 4, 6], [3, 4, 5, 8], [1, 3, 3, 9], [2, 5, 4, 10], [3, 5, 5, 10], [4, 5, 7, 10]].map((p, i) => pp(13 + i, 'eq-yesno', { section: 'S3', ...LR(...p) })),
  ...[[1, 4, 2, 8, 'n'], [2, 3, 6, 9, 'd'], [3, 4, 9, 12, 'n'], [1, 5, 2, 10, 'd'], [4, 10, 2, 5, 'd'], [3, 4, 6, 8, 'd']].map(([a, b, c, d, hide], i) => pp(20 + i, 'miss', { section: 'S4', a: F(a, b), b: F(c, d), hide })),
  ...[[2, 7, 5, 7], [6, 8, 3, 8], [4, 9, 4, 9], [1, 6, 4, 6], [7, 10, 2, 10]].map((p, i) => pp(26 + i, 'sd-compare', { section: 'S5', ...LR(...p) })),
  ...[[2, 3, 2, 5], [3, 8, 3, 4], [5, 6, 5, 9], [1, 7, 1, 3], [4, 8, 4, 8]].map((p, i) => pp(31 + i, 'sn-compare', { section: 'S6', ...LR(...p) })),
  ...[[3, 4, 7, 9], [2, 5, 3, 7], [5, 6, 3, 4], [2, 4, 3, 6], [3, 8, 2, 7], [4, 9, 5, 8], [1, 3, 3, 9], [5, 7, 4, 9]].map((p, i) => pp(36 + i, 'compare', { section: 'S7', ...LR(...p) })),
  ...[[3, 6, 5, 6], [2, 9, 2, 3], [5, 8, 4, 7], [3, 9, 2, 6]].map((p, i) => pp(44 + i, 'mx-compare', { section: 'S8', ...LR(...p) })),
  pp(48, 'wp-compare', { section: 'S9', ...LR(3, 5, 4, 7), A: 'The catcher', B: 'The shortstop', ctx: 'plan' }),
  pp(49, 'wp-compare', { section: 'S9', ...LR(2, 6, 3, 9), A: 'The pitcher', B: 'Your teammate', ctx: 'track' }),
  pp(50, 'wp-compare', { section: 'S9', ...LR(5, 8, 3, 4), A: 'Your friend', B: 'The coach', ctx: 'water' }),
];

/* ---------- the Championship: 50 new questions, a fixed form (so it resumes), mixed order ---------- */
export const FINAL_COUNTS = { S1: 8, S2: 4, S3: 7, S4: 6, S5: 5, S6: 5, S7: 8, S8: 4, S9: 3 };
function buildFinal() {
  const used = [...SECTIONS.flatMap((x) => [...x.practice, ...x.test]), ...PAPER];
  const out = [];
  for (const x of SECTIONS) {
    for (let i = 0; i < FINAL_COUNTS[x.id]; i++) {
      let q = null;
      for (let k = 0; k < x.test.length && !q; k++) {
        const tpl = x.test[(i * 3 + k) % x.test.length];
        try { q = freshLike({ ...tpl, id: `FN-${x.id}-${i + 1}` }, hash(`championship-${x.id}-${i}-${k}`) + 101, [...used, ...out]); } catch { q = null; }
      }
      if (!q) throw new Error('championship: no question for ' + x.id);
      delete q.fresh;
      out.push({ ...q, section: x.id });
    }
  }
  return shuffle(out, 'championship-order-v1').map((q, i) => ({ ...q, id: `FN-${String(i + 1).padStart(2, '0')}` }));
}
export const FINAL = buildFinal();
export const FINALSEC = { id: 'FINAL', no: '★', title: 'The Championship', final: true, test: FINAL, practice: [], teach: [] };

/** A one-line reason for an answer key or a parent's eyes. */
export function keyNote(q) {
  const k = q.kind, K = KIND[k];
  if (k.startsWith('v-')) { const T = V1.TERM[q.term]; return `${T.word}: ${T.def}`; }
  if (k === 'name-model') return `${q.f.n} shaded of ${q.f.d} equal parts.`;
  if (k === 'eq-yesno' || k === 'wp-equiv') { const p = M.butterfly(q.L, q.R); return `${q.L.n} × ${q.R.d} = ${p.left}; ${q.R.n} × ${q.L.d} = ${p.right}. ${p.left === p.right ? 'Same amount.' : 'Different amounts.'}`; }
  if (k === 'miss') { const kn = q.hide === 'n' ? 'd' : 'n', up = q.b[kn] > q.a[kn], m = up ? q.b[kn] / q.a[kn] : q.a[kn] / q.b[kn]; return `${up ? 'Multiply' : 'Divide'} the top and bottom by ${m}.`; }
  if (k === 'sd-compare') return 'Same bottoms: same-size pieces, so compare the tops.';
  if (k === 'sn-compare') return q.L.n === 0 ? 'Both are zero.' : 'Same tops: the smaller bottom has bigger pieces.';
  if (k === 'compare' || k === 'mx-compare' || k === 'wp-compare') {
    const tool = CP.toolFor(q.L, q.R);
    if (tool === 'count') return 'Same bottoms: compare the tops.';
    if (tool === 'size') return 'Same tops: the smaller bottom has bigger pieces.';
    const p = M.butterfly(q.L, q.R); return `${q.L.n} × ${q.R.d} = ${p.left}; ${q.R.n} × ${q.L.d} = ${p.right}.`;
  }
  return K.skill(q);
}
