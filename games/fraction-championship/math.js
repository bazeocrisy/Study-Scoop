// Fraction Championship: exact fraction math, spoken words and the Butterfly Method question bank.
// Integers only: equality and order never depend on floating point. Every denominator is positive.

export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const lcm = (a, b) => (a / gcd(a, b)) * b;

export function frac(n, d) {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error(`fraction parts must be whole numbers: ${n}/${d}`);
  if (d <= 0) throw new Error(`denominator must be positive: ${n}/${d}`);
  if (n < 0) throw new Error(`numerator must not be negative: ${n}/${d}`);
  return { n, d };
}

/** Butterfly products: left = left numerator × right denominator (written above the LEFT fraction). */
export const butterfly = (L, R) => ({ left: L.n * R.d, right: R.n * L.d });

/** -1, 0 or 1, decided by cross multiplication. */
export function compare(L, R) {
  const { left, right } = butterfly(L, R);
  return Math.sign(left - right);
}

/** The same comparison done the long way, with a common denominator; used to cross-check `compare`. */
export function compareByCommonDenominator(L, R) {
  const m = lcm(L.d, R.d);
  return Math.sign(L.n * (m / L.d) - R.n * (m / R.d));
}

export const SYMBOL = { 1: '>', 0: '=', '-1': '<' };
export const symbolFor = (L, R) => SYMBOL[compare(L, R)];
export const equivalent = (L, R) => compare(L, R) === 0;
export const reduce = (f) => { const g = gcd(f.n, f.d) || 1; return frac(f.n / g, f.d / g); };
export const same = (a, b) => a.n === b.n && a.d === b.d;

/* ---------- spoken words ---------- */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function numberWord(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberWord(n % 100) : '');
  return String(n);
}
const ORD = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['fourth', 'fourths'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'] };
function ordinal(d, plural) {
  if (ORD[d]) return ORD[d][plural ? 1 : 0];
  // Make the LAST word ordinal: forty-two -> forty-second, twenty -> twentieth, thirty-six -> thirty-sixth.
  const w = numberWord(d), m = /^(.*?)([a-z]+)$/.exec(w);
  const IRREG = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
  const last = m[2], ord = IRREG[last] || (last.endsWith('y') ? last.slice(0, -1) + 'ieth' : last + 'th');
  const base = m[1] + ord;
  return plural ? base + 's' : base;
}
/** "four sixths", "one half", "three sevenths". */
export function fractionWords(f) {
  if (f.d === 1) return `${numberWord(f.n)} ${f.n === 1 ? 'whole' : 'wholes'}`;
  return `${numberWord(f.n)} ${ordinal(f.d, f.n !== 1)}`;
}
export const SYMBOL_WORDS = { '>': 'is greater than', '<': 'is less than', '=': 'is equal to' };
export const comparisonSentence = (L, R) => `${fractionWords(L)} ${SYMBOL_WORDS[symbolFor(L, R)]} ${fractionWords(R)}`;
export const text = (f) => `${f.n}/${f.d}`;

/* ---------- deterministic randomness (so a saved test resumes with the same numbers) ---------- */
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

/** Denominators used in this unit (third grade): 2 to 10. All fractions are between 0 and 1. */
const DENS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
function properFraction(r) { const d = DENS[pick(r, 0, DENS.length - 1)]; return frac(pick(r, 1, d - 1), d); }

/** A Butterfly pair: tops differ AND bottoms differ, so neither shortcut applies. `want` is '>', '<' or '='. */
export function butterflyPair(r, want) {
  for (let i = 0; i < 5000; i++) {
    let L, R;
    if (want === '=') {
      const base = reduce(properFraction(r));
      const m1 = pick(r, 1, 3), m2 = pick(r, 2, 4);
      if (m1 === m2 || base.d * Math.max(m1, m2) > 10) continue;
      L = frac(base.n * m1, base.d * m1); R = frac(base.n * m2, base.d * m2);
      if (r() < 0.5) [L, R] = [R, L];
    } else { L = properFraction(r); R = properFraction(r); }
    if (L.n === R.n || L.d === R.d) continue;
    if (want && symbolFor(L, R) !== want) continue;
    if (!want && symbolFor(L, R) === '=') continue;
    return [L, R];
  }
  throw new Error('no butterfly pair found');
}

/** The subtraction shortcut ("fewer missing pieces wins") gives the wrong answer for this pair. */
export function shortcutFails(L, R) {
  const missL = L.d - L.n, missR = R.d - R.n;
  if (missL === missR) return compare(L, R) !== 0;
  const shortcutSaysLeftBigger = missL < missR;
  const c = compare(L, R);
  return c !== 0 && (c > 0) !== shortcutSaysLeftBigger;
}

/* ---------- Inning 7: Butterfly Method questions ---------- */
// kinds: compare (choose > < =), leftProduct / rightProduct (enter a number), greater (choose a fraction),
// shortcut (is the subtraction shortcut right?), place (where does a product go?)
const F = (n, d) => frac(n, d);
const Q = (id, kind, L, R, extra = {}) => ({ id, section: 'S7', kind, L, R, ...extra });

export const S7_PRACTICE = [
  Q('S7-P01', 'compare', F(2, 3), F(3, 5)),
  Q('S7-P02', 'compare', F(3, 8), F(2, 5)),
  Q('S7-P03', 'leftProduct', F(5, 6), F(3, 4)),
  Q('S7-P04', 'compare', F(3, 4), F(6, 8)),
  Q('S7-P05', 'compare', F(4, 5), F(5, 7)),
  Q('S7-P06', 'rightProduct', F(2, 7), F(1, 3)),
  Q('S7-P07', 'greater', F(3, 5), F(5, 8)),
  Q('S7-P08', 'compare', F(2, 6), F(1, 3)),
  Q('S7-P09', 'shortcut', F(1, 2), F(5, 8), { who: 'Your teammate' }),
  Q('S7-P10', 'compare', F(5, 9), F(2, 3)),
];
export const S7_TEST = [
  Q('S7-T01', 'compare', F(3, 5), F(4, 7)),
  Q('S7-T02', 'compare', F(2, 5), F(3, 7)),
  Q('S7-T03', 'compare', F(4, 6), F(6, 9)),
  Q('S7-T04', 'leftProduct', F(3, 8), F(2, 3)),
  Q('S7-T05', 'rightProduct', F(5, 6), F(4, 5)),
  Q('S7-T06', 'greater', F(7, 10), F(2, 3)),
  Q('S7-T07', 'compare', F(1, 4), F(2, 7)),
  Q('S7-T08', 'compare', F(5, 8), F(4, 7)),
  Q('S7-T09', 'shortcut', F(1, 2), F(4, 7), { who: 'The catcher' }),
  Q('S7-T10', 'place', F(2, 9), F(1, 5), { side: 'left' }),
];

/** The correct answer, as the string the screen records. */
export function answerFor(q) {
  const p = butterfly(q.L, q.R);
  switch (q.kind) {
    case 'compare': return symbolFor(q.L, q.R);
    case 'leftProduct': return String(p.left);
    case 'rightProduct': return String(p.right);
    case 'greater': return compare(q.L, q.R) > 0 ? 'L' : 'R';
    case 'shortcut': return 'no';
    case 'place': return q.side;
    default: throw new Error('unknown kind ' + q.kind);
  }
}

/** True when the question is mathematically sound for its kind. */
export function validQuestion(q) {
  const { L, R } = q;
  if (!(L.d > 0 && R.d > 0 && L.n >= 0 && R.n >= 0 && L.n < L.d && R.n < R.d)) return false;
  if (L.n === R.n || L.d === R.d) return false; // inning 7 is only for "neither matches"
  if (compare(L, R) !== compareByCommonDenominator(L, R)) return false;
  if (q.kind === 'greater' && compare(L, R) === 0) return false;
  if (q.kind === 'shortcut' && !shortcutFails(L, R)) return false;
  return true;
}

// Story people are team roles, never personal names (the build refuses names in published files).
const WHO = ['Your teammate', 'The catcher', 'The shortstop', 'Your friend', 'The pitcher', 'The first baseman'];
/** A fresh question of the same kind (and, for compare, the same answer symbol), never equal to any in `avoid`. */
export function freshLike(q, seed, avoid = []) {
  const r = rng(seed);
  const key = (x) => `${x.kind}:${text(x.L)}:${text(x.R)}`;
  const seen = new Set([q, ...avoid].map(key));
  for (let i = 0; i < 400; i++) {
    let L, R, extra = {};
    if (q.kind === 'compare') [L, R] = butterflyPair(r, symbolFor(q.L, q.R));
    else if (q.kind === 'shortcut') {
      [L, R] = butterflyPair(r);
      if (!shortcutFails(L, R)) continue;
      extra.who = WHO[pick(r, 0, WHO.length - 1)];
    } else if (q.kind === 'place') { [L, R] = butterflyPair(r); extra.side = r() < 0.5 ? 'left' : 'right'; }
    else [L, R] = butterflyPair(r);
    const nq = { ...q, ...extra, id: `${q.id}~${seed}`, L, R, fresh: true };
    if (seen.has(key(nq)) || !validQuestion(nq)) continue;
    return nq;
  }
  throw new Error('no fresh question for ' + q.id);
}
