// Shared pieces for every inning's questions: text tokens, choices, seeded picks and the common tutor steps.
import { frac, compare, symbolFor, SYMBOL_WORDS, rng, reduce, gcd } from './math.js';
import { stackSVG, barSVG } from './diagrams.js';

export const F = (n, d) => frac(n, d);
/** [[n/d]] in text is drawn as a stacked fraction and spoken as words ("three fifths"). */
export const t = (f) => `[[${f.n}/${f.d}]]`;
export const fs = (f) => `${f.n}/${f.d}`;
export const low = (w) => w.charAt(0).toLowerCase() + w.slice(1);
export const SYM_OPTS = [{ v: '>', label: '>', sub: 'greater than' }, { v: '<', label: '<', sub: 'less than' }, { v: '=', label: '=', sub: 'equal to' }];
export const YESNO = [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }];
export const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
export const oneOf = (r, arr) => arr[pick(r, 0, arr.length - 1)];
export const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Deterministic shuffle: the same question always shows its choices in the same order (resume-safe). */
export function shuffle(arr, seed) {
  const r = rng(hash(seed) + 11), a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Parse "3/5" (from the two-box fraction input) into a fraction, or null. */
export function parseFrac(v) {
  const m = /^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*$/.exec(String(v ?? ''));
  if (!m || +m[2] === 0) return null;
  return { n: +m[1], d: +m[2] };
}
export const sameValue = (a, b) => a && b && a.n * b.d === b.n * a.d;
export const ROLES = ['The catcher', 'The shortstop', 'The pitcher', 'Your teammate', 'The first baseman', 'The center fielder', 'The coach', 'Your friend'];
export const DENS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
export const pickFrac = (r, dens = DENS, { zero = false } = {}) => { const d = oneOf(r, dens); return F(pick(r, zero ? 0 : 1, d - 1), d); };
export const isUnit = (f) => f.n === 1;
export { reduce, gcd, compare, symbolFor, SYMBOL_WORDS };

/** The last step of most comparisons: choose the symbol, with a reason when the choice is wrong. */
export function symbolStep(L, R, { coach, visual, why }) {
  const sym = symbolFor(L, R);
  return {
    coach: coach || `So which symbol goes between them? ${t(L)} ☐ ${t(R)}`,
    visual, ask: { type: 'choice', answer: sym, options: SYM_OPTS },
    wrong: (v) => ({ coach: v === '=' ? `They are not the same amount. ${why}` : sym === '=' ? `They are the same amount. ${why}` : `${why} The open side of the symbol faces the bigger amount.` }),
    done: () => `${t(L)} ${SYMBOL_WORDS[sym]} ${t(R)}.`,
  };
}
/** "Which fraction is greater?" as the last step. */
export function greaterStep(L, R, { coach, visual, why }) {
  const big = compare(L, R) > 0 ? 'L' : 'R';
  return {
    coach: coach || 'So which fraction is greater?', visual,
    ask: { type: 'choice', answer: big, options: [{ v: 'L', label: t(L) }, { v: 'R', label: t(R) }] },
    wrong: () => ({ coach: why }),
    done: () => `Yes, ${t(big === 'L' ? L : R)} is greater.`,
  };
}
/** Same-size bars, one per fraction. */
export const pairBars = (L, R, o = {}) => () => stackSVG([{ f: L }, { f: R }], o);
export const oneBar = (f, o) => () => barSVG(f, { label: fs(f), ...o });

/** Options for a fraction answer: the right one first, then distinct distractors (shuffled by the caller). */
export function fracChoices(right, wrongs) {
  const seen = new Set([fs(right)]), out = [{ v: fs(right), label: t(right) }];
  for (const w of wrongs) if (w && w.d > 0 && w.n >= 0 && w.n <= w.d && !seen.has(fs(w)) && out.length < 4) { seen.add(fs(w)); out.push({ v: fs(w), label: t(w) }); }
  return out;
}
