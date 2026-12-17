// Coaching strategies for a missed fact. Pure: every number shown is worked out here from the two factors, never typed
// by hand, and tests/unit/math-arcade.test.js checks every line of every strategy for all 144 facts.
//
// strategiesFor(a, b) returns a list, best first. Each strategy:
//   { type, title, say, steps: [{ text, sum? }], final, visual }
// `steps` end just before the answer; `final` is the line that states it ("So 7 × 8 = 56."). The coach shows the steps
// and lets the learner finish; the full line is shown only on a later try.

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

function skip(a, b) {
  const list = Array.from({ length: a }, (_, i) => b * (i + 1));
  return {
    type: 'skip',
    title: `Skip count by ${b}`,
    say: `Count by ${b}, ${times(a)}: ${list.join(', ')}.`,
    steps: [{ text: `Count by ${b}s, ${times(a)}:` }, { text: list.slice(0, -1).concat('?').join(', ') }],
    solved: list.join(', '),
    final: final(a, b),
    visual: { kind: 'skip', by: b, count: a },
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

/** Best-first coaching strategies for a × b (both 1 to 12). */
export function strategiesFor(a, b) {
  const p = a * b, out = [];
  const add = (s) => { if (s && !out.some((o) => o.title === s.title)) out.push(s); };

  if (a === 1 || b === 1) {
    const n = a === 1 ? b : a;
    add(known(a, b, 'known', 'One group keeps the number', `Any number times 1 stays the same. ${groupsOf(a, b)} is just ${p}.`,
      [{ text: `${a} ${X} ${b} means ${groupsOf(a, b)}.` }, { text: `Any number times 1 is that same number: ${n}.` }], `${a} ${X} ${b} = ${p}`, { kind: 'groups', groups: a, size: b }));
  } else if (a === 10 || b === 10) {
    const n = a === 10 ? b : a;
    add(known(a, b, 'known', 'Tens are easy', `${n} tens. Count by 10, ${times(n)}.`,
      [{ text: `${a} ${X} ${b} is ${n} tens.` }, { text: `${n} tens = ?` }], `${n} tens = ${p}`, { kind: 'skip', by: 10, count: n }));
  } else if (a === 2 || b === 2) {
    const n = a === 2 ? b : a;
    add(known(a, b, 'known', `Double ${n}`, `Times 2 means double. ${n} plus ${n}.`,
      [{ text: `Times 2 means double.` }, { text: `${n} + ${n} = ?` }], `${n} + ${n} = ${p}`, { kind: 'groups', groups: 2, size: n }));
  } else if (a === 5) {
    add(skip(a, b));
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
  if (a !== b && !out.some((o) => o.type === 'commutative')) add(commutative(a, b));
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
