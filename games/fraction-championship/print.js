// Printables: US Letter pages built from the same exact math as the app. Answer keys are separate routes.
import * as M from './math.js';
import * as Q from './sections.js';
import { TERMS } from './vocab.js';
import { el, rich } from './dom.js';
import { butterflySVG, barSVG, circleSVG, stackSVG, numberLineSVG, partsSVG, fractionPic } from './diagrams.js';

const F = (n, d) => M.frac(n, d);
const t = (f) => `[[${f.n}/${f.d}]]`;
const LETTERS = 'ABCD';
const sheet = (...kids) => el('section', { class: 'print-sheet' }, ...kids);
const head = (title, sub) => [el('p', { class: 'eyebrow' }, 'Fraction Championship · Topic 8'), el('h1', {}, title), sub ? el('p', { class: 'lede-p' }, sub) : null];
const pg = (k, n) => el('p', { class: 'pg' }, `Page ${k} of ${n}`);
const nameLine = () => el('p', { class: 'name-line' }, 'Name ____________________   Date ____________');
const ans = (key, a) => (key ? el('span', { class: 'key-ans' }, rich(a)) : el('span', { class: 'ans-line' }, ' '));

export const PRINTS = [
  { key: 'vocab', title: 'Illustrated vocabulary cards', desc: 'All 13 math words with a picture, the meaning and a memory tip. Cut them apart.', pages: 2 },
  { key: 'numden', title: 'Numerator and denominator', desc: 'What the top and bottom numbers mean, with bars, circles and number lines.', pages: 2, hasKey: true },
  { key: 'equivalent', title: 'Equivalent fractions', desc: 'Same amount, new name. Multiply top and bottom by the same number. Missing numbers.', pages: 2, hasKey: true },
  { key: 'rules', title: 'Comparison rules', desc: 'Same bottoms, same tops or neither: pick the tool, then compare.', pages: 2, hasKey: true },
  { key: 'butterfly', title: 'The Butterfly Method', desc: 'The teacher’s cheat code, step by step, with eight practice pairs.', pages: 2, hasKey: true },
  { key: 'test', title: 'Paper practice test (50 questions)', desc: 'A separate form from the online Championship. Mixed questions from all nine innings.', pages: 7, hasKey: true },
  { key: 'coach', title: 'Parent coaching guide', desc: 'How to coach without giving answers, inning by inning, with the common mistakes.', pages: 2 },
  { key: 'monday', title: 'Monday morning quick review', desc: 'One page: the five big ideas and six warm-ups before school.', pages: 1 },
];

/* ---------- vocabulary cards ---------- */
function vocab() {
  const card = (T) => el('div', { class: 'vcard' }, el('div', { class: 'vpic' }, T.pic()), el('div', {}, el('h3', {}, T.word), el('p', {}, rich(T.def)), el('p', { class: 'tip' }, rich('Tip: ' + T.tip))));
  return [sheet(...head('Math words for Topic 8', 'Cut along the lines. Read the word, look at the picture, say what it means, then flip and check.'), el('div', { class: 'vgrid' }, ...TERMS.slice(0, 6).map(card)), pg(1, 2)),
    sheet(el('div', { class: 'vgrid' }, ...TERMS.slice(6).map(card)), pg(2, 2))];
}

/* ---------- numerator / denominator ---------- */
function numden(key) {
  const named = [F(3, 5), F(2, 8), F(5, 6), F(1, 4)];
  const circles = [F(3, 8), F(2, 3)];
  const shade = [F(2, 5), F(4, 6)];
  const lines = [[4, 3], [6, 5], [3, 1]];
  const p1 = sheet(...head('Numerator and denominator', 'A fraction names part of ONE whole cut into EQUAL parts.'),
    el('div', { class: 'two' }, el('div', {}, fractionPic(F(3, 5), 'top'), el('p', {}, el('b', {}, 'Numerator'), ': the TOP number. It counts the equal parts we are talking about.')),
      el('div', {}, fractionPic(F(3, 5), 'bottom'), el('p', {}, el('b', {}, 'Denominator'), ': the BOTTOM number. It tells how many equal parts make one whole. (Denominator, Down.)'))),
    el('div', { class: 'pic-row' }, barSVG(F(3, 5), { label: '3/5' })), el('p', {}, rich('[[3/5]]: the bar is cut into 5 equal parts and 3 are shaded.')),
    el('h2', {}, 'Equal parts only'), el('div', { class: 'pic-row two' }, partsSVG([1, 1, 1]), partsSVG([2, 1, 1])),
    el('p', {}, 'Left: 3 equal parts, so each is one third. Right: 3 parts that are NOT equal, so they are not thirds.'),
    el('h2', {}, 'On a number line'), el('div', { class: 'pic-row' }, numberLineSVG(4, { jumps: 3, point: 3 })),
    el('p', {}, rich('0 to 1 is one whole. Count the JUMPS, not the tick marks: 4 jumps, so each jump is [[1/4]]. The dot is 3 jumps from 0: [[3/4]].')), pg(1, 2));
  const n2 = sheet(el('h1', {}, key ? 'Answer key: Numerator and denominator' : 'Practice: Numerator and denominator'), key ? null : nameLine(),
    el('h2', {}, '1. Write the fraction that is shaded.'),
    el('div', { class: 'grid4' }, ...named.map((f, i) => el('div', { class: 'pitem' }, el('span', { class: 'n' }, `${String.fromCharCode(97 + i)}.`), barSVG(f, { label: false }), ans(key, t(f)))),
      ...circles.map((f, i) => el('div', { class: 'pitem' }, el('span', { class: 'n' }, `${String.fromCharCode(101 + i)}.`), circleSVG(f), ans(key, t(f))))),
    el('h2', {}, '2. Shade the fraction.'),
    el('div', { class: 'grid2' }, ...shade.map((f, i) => el('div', { class: 'pitem' }, el('span', { class: 'n' }, rich(`${String.fromCharCode(97 + i)}. Shade ${t(f)}`)), barSVG(key ? f : F(0, f.d), { label: false }), key ? ans(true, `${f.n} parts shaded`) : null))),
    el('h2', {}, '3. What fraction does the dot show?'),
    el('div', { class: 'grid3' }, ...lines.map(([d, k], i) => el('div', { class: 'pitem' }, el('span', { class: 'n' }, `${String.fromCharCode(97 + i)}.`), numberLineSVG(d, { point: k }), ans(key, t(F(k, d)))))),
    el('h2', {}, '4. In [[5/8]] …'.replace('[[5/8]]', '5/8')),
    el('p', {}, 'a. What does the 8 tell you? ', ans(key, 'How many equal parts make one whole.')), el('p', {}, 'b. What does the 5 tell you? ', ans(key, 'How many of those parts are counted (shaded).')),
    pg(2, 2));
  return key ? [n2] : [p1, n2];
}

/* ---------- equivalent fractions ---------- */
function equivalent(key) {
  const miss = [[1, 3, 2, 6, 'n'], [3, 4, 6, 8, 'n'], [2, 5, 4, 10, 'd'], [1, 2, 4, 8, 'n'], [6, 8, 3, 4, 'n'], [2, 3, 6, 9, 'd'], [4, 10, 2, 5, 'n'], [1, 4, 3, 12, 'd']];
  const yn = [[1, 2, 2, 4], [2, 3, 3, 4], [3, 5, 6, 10], [1, 3, 2, 5]];
  const p1 = sheet(...head('Equivalent fractions', 'Equivalent fractions name the SAME amount of the same-size whole.'),
    el('div', { class: 'pic-row' }, stackSVG([{ f: F(1, 2) }, { f: F(2, 4), color: '#B45309' }, { f: F(4, 8), color: '#132B47' }])),
    el('p', {}, rich('[[1/2]] = [[2/4]] = [[4/8]]. Different numbers, same amount.')),
    el('h2', {}, 'The rule'), el('p', { class: 'big-rule' }, 'Multiply (or divide) the top AND the bottom by the SAME number.'),
    el('div', { class: 'pic-row' }, barSVG(F(2, 3), { cut: 2, label: '2/3 = 4/6' })),
    el('p', {}, rich('Why it works: × 2 cuts every piece into 2 smaller equal pieces. Twice as many pieces, each half as big, so the shaded amount stays the same: [[2/3]] = [[4/6]].')),
    el('h2', {}, 'Missing numbers'), el('p', {}, rich('[[2/3]] = [[?/9]]. Bottoms: 3 × 3 = 9. Do the same to the top: 2 × 3 = 6. So [[2/3]] = [[6/9]].')),
    el('h2', {}, 'Watch out: never add'), el('p', {}, rich('[[1/2]] → add 1 to the top and bottom → [[2/3]]. Not the same amount! Adding changes the size of the pieces AND the count.')),
    el('div', { class: 'pic-row' }, stackSVG([{ f: F(1, 2) }, { f: F(2, 3), color: '#B45309' }])), pg(1, 2));
  const p2 = sheet(el('h1', {}, key ? 'Answer key: Equivalent fractions' : 'Practice: Equivalent fractions'), key ? null : nameLine(),
    el('h2', {}, '1. Find the missing number.'),
    el('div', { class: 'grid2 eqlist' }, ...miss.map(([a, b, c, d, hide], i) => el('div', { class: 'pitem row' }, el('span', { class: 'n' }, `${String.fromCharCode(97 + i)}.`),
      el('span', { class: 'eq' }, rich(`${t(F(a, b))} = [[${hide === 'n' ? '?' : c}/${hide === 'd' ? '?' : d}]]`)), ans(key, String(hide === 'n' ? c : d))))),
    el('h2', {}, '2. Equivalent? Circle yes or no, then show how you know.'),
    el('div', { class: 'grid2' }, ...yn.map(([a, b, c, d], i) => { const L = F(a, b), R = F(c, d), p = M.butterfly(L, R); return el('div', { class: 'pitem row' }, el('span', { class: 'n' }, `${String.fromCharCode(97 + i)}.`), el('span', { class: 'eq' }, rich(`${t(L)} and ${t(R)}`)), key ? ans(true, `${p.left === p.right ? 'Yes' : 'No'}: ${a} × ${d} = ${p.left}, ${c} × ${b} = ${p.right}`) : el('span', {}, 'yes   no')); })),
    el('h2', {}, '3. Make two fractions equivalent to [[3/4]].'.replace('[[3/4]]', '3/4')),
    el('p', {}, key ? rich('Any of: [[6/8]] (× 2), [[9/12]] (× 3). Both numbers must be multiplied by the same number.') : el('span', { class: 'ans-line wide' }, ' ')),
    el('h2', {}, '4. Shade the second bar to show a fraction equivalent to the first.'),
    el('div', { class: 'pic-row' }, stackSVG([{ f: F(1, 3) }, { f: key ? F(2, 6) : F(0, 6), color: '#B45309', label: key ? '2/6' : '?/6' }])), pg(2, 2));
  return key ? [p2] : [p1, p2];
}

/* ---------- comparison rules ---------- */
function rules(key) {
  const items = [[3, 8, 5, 8], [2, 3, 2, 5], [4, 6, 3, 7], [0, 4, 0, 9], [5, 9, 5, 6], [2, 4, 3, 6], [7, 10, 4, 10], [3, 5, 2, 3], [1, 2, 4, 8], [4, 7, 4, 9], [5, 6, 7, 9], [6, 8, 6, 8]];
  const tool = (L, R) => ({ count: 'Same bottoms', size: 'Same tops', bf: 'Butterfly' })[L.d === R.d ? 'count' : L.n === R.n ? 'size' : 'bf'];
  const p1 = sheet(...head('Comparison rules', 'Check first, then pick the tool. Then write >, < or =.'),
    el('div', { class: 'rules3' },
      el('div', {}, el('h3', {}, '1. Same bottoms: count'), stackSVG([{ f: F(3, 8) }, { f: F(5, 8) }]), el('p', {}, rich('Same denominator = same-size pieces. More pieces is more: [[3/8]] < [[5/8]].'))),
      el('div', {}, el('h3', {}, '2. Same tops: piece size'), stackSVG([{ f: F(2, 3) }, { f: F(2, 5) }]), el('p', {}, rich('Same numerator = same number of pieces. Smaller bottom = BIGGER pieces: [[2/3]] > [[2/5]].'))),
      el('div', {}, el('h3', {}, '3. Neither: butterfly'), butterflySVG(F(4, 6), F(3, 7), { left: 28, right: 18, symbol: '>' }), el('p', {}, rich('4 × 7 = 28 above [[4/6]], 3 × 6 = 18 above [[3/7]]. 28 > 18, so [[4/6]] > [[3/7]].')))),
    el('h2', {}, 'Symbols'), el('p', {}, '>  greater than     <  less than     =  equal to. The open side faces the bigger amount.'),
    el('h2', {}, 'Myths to beat'),
    el('ul', {}, el('li', {}, rich('“A bigger bottom number means a smaller fraction.” Only when the tops are the same! [[3/4]] > [[1/2]].')),
      el('li', {}, rich('“Fewer missing pieces means bigger.” No: [[3/4]] is missing 1 and [[7/9]] is missing 2, but [[3/4]] < [[7/9]].')),
      el('li', {}, rich('“[[0/3]] < [[0/8]].” No: zero pieces is nothing, so [[0/3]] = [[0/8]].')),
      el('li', {}, 'Compare fractions only of SAME-SIZE wholes. Half of a large pizza is more than half of a small one.')), pg(1, 2));
  const p2 = sheet(el('h1', {}, key ? 'Answer key: Comparison practice' : 'Comparison practice'), key ? null : nameLine(),
    el('p', {}, key ? 'Tool and symbol for each pair.' : 'Write the tool you used, then write >, < or = in the box.'),
    el('table', { class: 'cmp' }, el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {}, 'Compare'), el('th', {}, 'Tool'))),
      el('tbody', {}, ...items.map(([a, b, c, d], i) => { const L = F(a, b), R = F(c, d); return el('tr', {}, el('td', {}, `${i + 1}.`), el('td', { class: 'cmpcell' }, rich(t(L)), el('span', { class: 'box' + (key ? ' filled' : '') }, key ? M.symbolFor(L, R) : ''), rich(t(R))), el('td', {}, key ? tool(L, R) : '')); }))),
    pg(2, 2));
  return key ? [p2] : [p1, p2];
}

/* ---------- butterfly ---------- */
const PRINT_PAIRS = [[2, 5, 1, 3], [3, 4, 5, 7], [5, 6, 7, 9], [2, 3, 4, 6], [1, 4, 2, 9], [3, 8, 2, 5], [4, 5, 7, 10], [2, 7, 1, 4]];
function butterflyPages(key) {
  const pairs = PRINT_PAIRS.map(([a, b, c, d]) => [F(a, b), F(c, d)]);
  const page1 = sheet(...head('The Butterfly Method'),
    el('p', {}, 'Use it when NEITHER the numerators NOR the denominators are the same. Same bottoms: count the pieces. Same tops: compare the piece size.'),
    el('ol', {}, el('li', {}, 'Multiply up the left wing: left top × right bottom. Write it ABOVE the left fraction.'), el('li', {}, 'Multiply up the right wing: right top × left bottom. Write it ABOVE the right fraction.'), el('li', {}, 'Compare the two numbers. The fractions get the same symbol: >, < or =.')),
    el('div', { class: 'visual' }, butterflySVG(F(4, 6), F(3, 7), { left: 28, right: 18, symbol: '>' })),
    el('p', {}, 'Why it works: 28 and 18 count pieces of the same size. 4/6 = 28/42 and 3/7 = 18/42.'),
    el('div', { class: 'bf-row' }, butterflySVG(F(2, 4), F(3, 6), { left: 12, right: 12, symbol: '=' }), butterflySVG(F(3, 4), F(7, 9), { left: 27, right: 28, symbol: '<' })),
    el('p', {}, 'Watch out: 3/4 is missing 1 piece and 7/9 is missing 2, but 3/4 is the smaller fraction. Missing pieces can be different sizes, so do not just count them.'),
    pg(1, 2));
  const page2 = sheet(el('h1', {}, key ? 'Answer key: Butterfly practice' : 'Butterfly practice'),
    el('p', {}, key ? 'Wing numbers and the symbol for each pair.' : 'Write each wing number in the space above its fraction, then write >, < or = in the box. Use the back of the page to multiply.'),
    el('div', { class: 'bf-row' }, ...pairs.map(([L, R]) => { const p = M.butterfly(L, R); return el('div', {}, key ? butterflySVG(L, R, { left: p.left, right: p.right, symbol: M.symbolFor(L, R) }) : butterflySVG(L, R, { hi: 'both' })); })),
    pg(2, 2));
  return key ? [page2] : [page1, page2];
}

/* ---------- 50-question paper test ---------- */
// Questions per Letter page, packed by measured printed height (the tall picture questions sit together).
const PER_PAGE = [8, 6, 8, 11, 6, 6, 5];
function paperItem(q, n, key) {
  const P = Q.prompt(q), type = P.input.type;
  const text = P.text.replace('Which symbol goes in the box?', 'Write >, < or = in the box.');
  const kids = [el('div', { class: 'tq' }, el('b', {}, `${n}. `), rich(text))];
  if (P.visual) kids.push(el('div', { class: 'tvis' }, P.visual()));
  if (type === 'choice' && !P.input.options.every((o) => o.sub)) kids.push(el('ol', { class: 'topts' + (P.input.long ? ' long' : '') }, ...P.input.options.map((o, i) => el('li', {}, el('span', { class: 'let' }, LETTERS[i]), rich(o.label)))));
  else if (type !== 'choice') kids.push(el('p', { class: 'tans' }, 'Answer: ', el('span', { class: 'ans-line' }, ' ')));
  return el('div', { class: 'titem' }, ...kids);
}
function keyAnswer(q) {
  const P = Q.prompt(q), a = Q.answerOf(q);
  if (P.input.type === 'choice') { const i = P.input.options.findIndex((o) => String(o.v) === a), o = P.input.options[i]; return o.sub ? `${o.label}` : `${LETTERS[i]}. ${o.label}`; }
  if (P.input.type === 'fraction') return `[[${a}]]` + (Q.KIND[q.kind].accepts ? ' (or an equivalent fraction)' : '');
  return a;
}
function paper(key) {
  const N = PER_PAGE.length;
  if (key) {
    const row = (q, i) => el('tr', {}, el('td', {}, i + 1), el('td', { class: 'ka' }, rich(keyAnswer(q))), el('td', {}, rich(Q.keyNote(q))), el('td', {}, `Inning ${Q.PAPER[i].section.slice(1)}`));
    const tbl = (from, to) => el('table', { class: 'keytbl' }, el('thead', {}, el('tr', {}, ...['#', 'Answer', 'Why', 'Inning'].map((h) => el('th', {}, h)))), el('tbody', {}, ...Q.PAPER.slice(from, to).map((q, i) => row(q, from + i))));
    const cuts = [0, 12, 25, 38, 50];
    return cuts.slice(1).map((to, k) => sheet(...(k === 0 ? [...head('Answer key: Paper practice test'), el('p', {}, 'For a grown-up. After your child finishes, mark each answer, then work through each miss together with the matching inning.')] : []),
      tbl(cuts[k], to), k === 3 ? el('p', { class: 'neutral' }, 'This score is for practice. It does not predict a school grade.') : null, pg(k + 1, 4)));
  }
  const pages = [];
  let i = 0;
  PER_PAGE.forEach((count, k) => {
    const items = Q.PAPER.slice(i, i + count).map((q, j) => paperItem(q, i + j + 1, false));
    pages.push(sheet(...(k === 0 ? [...head('Paper practice test', '50 questions. Work on your own. There is no time limit. Show your work in the margins.'), nameLine()] : []), el('div', { class: 'titems' }, ...items), pg(k + 1, N)));
    i += count;
  });
  return pages;
}

/* ---------- parent coaching guide ---------- */
function coach() {
  const row = (n, idea, say, miss) => el('tr', {}, el('td', {}, n), el('td', {}, rich(idea)), el('td', {}, rich(say)), el('td', {}, rich(miss)));
  return [sheet(...head('Parent coaching guide', 'How to help without giving the answer. About 20 minutes an inning.'),
    el('h2', {}, 'The plan'),
    el('ol', {}, el('li', {}, 'Each inning: Teach (Coach Scoop explains with pictures), Practice (10 problems, the ? walks through any one step by step), Mastery test (on their own, no hints until it is turned in).'),
      el('li', {}, 'Misses are fixed in three steps: learn it with Coach, try the same question again, then prove it on a fresh question with new numbers.'),
      el('li', {}, 'All nine innings mastered unlocks the 50-question Championship. Then use the Monday morning sheet before school.')),
    el('h2', {}, 'Coaching moves'),
    el('ul', {}, el('li', {}, el('b', {}, 'Ask, don’t tell. '), '“What do the bottom numbers tell you?” “Which tool fits?” “How do you know?”'),
      el('li', {}, el('b', {}, 'One question at a time. '), 'Wait for an answer before the next question. Silence is thinking time.'),
      el('li', {}, el('b', {}, 'Point at the picture. '), '“Show me the shaded part.” “Are the pieces the same size?”'),
      el('li', {}, el('b', {}, 'Praise the method. '), '“You checked the bottoms first. That is exactly right.”'),
      el('li', {}, el('b', {}, 'Teach-back. '), 'Ask your child to explain one problem to you as if you were the student.'),
      el('li', {}, el('b', {}, 'No timers and no score pressure. '), 'The app never times a test. Scores are for practice and do not predict a school grade.')),
    el('h2', {}, 'If your child is stuck'),
    el('p', {}, 'Press ? in practice. Coach Scoop names the idea, asks small questions one at a time, explains the mistake and shows a picture. Then your child answers the original question alone, and a fresh one follows to check it stuck.'),
    el('h2', {}, 'Privacy'), el('p', {}, 'Progress is saved only in this browser, and the page sends it nowhere. Spoken lines use the browser’s own voices; a voice marked “(online)” is sent the lesson text by the browser, so it is never given the nickname or scores. The grown-up report has a two-step reset.'), pg(1, 2)),
  sheet(el('h1', {}, 'Inning by inning'),
    el('table', { class: 'coachtbl' }, el('thead', {}, el('tr', {}, ...['', 'Big idea', 'Ask this', 'Common mistake'].map((h) => el('th', {}, h)))),
      el('tbody', {},
        row('1', 'The 13 math words.', '“Which number is the denominator? What does it tell you?”', 'Mixing up numerator (top) and denominator (bottom). Tip: Denominator, Down.'),
        row('2', 'A fraction is part of one whole cut into equal parts.', '“How many equal parts make the whole? How many are shaded?”', 'Counting tick marks on a number line instead of jumps; counting unshaded parts.'),
        row('3', 'Equivalent = same amount, different name.', '“What did the bottom get multiplied by? Did the top get the same?”', 'Adding the same number to top and bottom ([[1/2]] → [[2/3]]).'),
        row('4', 'Missing numbers: same × or ÷ on top and bottom.', '“Which pair do you know on both sides?”', 'Adding the difference ([[1/4]] = [[?/8]] → 5).'),
        row('5', 'Same bottoms: count same-size pieces.', '“Are the pieces the same size? Which has more?”', 'Thinking a bigger bottom changes the answer when bottoms match.'),
        row('6', 'Same tops: smaller bottom = bigger pieces.', '“Which whole is cut into fewer pieces?”', 'Thinking [[1/8]] > [[1/4]] because 8 > 4.'),
        row('7', 'Butterfly: multiply diagonally, write ABOVE, compare.', '“Which way does the wing go? Where does that number go?”', 'Adding instead of multiplying; writing the product above the wrong fraction; the missing-pieces shortcut.'),
        row('8', 'Pick the tool first.', '“Same bottoms? Same tops? Neither?”', 'Using the bigger-bottom rule when the tops are different.'),
        row('9', 'Word problems: same-size wholes, then compare.', '“Are the wholes the same size? Which fraction belongs to whom?”', 'Comparing halves of different-size wholes; matching the answer to the wrong person.'))),
    el('h2', {}, 'Reading the report'),
    el('p', {}, '“First try” is kept for good: it shows what your child knew before reteaching. “Mastery now” includes misses fixed on fresh questions. “Concepts needing instruction” lists the ideas behind test misses and practice items that needed help.'),
    pg(2, 2))];
}

/* ---------- Monday morning ---------- */
function monday() {
  const warm = [[[3, 8], [5, 8]], [[2, 3], [2, 5]], [[4, 6], [3, 7]], [[1, 2], [3, 6]]];
  return [sheet(...head('Monday morning quick review', 'Five big ideas. Six warm-ups. Then breathe: you have practiced this.'),
    el('ol', { class: 'big5' },
      el('li', {}, rich('[[3/5]]: the bottom (denominator) is how many EQUAL parts make one whole; the top (numerator) counts the parts.')),
      el('li', {}, rich('Equivalent fractions are the same amount: multiply the top AND bottom by the same number. [[2/3]] = [[4/6]]. Never add.')),
      el('li', {}, rich('Same bottoms? Count the pieces: [[3/8]] < [[5/8]].')),
      el('li', {}, rich('Same tops? Smaller bottom = bigger pieces: [[2/3]] > [[2/5]].')),
      el('li', {}, rich('Neither? Butterfly: 4 × 7 = 28 above [[4/6]], 3 × 6 = 18 above [[3/7]]. 28 > 18, so [[4/6]] > [[3/7]].'))),
    el('h2', {}, 'Warm-ups'),
    el('div', { class: 'warm' }, ...warm.map(([[a, b], [c, d]], i) => el('div', {}, el('b', {}, `${i + 1}. `), rich(`${t(F(a, b))} ☐ ${t(F(c, d))}`))),
      el('div', {}, el('b', {}, '5. '), rich('[[1/4]] = [[?/8]]')), el('div', {}, el('b', {}, '6. '), rich('Are [[1/2]] and [[2/3]] equivalent?'))),
    el('p', { class: 'upside' }, 'Answers: 1. <  2. >  3. >  4. =  5. 2  6. No'),
    el('h2', {}, 'Test-day reminders'),
    el('ul', {}, el('li', {}, 'Read every question twice. Circle the fractions.'), el('li', {}, 'Check the bottoms and the tops first, then pick the tool.'), el('li', {}, 'For word problems, check the wholes are the same size.'), el('li', {}, 'Check the symbol: the open side faces the bigger amount.')),
    pg(1, 1))];
}

/** Renders one printable. `key` ends in -key for an answer key. Returns { title, pages, keyHref?, backHref? }. */
export function renderPrint(name) {
  const key = name.endsWith('-key'), base = key ? name.slice(0, -4) : name;
  const meta = PRINTS.find((p) => p.key === base);
  if (!meta || (key && !meta.hasKey)) return null;
  const build = { vocab, numden, equivalent, rules, butterfly: butterflyPages, test: paper, coach, monday }[base];
  return { title: (key ? 'Answer key · ' : '') + meta.title, pages: build(key), keyHref: !key && meta.hasKey ? `#/print/${base}-key` : null, backHref: key ? `#/print/${base}` : null };
}
