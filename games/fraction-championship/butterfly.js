// Inning 7: the Butterfly Method. Teaching scripts, the ? tutor for every question kind, prompts and mistake feedback.
// Text may hold [[n/d]] (drawn as a stacked fraction, spoken as "four sixths"). Each tutor step asks ONE thing and waits.
import { butterfly, compare, symbolFor, fractionWords, SYMBOL_WORDS, answerFor, frac, lcm } from './math.js';
import { butterflySVG, barsSVG, groupsSVG, missingSVG } from './diagrams.js';

const t = (f) => `[[${f.n}/${f.d}]]`;
const SYM_OPTS = [{ v: '>', label: '>', sub: 'greater than' }, { v: '<', label: '<', sub: 'less than' }, { v: '=', label: '=', sub: 'equal to' }];
const low = (w) => w.charAt(0).toLowerCase() + w.slice(1);
const YESNO = [{ v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }];

/* ---------- prompts ---------- */
export function prompt(q) {
  const { L, R } = q, p = butterfly(L, R);
  switch (q.kind) {
    case 'compare': return { text: `Compare. Which symbol goes in the box? ${t(L)} ☐ ${t(R)}`, input: { type: 'choice', options: SYM_OPTS, wide: true },
      visual: () => butterflySVG(L, R, { unknown: '?', compact: true }) };
    case 'leftProduct': return { text: `You are comparing ${t(L)} and ${t(R)} with the Butterfly Method. What number goes above ${t(L)}?`, input: { type: 'number' },
      visual: () => butterflySVG(L, R, { unknown: '', compact: true }) };
    case 'rightProduct': return { text: `You are comparing ${t(L)} and ${t(R)} with the Butterfly Method. What number goes above ${t(R)}?`, input: { type: 'number' },
      visual: () => butterflySVG(L, R, { unknown: '', compact: true }) };
    case 'greater': return { text: `Which fraction is greater: ${t(L)} or ${t(R)}?`, input: { type: 'choice', options: [{ v: 'L', label: t(L) }, { v: 'R', label: t(R) }] },
      visual: () => butterflySVG(L, R, { unknown: '?', compact: true }) };
    case 'shortcut': {
      const [big, small] = (L.d - L.n) < (R.d - R.n) ? [L, R] : [R, L];
      return { text: `${q.who} says ${t(big)} is greater than ${t(small)} because ${t(big)} is missing fewer pieces. Is ${low(q.who)} right?`,
        input: { type: 'choice', options: [
          { v: 'no', label: `No. The missing pieces are different sizes, so ${low(q.who)} needs to compare a better way.` },
          { v: 'yes', label: 'Yes. Fewer missing pieces always means the fraction is greater.' },
          { v: 'yes-bottom', label: `Yes. You can also tell because ${big.d} is smaller than ${small.d}.` }] },
        visual: () => butterflySVG(L, R, { unknown: '?', compact: true }) };
    }
    case 'place': {
      const isLeft = q.side === 'left', v = isLeft ? p.left : p.right, a = isLeft ? `${L.n} × ${R.d}` : `${R.n} × ${L.d}`;
      return { text: `Compare ${t(L)} and ${t(R)}. ${a} = ${v}. Where do you write ${v}?`,
        input: { type: 'choice', options: [{ v: 'left', label: `Above ${t(L)}` }, { v: 'right', label: `Above ${t(R)}` }, { v: 'middle', label: 'In the box between them' }] },
        visual: () => butterflySVG(L, R, { unknown: '', compact: true }) };
    }
  }
  throw new Error('no prompt for ' + q.kind);
}

export const isCorrect = (q, v) => v != null && String(v).trim() === answerFor(q);

/** One-line, mistake-specific feedback for a wrong practice answer (the ? tutor goes deeper). */
export function feedback(q, v) {
  const { L, R } = q, p = butterfly(L, R);
  v = String(v ?? '').trim();
  if (q.kind === 'compare' || q.kind === 'greater') {
    if (v === '=') return `Not equal this time. Butterfly the numbers: ${p.left} and ${p.right} are different, so one fraction is bigger.`;
    return `Check the wings: ${L.n} × ${R.d} goes above ${t(L)} and ${R.n} × ${L.d} goes above ${t(R)}. Then compare those two numbers.`;
  }
  if (q.kind === 'leftProduct' || q.kind === 'rightProduct') {
    const left = q.kind === 'leftProduct', a = left ? L.n : R.n, b = left ? R.d : L.d, n = Number(v);
    if (n === a + b) return `You added ${a} and ${b}. The Butterfly Method multiplies: ${a} × ${b}.`;
    const other = left ? p.right : p.left;
    if (n === other) return `That number belongs above the other fraction. Start at the top of ${t(left ? L : R)}.`;
    if ([L.n * R.n, L.d * R.d, L.n * L.d, R.n * R.d].includes(n)) return `That multiplies the wrong pair. Follow the wing from the top of ${t(left ? L : R)} to the bottom of the other fraction.`;
    return `Not quite. Which two numbers does the wing connect? Then multiply them.`;
  }
  if (q.kind === 'shortcut') return 'Counting missing pieces only works when the pieces are the same size. Look at the bottoms.';
  if (q.kind === 'place') return 'A product goes above the fraction whose TOP number started the wing.';
  return 'Not quite. Press ? and we will work through it together.';
}

/** Words the coach says in test mode: the prompt and the choices, nothing more. */
export function neutralSpeech(q, n) {
  const P = prompt(q);
  let s = `Question ${n}. ` + P.text.replace('Which symbol goes in the box?', 'Which symbol goes between them?').replace('☐', 'and');
  if (P.input.type === 'choice') s += ' Choices: ' + P.input.options.map((o) => (o.sub || o.label)).join('; ') + '.';
  return s;
}

/* ---------- tutor scripts ---------- */
// A step: { coach, visual(), ask?: { type, options|answer }, wrong(v, tries) -> { coach, visual? }, model(tries) }
function multiplyStep(L, R, side) {
  const left = side === 'left', a = left ? L.n : R.n, b = left ? R.d : L.d, prod = a * b, other = left ? R.n * L.d : L.n * R.d;
  const color = left ? 'green' : 'orange', hi = left ? 'leftWing' : 'rightWing';
  return {
    coach: `Follow the ${color} wing. It connects the top of ${t(left ? L : R)} to the bottom of ${t(left ? R : L)}. What is ${a} × ${b}?`,
    visual: (st) => butterflySVG(L, R, { hi, left: st.left ?? null, right: st.right ?? null }),
    ask: { type: 'number', answer: prod },
    wrong: (v, tries) => {
      const n = Number(v);
      let why;
      if (n === a + b) why = `You added. The butterfly multiplies: ${a} groups of ${b}.`;
      else if (n === other) why = `That is the other wing. Stay on the ${color} wing: ${a} and ${b}.`;
      else if ([L.n * R.n, L.d * R.d, L.n * L.d, R.n * R.d].includes(n)) why = `That multiplies the wrong pair. The ${color} wing goes corner to corner: ${a} on top, ${b} on the bottom.`;
      else if (Math.abs(n - prod) === b || Math.abs(n - prod) === a) why = `So close! You are one group away. Count by ${b}s, ${a} times.`;
      else why = `Let's build ${a} × ${b} with equal groups.`;
      if (tries >= 3) return { coach: `${why} Here it is: ${a} rows of ${b} make ${prod}. Type ${prod} to put it on the board.`, visual: () => groupsSVG(a, b, left ? '#087A55' : '#B45309') };
      if (tries >= 2) return { coach: `${why} Count the dots row by row: ${Array.from({ length: a }, (_, i) => (i + 1) * b).join(', ')}. What is ${a} × ${b}?`, visual: () => groupsSVG(a, b, left ? '#087A55' : '#B45309') };
      return { coach: `${why} Try again: what is ${a} × ${b}?` };
    },
    done: (st) => { st[left ? 'left' : 'right'] = prod; return `Yes! ${a} × ${b} = ${prod}. It goes above ${t(left ? L : R)}, where the wing started.`; },
  };
}

function placeStep(L, R, side) {
  const left = side === 'left', v = left ? L.n * R.d : R.n * L.d;
  return {
    coach: `${v} came from the ${left ? 'green' : 'orange'} wing. Where do we write ${v}?`,
    visual: () => butterflySVG(L, R, { hi: left ? 'leftWing' : 'rightWing' }),
    ask: { type: 'choice', answer: side, options: [{ v: 'left', label: `Above ${t(L)}` }, { v: 'right', label: `Above ${t(R)}` }] },
    wrong: () => ({ coach: `The product goes above the fraction whose TOP number started the wing. The ${left ? 'green' : 'orange'} wing starts at ${left ? L.n : R.n}, the top of ${t(left ? L : R)}.` }),
    done: () => `Right, above ${t(left ? L : R)}, just like the teacher's note.`,
  };
}

/** The denominators plus two different wrong pairs (never two buttons with the same words). */
function denOptions(L, R) {
  const right = `${L.d} and ${R.d}`, seen = new Set([right]), opts = [{ v: 'den', label: right }];
  for (const [v, label] of [['num', `${L.n} and ${R.n}`], ['mix', `${L.n} and ${L.d}`], ['mix2', `${R.n} and ${R.d}`], ['mix3', `${L.n} and ${R.d}`]]) {
    if (opts.length < 3 && !seen.has(label)) { seen.add(label); opts.push({ v, label }); }
  }
  return opts;
}

export function compareSteps(L, R, { final = 'symbol', who } = {}) {
  const p = butterfly(L, R), sym = symbolFor(L, R);
  const steps = [
    { coach: `Let's work it out together. Look at the bottom numbers of ${t(L)} and ${t(R)}. Which numbers are the denominators?`,
      visual: () => butterflySVG(L, R, { hi: 'den' }),
      ask: { type: 'choice', answer: 'den', options: denOptions(L, R) },
      wrong: (v) => ({ coach: v === 'num' ? `Those are the top numbers, the numerators. Denominators are on the bottom: they tell how many equal parts make one whole.` : `That pair mixes a top number with a bottom number. Look only at the BOTTOM of each fraction.` }),
      done: () => `Yes: ${L.d} and ${R.d} are the denominators.` },
    { coach: `Are the denominators, ${L.d} and ${R.d}, the same?`, visual: () => butterflySVG(L, R, { hi: 'den' }),
      ask: { type: 'choice', answer: 'no', options: YESNO },
      wrong: () => ({ coach: `Look again: ${L.d} and ${R.d} are different numbers. That means the pieces are different sizes.` }),
      done: () => `Right, they are different, so we can't just count pieces.` },
    { coach: `Now the top numbers. Are the numerators, ${L.n} and ${R.n}, the same?`, visual: () => butterflySVG(L, R, { hi: 'num' }),
      ask: { type: 'choice', answer: 'no', options: YESNO },
      wrong: () => ({ coach: `Look again: ${L.n} and ${R.n} are different numbers.` }),
      done: () => `Right, they are different too.` },
    { coach: `Neither the tops nor the bottoms match. Which tool do we use?`, visual: () => butterflySVG(L, R, { hi: 'both' }),
      ask: { type: 'choice', answer: 'bf', options: [{ v: 'bf', label: 'The Butterfly Method' }, { v: 'count', label: 'Count the pieces (only for same bottoms)' }, { v: 'size', label: 'Compare piece size (only for same tops)' }] },
      wrong: (v) => ({ coach: v === 'count' ? 'Counting pieces only works when the bottoms match, so the pieces are the same size. Here they are not.' : 'Comparing piece size only works when the tops match. Here they do not.' }),
      done: () => 'Yes! When neither matches, we use the butterfly. It is the teacher\'s cheat code.' },
    multiplyStep(L, R, 'left'),
    placeStep(L, R, 'left'),
    multiplyStep(L, R, 'right'),
    { coach: `Now compare the two wing numbers: ${p.left} and ${p.right}. Which symbol goes between them?`,
      visual: () => butterflySVG(L, R, { left: p.left, right: p.right, unknown: '?' }),
      ask: { type: 'choice', answer: sym, options: SYM_OPTS },
      wrong: () => ({ coach: p.left === p.right ? `Look closely: ${p.left} and ${p.right} are the same number.` : `Which is bigger, ${p.left} or ${p.right}? The open side of the symbol faces the bigger number.` }),
      done: () => `${p.left} ${SYMBOL_WORDS[sym]} ${p.right}.` },
  ];
  if (final === 'symbol' || final === 'greater') steps.push({
    coach: final === 'greater' ? `The fraction under the bigger number is the bigger fraction. Which fraction is greater?` : `The fraction under each number gets the same symbol. So ${t(L)} ☐ ${t(R)}: which symbol?`,
    visual: () => butterflySVG(L, R, { left: p.left, right: p.right, unknown: '?' }),
    ask: final === 'greater' ? { type: 'choice', answer: compare(L, R) > 0 ? 'L' : 'R', options: [{ v: 'L', label: t(L) }, { v: 'R', label: t(R) }] } : { type: 'choice', answer: sym, options: SYM_OPTS },
    wrong: () => ({ coach: `${p.left} sits above ${t(L)} and ${p.right} sits above ${t(R)}. The symbol stays the same.` }),
    done: () => `${t(L)} ${SYMBOL_WORDS[sym]} ${t(R)}.`,
  });
  steps.push(whyStep(L, R));
  return steps;
}

function whyStep(L, R) {
  const p = butterfly(L, R), c = L.d * R.d;
  return {
    coach: `Why does this work? Cut every piece of ${t(L)} into ${R.d}, and every piece of ${t(R)} into ${L.d}. Now both wholes have ${c} same-size pieces: ${t(L)} = [[${p.left}/${c}]] and ${t(R)} = [[${p.right}/${c}]]. ` +
      (p.left === p.right ? 'Same number of same-size pieces, so they are equal.' : `Same-size pieces, so the bigger count, ${Math.max(p.left, p.right)}, is the bigger fraction.`),
    visual: () => barsSVG(L, R, { cut: true }),
  };
}

function shortcutSteps(q) {
  const { L, R } = q, mL = L.d - L.n, mR = R.d - R.n, m = lcm(L.d, R.d);
  const smaller = L.d > R.d ? L : R;
  return [
    { coach: `${q.who} counted missing pieces. How many pieces is ${t(L)} missing?`, visual: () => missingSVG(L, R),
      ask: { type: 'number', answer: mL }, wrong: () => ({ coach: `${t(L)} has ${L.d} pieces in the whole and ${L.n} are shaded. How many are not shaded?` }), done: () => `Yes, ${mL} missing.` },
    { coach: `How many pieces is ${t(R)} missing?`, visual: () => missingSVG(L, R),
      ask: { type: 'number', answer: mR }, wrong: () => ({ coach: `${R.d} pieces in the whole, ${R.n} shaded. How many are not shaded?` }), done: () => `Yes, ${mR} missing.` },
    { coach: `Look at the striped missing pieces. Are they the same size?`, visual: () => missingSVG(L, R),
      ask: { type: 'choice', answer: 'no', options: YESNO },
      wrong: () => ({ coach: `${t(smaller)} is cut into more pieces, so each of its pieces is smaller. Same-size wholes, different-size pieces.` }),
      done: () => `Right. Missing ${t({ n: mL, d: L.d })} is ${(mL * m) / L.d}/${m} and missing ${t({ n: mR, d: R.d })} is ${(mR * m) / R.d}/${m}. Counting missing pieces is not fair when the pieces are different sizes.` },
    multiplyStep(L, R, 'left'),
    multiplyStep(L, R, 'right'),
    { coach: `The butterfly says ${butterfly(L, R).left} and ${butterfly(L, R).right}. Which fraction is really greater?`,
      visual: () => butterflySVG(L, R, { left: butterfly(L, R).left, right: butterfly(L, R).right, unknown: '?' }),
      ask: { type: 'choice', answer: compare(L, R) > 0 ? 'L' : 'R', options: [{ v: 'L', label: t(L) }, { v: 'R', label: t(R) }] },
      wrong: () => ({ coach: `Find the bigger wing number. The fraction under it is greater.` }),
      done: () => `Yes. So the missing-pieces shortcut gave the wrong answer.` },
  ];
}

/** The ? mini-lesson for a question. `st` carries products already found, so later pictures show them. */
export function tutorFor(q) {
  const { L, R } = q;
  switch (q.kind) {
    case 'compare': return compareSteps(L, R, { final: 'symbol' });
    case 'greater': return compareSteps(L, R, { final: 'greater' });
    case 'leftProduct':
    case 'rightProduct': {
      const left = q.kind === 'leftProduct', a = left ? L.n : R.n, b = left ? R.d : L.d;
      return [
        { coach: `The number above ${t(left ? L : R)} comes from its wing. Which two numbers does that wing connect?`,
          visual: () => butterflySVG(L, R, { hi: left ? 'leftWing' : 'rightWing' }),
          ask: { type: 'choice', answer: 'ok', options: [{ v: 'ok', label: `${a} × ${b}` }, { v: 'tops', label: `${L.n} × ${R.n}` }, { v: 'bots', label: `${L.d} × ${R.d}` }, { v: 'same', label: `${left ? L.n : R.n} × ${left ? L.d : R.d}` }] },
          wrong: () => ({ coach: `A wing goes corner to corner: from the TOP of ${t(left ? L : R)} to the BOTTOM of the other fraction.` }),
          done: () => `Yes: ${a} × ${b}.` },
        multiplyStep(L, R, left ? 'left' : 'right'),
      ];
    }
    case 'shortcut': return shortcutSteps(q);
    case 'place': return [placeStep(L, R, q.side)];
  }
  throw new Error('no tutor for ' + q.kind);
}

/* ---------- Teach: three worked examples, each interactive ---------- */
export const TEACH = [
  { id: 'rules', title: 'Which tool?', L: frac(4, 6), R: frac(3, 7),
    steps: [
      { coach: 'Today\'s goal: compare two fractions when NEITHER the top numbers NOR the bottom numbers match. Your teacher calls it the cheat code: the Butterfly Method.', visual: () => butterflySVG(frac(4, 6), frac(3, 7), { hi: 'both' }) },
      { coach: 'First, check the fractions. Same bottoms? Count the pieces. Same tops? Compare piece size. Neither? Butterfly!', visual: () => butterflySVG(frac(4, 6), frac(3, 7), { hi: 'den' }) },
    ] },
  { id: 'ex1', title: 'Teacher\'s example', L: frac(4, 6), R: frac(3, 7), steps: compareSteps(frac(4, 6), frac(3, 7)) },
  { id: 'ex2', title: 'When the wings tie', L: frac(2, 4), R: frac(3, 6), steps: [
    { coach: `Sometimes the wings tie. Let's compare ${t(frac(2, 4))} and ${t(frac(3, 6))}. Neither the tops nor the bottoms match, so: butterfly.`, visual: () => butterflySVG(frac(2, 4), frac(3, 6), { hi: 'both' }) },
    ...compareSteps(frac(2, 4), frac(3, 6)).slice(4)] },
  { id: 'ex3', title: 'Watch out: the missing-pieces trap', L: frac(3, 4), R: frac(7, 9), steps: [
    { coach: `Some kids say: ${t(frac(3, 4))} is missing 1 piece and ${t(frac(7, 9))} is missing 2, so ${t(frac(3, 4))} is greater. Let's test that.`, visual: () => missingSVG(frac(3, 4), frac(7, 9)) },
    ...shortcutSteps({ L: frac(3, 4), R: frac(7, 9), who: 'Some kids' }).slice(2, 5),
    { coach: `27 is less than 28, so ${t(frac(3, 4))} is LESS than ${t(frac(7, 9))}. The missing-pieces shortcut was wrong, because a missing fourth is bigger than a missing ninth.`,
      visual: () => butterflySVG(frac(3, 4), frac(7, 9), { left: 27, right: 28, symbol: '<' }) },
    whyStep(frac(3, 4), frac(7, 9)),
  ] },
];
