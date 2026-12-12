// Inning 2: what a fraction means. Equal parts of one whole, numerator and denominator, bars, circles and number lines.
import { F, t, fs, YESNO, pick, oneOf, parseFrac, sameValue, fracChoices, shuffle } from './kit.js';
import { fractionWords } from './math.js';
import { barSVG, circleSVG, partsSVG, numberLineSVG, fractionPic } from './diagrams.js';

const NAMES = { 2: 'halves', 3: 'thirds', 4: 'fourths', 5: 'fifths', 6: 'sixths', 7: 'sevenths', 8: 'eighths', 9: 'ninths', 10: 'tenths' };
const model = (q, o = {}) => () => (q.shape === 'circle' ? circleSVG(q.f) : barSVG(q.f, { label: false, ...o }));
const fracQ = () => ({ type: 'fraction' });

/** Feedback for a typed fraction that names a picture: finds the exact mix-up. */
function nameFeedback(f, v, what = 'shaded parts') {
  const g = parseFrac(v);
  if (!g) return 'Type a top number and a bottom number.';
  if (g.n === f.d && g.d === f.n) return 'The numbers are flipped. The bottom number is how many equal parts make the whole; the top counts the ' + what + '.';
  if (g.n === f.d - f.n && g.d === f.d) return 'You counted the parts that are NOT shaded. The top number counts the shaded ones.';
  if (g.n === f.n && g.d === f.d - f.n) return 'The bottom number counts ALL the equal parts, shaded and not shaded, not just the white ones.';
  if (g.n === f.n && g.d === f.d + 1) return 'Check the bottom number: count every equal part of the whole one more time.';
  return `Count again: how many equal parts make the whole, and how many are ${what}?`;
}

function nameSteps(q) {
  const f = q.f, shape = q.shape === 'circle' ? 'circle' : 'bar';
  return [
    { coach: `Before we name a fraction, we check the parts. Are all the parts of this ${shape} the same size?`, visual: model(q), ask: { type: 'choice', answer: 'yes', options: YESNO },
      wrong: () => ({ coach: 'Look again: each part is cut the same way, so they are all the same size.' }), done: () => 'Yes, equal parts. Now we can use a fraction.' },
    { coach: `How many equal parts make the whole ${shape}? Count every part, shaded or not.`, visual: model(q), ask: { type: 'number', answer: f.d },
      wrong: (v) => ({ coach: +v === f.n ? 'That counts only the shaded parts. Count ALL the parts, the white ones too.' : +v === f.d - f.n ? 'That counts only the white parts. Count every part.' : `Touch each part and count: 1, 2, 3 … all the way around.` }),
      done: () => `Yes, ${f.d} equal parts. ${f.d} is the denominator: it goes on the bottom.` },
    { coach: 'Now count only the shaded parts. How many are shaded?', visual: model(q), ask: { type: 'number', answer: f.n },
      wrong: (v) => ({ coach: +v === f.d - f.n ? 'Those are the white parts. Count the colored ones.' : 'Count only the colored parts.' }),
      done: () => `Yes, ${f.n}. ${f.n} is the numerator: it goes on top.` },
    { coach: 'Put it together. Which fraction is shaded?', visual: model(q),
      ask: { type: 'choice', answer: fs(f), options: shuffle(fracChoices(f, [F(f.d, f.n), F(f.d - f.n, f.d), f.d - f.n > 0 ? F(f.n, f.d - f.n) : null]), fs(f) + 'nm') },
      wrong: (v) => ({ coach: nameFeedback(f, v) }), done: () => `Yes: ${t(f)}, ${fractionWords(f)}.` },
    { coach: `Why: the bottom number says how many equal parts make ONE whole. The top number counts the parts we are talking about. ${t(f)} means ${f.n} of ${f.d} equal parts.`, visual: () => fractionPic(f) },
  ];
}
function shadeSteps(q) {
  const f = q.f;
  return [
    { coach: `In ${t(f)}, which number tells how many equal parts make the whole?`, visual: () => fractionPic(f, 'bottom'),
      ask: { type: 'choice', answer: String(f.d), options: [{ v: String(f.n), label: String(f.n) }, { v: String(f.d), label: String(f.d) }] },
      wrong: () => ({ coach: 'The bottom number, the denominator, tells how many equal parts make one whole.' }), done: () => `Yes. The bar has ${f.d} parts.` },
    { coach: `And which number tells how many parts to shade?`, visual: () => fractionPic(f, 'top'),
      ask: { type: 'choice', answer: String(f.n), options: [{ v: String(f.n), label: String(f.n) }, { v: String(f.d), label: String(f.d) }] },
      wrong: () => ({ coach: 'The top number, the numerator, counts the parts we shade.' }), done: () => `Yes. Shade ${f.n}.` },
    { coach: `Your turn: shade ${t(f)}. Tap ${f.n} of the ${f.d} parts.`, ask: { type: 'shade', parts: f.d, answer: f.n },
      wrong: (v) => ({ coach: +v === f.d ? 'That is the whole bar. Shade only as many as the top number says.' : `You shaded ${v}. The top number says ${f.n}.` }),
      done: () => `Yes! ${f.n} of ${f.d} equal parts is ${t(f)}.` },
  ];
}
function nlSteps(q, place) {
  const { d, k } = q, f = F(k, d);
  const steps = [
    { coach: 'On a number line, 0 to 1 is one whole. Count the equal JUMPS (the spaces), not the tick marks. How many equal jumps from 0 to 1?',
      visual: () => numberLineSVG(d, { jumps: d, point: place ? null : k }), ask: { type: 'number', answer: d },
      wrong: (v) => ({ coach: +v === d + 1 ? `You counted the tick marks. There are ${d + 1} ticks but only ${d} spaces between them. Count the jumps.` : 'Count the numbered arcs: each arc is one jump.' }),
      done: () => `Yes, ${d} equal jumps. So each jump is [[1/${d}]], and ${d} is the denominator.` },
  ];
  if (place) steps.push(
    { coach: `The top number of ${t(f)} tells how many jumps to take from 0. How many jumps?`, visual: () => fractionPic(f, 'top'), ask: { type: 'number', answer: k },
      wrong: () => ({ coach: `Look at the top number of ${t(f)}.` }), done: () => `Yes, ${k} jumps.` },
    { coach: `Start at 0 and take ${k} jumps. Tap the tick where ${t(f)} goes.`, visual: () => numberLineSVG(d, { jumps: k }), ask: { type: 'tick', d, answer: k },
      wrong: (v) => ({ coach: +v === k + 1 ? 'One too far: the first tick is 0, so count jumps, not ticks.' : +v === k - 1 ? 'One jump short. Count the arcs again.' : `Count ${k} arcs from 0.` }),
      done: () => `Yes! ${t(f)} is ${k} jumps from 0.` });
  else steps.push(
    { coach: 'How many jumps from 0 to the dot?', visual: () => numberLineSVG(d, { jumps: k, point: k }), ask: { type: 'number', answer: k },
      wrong: (v) => ({ coach: +v === k + 1 ? 'You counted the tick at 0 too. Count the arcs from 0 to the dot.' : 'Count the arcs from 0 to the dot.' }), done: () => `Yes, ${k} jumps.` },
    { coach: 'So what fraction is the dot at?', visual: () => numberLineSVG(d, { jumps: k, point: k }),
      ask: { type: 'choice', answer: fs(f), options: shuffle(fracChoices(f, [F(k, d + 1), F(d, k), F(k + 1 <= d ? k + 1 : k - 1, d)]), 'nl' + fs(f)) },
      wrong: (v) => ({ coach: parseFrac(v)?.d === d + 1 ? 'The bottom is the number of JUMPS, not ticks.' : `The dot is ${k} jumps out of ${d}.` }), done: () => `Yes, ${t(f)}.` });
  return steps;
}

const genFrac = (r, max = 10, min = 2) => { const d = pick(r, min, max); return F(pick(r, 1, d - 1), d); };
const kq = (q) => JSON.stringify([q.kind, q.f, q.shape, q.part, q.d, q.k, q.widths]);
const ok = () => true;
export const KINDS = {
  'name-model': {
    prompt: (q) => ({ text: `What fraction of the ${q.shape === 'circle' ? 'circle' : 'bar'} is shaded?`, input: fracQ(), visual: model(q) }),
    answer: (q) => fs(q.f), check: (q, v) => sameValue(parseFrac(v), q.f), feedback: (q, v) => nameFeedback(q.f, v), tutor: nameSteps,
    gen: (r, q) => ({ f: genFrac(r, q.shape === 'circle' ? 8 : 10), shape: q.shape }), key: kq, valid: (q) => q.f.n > 0 && q.f.n < q.f.d,
    accepts: 'An equivalent fraction is also accepted.', skill: () => 'Naming a shaded fraction',
  },
  shade: {
    prompt: (q) => ({ text: `Shade ${t(q.f)} of the bar. Tap the parts to shade them, then press Check.`, input: { type: 'shade', parts: q.f.d } }),
    answer: (q) => String(q.f.n), feedback: (q, v) => (+v === q.f.d ? `That shades the whole bar. The bottom number, ${q.f.d}, is how many parts in all; the top number, ${q.f.n}, is how many to shade.` : +v === q.f.d - q.f.n ? `You shaded ${v}. The top number tells how many to shade: ${q.f.n}.` : `The top number tells how many parts to shade.`),
    tutor: shadeSteps, gen: (r) => ({ f: genFrac(r, 10, 3) }), key: kq, valid: (q) => q.f.n > 0 && q.f.n < q.f.d, skill: () => 'Shading a fraction',
  },
  'top-bottom': {
    prompt: (q) => ({ text: `In ${t(q.f)}, what does the ${q.part === 'd' ? q.f.d : q.f.n} tell you?`, input: { type: 'choice', long: true, options: shuffle([
      { v: 'parts', label: 'How many equal parts make one whole' }, { v: 'counted', label: 'How many of the equal parts are counted (shaded)' }, { v: 'wholes', label: 'How many wholes there are' }], q.id || fs(q.f)) }, visual: () => fractionPic(q.f) }),
    answer: (q) => (q.part === 'd' ? 'parts' : 'counted'),
    feedback: (q, v) => (v === 'wholes' ? 'A fraction is part of ONE whole. Neither number counts wholes.' : q.part === 'd' ? 'The bottom number is the denominator: it tells how many equal parts make the whole.' : 'The top number is the numerator: it counts the parts we are talking about.'),
    tutor: (q) => {
      const x = q.part === 'd' ? q.f.d : q.f.n;
      return [
        { coach: `Is ${x} the top number or the bottom number of ${t(q.f)}?`, visual: () => fractionPic(q.f, q.part === 'd' ? 'bottom' : 'top'),
          ask: { type: 'choice', answer: q.part === 'd' ? 'bottom' : 'top', options: [{ v: 'top', label: 'Top' }, { v: 'bottom', label: 'Bottom' }] }, wrong: () => ({ coach: 'Look at where the gold ring is.' }), done: () => `Yes, the ${q.part === 'd' ? 'bottom' : 'top'}.` },
        q.part === 'd'
          ? { coach: `Here is ${t(q.f)} as a bar. How many equal parts make the whole bar?`, visual: () => barSVG(q.f, { label: false }), ask: { type: 'number', answer: q.f.d }, wrong: () => ({ coach: 'Count every part, shaded or not.' }), done: () => `Yes: ${q.f.d}, the same as the bottom number. The denominator tells how many equal parts make one whole.` }
          : { coach: `Here is ${t(q.f)} as a bar. How many parts are shaded?`, visual: () => barSVG(q.f, { label: false }), ask: { type: 'number', answer: q.f.n }, wrong: () => ({ coach: 'Count only the colored parts.' }), done: () => `Yes: ${q.f.n}, the same as the top number. The numerator counts the parts we are talking about.` },
        { coach: 'Now go back and choose what the number tells you.', visual: () => fractionPic(q.f, q.part === 'd' ? 'bottom' : 'top') },
      ];
    },
    gen: (r, q) => ({ f: genFrac(r, 10, 3), part: q.part }), key: kq, valid: (q) => q.f.n > 0 && q.f.n < q.f.d && q.f.n !== q.f.d, skill: () => 'Numerator and denominator',
  },
  'equal-parts': {
    prompt: (q) => ({ text: `Does this bar show ${NAMES[q.widths.length]}?`, input: { type: 'choice', options: YESNO }, visual: () => partsSVG(q.widths) }),
    answer: (q) => (q.widths.every((w) => w === q.widths[0]) ? 'yes' : 'no'),
    feedback: (q, v) => (v === 'yes' ? `There are ${q.widths.length} parts, but they are not all the same size. ${NAMES[q.widths.length][0].toUpperCase() + NAMES[q.widths.length].slice(1)} need ${q.widths.length} EQUAL parts.` : `Check again: count the parts, then check that every part is the same size.`),
    tutor: (q) => {
      const n = q.widths.length, eq = q.widths.every((w) => w === q.widths[0]);
      return [
        { coach: 'How many parts is the bar cut into?', visual: () => partsSVG(q.widths), ask: { type: 'number', answer: n }, wrong: () => ({ coach: 'Count the boxes from left to right.' }), done: () => `Yes, ${n} parts.` },
        { coach: 'Now the important check. The numbers under the bar measure each part. Are all the parts the same size?', visual: () => partsSVG(q.widths, { measure: true }), ask: { type: 'choice', answer: eq ? 'yes' : 'no', options: YESNO },
          wrong: () => ({ coach: eq ? 'Every part measures the same.' : 'Look at the measures: one part is bigger than another.' }), done: () => (eq ? 'Yes, all equal.' : 'Right, they are NOT equal.') },
        { coach: `${NAMES[n][0].toUpperCase() + NAMES[n].slice(1)} means ${n} EQUAL parts. So does this bar show ${NAMES[n]}?`, visual: () => partsSVG(q.widths, { measure: true }), ask: { type: 'choice', answer: eq ? 'yes' : 'no', options: YESNO },
          wrong: () => ({ coach: eq ? `It has ${n} parts and they are all equal.` : `It has ${n} parts, but they are not equal. Fractions need equal parts.` }), done: () => (eq ? `Yes, ${n} equal parts are ${NAMES[n]}.` : `Right: no. Unequal parts are not ${NAMES[n]}.`) },
      ];
    },
    gen: (r, q) => {
      const n = pick(r, 3, 6), equal = q.widths.every((w) => w === q.widths[0]);
      let widths = Array(n).fill(1);
      if (!equal) { widths = widths.map(() => pick(r, 1, 3)); if (widths.every((w) => w === widths[0])) widths[pick(r, 0, n - 1)] = widths[0] === 1 ? 2 : 1; }
      return { widths };
    },
    key: kq, valid: (q) => q.widths.length >= 2 && !!NAMES[q.widths.length], skill: () => 'Equal parts',
  },
  'nl-name': {
    prompt: (q) => ({ text: 'What fraction does the dot show on the number line?', input: fracQ(), visual: () => numberLineSVG(q.d, { point: q.k }) }),
    answer: (q) => `${q.k}/${q.d}`, check: (q, v) => sameValue(parseFrac(v), F(q.k, q.d)),
    feedback: (q, v) => { const g = parseFrac(v); if (g && g.d === q.d + 1) return `You counted the tick marks (${q.d + 1}). Count the equal jumps between them: there are ${q.d}.`; if (g && g.n === q.k + 1) return 'The top number counts jumps from 0. The tick at 0 is not a jump.'; return 'Count the equal jumps from 0 to 1 for the bottom, and the jumps from 0 to the dot for the top.'; },
    tutor: (q) => nlSteps(q, false), gen: (r) => { const d = pick(r, 2, 10); return { d, k: pick(r, 1, d - 1) }; }, key: kq, valid: (q) => q.k > 0 && q.k < q.d,
    accepts: 'An equivalent fraction is also accepted.', skill: () => 'Fractions on a number line',
  },
  'nl-place': {
    prompt: (q) => ({ text: `Tap the tick mark where ${t(F(q.k, q.d))} goes on the number line.`, input: { type: 'tick', d: q.d } }),
    answer: (q) => String(q.k), feedback: (q, v) => (+v === q.k + 1 ? 'One tick too far. The first tick is 0: count jumps, not ticks.' : +v === q.d - q.k ? 'That counts from the 1 end. Start at 0.' : `The top number tells how many jumps from 0. Take ${q.k} jumps.`),
    tutor: (q) => nlSteps(q, true), gen: (r) => { const d = pick(r, 2, 10); return { d, k: pick(r, 1, d - 1) }; }, key: kq, valid: (q) => q.k > 0 && q.k < q.d, skill: () => 'Fractions on a number line',
  },
};
const P = (id, kind, x) => ({ id: 'S2-' + id, section: 'S2', kind, ...x });
export const PRACTICE = [
  P('P01', 'name-model', { f: F(3, 5), shape: 'bar' }), P('P02', 'shade', { f: F(2, 6) }), P('P03', 'top-bottom', { f: F(5, 8), part: 'd' }),
  P('P04', 'equal-parts', { widths: [2, 1, 1] }), P('P05', 'nl-name', { d: 4, k: 3 }), P('P06', 'name-model', { f: F(3, 8), shape: 'circle' }),
  P('P07', 'nl-place', { d: 3, k: 2 }), P('P08', 'top-bottom', { f: F(4, 7), part: 'n' }), P('P09', 'equal-parts', { widths: [1, 1, 1, 1] }), P('P10', 'nl-name', { d: 6, k: 5 }),
];
export const TEST = [
  P('T01', 'name-model', { f: F(5, 7), shape: 'bar' }), P('T02', 'shade', { f: F(3, 4) }), P('T03', 'top-bottom', { f: F(2, 9), part: 'd' }),
  P('T04', 'equal-parts', { widths: [1, 1, 2, 1] }), P('T05', 'nl-name', { d: 3, k: 2 }), P('T06', 'name-model', { f: F(5, 6), shape: 'circle' }),
  P('T07', 'nl-place', { d: 8, k: 5 }), P('T08', 'top-bottom', { f: F(7, 10), part: 'n' }), P('T09', 'equal-parts', { widths: [1, 1, 1] }), P('T10', 'nl-name', { d: 5, k: 4 }),
];
export const TEACH = [
  { id: 'rules', title: 'What is a fraction?', steps: [
    { coach: 'A fraction names part of ONE whole. Three things matter: the whole, the equal parts, and two numbers. The bottom number, the denominator, says how many equal parts make the whole. The top number, the numerator, counts the parts we talk about.', visual: () => fractionPic(F(3, 5)) },
    { coach: 'Why equal parts? A fraction only works when every part is the same size. This bar has 3 parts, but they are not equal, so it does NOT show thirds.', visual: () => partsSVG([2, 1, 1], { measure: true }) }] },
  { id: 'ex1', title: 'Name the shaded part', steps: nameSteps({ f: F(3, 5), shape: 'bar' }) },
  { id: 'ex2', title: 'Shade a fraction', steps: [
    { coach: `Now the other way: we know the fraction and we draw it. A circle works the same as a bar. This circle shows ${t(F(3, 8))}: 8 equal parts, 3 shaded.`, visual: () => circleSVG(F(3, 8)) },
    ...shadeSteps({ f: F(4, 6) })] },
  { id: 'ex3', title: 'Fractions on a number line', steps: [
    { coach: 'A number line is a ruler for numbers. From 0 to 1 is one whole, cut into equal jumps. The trick: count the jumps, not the tick marks. This line has 5 tick marks but only 4 jumps.', visual: () => numberLineSVG(4, { jumps: 4 }) },
    ...nlSteps({ d: 4, k: 3 }, false), ...nlSteps({ d: 6, k: 2 }, true)] },
];
