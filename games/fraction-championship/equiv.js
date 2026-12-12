// Inning 3 (equivalent fractions) and Inning 4 (missing numbers). Equivalent = same amount of the same-size whole.
// The rule we teach: multiply (or divide) the top and the bottom by the SAME number. Adding never keeps the amount.
import { F, t, fs, YESNO, pick, oneOf, parseFrac, fracChoices, shuffle, ROLES, low } from './kit.js';
import { equivalent, butterfly } from './math.js';
import { barSVG, stackSVG, numberLineSVG, fractionPic } from './diagrams.js';

const mul = (f, m) => F(f.n * m, f.d * m);
const proper = (f) => !!f && f.n > 0 && f.n < f.d && f.d <= 12;
const bars = (a, b, cut) => () => stackSVG([{ f: a, cut }, { f: b, color: '#B45309' }]);
/** Order a pair so `small` has the smaller denominator. */
const ordered = (L, R) => (L.d <= R.d ? [L, R] : [R, L]);

/* ---------- Inning 3 tutors ---------- */
export function yesNoSteps(q) {
  const { L, R } = q, [a, b] = ordered(L, R), eq = equivalent(L, R);
  if (b.d % a.d === 0 && b.d !== a.d) {
    const m = b.d / a.d, top = a.n * m;
    return [
      { coach: `Equivalent means the same amount. Start with the bottoms: ${a.d} and ${b.d}. What number times ${a.d} makes ${b.d}?`, visual: () => fractionPic(a, 'bottom'), ask: { type: 'number', answer: m },
        wrong: (v) => ({ coach: +v === b.d - a.d ? `${a.d} + ${v} = ${b.d}, but fractions need multiplying, not adding. ${a.d} × what = ${b.d}?` : `Count by ${a.d}s until you reach ${b.d}: how many jumps?` }), done: () => `Yes, ${a.d} × ${m} = ${b.d}.` },
      { coach: `To stay the same amount, the top must be multiplied by the same number. What is ${a.n} × ${m}?`, visual: () => fractionPic(a, 'top'), ask: { type: 'number', answer: top },
        wrong: () => ({ coach: `Multiply: ${a.n} groups of ${m}.` }), done: () => `Yes, ${a.n} × ${m} = ${top}. So ${t(a)} = [[${top}/${b.d}]].` },
      { coach: `${t(a)} is the same as [[${top}/${b.d}]]. Is that the same as ${t(b)}?`, visual: () => fractionPic(F(top, b.d)), ask: { type: 'choice', answer: top === b.n ? 'yes' : 'no', options: YESNO },
        wrong: () => ({ coach: `Compare the tops: ${top} and ${b.n}.` }), done: () => (eq ? `Yes! The tops match, so they are equivalent.` : `Right: ${top} is not ${b.n}, so they are NOT equivalent.`) },
      { coach: `See it: cut each piece of ${t(a)} into ${m}. ` + (eq ? 'The shaded parts line up exactly: same amount.' : 'The shaded parts do not line up: different amounts.'), visual: bars(a, b, m) },
    ];
  }
  const p = butterfly(L, R), k = R.n - L.n;
  const steps = [];
  if (k > 0 && R.d - L.d === k) steps.push({ coach: `Look at how ${t(L)} turned into ${t(R)}. What happened to the top and the bottom?`, visual: () => fractionPic(R),
    ask: { type: 'choice', answer: 'add', options: [{ v: 'add', label: `${k} was added to both` }, { v: 'mul', label: `Both were multiplied by ${k}` }] },
    wrong: () => ({ coach: `${L.n} + ${k} = ${R.n} and ${L.d} + ${k} = ${R.d}. That is adding.` }), done: () => 'Right, they ADDED. Adding the same number does not keep the amount. Let’s check.' });
  steps.push(
    { coach: `Look at the same-size bars. Is the same amount shaded for ${t(L)} and ${t(R)}?`, visual: bars(L, R), ask: { type: 'choice', answer: eq ? 'yes' : 'no', options: YESNO },
      wrong: () => ({ coach: 'Look where each shaded part ends. Do they end at the same spot?' }), done: () => (eq ? 'Yes, the same amount.' : 'Right, they end at different spots.') },
    { coach: `A sure test: butterfly products tie only for equivalent fractions. ${L.n} × ${R.d} = ${p.left} and ${R.n} × ${L.d} = ${p.right}. Do they tie?`, visual: () => null,
      ask: { type: 'choice', answer: p.left === p.right ? 'yes' : 'no', options: YESNO }, wrong: () => ({ coach: `Is ${p.left} the same number as ${p.right}?` }),
      done: () => (eq ? 'They tie, so they are equivalent.' : `${p.left} and ${p.right} are different, so they are NOT equivalent.`) });
  return steps;
}
function scaleSteps(f, m, why = true) {
  const g = mul(f, m);
  return [
    { coach: `Multiply the top: ${f.n} × ${m} = ?`, visual: () => fractionPic(f, 'top'), ask: { type: 'number', answer: g.n }, wrong: (v) => ({ coach: +v === f.n + m ? 'You added. Multiply instead.' : `${f.n} groups of ${m}.` }), done: () => `Yes, ${g.n}.` },
    { coach: `Now the bottom, by the SAME number: ${f.d} × ${m} = ?`, visual: () => fractionPic(f, 'bottom'), ask: { type: 'number', answer: g.d }, wrong: (v) => ({ coach: +v === f.d + m ? 'You added. Multiply instead.' : `${f.d} groups of ${m}.` }), done: () => `Yes, ${g.d}. So ${t(f)} = ${t(g)}.` },
    ...(why ? [{ coach: `Why is it the same amount? Multiplying by ${m} cuts every piece into ${m} smaller pieces. There are ${m} times as many pieces, and each is ${m} times smaller, so the shaded amount does not change.`, visual: () => stackSVG([{ f, cut: m, label: `${fs(f)} = ${fs(g)}` }]) }] : []),
  ];
}
function modelSteps(f, m) {
  const g = mul(f, m);
  return [
    { coach: `The bar shows ${t(f)}. Each part is cut into ${m} smaller equal pieces (the dashed lines). How many small pieces make the whole bar now?`, visual: () => barSVG(f, { cut: m, label: false }), ask: { type: 'number', answer: g.d },
      wrong: (v) => ({ coach: +v === f.d ? 'That is the old number of parts. Count the small pieces, or multiply: ' + f.d + ' parts × ' + m + ' pieces each.' : `${f.d} parts, each cut into ${m}: ${f.d} × ${m}.` }), done: () => `Yes, ${g.d} small pieces.` },
    { coach: 'How many small pieces are shaded?', visual: () => barSVG(f, { cut: m, label: false }), ask: { type: 'number', answer: g.n },
      wrong: () => ({ coach: `${f.n} shaded parts, each cut into ${m}: ${f.n} × ${m}.` }), done: () => `Yes, ${g.n}. So the bar shows ${t(g)}.` },
    { coach: `Did the shaded amount change when we cut the pieces?`, visual: () => barSVG(f, { cut: m, label: `${fs(f)} = ${fs(g)}` }), ask: { type: 'choice', answer: 'no', options: YESNO },
      wrong: () => ({ coach: 'Cutting does not add or remove any color. The same part of the bar is shaded.' }), done: () => `Right. ${t(f)} = ${t(g)}: equivalent fractions, same amount, new name.` },
  ];
}
function nlSteps(a, m) {
  const d2 = a.d * m, g = mul(a, m);
  return [
    { coach: `Both lines are the same length, 0 to 1. The top line has ${a.d} jumps; the bottom line has ${d2}. How many small jumps fit in ONE big jump?`, visual: () => numberLineSVG(a.d, { point: a.n, second: { d: d2 } }), ask: { type: 'number', answer: m },
      wrong: () => ({ coach: `${a.d} big jumps and ${d2} small jumps cover the same line: ${a.d} × what = ${d2}?` }), done: () => `Yes, ${m}.` },
    { coach: `The dot is ${a.n} big ${a.n === 1 ? 'jump' : 'jumps'} from 0. How many small jumps is that?`, visual: () => numberLineSVG(a.d, { point: a.n, second: { d: d2, jumps: g.n }, align: a.n / a.d }), ask: { type: 'number', answer: g.n },
      wrong: () => ({ coach: `Each big jump is ${m} small jumps: ${a.n} × ${m}.` }), done: () => `Yes, ${g.n}. So ${t(a)} and ${t(g)} are at the same spot: equivalent.` },
  ];
}

const kq = (q) => JSON.stringify([q.kind, q.L, q.R, q.f, q.m, q.a, q.b, q.hide]);
const baseFrac = (r, maxD = 5) => { const d = pick(r, 2, maxD); return F(pick(r, 1, d - 1), d); };
export const KINDS = {
  'eq-yesno': {
    prompt: (q) => ({ text: `Are ${t(q.L)} and ${t(q.R)} equivalent fractions?`, input: { type: 'choice', options: YESNO } }),
    answer: (q) => (equivalent(q.L, q.R) ? 'yes' : 'no'),
    feedback: (q, v) => { const [a, b] = ordered(q.L, q.R); if (v === 'yes' && b.n - a.n === b.d - a.d) return 'The same number was ADDED to the top and bottom. Adding does not keep the amount; only multiplying does.'; return v === 'yes' ? 'Check it: multiply the top and bottom of the smaller-number fraction by the same number. Do you land on the other fraction?' : 'Check it: what times the small bottom makes the big bottom? Do the same to the top.'; },
    tutor: yesNoSteps,
    gen: (r, q) => {
      const want = equivalent(q.L, q.R), a = baseFrac(r), m = pick(r, 2, Math.floor(10 / a.d) || 2);
      let b;
      if (want) b = mul(a, m);
      else { const k = pick(r, 1, 3); b = r() < 0.5 ? F(a.n + k, a.d + k) : F(a.n * m + (r() < 0.5 ? 1 : -1), a.d * m); }
      return r() < 0.5 ? { L: a, R: b } : { L: b, R: a };
    },
    key: kq, valid: (q) => proper(q.L) && proper(q.R) && q.L.d !== q.R.d && q.L.d <= 10 && q.R.d <= 10, skill: () => 'Are they equivalent?',
  },
  'eq-scale': {
    prompt: (q) => ({ text: `Multiply the top and the bottom of ${t(q.f)} by ${q.m}. What fraction do you get?`, input: { type: 'fraction' } }),
    answer: (q) => fs(mul(q.f, q.m)),
    feedback: (q, v) => { const g = parseFrac(v), w = mul(q.f, q.m); if (!g) return 'Type the top and the bottom.'; if (g.n === w.n && g.d === q.f.d) return 'You multiplied only the top. Multiply the bottom too.'; if (g.d === w.d && g.n === q.f.n) return 'You multiplied only the bottom. Multiply the top too.'; if (g.n === q.f.n + q.m && g.d === q.f.d + q.m) return `You added ${q.m}. Multiply by ${q.m} instead.`; return `Multiply each number by ${q.m}: ${q.f.n} × ${q.m} and ${q.f.d} × ${q.m}.`; },
    tutor: (q) => scaleSteps(q.f, q.m), gen: (r) => { const f = baseFrac(r); return { f, m: pick(r, 2, Math.max(2, Math.floor(10 / f.d))) }; },
    key: kq, valid: (q) => proper(q.f) && q.f.d * q.m <= 10 && q.m >= 2, skill: () => 'Making an equivalent fraction',
  },
  'eq-model': {
    prompt: (q) => ({ text: `This bar shows ${t(q.f)}. Each part is cut into ${q.m} equal pieces. What fraction of the bar is shaded now?`, input: { type: 'fraction' }, visual: () => barSVG(q.f, { cut: q.m, label: false }) }),
    answer: (q) => fs(mul(q.f, q.m)),
    feedback: (q, v) => { const g = parseFrac(v), w = mul(q.f, q.m); if (g && g.n === q.f.n && g.d === q.f.d) return 'That is the old name. Count the small pieces now.'; if (g && g.d === w.d) return `The bottom is right. Count the shaded small pieces: ${q.f.n} parts, each cut into ${q.m}.`; if (g && g.n === w.n) return `The top is right. Count ALL the small pieces: ${q.f.d} parts, each cut into ${q.m}.`; return 'Count the small pieces in the whole bar for the bottom, and the shaded small pieces for the top.'; },
    tutor: (q) => modelSteps(q.f, q.m), gen: (r) => { const f = baseFrac(r); return { f, m: pick(r, 2, Math.max(2, Math.floor(10 / f.d))) }; },
    key: kq, valid: (q) => proper(q.f) && q.f.d * q.m <= 10 && q.m >= 2, skill: () => 'Equivalent fractions with models',
  },
  'eq-choose': {
    prompt: (q) => { const w = mul(q.f, q.m); return { text: `Which fraction is equivalent to ${t(q.f)}?`, input: { type: 'choice', options: shuffle(fracChoices(w, [F(q.f.n + q.m, q.f.d + q.m), F(q.f.n, q.f.d * q.m), F(w.n + 1 < w.d ? w.n + 1 : w.n - 1, w.d)]), kq(q)) } }; },
    answer: (q) => fs(mul(q.f, q.m)),
    feedback: (q, v) => { const g = parseFrac(v); if (g && g.n === q.f.n + q.m) return `That adds ${q.m} to the top and bottom. Adding changes the amount.`; if (g && g.n === q.f.n) return 'Only the bottom changed. When the bottom is multiplied, the top must be too.'; return 'Find the choice where the top AND bottom were multiplied by the same number.'; },
    tutor: (q) => { const w = mul(q.f, q.m); return [
      { coach: `An equivalent fraction multiplies the top AND bottom by the same number. Look at the choice with bottom ${w.d}. What number times ${q.f.d} makes ${w.d}?`, visual: () => fractionPic(q.f, 'bottom'), ask: { type: 'number', answer: q.m }, wrong: () => ({ coach: `Count by ${q.f.d}s to ${w.d}.` }), done: () => `Yes, ${q.m}.` },
      ...scaleSteps(q.f, q.m).slice(0, 1),
      { coach: `So ${t(q.f)} = ${t(w)}. Both were multiplied by ${q.m}. The other choices added or changed only one number.`, visual: bars(q.f, w, q.m) }]; },
    gen: (r) => { const f = baseFrac(r); return { f, m: pick(r, 2, Math.max(2, Math.floor(10 / f.d))) }; },
    key: kq, valid: (q) => proper(q.f) && q.f.d * q.m <= 10 && q.m >= 2 && proper(F(q.f.n + q.m, q.f.d + q.m)), skill: () => 'Choosing an equivalent fraction',
  },
  'eq-nl': {
    prompt: (q) => { const g = mul(q.a, q.m), d2 = g.d; return { text: `The two number lines are the same length. The dot on the top line is at ${t(q.a)}. Which fraction on the bottom line is at the same spot?`,
      input: { type: 'choice', options: shuffle(fracChoices(g, [F(q.a.n, d2), F(Math.min(g.n + 1, d2 - 1) === g.n ? g.n - 1 : g.n + 1, d2), F(q.a.n + q.m, d2)]), kq(q)) }, visual: () => numberLineSVG(q.a.d, { point: q.a.n, second: { d: d2 } }) }; },
    answer: (q) => fs(mul(q.a, q.m)),
    feedback: (q, v) => (parseFrac(v)?.n === q.a.n ? `That keeps the same top number, but the bottom line has smaller jumps. Each big jump is ${q.m} small jumps.` : `Follow the dot straight down to the bottom line and count the small jumps from 0.`),
    tutor: (q) => nlSteps(q.a, q.m), gen: (r) => { const a = baseFrac(r, 5); return { a, m: pick(r, 2, Math.max(2, Math.floor(10 / a.d))) }; },
    key: kq, valid: (q) => proper(q.a) && q.a.d * q.m <= 10 && q.m >= 2, skill: () => 'Equivalent fractions on number lines',
  },
};

/* ---------- Inning 4: missing numbers ---------- */
// q.a is the full fraction, q.b the fraction with one number hidden (q.hide = 'n' or 'd'). b may be bigger (multiply) or smaller (divide).
const shown = (q) => `${t(q.a)} = [[${q.hide === 'n' ? '?' : q.b.n}/${q.hide === 'd' ? '?' : q.b.d}]]`;
const missAns = (q) => (q.hide === 'n' ? q.b.n : q.b.d);
function missSteps(q) {
  const { a, b, hide } = q, known = hide === 'n' ? 'd' : 'n', up = b[known] > a[known];
  const kA = a[known], kB = b[known], m = up ? kB / kA : kA / kB, other = hide === 'n' ? 'top' : 'bottom', knownWord = known === 'd' ? 'bottoms' : 'tops';
  const from = a[hide], ans = missAns(q);
  return [
    { coach: `Which pair of numbers do we know on BOTH sides of the equal sign?`, visual: () => null,
      ask: { type: 'choice', answer: known, options: [{ v: 'n', label: `The tops: ${a.n} and ${hide === 'n' ? '?' : b.n}` }, { v: 'd', label: `The bottoms: ${a.d} and ${hide === 'd' ? '?' : b.d}` }] },
      wrong: () => ({ coach: 'One of those pairs has a question mark. Pick the pair with two numbers.' }), done: () => `Yes, the ${knownWord}: ${kA} and ${kB}.` },
    up
      ? { coach: `What number times ${kA} makes ${kB}?`, ask: { type: 'number', answer: m }, wrong: (v) => ({ coach: +v === kB - kA ? `${kA} + ${v} = ${kB} is adding. We need ${kA} × ? = ${kB}. Count by ${kA}s.` : `Count by ${kA}s until you reach ${kB}.` }), done: () => `Yes, ${kA} × ${m} = ${kB}.` }
      : { coach: `The numbers got smaller, so we divide. What number times ${kB} makes ${kA}?`, ask: { type: 'number', answer: m }, wrong: () => ({ coach: `Count by ${kB}s until you reach ${kA}.` }), done: () => `Yes, ${kB} × ${m} = ${kA}. So we divide by ${m}.` },
    { coach: up ? `Equivalent fractions do the same thing to the top and the bottom. So the ${other}: ${from} × ${m} = ?` : `Do the same to the ${other}: ${from} ÷ ${m} = ? (What times ${m} makes ${from}?)`,
      ask: { type: 'number', answer: ans }, wrong: (v) => ({ coach: +v === from + (kB - kA) ? 'That adds. Multiply or divide by the same number instead.' : up ? `${from} groups of ${m}.` : `Split ${from} into ${m} equal groups.` }),
      done: () => `Yes! The missing number is ${ans}. ${t(a)} = ${t(b)}.` },
    { coach: `Check with the picture: ${t(a)} and ${t(b)} shade the same amount of same-size bars.`, visual: bars(a.d < b.d ? a : b, a.d < b.d ? b : a, m) },
  ];
}
export const MISS_KINDS = {
  miss: {
    prompt: (q) => ({ text: `Find the missing number: ${shown(q)}`, input: { type: 'number' } }),
    answer: (q) => String(missAns(q)),
    feedback: (q, v) => {
      const known = q.hide === 'n' ? 'd' : 'n', diff = q.b[known] - q.a[known], n = +v, m = q.b[known] > q.a[known] ? q.b[known] / q.a[known] : q.a[known] / q.b[known];
      if (n === q.a[q.hide] + diff) return `You added ${Math.abs(diff)} to match the other number. Equivalent fractions multiply or divide the top and bottom by the same number.`;
      if (n === m) return `${m} is the number you multiply or divide by. Now use it on the ${q.hide === 'n' ? 'top' : 'bottom'} number.`;
      return `Find what the ${known === 'd' ? 'bottom' : 'top'} was multiplied or divided by, then do the same to the ${q.hide === 'n' ? 'top' : 'bottom'}.`;
    },
    tutor: missSteps,
    gen: (r, q) => {
      const a0 = baseFrac(r, 5), m = pick(r, 2, Math.max(2, Math.floor(10 / a0.d))), big = mul(a0, m), up = q.b[q.hide === 'n' ? 'd' : 'n'] > q.a[q.hide === 'n' ? 'd' : 'n'];
      return up ? { a: a0, b: big, hide: q.hide } : { a: big, b: a0, hide: q.hide };
    },
    key: kq, valid: (q) => proper(q.a) && proper(q.b) && equivalent(q.a, q.b) && q.a.d !== q.b.d && Math.max(q.a.d, q.b.d) <= 12, skill: (q) => 'Missing numbers in equivalent fractions',
  },
  'miss-add': {
    prompt: (q) => { const add = q.b.d - q.a.d; return { text: `${q.who} found the missing number in ${t(q.a)} = [[?/${q.b.d}]] like this: “${q.a.d} + ${add} = ${q.b.d}, so add ${add} to the top: ${q.a.n} + ${add} = ${q.a.n + add}.” Is that right?`,
      input: { type: 'choice', long: true, options: [{ v: 'no', label: `No. Multiply both by the same number, so the top is ${q.b.n}.` }, { v: 'yes', label: 'Yes. Do the same thing to the top and the bottom.' }] } }; },
    answer: () => 'no', feedback: (q) => `Adding changes the amount. Check the bars: ${t(q.a)} and [[${q.a.n + q.b.d - q.a.d}/${q.b.d}]] are different amounts.`,
    tutor: (q) => { const wrong = F(q.a.n + q.b.d - q.a.d, q.b.d); return [
      { coach: `Let’s test ${low(q.who)}’s answer, [[${wrong.n}/${wrong.d}]]. Is the same amount shaded as ${t(q.a)}?`, visual: bars(q.a, wrong), ask: { type: 'choice', answer: 'no', options: YESNO },
        wrong: () => ({ coach: 'Look at where the shading ends on each bar.' }), done: () => 'Right, different amounts. So adding did not work.' },
      ...missSteps({ a: q.a, b: q.b, hide: 'n' }).slice(1)]; },
    gen: (r) => { const a = baseFrac(r, 5), m = pick(r, 2, Math.max(2, Math.floor(10 / a.d))); return { a, b: mul(a, m), who: oneOf(r, ROLES) }; },
    key: (q) => JSON.stringify(['miss-add', q.a, q.b]), valid: (q) => proper(q.a) && proper(q.b) && equivalent(q.a, q.b) && q.b.n !== q.a.n + q.b.d - q.a.d && q.a.n + q.b.d - q.a.d < q.b.d,
    skill: () => 'Why adding does not make equivalent fractions',
  },
};

const P3 = (id, kind, x) => ({ id: 'S3-' + id, section: 'S3', kind, ...x });
export const S3_PRACTICE = [
  P3('P01', 'eq-model', { f: F(1, 3), m: 2 }), P3('P02', 'eq-yesno', { L: F(1, 2), R: F(3, 6) }), P3('P03', 'eq-scale', { f: F(3, 4), m: 2 }),
  P3('P04', 'eq-yesno', { L: F(2, 3), R: F(3, 4) }), P3('P05', 'eq-choose', { f: F(1, 4), m: 2 }), P3('P06', 'eq-nl', { a: F(1, 2), m: 3 }),
  P3('P07', 'eq-yesno', { L: F(3, 5), R: F(5, 10) }), P3('P08', 'eq-model', { f: F(2, 5), m: 2 }), P3('P09', 'eq-scale', { f: F(1, 3), m: 3 }), P3('P10', 'eq-choose', { f: F(2, 3), m: 3 }),
];
export const S3_TEST = [
  P3('T01', 'eq-model', { f: F(3, 4), m: 2 }), P3('T02', 'eq-yesno', { L: F(2, 5), R: F(4, 10) }), P3('T03', 'eq-scale', { f: F(2, 5), m: 2 }),
  P3('T04', 'eq-yesno', { L: F(1, 3), R: F(2, 4) }), P3('T05', 'eq-choose', { f: F(1, 2), m: 4 }), P3('T06', 'eq-nl', { a: F(2, 3), m: 2 }),
  P3('T07', 'eq-yesno', { L: F(6, 8), R: F(3, 4) }), P3('T08', 'eq-model', { f: F(1, 2), m: 3 }), P3('T09', 'eq-scale', { f: F(4, 5), m: 2 }), P3('T10', 'eq-yesno', { L: F(3, 4), R: F(5, 8) }),
];
const P4 = (id, kind, x) => ({ id: 'S4-' + id, section: 'S4', kind, ...x });
export const S4_PRACTICE = [
  P4('P01', 'miss', { a: F(1, 3), b: F(2, 6), hide: 'n' }), P4('P02', 'miss', { a: F(2, 5), b: F(4, 10), hide: 'd' }), P4('P03', 'miss', { a: F(3, 4), b: F(6, 8), hide: 'n' }),
  P4('P04', 'miss-add', { a: F(1, 4), b: F(2, 8), who: 'The shortstop' }), P4('P05', 'miss', { a: F(4, 8), b: F(1, 2), hide: 'n' }), P4('P06', 'miss', { a: F(1, 2), b: F(5, 10), hide: 'd' }),
  P4('P07', 'miss', { a: F(2, 3), b: F(6, 9), hide: 'n' }), P4('P08', 'miss', { a: F(6, 10), b: F(3, 5), hide: 'd' }), P4('P09', 'miss', { a: F(1, 5), b: F(2, 10), hide: 'n' }), P4('P10', 'miss', { a: F(3, 9), b: F(1, 3), hide: 'n' }),
];
export const S4_TEST = [
  P4('T01', 'miss', { a: F(1, 4), b: F(3, 12), hide: 'n' }), P4('T02', 'miss', { a: F(2, 3), b: F(4, 6), hide: 'd' }), P4('T03', 'miss', { a: F(3, 5), b: F(6, 10), hide: 'n' }),
  P4('T04', 'miss-add', { a: F(1, 3), b: F(3, 9), who: 'The pitcher' }), P4('T05', 'miss', { a: F(6, 8), b: F(3, 4), hide: 'n' }), P4('T06', 'miss', { a: F(1, 2), b: F(4, 8), hide: 'd' }),
  P4('T07', 'miss', { a: F(2, 4), b: F(4, 8), hide: 'n' }), P4('T08', 'miss', { a: F(8, 10), b: F(4, 5), hide: 'd' }), P4('T09', 'miss', { a: F(1, 6), b: F(2, 12), hide: 'd' }), P4('T10', 'miss', { a: F(4, 6), b: F(2, 3), hide: 'n' }),
];

export const S3_TEACH = [
  { id: 'rules', title: 'Same amount, new name', steps: [
    { coach: `Equivalent fractions name the SAME amount of the same-size whole with different numbers. Look: ${t(F(1, 2))} and ${t(F(2, 4))} shade exactly the same part of these bars.`, visual: () => stackSVG([{ f: F(1, 2) }, { f: F(2, 4), color: '#B45309' }]) },
    { coach: `The rule: multiply (or divide) the top AND the bottom by the same number. Never add. Why? Multiplying cuts every piece into equal smaller pieces, so nothing is added or taken away.`, visual: () => barSVG(F(1, 2), { cut: 2, label: '1/2 = 2/4' }) }] },
  { id: 'ex1', title: 'Cut the pieces', steps: modelSteps(F(2, 3), 2) },
  { id: 'ex2', title: 'Multiply top and bottom', steps: [{ coach: `Now without a picture. Make a fraction equivalent to ${t(F(3, 4))} by multiplying the top and the bottom by 2.`, visual: () => fractionPic(F(3, 4)) }, ...scaleSteps(F(3, 4), 2), ...nlSteps(F(3, 4), 2)] },
  { id: 'ex3', title: 'The adding trap', steps: [{ coach: `A trap: some kids say ${t(F(1, 2))} = ${t(F(2, 3))} because they added 1 to the top and the bottom. Let’s test it.`, visual: () => fractionPic(F(2, 3)) }, ...yesNoSteps({ L: F(1, 2), R: F(2, 3) })] },
];
export const S4_TEACH = [
  { id: 'rules', title: 'Find the missing number', steps: [
    { coach: `A missing-number problem is an equivalent fraction with a blank, like ${t(F(2, 3))} = [[?/9]]. The two fractions are the same amount, so the top and bottom changed by the SAME multiply or divide.`, visual: () => fractionPic(F(2, 3)) },
    { coach: 'Three steps: find the pair you know on both sides. Find the number that pair was multiplied or divided by. Do the same thing to the other number.', visual: () => stackSVG([{ f: F(2, 3), cut: 3 }, { f: F(6, 9), color: '#B45309' }]) }] },
  { id: 'ex1', title: 'Missing top', steps: missSteps({ a: F(2, 3), b: F(6, 9), hide: 'n' }) },
  { id: 'ex2', title: 'Missing bottom', steps: missSteps({ a: F(1, 5), b: F(2, 10), hide: 'd' }) },
  { id: 'ex3', title: 'Going smaller, and the adding trap', steps: [...missSteps({ a: F(6, 8), b: F(3, 4), hide: 'n' }),
    { coach: `Watch out: for ${t(F(1, 4))} = [[?/8]], some kids add 4 because 4 + 4 = 8, and get [[5/8]]. But ${t(F(1, 4))} and ${t(F(5, 8))} are different amounts. Multiply: 4 × 2 = 8, so 1 × 2 = 2.`, visual: () => stackSVG([{ f: F(1, 4) }, { f: F(5, 8), color: '#B45309' }]) }] },
];
