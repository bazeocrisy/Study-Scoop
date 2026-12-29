// Coaching strategies for a missed fact. Pure: every number shown is worked out here from the two factors, never typed
// by hand, and tests/unit/math-arcade.test.js checks every line of every strategy for all 144 facts.
//
// strategiesFor(a, b) returns a list, best first. Each strategy:
//   { type, title, say, steps: [{ text, sum? }], final, visual }
// `saySolved` (optional) is what the voice says in place of `say` once the answer is shown, where `say` ends in a
// question: the solved line as the card then shows it (a skip count read to its last number).
// `steps` end just before the answer; `final` is the line that states it ("So 7 × 8 = 56."). The coach shows the steps
// and lets the learner finish; the full line is shown only on a later try.
//
// Rule for every strategy: `title`, `say` and `steps` are what the learner reads and hears BEFORE the answer is shown,
// so none of them may state the product. Only `solved` and `final` do. tests/unit/math-arcade-audit-engine.test.js
// checks this for every strategy of all 144 facts.

const X = '×';
const line = (a, b) => `${a} ${X} ${b} = ${a * b}`;
const final = (a, b) => `So ${a} ${X} ${b} = ${a * b}.`;
const times = (n) => (n === 1 ? '1 time' : `${n} times`);
const groupsOf = (n, size) => (n === 1 ? `1 group of ${size}` : `${n} groups of ${size}`);

function split(a, b, p, q, why) {
  // Distributive property: a = p + q, so a × b = p × b + q × b.
  return {
    type: 'distributive',
    title: `Break ${a} into ${p} and ${q}`,
    say: `${why} Break ${a} into ${p} and ${q}. ${p} times ${b} is ${p * b}. ${q} times ${b} is ${q * b}. Now add ${p * b} and ${q * b}.`,
    steps: [{ text: line(p, b) }, { text: line(q, b) }, { text: `${p * b} + ${q * b} = ?`, sum: [p * b, q * b] }],
    solved: `${p * b} + ${q * b} = ${a * b}`,
    final: final(a, b),
    visual: { kind: 'array', rows: a, cols: b, splitRows: p },
  };
}

/**
 * Skip counting: count by `by`, `count` times. The words and the voice stop one number short, like the card does.
 * `turned` is for 5 × b, which is counted by 5s (b times) after turning the fact around.
 */
function skip(a, b, turned = false) {
  const by = turned ? a : b, count = turned ? b : a;
  const list = Array.from({ length: count }, (_, i) => by * (i + 1));
  const shown = list.slice(0, -1);
  const lead = turned ? [{ text: `${a} ${X} ${b} is the same as ${b} ${X} ${a}.` }] : [];
  return {
    type: 'skip',
    title: `Skip count by ${by}`,
    say: `${turned ? `${a} times ${b} is the same as ${b} times ${a}. ` : ''}Count by ${by}, ${times(count)}: ${shown.join(', ')}${shown.length ? '.' : ''} What comes next?`,
    saySolved: `${turned ? `${a} times ${b} is the same as ${b} times ${a}. ` : ''}Count by ${by}, ${times(count)}: ${list.join(', ')}.`,
    steps: [...lead, { text: `Count by ${by}s, ${times(count)}:` }, { text: shown.concat('?').join(', ') }],
    solved: list.join(', '),
    final: final(a, b),
    visual: { kind: 'skip', by, count },
    turned,
  };
}

function groups(a, b) {
  return {
    type: 'groups',
    title: `${groupsOf(a, b)}`,
    say: `${a} times ${b} means ${groupsOf(a, b)}. Add ${b}, ${times(a)}.`,
    steps: [{ text: `${a} ${X} ${b} means ${groupsOf(a, b)}.` }, { text: `${Array(a).fill(b).join(' + ')} = ?` }],
    solved: `${Array(a).fill(b).join(' + ')} = ${a * b}`,
    final: final(a, b),
    visual: { kind: 'groups', groups: a, size: b },
  };
}

function array(a, b) {
  return {
    type: 'array',
    title: `Picture ${a} rows of ${b}`,
    say: `Picture ${a} rows with ${b} in each row. Count the rows by ${b}.`,
    steps: [{ text: `${a} rows of ${b}.` }, { text: `Count by ${b} for each row.` }],
    solved: Array.from({ length: a }, (_, i) => b * (i + 1)).join(', '),
    final: final(a, b),
    visual: { kind: 'array', rows: a, cols: b, splitRows: 0 },
  };
}

function commutative(a, b) {
  return {
    type: 'commutative',
    title: 'Use the turnaround fact',
    say: `You can turn it around. ${a} times ${b} is the same as ${b} times ${a}.`,
    steps: [{ text: `${a} ${X} ${b} is the same as ${b} ${X} ${a}.` }, { text: `${b} ${X} ${a} = ?` }],
    solved: line(b, a),
    final: final(a, b),
    visual: { kind: 'turn', rows: a, cols: b },
  };
}

function known(a, b, type, title, say, steps, solved, visual) {
  return { type, title, say, steps, solved, final: final(a, b), visual };
}

/** 1 × n as one group to count: a second look that never turns into "7 = 7". */
function oneGroup(b) {
  return {
    type: 'groups',
    title: 'Count the one group',
    say: `1 times ${b} means ${groupsOf(1, b)}. Count what is in the group.`,
    steps: [{ text: `1 ${X} ${b} means ${groupsOf(1, b)}.` }, { text: 'Count what is in the group.' }],
    solved: `${groupsOf(1, b)} is ${b}.`,
    final: final(1, b),
    visual: { kind: 'groups', groups: 1, size: b },
  };
}

/** Best-first coaching strategies for a × b (both 1 to 12). */
export function strategiesFor(a, b) {
  const p = a * b, out = [];
  const add = (s) => { if (s && !out.some((o) => o.title === s.title)) out.push(s); };

  if (a === 1 || b === 1) {
    // The rule is said in words ("one"), and the hint ends in a question: the number itself is left for the learner.
    add(known(a, b, 'known', 'Times one keeps the number', `${a} times ${b} means ${groupsOf(a, b)}. When you multiply by one, the number stays the same. What is ${a} times ${b}?`,
      [{ text: `${a} ${X} ${b} means ${groupsOf(a, b)}.` }, { text: `Multiply by one and the number stays the same. ${a} ${X} ${b} = ?` }], `Multiply by one and the number stays the same: ${a} ${X} ${b} = ${p}.`, { kind: 'groups', groups: a, size: b }));
    // 1 × n: counting by n one time, or adding n once, has nothing to count. Turn it around, then count the one group.
    if (a === 1) { if (b !== 1) add(commutative(a, b)); add(oneGroup(b)); return out; }
  } else if (a === 10 || b === 10) {
    const n = a === 10 ? b : a;
    add(known(a, b, 'known', 'Tens are easy', `${n} tens. Count by 10, ${times(n)}.`,
      [{ text: `${a} ${X} ${b} is ${n} tens.` }, { text: `${n} tens = ?` }], `${n} tens = ${p}`, { kind: 'skip', by: 10, count: n }));
  } else if (a === 2 || b === 2) {
    const n = a === 2 ? b : a;
    add(known(a, b, 'known', `Double ${n}`, `Times 2 means double. ${n} plus ${n}.`,
      [{ text: `Times 2 means double.` }, { text: `${n} + ${n} = ?` }], `${n} + ${n} = ${p}`, { kind: 'groups', groups: 2, size: n }));
  } else if (a === 5) {
    // 5 × b is counted by 5s, b times (the count a third grader knows), not by b.
    add(skip(a, b, b !== 5));
  } else if (b === 5) {
    add(skip(a, 5));
  } else if (a === 11) add(split(11, b, 10, 1, 'Eleven is ten and one more.'));
  else if (a === 12) add(split(12, b, 10, 2, 'Twelve is ten and two more.'));
  else if (a === 9) {
    add(known(a, b, 'known', `Use 10 ${X} ${b}, then take one group away`, `Nine groups is one less than ten groups. 10 times ${b} is ${10 * b}. Take away one group of ${b}.`,
      [{ text: line(10, b) }, { text: `9 groups is one group less.` }, { text: `${10 * b} − ${b} = ?` }], `${10 * b} − ${b} = ${p}`, { kind: 'array', rows: 10, cols: b, splitRows: 9, fadeAfter: true }));
  } else if (a === 4) {
    add(known(a, b, 'known', 'Double, then double again', `Four is double double. Double ${b} is ${2 * b}. Double ${2 * b}.`,
      [{ text: line(2, b) }, { text: `Double it again: ${2 * b} + ${2 * b} = ?` }], `${2 * b} + ${2 * b} = ${p}`, { kind: 'array', rows: 4, cols: b, splitRows: 2 }));
  } else if (a === 3) add(split(3, b, 2, 1, 'Three is two and one more.'));
  else if (a === 6) add(split(6, b, 5, 1, 'Six is five and one more.'));
  else if (a === 7) add(split(7, b, 5, 2, 'Seven is five and two more.'));
  else if (a === 8) add(split(8, b, 5, 3, 'Eight is five and three more.'));

  // Second and third looks: the turnaround fact when it is an easier one, skip counting, then a picture.
  const easy = [1, 2, 10, 5, 11, 3, 4];
  if (a !== b && easy.includes(b) && !easy.includes(a)) add(commutative(a, b));
  if (a >= 6 && b >= 6 && a <= 8 && b <= 9 && a !== 5) add(split(a, b, 5, a - 5, `${a} is five and ${a - 5} more.`));
  if (a <= 12 && b <= 12 && !out.some((o) => o.type === 'skip')) add(skip(a, b));
  if (a <= 6) add(groups(a, b)); else add(array(a, b));
  // The turnaround is not offered again when the first strategy already turned the fact around.
  if (a !== b && !out.some((o) => o.type === 'commutative' || o.turned)) add(commutative(a, b));
  return out;
}

/** Every equation written in a strategy, as { text, value, result } for checking; a "?" line has result null. */
export function equationsIn(strategy) {
  const texts = [...strategy.steps.map((s) => s.text), strategy.solved, strategy.final];
  const found = [];
  for (const t of texts) {
    for (const m of t.matchAll(/((?:\d+ [×+−] )+\d+) = (\d+|\?)/g)) {
      const parts = m[1].split(' ');
      let value = +parts[0];
      for (let i = 1; i < parts.length; i += 2) value = parts[i] === '×' ? value * +parts[i + 1] : parts[i] === '+' ? value + +parts[i + 1] : value - +parts[i + 1];
      found.push({ text: m[0], value, result: m[2] === '?' ? null : +m[2] });
    }
  }
  return found;
}

/** Warm, specific acknowledgements of an attempt (never "wrong"). */
export const ENCOURAGE = [
  'Good try! Let\'s work it out together.',
  'Nice swing at it. Here is a way to think about it.',
  'You are close to cracking this one. Try this strategy.',
  'Great effort. Tricky facts make your brain stronger.',
  'Thanks for trying! Let\'s use a strategy.',
];
export const PRAISE = ['Yes!', 'You got it!', 'Great thinking!', 'Boom!', 'That is it!', 'Nice work!', 'Correct!'];

// ---- Division (D64) ---------------------------------------------------------------------------------------------------
// n ÷ d = q is taught from multiplication: the fact family, the missing factor (d × ? = n) and n shared into d equal
// groups. The same rule holds: `title`, `say` and `steps` never give the quotient; only `solved` and `final` do.
// tests/unit/math-arcade-division.test.js checks every line of every division strategy for all 144 facts.
const D = '÷';
const finalDiv = (n, d) => `So ${n} ${D} ${d} = ${n / d}.`;
const plural = (d) => `${d}s`;

function family(n, d) {
  const q = n / d, square = d === q;
  return {
    type: 'family',
    title: 'Use the fact family',
    say: square ? `The answer to ${n} divided by ${d} is the number you multiply ${d} by to get ${n}. What number is that?`
      : `Multiplication and division are a fact family. ${d}, ${n} and one more number belong together. What number do you multiply ${d} by to get ${n}?`,
    steps: square ? [{ text: `${d} ${X} ? = ${n}` }, { text: `${n} ${D} ${d} = ?` }]
      : [{ text: `${d} ${X} ? = ${n}` }, { text: `? ${X} ${d} = ${n}` }, { text: `${n} ${D} ? = ${d}` }, { text: `${n} ${D} ${d} = ?` }],
    solved: `${n} ${D} ${d} = ${q}`,
    final: square ? `So ${n} ${D} ${d} = ${q}. The fact family: ${d} ${X} ${q} = ${n} and ${n} ${D} ${d} = ${q}.`
      : `So ${n} ${D} ${d} = ${q}. The fact family: ${d} ${X} ${q} = ${n}, ${q} ${X} ${d} = ${n}, ${n} ${D} ${d} = ${q}, ${n} ${D} ${q} = ${d}.`,
    visual: { kind: 'family', n, d, q },
  };
}
function missing(n, d) {
  const q = n / d;
  return {
    type: 'missing',
    title: 'Find the missing factor',
    say: `${n} divided by ${d} asks: ${d} times what number is ${n}? Count by ${plural(d)} until you reach ${n}. How many ${plural(d)} did you count?`,
    steps: [{ text: `${n} ${D} ${d} asks: ${d} ${X} ? = ${n}` }, { text: `Count by ${plural(d)} to ${n}. How many ${plural(d)}?` }],
    solved: `${d} ${X} ${q} = ${n}`,
    final: finalDiv(n, d),
    visual: { kind: 'hops', by: d, count: q },
  };
}
function share(n, d) {
  const q = n / d;
  return {
    type: 'share',
    title: d === 1 ? `Put ${n} in 1 group` : `Share ${n} into ${d} equal groups`,
    say: `${n} divided by ${d} means ${n} shared into ${d === 1 ? '1 group' : `${d} equal groups`}. How many are in each group?`,
    steps: [{ text: `${n} ${D} ${d} means ${n} in ${d === 1 ? '1 group' : `${d} equal groups`}.` }, { text: 'How many in each group?' }],
    solved: `Each group has ${q}.`,
    final: finalDiv(n, d),
    visual: { kind: 'share', total: n, groups: d, size: q },
  };
}

/** Best-first coaching strategies for n ÷ d (d and the quotient both 1 to 12). */
export function divStrategiesFor(n, d) {
  const out = [];
  if (d === 1) {
    out.push({ type: 'known', title: 'Dividing by one', say: `${n} divided by 1 means ${n} in 1 group. Dividing by one leaves the number the same. What is ${n} divided by 1?`,
      steps: [{ text: `${n} ${D} 1 means ${n} in 1 group.` }, { text: `Divide by one and the number stays the same. ${n} ${D} 1 = ?` }],
      solved: `Divide by one and the number stays the same: ${n} ${D} 1 = ${n}.`, final: finalDiv(n, 1), visual: { kind: 'share', total: n, groups: 1, size: n } });
  } else if (n === d) {
    out.push({ type: 'known', title: 'Divide a number by itself', say: `${n} divided by ${n} asks: how many ${plural(n)} make ${n}?`,
      steps: [{ text: `${n} ${D} ${n} asks: how many ${plural(n)} make ${n}?` }, { text: `${n} ${X} ? = ${n}` }],
      solved: `${n} ${X} 1 = ${n}`, final: finalDiv(n, n), visual: { kind: 'share', total: n, groups: n, size: 1 } });
  }
  out.push(family(n, d), missing(n, d), share(n, d));
  return out;
}

/** The coach's strategies for any fact object (multiplication or division). */
export function coachStrategies(f) { return f.op === 'div' ? divStrategiesFor(f.a, f.b) : strategiesFor(f.a, f.b); }

/** Every equation in a division strategy (× and ÷, numbers or "?"), as { text, left, op, right, result } for checking. */
export function divEquationsIn(strategy) {
  const texts = [...strategy.steps.map((s) => s.text), strategy.solved, strategy.final];
  const found = [];
  for (const t of texts) for (const m of t.matchAll(/(\d+|\?) ([×÷]) (\d+|\?) = (\d+|\?)/g)) found.push({ text: m[0], left: m[1], op: m[2], right: m[3], result: m[4] });
  return found;
}
