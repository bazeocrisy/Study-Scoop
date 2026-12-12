// Inning 1: the 13 math words of Topic 8 (definitions from the study package's vocabulary list).
// Every word has a picture, a concept question (understand it before naming it), a memory tip and a sentence.
import { F, t, shuffle, oneOf } from './kit.js';
import { barSVG, stackSVG, fractionPic, mathTextSVG, partsSVG, numberLineSVG, butterflySVG } from './diagrams.js';

const ch = (v, label) => ({ v, label });
export const TERMS = [
  { id: 'fraction', word: 'fraction', def: 'A number that represents part of a whole or a point on a number line.',
    teach: 'A fraction is a number for part of a whole. [[3/4]] says: the whole is cut into 4 equal parts, and we count 3 of them.',
    pic: () => barSVG(F(3, 4), { label: '3/4' }), picQ: 'The bar is one whole. Which word names [[3/4]], the number for the shaded part?',
    probe: { coach: 'This bar is one whole, cut into 4 equal parts, with 3 shaded. Which number names the shaded part?', ask: { type: 'choice', answer: '3/4', options: [ch('3/4', '[[3/4]]'), ch('3', '3'), ch('4', '4')] },
      wrong: 'A plain 3 or 4 tells only one thing. We need both: 3 parts shaded out of 4 equal parts.', done: 'Yes. [[3/4]] names part of the whole.' },
    tip: 'A fraction has two numbers stacked with a bar between them. It can name part of a whole or a point on a number line.',
    fill: '[[3/4]] is a ____ because it names part of a whole.', confuse: ['whole', 'numerator'] },
  { id: 'numerator', word: 'numerator', def: 'The top number; how many equal parts are counted.',
    teach: 'The numerator is the TOP number. It counts the equal parts we are talking about, like the shaded ones.',
    pic: () => fractionPic(F(3, 4), 'top'), picQ: 'Which word names the circled number?',
    probe: { coach: 'Look at [[3/4]] and its bar. Which number tells how many parts are counted, the shaded ones?', visual: () => barSVG(F(3, 4), { label: '3/4' }), ask: { type: 'choice', answer: '3', options: [ch('3', '3'), ch('4', '4')] },
      wrong: 'Count only the shaded parts. How many are green?', done: 'Yes. 3 parts are counted, and 3 is on top.' },
    tip: 'Numerator: the Number of parts counted. It sits on top.', fill: 'In [[5/8]], the 5 is the ____.', confuse: ['denominator', 'product'] },
  { id: 'denominator', word: 'denominator', def: 'The bottom number; how many equal parts make one whole.',
    teach: 'The denominator is the BOTTOM number. It tells how many equal parts make one whole, so it tells the size of each part.',
    pic: () => fractionPic(F(3, 4), 'bottom'), picQ: 'Which word names the circled number?',
    probe: { coach: 'Look at [[3/4]] and its bar. How many equal parts make the whole bar?', visual: () => barSVG(F(3, 4), { label: '3/4' }), ask: { type: 'choice', answer: '4', options: [ch('4', '4'), ch('3', '3'), ch('7', '7')] },
      wrong: 'Count every part of the bar, shaded and not shaded.', done: 'Yes. 4 equal parts make the whole, and 4 is on the bottom.' },
    tip: 'Denominator and Down both start with D: the denominator is down at the bottom.', fill: 'In [[5/8]], the 8 is the ____.', confuse: ['numerator', 'whole'] },
  { id: 'equivalent', word: 'equivalent fractions', def: 'Fractions that have the same value.',
    teach: 'Equivalent fractions name the same amount with different numbers. [[1/2]] and [[2/4]] cover the same part of same-size bars.',
    pic: () => stackSVG([{ f: F(1, 2) }, { f: F(2, 4), color: '#B45309' }]), picQ: 'The bars are the same size and the same amount is shaded. Which words name [[1/2]] and [[2/4]]?',
    probe: { coach: 'Look at the two same-size bars: [[1/2]] and [[2/4]]. Is the same amount shaded?', visual: () => stackSVG([{ f: F(1, 2) }, { f: F(2, 4), color: '#B45309' }]), ask: { type: 'choice', answer: 'yes', options: [ch('yes', 'Yes'), ch('no', 'No')] },
      wrong: 'Look where each shaded part ends. Both stop exactly in the middle.', done: 'Yes. Different numbers, same amount.' },
    tip: 'Equi- means equal: equivalent fractions have equal value.', fill: '[[1/2]] and [[2/4]] are ____ because they name the same amount.', confuse: ['equalparts', 'equal'] },
  { id: 'compare', word: 'compare', def: 'Decide which value is greater, less, or equal.',
    teach: 'To compare means to decide which amount is greater, which is less, or if they are equal. Your answer is a symbol: >, < or =.',
    pic: () => stackSVG([{ f: F(3, 4) }, { f: F(2, 4), color: '#B45309' }]), picQ: 'Deciding which of these is greater, less or equal is called…',
    probe: { coach: 'Look at the bars for [[3/4]] and [[2/4]]. Which one is greater?', visual: () => stackSVG([{ f: F(3, 4) }, { f: F(2, 4), color: '#B45309' }]), ask: { type: 'choice', answer: 'L', options: [ch('L', '[[3/4]]'), ch('R', '[[2/4]]')] },
      wrong: 'Which bar has more shaded? The pieces are the same size.', done: 'Yes. You just compared them.' },
    tip: 'When a question says compare, the answer is greater than, less than or equal to.', fill: 'To ____ [[2/5]] and [[4/5]], decide which is greater, or if they are equal.', confuse: ['product', 'equivalent'] },
  { id: 'greater', word: 'greater than', def: 'More than; symbol >.',
    teach: 'Greater than means more than. Its symbol is >. The open side faces the bigger number: 5 > 2.',
    pic: () => mathTextSVG(['5 ', { hi: '>' }, ' 2'], '5 is greater than 2, with the symbol underlined'), picQ: 'Which words go with the underlined symbol?',
    probe: { coach: 'Which is more: 5 or 2?', ask: { type: 'choice', answer: '5', options: [ch('5', '5'), ch('2', '2')] }, wrong: 'Count to 5 and to 2. Which takes longer?', done: 'Yes, 5 is more. So 5 > 2.' },
    tip: 'The open side of > faces the bigger number.', fill: 'The symbol > means ____.', confuse: ['less', 'equal'] },
  { id: 'less', word: 'less than', def: 'Smaller than; symbol <.',
    teach: 'Less than means smaller than. Its symbol is <. The point aims at the smaller number: 2 < 5.',
    pic: () => mathTextSVG(['2 ', { hi: '<' }, ' 5'], '2 is less than 5, with the symbol underlined'), picQ: 'Which words go with the underlined symbol?',
    probe: { coach: 'Which is smaller: 2 or 5?', ask: { type: 'choice', answer: '2', options: [ch('5', '5'), ch('2', '2')] }, wrong: 'Which number comes first when you count?', done: 'Yes, 2 is smaller. So 2 < 5.' },
    tip: 'The point of < aims at the smaller number.', fill: 'The symbol < means ____.', confuse: ['greater', 'equal'] },
  { id: 'equal', word: 'equal to', def: 'Has the same value; symbol =.',
    teach: 'Equal to means the same value. Its symbol is =, two lines the same length.',
    pic: () => mathTextSVG(['3 ', { hi: '=' }, ' 3'], '3 is equal to 3, with the symbol underlined'), picQ: 'Which words go with the underlined symbol?',
    probe: { coach: 'Do 3 and 3 have the same value?', ask: { type: 'choice', answer: 'yes', options: [ch('yes', 'Yes'), ch('no', 'No')] }, wrong: 'They are the very same number.', done: 'Yes. Same value: 3 = 3.' },
    tip: 'Two lines the same length: the same value on both sides.', fill: 'The symbol = means ____.', confuse: ['greater', 'equivalent'] },
  { id: 'whole', word: 'whole', def: 'One complete object or amount.',
    teach: 'A whole is one complete thing: one bar, one pizza, one lap. When every equal part is shaded, like [[4/4]], that is one whole.',
    pic: () => barSVG(F(4, 4), { label: '4/4' }), picQ: 'All 4 of the 4 equal parts are shaded. Which word names one complete bar?',
    probe: { coach: 'All 4 of the 4 equal parts are shaded. How much of the bar is that?', visual: () => barSVG(F(4, 4), { label: '4/4' }), ask: { type: 'choice', answer: 'all', options: [ch('all', 'All of it'), ch('half', 'Half of it'), ch('none', 'None of it')] },
      wrong: 'Is any part left white?', done: 'Yes, all of it: one whole.' },
    tip: '[[4/4]], [[6/6]] and [[8/8]] all mean one whole: every part is there.', fill: 'All 6 of 6 equal parts make one ____.', confuse: ['fraction', 'equalparts'] },
  { id: 'equalparts', word: 'equal parts', def: 'Parts that have the same size.',
    teach: 'Equal parts are all the same size. Fractions only work with equal parts: fourths means 4 parts that are all the same size.',
    pic: () => partsSVG([1, 1, 1, 1]), picQ: 'This bar is cut into 4 parts that are all the same size. What are they called?',
    probe: { coach: 'Look at this bar. Are its 3 parts all the same size?', visual: () => partsSVG([2, 1, 1]), ask: { type: 'choice', answer: 'no', options: [ch('yes', 'Yes'), ch('no', 'No')] },
      wrong: 'Look at the first part. Is it wider than the others?', done: 'Right. They are not equal, so this bar does NOT show thirds.' },
    tip: 'Before you name a fraction, check that the parts are equal.', fill: 'To show fourths, cut the whole into 4 ____.', confuse: ['whole', 'equivalent'] },
  { id: 'product', word: 'product', def: 'The answer to a multiplication problem.',
    teach: 'The product is the answer when you multiply. In 4 × 7 = 28, the product is 28. The Butterfly Method writes products above the fractions.',
    pic: () => mathTextSVG(['4 × 7 = ', { hi: '28' }], '4 times 7 equals 28, with 28 underlined'), picQ: 'Which word names the underlined answer?',
    probe: { coach: 'What is 4 × 7?', ask: { type: 'number', answer: 28 }, wrong: 'Count by 7s four times: 7, 14, 21, …', done: 'Yes, 28. That answer is the product.' },
    tip: 'Product = the answer to a multiplication problem.', fill: 'In 4 × 7 = 28, the 28 is the ____.', confuse: ['denominator', 'compare'] },
  { id: 'butterfly', word: 'butterfly method', def: 'Compare fractions by multiplying diagonally.',
    teach: 'The Butterfly Method compares fractions by multiplying diagonally, corner to corner, like wings. Your teacher calls it the cheat code.',
    pic: () => butterflySVG(F(4, 6), F(3, 7), { left: 28, right: 18, symbol: '>' }), picQ: 'Which words name this way of comparing?',
    probe: { coach: 'In the teacher’s example the wings multiply 4 × 7 and 3 × 6. Which way do the wings go?', visual: () => butterflySVG(F(4, 6), F(3, 7), { hi: 'both' }), ask: { type: 'choice', answer: 'diag', options: [ch('diag', 'Corner to corner (diagonally)'), ch('across', 'Straight across the top'), ch('down', 'Straight down each fraction')] },
      wrong: '4 is a top number and 7 is a bottom number of the OTHER fraction.', done: 'Yes. Diagonally, corner to corner.' },
    tip: 'Use the butterfly when neither the tops nor the bottoms match.', fill: 'When the tops and the bottoms are both different, use the ____ to compare.', confuse: ['numberline', 'product'] },
  { id: 'numberline', word: 'number line', def: 'A line showing numbers in order.',
    teach: 'A number line shows numbers in order. From 0 to 1 is one whole. Cut it into equal jumps, and each jump is a fraction.',
    pic: () => numberLineSVG(4, { point: 3 }), picQ: 'Which words name this kind of picture?',
    probe: { coach: 'This line from 0 to 1 is cut into 4 equal jumps. The dot is after 3 jumps. What fraction is the dot at?', visual: () => numberLineSVG(4, { point: 3, jumps: 3 }), ask: { type: 'choice', answer: '3/4', options: [ch('3/4', '[[3/4]]'), ch('3/5', '[[3/5]]'), ch('4/3', '[[4/3]]')] },
      wrong: 'Count the jumps, not the tick marks. How many equal jumps from 0 to 1?', done: 'Yes, [[3/4]].' },
    tip: 'On a number line, count the jumps (the spaces), not the tick marks.', fill: 'On a ____, [[1/4]] comes before [[3/4]] because numbers are in order.', confuse: ['butterfly', 'whole'] },
];
export const TERM = Object.fromEntries(TERMS.map((x) => [x.id, x]));
const optsFor = (q, map) => shuffle([q.term, ...TERM[q.term].confuse].map((id) => ({ v: id, label: map(TERM[id]) })), q.id || q.term);
const Word = (w) => w.charAt(0).toUpperCase() + w.slice(1);

function termTutor(term, leadIn) {
  const T = TERM[term];
  return [
    { coach: (leadIn ? leadIn + ' ' : '') + 'First, the idea. ' + T.probe.coach, visual: T.probe.visual || T.pic, ask: T.probe.ask,
      wrong: () => ({ coach: T.probe.wrong }), done: () => T.probe.done },
    { coach: `${T.teach} So which word means “${T.def}”`, visual: T.pic,
      ask: { type: 'choice', answer: term, options: optsFor({ term, id: 'tut-' + term }, (x) => Word(x.word)) },
      wrong: (v) => ({ coach: `“${Word(TERM[v].word)}” means: ${TERM[v].def} We want: ${T.def}` }), done: () => `Yes: ${T.word}.` },
    { coach: `Memory tip: ${T.tip} Now go back and answer your question on your own.`, visual: T.pic },
  ];
}

const base = { gen: (r, q) => ({ term: oneOf(r, TERMS).id }), key: (q) => `${q.kind}:${q.term}`, valid: (q) => !!TERM[q.term], answer: (q) => q.term, skill: (q) => `Word: ${TERM[q.term].word}` };
function feedbackFor(q, v) {
  const T = TERM[q.term], P = TERM[v];
  if (!P) return 'Pick one of the words.';
  return `“${Word(P.word)}” means: ${P.def} Read the clue again and think about which word fits.`;
}
export const KINDS = {
  'v-def': { ...base, prompt: (q) => ({ text: `Which math word means: “${TERM[q.term].def}”`, input: { type: 'choice', options: optsFor(q, (x) => Word(x.word)) } }),
    feedback: feedbackFor, tutor: (q) => termTutor(q.term) },
  'v-term': { ...base, prompt: (q) => ({ text: `What does “${TERM[q.term].word}” mean?`, input: { type: 'choice', options: optsFor(q, (x) => x.def), long: true } }),
    feedback: (q, v) => `That is the meaning of “${TERM[v]?.word ?? '?'}”. Think about what ${TERM[q.term].word} does in a fraction problem.`, tutor: (q) => termTutor(q.term) },
  'v-pic': { ...base, prompt: (q) => ({ text: TERM[q.term].picQ, input: { type: 'choice', options: optsFor(q, (x) => Word(x.word)) }, visual: TERM[q.term].pic }),
    feedback: feedbackFor, tutor: (q) => termTutor(q.term, 'Look closely at the picture.') },
  'v-use': { ...base, prompt: (q) => ({ text: `Fill in the blank: ${TERM[q.term].fill}`, input: { type: 'choice', options: optsFor(q, (x) => x.word) } }),
    feedback: (q, v) => `Read the sentence with “${TERM[v]?.word ?? '?'}” in the blank. ${TERM[v] ? Word(TERM[v].word) + ' means: ' + TERM[v].def : ''}`, tutor: (q) => termTutor(q.term, 'Let’s read the sentence for clues.') },
};
const VK = ['v-def', 'v-pic', 'v-use', 'v-term'];
export const PRACTICE = TERMS.map((x, i) => ({ id: `S1-P${String(i + 1).padStart(2, '0')}`, section: 'S1', kind: VK[i % 4], term: x.id }));
export const TEST = TERMS.map((x, i) => ({ id: `S1-T${String(i + 1).padStart(2, '0')}`, section: 'S1', kind: VK[(i + 2) % 4], term: x.id }));

const teachStep = (id) => {
  const T = TERM[id];
  return { coach: `${Word(T.word)}. ${T.teach} ${T.probe.coach}`, visual: T.probe.visual || T.pic, ask: T.probe.ask, wrong: () => ({ coach: T.probe.wrong }), done: () => T.probe.done };
};
const recap = (ids, title) => ({ coach: `${title} Which word means “${TERM[ids[1]].def}”`, visual: TERM[ids[1]].pic,
  ask: { type: 'choice', answer: ids[1], options: shuffle(ids.slice(0, 3).map((id) => ({ v: id, label: Word(TERM[id].word) })), title) },
  wrong: (v) => ({ coach: `${Word(TERM[v].word)} means: ${TERM[v].def}` }), done: () => `Yes: ${TERM[ids[1]].word}.` });
export const TEACH = [
  { id: 'rules', title: 'Why words matter', steps: [
    { coach: 'Test questions use 13 math words. When you know the words, you understand the question, and that is half the battle. We will meet each word with a picture and answer one small question about it.', visual: () => fractionPic(F(3, 4)) },
    { coach: 'Here is the plan: first the parts of a fraction, then the comparing words, then the tools. Ready? Press Next.', visual: () => barSVG(F(3, 4), { label: '3/4' }) }] },
  { id: 'ex1', title: 'Parts of a fraction', steps: [...['whole', 'equalparts', 'fraction', 'numerator', 'denominator'].map(teachStep), recap(['denominator', 'numerator', 'whole'], 'Quick check.')] },
  { id: 'ex2', title: 'Comparing words', steps: [...['compare', 'greater', 'less', 'equal', 'equivalent'].map(teachStep), recap(['greater', 'equivalent', 'compare'], 'Quick check.')] },
  { id: 'ex3', title: 'Tools', steps: [...['product', 'butterfly', 'numberline'].map(teachStep), recap(['product', 'numberline', 'butterfly'], 'Last check.')] },
];
