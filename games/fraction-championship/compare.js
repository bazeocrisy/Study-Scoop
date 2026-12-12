// Innings 5, 6, 8 and 9: comparing fractions. Same bottoms → count same-size pieces. Same tops → compare piece size.
// Neither → the Butterfly Method (Inning 7). Word problems: same-size wholes first, then the right tool.
import { F, t, fs, YESNO, SYM_OPTS, pick, oneOf, shuffle, ROLES, low, symbolStep, greaterStep, compare, symbolFor, SYMBOL_WORDS } from './kit.js';
import { butterfly } from './math.js';
import { stackSVG, barSVG, butterflySVG, fractionPic } from './diagrams.js';
import { compareSteps } from './butterfly.js';
import { yesNoSteps } from './equiv.js';

const pair = (L, R, o) => () => stackSVG([{ f: L }, { f: R }], o);
const units = (a, b) => () => stackSVG([{ f: F(1, a) }, { f: F(1, b) }], { note: 'Same-size wholes. One piece of each.' });
const kq = (q) => JSON.stringify([q.kind, q.L, q.R, q.fr, q.a, q.b, q.myth, q.big]);
const symPrompt = (q) => ({ text: `Compare. Which symbol goes in the box? ${t(q.L)} ☐ ${t(q.R)}`, input: { type: 'choice', options: SYM_OPTS, wide: true } });
const grPrompt = (q) => ({ text: `Which fraction is greater: ${t(q.L)} or ${t(q.R)}?`, input: { type: 'choice', options: [{ v: 'L', label: t(q.L) }, { v: 'R', label: t(q.R) }] } });
const grAns = (q) => (compare(q.L, q.R) > 0 ? 'L' : 'R');
const proper0 = (f) => f.n >= 0 && f.n < f.d && f.d <= 10;

/* ---------- Inning 5: same denominator ---------- */
export function sdSteps(L, R, final = 'symbol', { skipCheck = false } = {}) {
  const c = compare(L, R), more = c > 0 ? 'L' : c < 0 ? 'R' : 'same';
  const why = `Same-size pieces, so the fraction with more pieces is greater.`;
  const steps = [];
  if (!skipCheck) steps.push({ coach: `Look at the bottoms of ${t(L)} and ${t(R)}. Are the denominators the same?`, visual: () => fractionPic(L, 'bottom'), ask: { type: 'choice', answer: 'yes', options: YESNO },
    wrong: () => ({ coach: `Both bottoms are ${L.d}.` }), done: () => `Yes, both are ${L.d}. Same bottoms mean the wholes are cut into the same number of parts, so the pieces are the SAME size.` });
  steps.push({ coach: `Same-size pieces, so just count them. Which has more pieces: ${L.n} or ${R.n}?`, visual: pair(L, R),
    ask: { type: 'choice', answer: more, options: [{ v: 'L', label: `${t(L)} has more` }, { v: 'R', label: `${t(R)} has more` }, { v: 'same', label: 'The same number' }] },
    wrong: () => ({ coach: L.n === R.n ? `${L.n} and ${R.n} are the same number.` : `Which is more, ${L.n} or ${R.n}? Count the shaded pieces on each bar.` }),
    done: () => (more === 'same' ? `Same number of same-size pieces: the same amount.` : `Yes: ${Math.max(L.n, R.n)} pieces is more than ${Math.min(L.n, R.n)}.`) + (Math.min(L.n, R.n) === 0 ? ' Zero pieces is nothing at all.' : '') });
  if (final === 'symbol') steps.push(symbolStep(L, R, { visual: pair(L, R), why }));
  if (final === 'greater') steps.push(greaterStep(L, R, { visual: pair(L, R), why }));
  return steps;
}
/* ---------- Inning 6: same numerator ---------- */
export function snSteps(L, R, final = 'symbol', { skipCheck = false } = {}) {
  const steps = [];
  if (!skipCheck) steps.push({ coach: `Look at the tops of ${t(L)} and ${t(R)}. Are the numerators the same?`, visual: () => fractionPic(L, 'top'), ask: { type: 'choice', answer: 'yes', options: YESNO },
    wrong: () => ({ coach: `Both tops are ${L.n}.` }), done: () => (L.n === 0 ? 'Yes, both are 0.' : `Yes, both are ${L.n}: the same NUMBER of pieces. Now the question is which pieces are bigger.`) });
  if (L.n === 0) {
    steps.push({ coach: `Both tops are 0. Zero pieces of thirds, zero pieces of eighths: how much is shaded?`, visual: pair(L, R), ask: { type: 'choice', answer: 'none', options: [{ v: 'none', label: 'Nothing on either bar' }, { v: 'more', label: 'More on the bar with more parts' }] },
      wrong: () => ({ coach: 'Look at the bars: is any part shaded?' }), done: () => 'Right: nothing and nothing are the same amount.' });
  } else if (L.d !== R.d) {
    const fewer = L.d < R.d ? L : R;
    steps.push(
      { coach: `Same-size wholes. One is cut into ${L.d} parts, the other into ${R.d}. Which whole has BIGGER pieces?`, visual: units(L.d, R.d),
        ask: { type: 'choice', answer: String(fewer.d), options: [{ v: String(L.d), label: `Cut into ${L.d}` }, { v: String(R.d), label: `Cut into ${R.d}` }] },
        wrong: () => ({ coach: `Cutting into MORE parts makes each part SMALLER. Look at the single pieces in the picture.` }),
        done: () => `Yes. Fewer cuts, bigger pieces: [[1/${fewer.d}]] is bigger than [[1/${Math.max(L.d, R.d)}]].` },
      { coach: `Both have ${L.n} ${L.n === 1 ? 'piece' : 'pieces'}. Whose pieces are bigger?`, visual: pair(L, R),
        ask: { type: 'choice', answer: L.d < R.d ? 'L' : 'R', options: [{ v: 'L', label: t(L) }, { v: 'R', label: t(R) }] },
        wrong: () => ({ coach: `The bigger pieces belong to the fraction with the SMALLER bottom number, ${fewer.d}.` }), done: () => `Yes: ${t(fewer)} has the bigger pieces.` });
  }
  const why = L.n === 0 ? 'Zero is zero, whatever the piece size.' : L.d === R.d ? 'They are the very same fraction.' : 'The same number of pieces, but bigger pieces make more.';
  if (final === 'symbol') steps.push(symbolStep(L, R, { visual: pair(L, R), why }));
  if (final === 'greater') steps.push(greaterStep(L, R, { visual: pair(L, R), why }));
  return steps;
}
const sdFeedback = (q, v) => {
  const s = symbolFor(q.L, q.R);
  if (v === '=' || (s === '=' && v !== '=')) return s === '=' ? 'Same bottoms AND same tops: the same number of same-size pieces.' : 'Same-size pieces, but a different number of them, so they are not equal.';
  return `Same bottoms mean same-size pieces. Compare the tops: ${q.L.n} and ${q.R.n}. More pieces is more.`;
};
const snFeedback = (q, v) => {
  const s = symbolFor(q.L, q.R);
  if (q.L.n === 0) return 'Both tops are 0: nothing is shaded in either, so they are equal.';
  if (s === '=' ) return 'These are the very same fraction, so they are equal.';
  if (v === '=') return 'Same number of pieces, but the pieces are different sizes, so the amounts are different.';
  return `A bigger bottom number means MORE pieces in the whole, so each piece is SMALLER. Which fraction has the bigger pieces?`;
};
const genSame = (r, q, side) => {
  const want = symbolFor(q.L, q.R), greaterKind = q.kind.endsWith('greater');
  for (let i = 0; i < 300; i++) {
    let L, R;
    if (side === 'd') {
      const d = pick(r, 3, 10);
      let a = pick(r, 1, d - 1), b = want === '=' ? a : pick(r, 1, d - 1);
      if (q.L.n === 0) a = 0;
      if (q.R.n === 0) b = 0;
      L = F(a, d); R = F(b, d);
    } else {
      const n = q.L.n === 0 ? 0 : pick(r, 1, 6), d1 = pick(r, n + 1, 10), d2 = want === '=' ? d1 : pick(r, n + 1, 10);
      L = F(n, d1); R = F(n, d2);
    }
    const s = symbolFor(L, R);
    if (greaterKind ? s !== '=' : s === want) return { L, R };
  }
  return null;
};
export const KINDS = {
  'sd-compare': { prompt: symPrompt, answer: (q) => symbolFor(q.L, q.R), feedback: sdFeedback, tutor: (q) => sdSteps(q.L, q.R),
    gen: (r, q) => genSame(r, q, 'd'), key: kq, valid: (q) => q.L.d === q.R.d && proper0(q.L) && proper0(q.R), skill: () => 'Comparing with the same denominator',
    solved: (q) => pair(q.L, q.R)() },
  'sd-greater': { prompt: grPrompt, answer: grAns, feedback: sdFeedback, tutor: (q) => sdSteps(q.L, q.R, 'greater'),
    gen: (r, q) => genSame(r, q, 'd'), key: kq, valid: (q) => q.L.d === q.R.d && q.L.n !== q.R.n && proper0(q.L) && proper0(q.R), skill: () => 'Comparing with the same denominator',
    solved: (q) => pair(q.L, q.R)() },
  'sd-least': {
    prompt: (q) => ({ text: `Which fraction is the least (the smallest amount)? ${q.fr.map(t).join('   ')}`, input: { type: 'choice', options: q.fr.map((f) => ({ v: fs(f), label: t(f) })) } }),
    answer: (q) => fs(q.fr.reduce((a, b) => (compare(a, b) <= 0 ? a : b))),
    feedback: (q, v) => (v === fs(q.fr.reduce((a, b) => (compare(a, b) >= 0 ? a : b))) ? 'That is the GREATEST. Least means the smallest amount.' : 'All the bottoms match, so the pieces are the same size. The fewest pieces is the least.'),
    tutor: (q) => { const least = q.fr.reduce((a, b) => (compare(a, b) <= 0 ? a : b)); return [
      { coach: `Are all the denominators the same?`, visual: () => fractionPic(q.fr[0], 'bottom'), ask: { type: 'choice', answer: 'yes', options: YESNO }, wrong: () => ({ coach: `They are all ${q.fr[0].d}.` }), done: () => 'Yes. Same-size pieces, so we compare the tops.' },
      { coach: `Which top number is the smallest: ${q.fr.map((f) => f.n).join(', ')}?`, visual: () => stackSVG(q.fr.map((f, i) => ({ f, color: ['#087A55', '#B45309', '#132B47'][i] }))), ask: { type: 'number', answer: least.n },
        wrong: () => ({ coach: 'Smallest means the fewest. Count the shaded pieces on each bar.' }), done: () => `Yes, ${least.n}. So ${t(least)} is the least.` }]; },
    gen: (r, q) => { const d = pick(r, 4, 10), ns = new Set(); while (ns.size < 3) ns.add(pick(r, 1, d - 1)); return { fr: shuffle([...ns].map((n) => F(n, d)), String(r())) }; },
    key: (q) => JSON.stringify(['sd-least', [...q.fr].map(fs).sort()]), valid: (q) => q.fr.length === 3 && q.fr.every((f) => f.d === q.fr[0].d && f.n > 0 && f.n < f.d) && new Set(q.fr.map((f) => f.n)).size === 3,
    skill: () => 'Ordering with the same denominator' },
  'sd-why': {
    prompt: (q) => ({ text: `Why is ${t(q.L)} greater than ${t(q.R)}?`, input: { type: 'choice', long: true, options: shuffle([
      { v: 'ok', label: `Both wholes are cut into ${q.L.d} equal parts, so the pieces are the same size, and ${q.L.n} pieces is more than ${q.R.n}.` },
      { v: 'den', label: `Because ${q.L.d} is a big number.` },
      { v: 'top', label: `Because ${t(q.L)} has more pieces, even though they are smaller.` }], kq(q)) } }),
    answer: () => 'ok', feedback: (q, v) => (v === 'den' ? `Both bottoms are ${q.L.d}, so the bottom cannot be the reason.` : 'The pieces are NOT smaller: the same bottom number means the same size pieces.'),
    tutor: (q) => [...sdSteps(q.L, q.R, 'none'), { coach: 'So the reason is: same-size pieces, and more of them. Go back and pick the answer that says that.', visual: pair(q.L, q.R) }],
    gen: (r) => { const d = pick(r, 3, 10), a = pick(r, 1, d - 1); let b = pick(r, 1, d - 1); if (b === a) b = a === 1 ? 2 : a - 1; const [x, y] = a > b ? [a, b] : [b, a]; return { L: F(x, d), R: F(y, d) }; },
    key: kq, valid: (q) => q.L.d === q.R.d && q.L.n > q.R.n && q.R.n > 0 && q.L.n < q.L.d, skill: () => 'Explaining same-denominator comparisons' },

  'sn-compare': { prompt: symPrompt, answer: (q) => symbolFor(q.L, q.R), feedback: snFeedback, tutor: (q) => snSteps(q.L, q.R),
    gen: (r, q) => genSame(r, q, 'n'), key: kq, valid: (q) => q.L.n === q.R.n && proper0(q.L) && proper0(q.R), skill: () => 'Comparing with the same numerator',
    solved: (q) => pair(q.L, q.R)() },
  'sn-greater': { prompt: grPrompt, answer: grAns, feedback: snFeedback, tutor: (q) => snSteps(q.L, q.R, 'greater'),
    gen: (r, q) => genSame(r, q, 'n'), key: kq, valid: (q) => q.L.n === q.R.n && q.L.n > 0 && q.L.d !== q.R.d && proper0(q.L) && proper0(q.R), skill: () => 'Comparing with the same numerator',
    solved: (q) => pair(q.L, q.R)() },
  'sn-piece': {
    prompt: (q) => ({ text: `Two same-size bars. One is cut into ${q.a} equal parts, the other into ${q.b}. Which single piece is bigger: [[1/${q.a}]] or [[1/${q.b}]]?`, input: { type: 'choice', options: [{ v: String(q.a), label: `[[1/${q.a}]]` }, { v: String(q.b), label: `[[1/${q.b}]]` }] } }),
    answer: (q) => String(Math.min(q.a, q.b)), feedback: (q) => `More parts means smaller parts. A whole cut into ${Math.max(q.a, q.b)} has smaller pieces than one cut into ${Math.min(q.a, q.b)}.`,
    tutor: (q) => [
      { coach: `Picture sharing one same-size sandwich. Would you rather share it with ${Math.min(q.a, q.b)} people or ${Math.max(q.a, q.b)} people, to get the bigger piece?`, visual: units(q.a, q.b),
        ask: { type: 'choice', answer: 'few', options: [{ v: 'few', label: `${Math.min(q.a, q.b)} people` }, { v: 'many', label: `${Math.max(q.a, q.b)} people` }] }, wrong: () => ({ coach: 'More people sharing means each gets less.' }), done: () => 'Yes: fewer shares, bigger pieces.' },
      { coach: `So which piece is bigger: [[1/${q.a}]] or [[1/${q.b}]]?`, visual: units(q.a, q.b), ask: { type: 'choice', answer: String(Math.min(q.a, q.b)), options: [{ v: String(q.a), label: `[[1/${q.a}]]` }, { v: String(q.b), label: `[[1/${q.b}]]` }] },
        wrong: () => ({ coach: 'Look at the single shaded piece on each bar.' }), done: () => `Yes: [[1/${Math.min(q.a, q.b)}]] is bigger, even though ${Math.min(q.a, q.b)} is the smaller number.` }],
    gen: (r) => { const a = pick(r, 2, 10); let b = pick(r, 2, 10); if (b === a) b = a === 10 ? 3 : a + 1; return { a, b }; }, key: kq, valid: (q) => q.a !== q.b && q.a >= 2 && q.b >= 2 && q.a <= 10 && q.b <= 10, skill: () => 'Piece size' },
  'sn-why': {
    prompt: (q) => { const [big, small] = q.L.d > q.R.d ? [q.L, q.R] : [q.R, q.L]; return { text: `${q.who} says ${t(big)} is greater than ${t(small)} because ${big.d} is greater than ${small.d}. Is ${low(q.who)} right?`,
      input: { type: 'choice', long: true, options: [{ v: 'no', label: `No. Cutting into ${big.d} parts makes smaller pieces, so ${t(small)} is greater.` }, { v: 'yes', label: `Yes. The bigger the bottom number, the bigger the fraction.` }] } }; },
    answer: () => 'no', feedback: () => 'A bigger bottom number means the whole is cut into MORE pieces, so each piece is SMALLER.',
    tutor: (q) => snSteps(q.L, q.R, 'greater'),
    gen: (r) => { const n = pick(r, 1, 4), a = pick(r, n + 1, 9); let b = pick(r, n + 1, 10); if (b === a) b = a + 1; return { L: F(n, a), R: F(n, b), who: oneOf(r, ROLES) }; },
    key: kq, valid: (q) => q.L.n === q.R.n && q.L.n > 0 && q.L.d !== q.R.d && proper0(q.L) && proper0(q.R), skill: () => 'The bigger-denominator myth' },
};

/* ---------- Inning 8: mixed comparisons ---------- */
export const toolFor = (L, R) => (L.d === R.d ? 'count' : L.n === R.n ? 'size' : 'bf');
const TOOL_OPTS = [{ v: 'count', label: 'Same bottoms: count the pieces' }, { v: 'size', label: 'Same tops: compare the piece size' }, { v: 'bf', label: 'Neither matches: the Butterfly Method' }];
function toolSteps(L, R) {
  const tool = toolFor(L, R);
  return [
    { coach: `First, pick the tool. Are the denominators of ${t(L)} and ${t(R)} the same?`, visual: () => butterflySVG(L, R, { hi: 'den', compact: true }), ask: { type: 'choice', answer: L.d === R.d ? 'yes' : 'no', options: YESNO },
      wrong: () => ({ coach: `The bottoms are ${L.d} and ${R.d}.` }), done: () => (L.d === R.d ? 'Yes, the same. Same-size pieces.' : 'No, they are different.') },
    ...(L.d === R.d ? [] : [{ coach: `Are the numerators the same?`, visual: () => butterflySVG(L, R, { hi: 'num', compact: true }), ask: { type: 'choice', answer: L.n === R.n ? 'yes' : 'no', options: YESNO },
      wrong: () => ({ coach: `The tops are ${L.n} and ${R.n}.` }), done: () => (L.n === R.n ? 'Yes, the same. Same number of pieces.' : 'No, different too.') }]),
    { coach: 'So which tool?', visual: () => butterflySVG(L, R, { hi: 'both', compact: true }), ask: { type: 'choice', answer: tool, options: TOOL_OPTS },
      wrong: (v) => ({ coach: v === 'count' ? 'Counting only works when the bottoms match.' : v === 'size' ? 'Piece size only works when the tops match.' : 'The butterfly always works, but here a faster tool fits. Look at what matches.' }),
      done: () => ({ count: 'Yes: same bottoms, so count the pieces.', size: 'Yes: same tops, so compare the piece size.', bf: 'Yes: neither matches, so butterfly!' })[tool] },
  ];
}
function mixedSteps(L, R, final = 'symbol') {
  const tool = toolFor(L, R);
  const rest = tool === 'count' ? sdSteps(L, R, final, { skipCheck: true }) : tool === 'size' ? snSteps(L, R, final, { skipCheck: true }) : compareSteps(L, R, { final }).slice(4);
  return [...toolSteps(L, R), ...rest];
}
const MYTHS = {
  bigden: { text: 'A fraction with a bigger denominator is always smaller.', truth: false, L: F(3, 4), R: F(1, 2),
    lesson: `It is only true when the tops are the same. ${t(F(3, 4))} has a bigger bottom than ${t(F(1, 2))}, but it is greater.` },
  missing: { text: 'The fraction that is missing fewer pieces is always greater.', truth: false, L: F(3, 4), R: F(7, 9),
    lesson: `${t(F(3, 4))} is missing 1 piece and ${t(F(7, 9))} is missing 2, but ${t(F(3, 4))} is LESS. A missing fourth is bigger than a missing ninth.` },
  sameden: { text: 'When the denominators are the same, the fraction with the bigger numerator is greater.', truth: true, L: F(5, 8), R: F(3, 8),
    lesson: 'Same bottoms mean same-size pieces, so more pieces is more.' },
  samenum: { text: 'When the numerators are the same, the fraction with the smaller denominator is greater.', truth: true, L: F(2, 3), R: F(2, 5),
    lesson: 'Same number of pieces, and a smaller bottom means bigger pieces.' },
  add: { text: 'Adding the same number to the top and the bottom makes an equivalent fraction.', truth: false, L: F(1, 2), R: F(2, 3),
    lesson: `${t(F(1, 2))} plus 1 on top and bottom makes ${t(F(2, 3))}, a different amount. Only multiplying or dividing keeps the amount.` },
  zero: { text: '[[0/3]] and [[0/8]] are equal.', truth: true, L: F(0, 3), R: F(0, 8), lesson: 'Zero pieces of any size is nothing, so they are equal.' },
  tie: { text: 'If the two butterfly products are the same, the fractions are equal.', truth: true, L: F(2, 4), R: F(3, 6), lesson: `${t(F(2, 4))} and ${t(F(3, 6))}: 2 × 6 = 12 and 3 × 4 = 12, a tie, and they ARE the same amount.` },
  wholes: { text: 'Half of a small pizza is the same amount as half of a large pizza.', truth: false, L: F(1, 2), R: F(1, 2), big: true, lesson: 'Fractions compare fairly only when the wholes are the same size. Half of a large pizza is more.' },
};
const wholesPic = (f, o = {}) => () => stackSVG([{ f, w: 260, label: o.a || 'small' }, { f, label: o.b || 'large' }], { aria: `Two wholes of different sizes, each with ${f.n} of ${f.d} parts shaded` });
function mythSteps(id) {
  const M = MYTHS[id], { L, R } = M;
  const steps = [];
  if (M.big) steps.push({ coach: 'Are the two wholes the same size?', visual: wholesPic(L), ask: { type: 'choice', answer: 'no', options: YESNO }, wrong: () => ({ coach: 'Look at the lengths of the bars.' }), done: () => 'Right. So the halves are different sizes too.' });
  else if (id === 'add') steps.push(...yesNoSteps({ L, R }));
  else steps.push(...mixedSteps(L, R));
  steps[0] = { ...steps[0], coach: `Let’s test the rule with an example: ${t(L)} and ${t(R)}.${M.big ? ' One whole is small and one is large.' : ''} ${steps[0].coach}` };
  steps.push({ coach: `So is the rule “${M.text}” always true? ${M.lesson}`, visual: M.big ? wholesPic(L) : pair(L, R),
    ask: { type: 'choice', answer: M.truth ? 'true' : 'false', options: [{ v: 'true', label: 'True' }, { v: 'false', label: 'False' }] },
    wrong: () => ({ coach: M.lesson }), done: () => (M.truth ? 'Yes, true.' : 'Yes, false. Good catch.') });
  return steps;
}
Object.assign(KINDS, {
  'mx-tool': { prompt: (q) => ({ text: `What is the best tool to compare ${t(q.L)} and ${t(q.R)}?`, input: { type: 'choice', long: true, options: TOOL_OPTS } }),
    answer: (q) => toolFor(q.L, q.R), feedback: (q, v) => (v === 'count' ? `Counting pieces needs the same bottoms. Here they are ${q.L.d} and ${q.R.d}.` : v === 'size' ? `Piece size needs the same tops. Here they are ${q.L.n} and ${q.R.n}.` : 'The butterfly works, but check first: do the tops or bottoms match? That tool is faster.'),
    tutor: (q) => toolSteps(q.L, q.R), gen: (r, q) => genMixed(r, toolFor(q.L, q.R)), key: kq, valid: (q) => validMixed(q), skill: () => 'Choosing a comparison tool' },
  'mx-compare': { prompt: symPrompt, answer: (q) => symbolFor(q.L, q.R),
    feedback: (q, v) => ({ count: sdFeedback, size: snFeedback, bf: (qq) => `Neither matches, so butterfly: ${qq.L.n} × ${qq.R.d} goes above ${t(qq.L)} and ${qq.R.n} × ${qq.L.d} goes above ${t(qq.R)}.` })[toolFor(q.L, q.R)](q, v),
    tutor: (q) => mixedSteps(q.L, q.R), gen: (r, q) => genMixed(r, toolFor(q.L, q.R), symbolFor(q.L, q.R)), key: kq, valid: (q) => validMixed(q), skill: (q) => ({ count: 'Comparing with the same denominator', size: 'Comparing with the same numerator', bf: 'Butterfly comparisons' })[toolFor(q.L, q.R)],
    solved: (q) => (toolFor(q.L, q.R) === 'bf' ? (() => { const p = butterfly(q.L, q.R); return butterflySVG(q.L, q.R, { left: p.left, right: p.right, symbol: symbolFor(q.L, q.R) }); })() : pair(q.L, q.R)()) },
  'mx-myth': { prompt: (q) => ({ text: `True or false? ${MYTHS[q.myth].text}`, input: { type: 'choice', options: [{ v: 'true', label: 'True' }, { v: 'false', label: 'False' }] } }),
    answer: (q) => (MYTHS[q.myth].truth ? 'true' : 'false'), feedback: (q) => `Test it with an example. ${MYTHS[q.myth].lesson}`, tutor: (q) => mythSteps(q.myth),
    gen: (r) => ({ myth: oneOf(r, Object.keys(MYTHS)) }), key: (q) => 'myth:' + q.myth, valid: (q) => !!MYTHS[q.myth], skill: () => 'Spotting fraction myths' },
});
function genMixed(r, tool, want) {
  for (let i = 0; i < 500; i++) {
    let L, R;
    if (tool === 'count') { const d = pick(r, 3, 10); L = F(pick(r, 1, d - 1), d); R = F(pick(r, 1, d - 1), d); }
    else if (tool === 'size') { const n = pick(r, 1, 5); L = F(n, pick(r, n + 1, 10)); R = F(n, pick(r, n + 1, 10)); }
    else { const d1 = pick(r, 2, 10), d2 = pick(r, 2, 10); L = F(pick(r, 1, d1 - 1), d1); R = F(pick(r, 1, d2 - 1), d2); }
    const q = { L, R };
    if (!validMixed(q) || toolFor(L, R) !== tool) continue;
    if (want && symbolFor(L, R) !== want) continue;
    return q;
  }
  return null;
}
const validMixed = (q) => proper0(q.L) && proper0(q.R) && q.L.n > 0 && q.R.n > 0 && !(q.L.n === q.R.n && q.L.d === q.R.d);

/* ---------- Inning 9: word problems ---------- */
const CTX = {
  track: { verb: 'ran', one: 'of a lap around the ball field', two: 'of a lap around the same field', q: 'Who ran farther?', tie: 'They ran the same distance.', same: 'Did they run the same distance?' },
  water: { verb: 'drank', one: 'of a bottle of water', two: 'of a bottle of water the same size', q: 'Who drank more water?', tie: 'They drank the same amount.', same: 'Did they drink the same amount?' },
  pizza: { verb: 'ate', one: 'of a pizza', two: 'of a pizza the same size', q: 'Who ate more pizza?', tie: 'They ate the same amount.', same: 'Did they eat the same amount?' },
  plan: { verb: 'finished', one: 'of the batting practice plan', two: 'of the same batting practice plan', q: 'Who finished more of the plan?', tie: 'They finished the same amount.', same: 'Did they finish the same amount?' },
  fence: { verb: 'painted', one: 'of the dugout fence', two: 'of a fence the same size', q: 'Who painted more?', tie: 'They painted the same amount.', same: 'Did they paint the same amount?' },
};
const story = (q) => { const c = CTX[q.ctx]; return `${q.A} ${c.verb} ${t(q.L)} ${c.one}. ${q.B} ${c.verb} ${t(q.R)} ${c.two}.`; };
function wpSteps(q) {
  const c = CTX[q.ctx], sym = symbolFor(q.L, q.R), ans = sym === '>' ? 'A' : sym === '<' ? 'B' : 'tie';
  return [
    { coach: `First, find the fractions in the story. ${q.A} ${c.verb} ${t(q.L)} and ${low(q.B)} ${c.verb} ${t(q.R)}. Are the wholes the same size?`, visual: pair(q.L, q.R),
      ask: { type: 'choice', answer: 'yes', options: YESNO }, wrong: () => ({ coach: `The story says “${c.two}”.` }), done: () => 'Yes. Same-size wholes, so comparing the fractions is fair.' },
    ...mixedSteps(q.L, q.R),
    { coach: `Now answer in story words. ${c.q}`, visual: pair(q.L, q.R),
      ask: { type: 'choice', answer: ans, options: [{ v: 'A', label: q.A }, { v: 'B', label: q.B }, { v: 'tie', label: c.tie }] },
      wrong: () => ({ coach: `${t(q.L)} belongs to ${low(q.A)} and ${t(q.R)} to ${low(q.B)}. Which fraction was greater?` }), done: () => (ans === 'tie' ? 'Yes: the same amount.' : `Yes: ${low(ans === 'A' ? q.A : q.B)}.`) },
  ];
}
const twoRoles = (r) => { const A = oneOf(r, ROLES); let B = oneOf(r, ROLES); while (B === A) B = oneOf(r, ROLES); return { A, B }; };
Object.assign(KINDS, {
  'wp-compare': {
    prompt: (q) => ({ text: `${story(q)} ${CTX[q.ctx].q}`, input: { type: 'choice', options: [{ v: 'A', label: q.A }, { v: 'B', label: q.B }, { v: 'tie', label: CTX[q.ctx].tie }] } }),
    answer: (q) => ({ '>': 'A', '<': 'B', '=': 'tie' })[symbolFor(q.L, q.R)],
    feedback: (q, v) => { const s = symbolFor(q.L, q.R); if (v === 'tie') return 'Check again: compare the two fractions with the right tool. They are not the same amount.'; if (s === '=') return 'Compare the fractions: they name the same amount.'; return `Compare ${t(q.L)} and ${t(q.R)} with the right tool, then match the bigger fraction to its person.`; },
    tutor: wpSteps, gen: (r, q) => { const p = genMixed(r, oneOf(r, ['count', 'size', 'bf']), symbolFor(q.L, q.R)); return p && { ...p, ...twoRoles(r), ctx: oneOf(r, Object.keys(CTX)) }; },
    key: (q) => JSON.stringify(['wp', q.L, q.R]), valid: (q) => validMixed(q) && !!CTX[q.ctx] && q.A !== q.B, skill: () => 'Comparing in word problems' },
  'wp-equiv': {
    prompt: (q) => ({ text: `${story(q)} ${CTX[q.ctx].same}`, input: { type: 'choice', options: YESNO } }),
    answer: (q) => (symbolFor(q.L, q.R) === '=' ? 'yes' : 'no'),
    feedback: (q, v) => (v === 'no' ? `Different numbers can still be the same amount. Are ${t(q.L)} and ${t(q.R)} equivalent?` : `Check: are ${t(q.L)} and ${t(q.R)} really equivalent? Multiply the top and bottom by the same number to test.`),
    tutor: (q) => { const st = yesNoSteps(q); st[0] = { ...st[0], coach: `The wholes are the same size, so the question is: are ${t(q.L)} and ${t(q.R)} equivalent? ${st[0].coach}` }; return st; },
    gen: (r, q) => { const want = symbolFor(q.L, q.R) === '=', d = pick(r, 2, 5), a = F(pick(r, 1, d - 1), d), m = pick(r, 2, Math.max(2, Math.floor(10 / d))); const b = want ? F(a.n * m, a.d * m) : F(a.n + 1, a.d + 1); return { L: a, R: b, ...twoRoles(r), ctx: oneOf(r, Object.keys(CTX)) }; },
    key: (q) => JSON.stringify(['wpe', q.L, q.R]), valid: (q) => q.L.d !== q.R.d && proper0(q.L) && proper0(q.R) && q.L.n > 0 && q.R.n > 0 && !!CTX[q.ctx] && q.A !== q.B && (q.R.d % q.L.d === 0 || q.L.d % q.R.d === 0 || q.R.d - q.L.d === q.R.n - q.L.n),
    skill: () => 'Equivalent fractions in word problems' },
  'wp-whole': {
    prompt: (q) => ({ text: `${q.A} ate ${t(q.L)} of a small pizza. ${q.B} ate ${t(q.L)} of a large pizza. Did they eat the same amount of pizza?`,
      input: { type: 'choice', long: true, options: [{ v: 'no', label: `No. The pizzas are different sizes, so ${t(q.L)} of the large one is more.` }, { v: 'yes', label: `Yes. ${t(q.L)} = ${t(q.L)}, so it is the same amount.` }] } }),
    answer: () => 'no', feedback: () => 'The same fraction of a bigger whole is a bigger amount. Fractions compare fairly only when the wholes are the same size.',
    tutor: (q) => [
      { coach: 'Before comparing fractions, check the wholes. Are the two pizzas the same size?', visual: wholesPic(q.L), ask: { type: 'choice', answer: 'no', options: YESNO }, wrong: () => ({ coach: 'One is small and one is large.' }), done: () => 'Right, different sizes.' },
      { coach: `Look at the shaded parts. Which ${t(q.L)} is bigger?`, visual: wholesPic(q.L), ask: { type: 'choice', answer: 'large', options: [{ v: 'small', label: 'Of the small pizza' }, { v: 'large', label: 'Of the large pizza' }, { v: 'same', label: 'They are the same' }] },
        wrong: () => ({ coach: 'Compare the lengths of the shaded parts.' }), done: () => `Yes. ${t(q.L)} of a large pizza is more. Same fraction, different wholes, different amounts.` }],
    gen: (r) => ({ L: F(pick(r, 1, 3), pick(r, 4, 8)), ...twoRoles(r) }), key: (q) => JSON.stringify(['wpw', q.L, q.A, q.B]), valid: (q) => q.L.n > 0 && q.L.n < q.L.d && q.A !== q.B, skill: () => 'Same-size wholes' },
});

/* ---------- banks ---------- */
const mk = (sec) => (id, kind, x) => ({ id: `${sec}-${id}`, section: sec, kind, ...x });
const P5 = mk('S5'), P6 = mk('S6'), P8 = mk('S8'), P9 = mk('S9');
const LR = (a, b, c, d) => ({ L: F(a, b), R: F(c, d) });
export const S5_PRACTICE = [P5('P01', 'sd-compare', LR(2, 5, 3, 5)), P5('P02', 'sd-greater', LR(7, 8, 5, 8)), P5('P03', 'sd-compare', LR(4, 6, 4, 6)), P5('P04', 'sd-why', LR(5, 7, 2, 7)), P5('P05', 'sd-compare', LR(0, 4, 3, 4)),
  P5('P06', 'sd-least', { fr: [F(5, 9), F(2, 9), F(7, 9)] }), P5('P07', 'sd-compare', LR(9, 10, 6, 10)), P5('P08', 'sd-greater', LR(1, 3, 2, 3)), P5('P09', 'sd-compare', LR(3, 8, 1, 8)), P5('P10', 'sd-why', LR(4, 5, 1, 5))];
export const S5_TEST = [P5('T01', 'sd-compare', LR(1, 4, 3, 4)), P5('T02', 'sd-greater', LR(5, 6, 3, 6)), P5('T03', 'sd-compare', LR(2, 7, 2, 7)), P5('T04', 'sd-why', LR(7, 9, 4, 9)), P5('T05', 'sd-compare', LR(5, 8, 0, 8)),
  P5('T06', 'sd-least', { fr: [F(4, 10), F(7, 10), F(1, 10)] }), P5('T07', 'sd-compare', LR(6, 9, 8, 9)), P5('T08', 'sd-greater', LR(2, 5, 4, 5)), P5('T09', 'sd-compare', LR(4, 6, 1, 6)), P5('T10', 'sd-least', { fr: [F(3, 7), F(6, 7), F(5, 7)] })];
export const S6_PRACTICE = [P6('P01', 'sn-compare', LR(1, 3, 1, 5)), P6('P02', 'sn-greater', LR(2, 8, 2, 4)), P6('P03', 'sn-piece', { a: 6, b: 3 }), P6('P04', 'sn-compare', LR(0, 3, 0, 8)), P6('P05', 'sn-why', { ...LR(3, 10, 3, 5), who: 'The catcher' }),
  P6('P06', 'sn-compare', LR(4, 9, 4, 5)), P6('P07', 'sn-greater', LR(5, 6, 5, 8)), P6('P08', 'sn-compare', LR(2, 6, 2, 6)), P6('P09', 'sn-piece', { a: 2, b: 10 }), P6('P10', 'sn-compare', LR(3, 7, 3, 4))];
export const S6_TEST = [P6('T01', 'sn-compare', LR(2, 4, 2, 7)), P6('T02', 'sn-greater', LR(1, 9, 1, 2)), P6('T03', 'sn-piece', { a: 8, b: 4 }), P6('T04', 'sn-compare', LR(0, 5, 0, 2)), P6('T05', 'sn-why', { ...LR(2, 9, 2, 3), who: 'Your friend' }),
  P6('T06', 'sn-compare', LR(3, 8, 3, 5)), P6('T07', 'sn-greater', LR(4, 5, 4, 10)), P6('T08', 'sn-compare', LR(5, 6, 5, 6)), P6('T09', 'sn-compare', LR(6, 10, 6, 7)), P6('T10', 'sn-piece', { a: 3, b: 7 })];
export const S8_PRACTICE = [P8('P01', 'mx-tool', LR(3, 7, 5, 7)), P8('P02', 'mx-compare', LR(2, 3, 2, 9)), P8('P03', 'mx-compare', LR(3, 4, 5, 6)), P8('P04', 'mx-myth', { myth: 'bigden' }), P8('P05', 'mx-compare', LR(4, 9, 7, 9)),
  P8('P06', 'mx-tool', LR(2, 5, 2, 3)), P8('P07', 'mx-compare', LR(3, 6, 1, 2)), P8('P08', 'mx-myth', { myth: 'sameden' }), P8('P09', 'mx-tool', LR(3, 8, 2, 5)), P8('P10', 'mx-compare', LR(1, 6, 1, 4))];
export const S8_TEST = [P8('T01', 'mx-tool', LR(2, 9, 2, 5)), P8('T02', 'mx-compare', LR(5, 8, 3, 8)), P8('T03', 'mx-compare', LR(4, 5, 2, 3)), P8('T04', 'mx-myth', { myth: 'missing' }), P8('T05', 'mx-compare', LR(3, 10, 3, 4)),
  P8('T06', 'mx-tool', LR(5, 6, 3, 4)), P8('T07', 'mx-compare', LR(2, 8, 1, 4)), P8('T08', 'mx-myth', { myth: 'add' }), P8('T09', 'mx-tool', LR(1, 9, 4, 9)), P8('T10', 'mx-compare', LR(5, 7, 2, 3))];
const W = (a, b, c, d, A, B, ctx) => ({ L: F(a, b), R: F(c, d), A, B, ctx });
export const S9_PRACTICE = [P9('P01', 'wp-compare', W(3, 8, 5, 8, 'The catcher', 'The shortstop', 'track')), P9('P02', 'wp-compare', W(2, 3, 2, 5, 'The pitcher', 'Your teammate', 'water')), P9('P03', 'wp-compare', W(3, 4, 4, 6, 'The coach', 'The center fielder', 'plan')),
  P9('P04', 'wp-equiv', W(1, 2, 3, 6, 'The first baseman', 'The catcher', 'pizza')), P9('P05', 'wp-whole', { L: F(1, 2), A: 'Your friend', B: 'The pitcher' }), P9('P06', 'wp-compare', W(2, 5, 3, 7, 'The shortstop', 'Your friend', 'fence')),
  P9('P07', 'wp-compare', W(4, 6, 2, 3, 'Your teammate', 'The coach', 'track')), P9('P08', 'wp-equiv', W(2, 3, 3, 4, 'The center fielder', 'The pitcher', 'water')), P9('P09', 'wp-compare', W(1, 4, 1, 3, 'The catcher', 'The first baseman', 'pizza')), P9('P10', 'wp-whole', { L: F(1, 4), A: 'The shortstop', B: 'The coach' })];
export const S9_TEST = [P9('T01', 'wp-compare', W(4, 7, 6, 7, 'The pitcher', 'The catcher', 'plan')), P9('T02', 'wp-compare', W(3, 5, 3, 8, 'Your friend', 'The shortstop', 'track')), P9('T03', 'wp-compare', W(2, 3, 5, 9, 'The coach', 'Your teammate', 'water')),
  P9('T04', 'wp-equiv', W(2, 4, 4, 8, 'The center fielder', 'Your friend', 'pizza')), P9('T05', 'wp-whole', { L: F(2, 3), A: 'The catcher', B: 'Your teammate' }), P9('T06', 'wp-compare', W(5, 6, 4, 5, 'The first baseman', 'The pitcher', 'fence')),
  P9('T07', 'wp-compare', W(3, 9, 1, 3, 'The shortstop', 'The coach', 'track')), P9('T08', 'wp-equiv', W(1, 3, 2, 4, 'Your teammate', 'The center fielder', 'plan')), P9('T09', 'wp-compare', W(2, 6, 2, 4, 'The pitcher', 'The first baseman', 'water')), P9('T10', 'wp-compare', W(7, 10, 3, 4, 'The catcher', 'Your friend', 'pizza'))];

/* ---------- Teach ---------- */
export const S5_TEACH = [
  { id: 'rules', title: 'Same-size pieces', steps: [
    { coach: `When two fractions have the same denominator, their wholes are cut into the same number of parts, so every piece is the SAME size. Then comparing is easy: count the pieces. More pieces is more.`, visual: pair(F(3, 8), F(5, 8)) },
    { coach: 'Why does this work? Same-size pieces are like same-size blocks. Five blocks is more than three blocks. That is all there is to it.', visual: pair(F(3, 8), F(5, 8)) }] },
  { id: 'ex1', title: 'Count the pieces', steps: sdSteps(F(3, 8), F(5, 8)) },
  { id: 'ex2', title: 'Zero and equal', steps: [...sdSteps(F(0, 5), F(2, 5)), { coach: `And when the tops match too, like ${t(F(3, 6))} and ${t(F(3, 6))}, it is the same number of same-size pieces: equal.`, visual: pair(F(3, 6), F(3, 6)) }] },
  { id: 'ex3', title: 'Order three fractions', steps: KINDS['sd-least'].tutor({ fr: [F(5, 9), F(2, 9), F(7, 9)] }) },
];
export const S6_TEACH = [
  { id: 'rules', title: 'Same number of pieces', steps: [
    { coach: 'When two fractions have the same numerator, they have the same NUMBER of pieces. But the pieces can be different sizes. A whole cut into more parts has smaller parts.', visual: units(3, 6) },
    { coach: `So with the same tops, the fraction with the SMALLER bottom number has bigger pieces, and is greater. ${t(F(2, 3))} > ${t(F(2, 5))}. Careful: this only works when the tops match.`, visual: pair(F(2, 3), F(2, 5)) }] },
  { id: 'ex1', title: 'Compare piece size', steps: snSteps(F(2, 3), F(2, 5)) },
  { id: 'ex2', title: 'The bigger-denominator trap', steps: [{ coach: `Some kids think ${t(F(1, 8))} > ${t(F(1, 4))} because 8 > 4. Let’s check with pictures.`, visual: units(8, 4) }, ...KINDS['sn-piece'].tutor({ a: 8, b: 4 })] },
  { id: 'ex3', title: 'Zero tops and equal', steps: [...snSteps(F(0, 3), F(0, 8)), ...snSteps(F(3, 4), F(3, 8))] },
];
export const S8_TEACH = [
  { id: 'rules', title: 'Pick the right tool', steps: [
    { coach: 'Every comparison starts with one check. Same bottoms? Count the pieces. Same tops? Compare the piece size. Neither? Butterfly. The butterfly always works, but the first two are faster when they fit.', visual: () => butterflySVG(F(3, 5), F(3, 8), { hi: 'num', compact: true }) },
    { coach: 'And watch for myths: a bigger bottom number does NOT always mean a smaller fraction, and fewer missing pieces does NOT always mean bigger.', visual: pair(F(3, 4), F(1, 2)) }] },
  { id: 'ex1', title: 'Same bottoms', steps: mixedSteps(F(4, 9), F(7, 9)) },
  { id: 'ex2', title: 'Same tops', steps: mixedSteps(F(3, 5), F(3, 8)) },
  { id: 'ex3', title: 'Neither matches, and a myth', steps: [...mixedSteps(F(2, 3), F(3, 5)),
    { coach: `Myth check: “A fraction with a bigger denominator is always smaller.” Look at the same-size bars: ${t(F(3, 4))} has a bigger bottom than ${t(F(1, 2))}. Is ${t(F(3, 4))} smaller?`, visual: pair(F(3, 4), F(1, 2)),
      ask: { type: 'choice', answer: 'no', options: YESNO }, wrong: () => ({ coach: 'Look at the bars: which one has more shaded?' }),
      done: () => `Right, ${t(F(3, 4))} is greater. The bigger-bottom rule only works when the TOPS are the same. Always pick the tool first.` }] },
];
export const S9_TEACH = [
  { id: 'rules', title: 'Read, check, compare, answer', steps: [
    { coach: 'Word problems hide fractions in a story. Four steps: find the fractions, check that the wholes are the same size, compare with the right tool, then answer in story words.', visual: pair(F(3, 8), F(5, 8)) },
    { coach: 'Why check the wholes? Half of a large pizza is more than half of a small one. Fractions compare fairly only when the wholes are the same size.', visual: wholesPic(F(1, 2)) }] },
  { id: 'ex1', title: 'Laps around the field', steps: wpSteps(W(3, 8, 5, 8, 'The catcher', 'The shortstop', 'track')) },
  { id: 'ex2', title: 'Water bottles', steps: wpSteps(W(3, 4, 5, 6, 'The pitcher', 'The coach', 'water')) },
  { id: 'ex3', title: 'Different-size wholes', steps: KINDS['wp-whole'].tutor({ L: F(1, 2), A: 'Your friend', B: 'The pitcher' }) },
];
