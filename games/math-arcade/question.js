// The question as the learner sees it, for every game, the Quick Check, the assessment and the timed round (D64).
// Multiplication: "7 × 8 = [answer]" on one line (as before). Division: traditional long division, the answer box
// above the bracket, the divisor outside it on the left and the dividend inside. A screen reader hears
// "7 times 8 equals" or "56 divided by 7 equals".
import { skillFor, factText, factFull, factWords } from './engine.js';
import { h, clear } from './dom.js';
export { factText, factFull, factWords };
export { coachStrategies } from './strategies.js';

/**
 * Fill `line` (the .q-line element) with the question for `fact`, putting the answer element `ans` (the .q-ans output,
 * kept by the caller so typing still goes into it) where the answer goes. Returns the element that holds the fact text.
 */
export function paintQuestion(line, fact, ans) {
  const div = skillFor(fact.op).layout === 'long-division';
  line.dataset.op = fact.op || 'mul';
  line.setAttribute('aria-label', `${factWords(fact)} equals`);
  if (!div) {
    // The multiplication line keeps its earlier shape: the fact, "=", the answer box.
    let q = line.querySelector(':scope > .q-fact'), eq = line.querySelector(':scope > .q-eq');
    if (!q || !eq || line.querySelector('.ldiv')) { clear(line); q = h('span', { class: 'q-fact' }); eq = h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='); line.append(q, eq, ans); }
    q.textContent = factText(fact);
    return q;
  }
  // Long division: a 2 x 2 grid. Top row: (empty) | answer. Bottom row: divisor | bracket with the dividend.
  clear(line);
  const box = h('span', { class: 'ldiv' },
    h('span', { class: 'ldiv-ans' }, ans),
    h('span', { class: 'ldiv-divisor', 'aria-hidden': 'true' }, String(fact.b)),
    h('span', { class: 'ldiv-house', 'aria-hidden': 'true' }, h('span', { class: 'ldiv-dividend' }, String(fact.a))));
  // the words for a screen reader and for tests that read the question ("56 ÷ 7"), not shown
  const q = h('span', { class: 'q-fact sr-only' }, factText(fact));
  line.append(q, box);
  return q;
}
