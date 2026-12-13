// D54/D56: Fraction Flavors in a real browser. Every question generator is checked against an independent answer key
// (thousands of fresh questions per flavor); then each flavor is played end to end (Words, every Learn step, Practice with
// hint then "Show me", a failed and a passed Test with no feedback during it, and the prize); then the Big Test, the Sundae
// Party (name never saved), Balloon Pop (stops when you leave), storage only under its own key, blocked storage, layouts
// on a Chromebook, a tablet and a phone, touch targets and no outside requests.
// SS_SHOTS=<folder> saves screenshots for review.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';
const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const SHOTS = process.env.SS_SHOTS;
const shot = async (name) => { if (SHOTS) { await b.wait(500); await b.shot(path.join(SHOTS, `ff-${name}.png`)); } };
const page = server.origin + BASE + 'games/fraction-flavors.html';
const STORE = 'studyscoop-fraction-flavors-v1';
const CIDS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];

// Silent voice and sound; mark every element that listens for clicks (so Learn steps can be explored); record the
// question sets the page builds (so the walk-through knows the right answers without reading the page's own key).
await b.initScript(`(() => {
  const o = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (t, f, x) { if (t === 'click' && this.setAttribute) this.setAttribute('data-ck', '1'); return o.call(this, t, f, x); };
  const log = []; window.__speech = log;
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], speak: (u) => log.push(u.text), cancel() {}, addEventListener() {} } });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  window.AudioContext = window.webkitAudioContext = undefined;
  let block = false; try { block = !!sessionStorage.getItem('block-storage'); } catch (e) { /* about:blank */ }
  if (block) { Storage.prototype.setItem = () => { throw new Error('blocked'); }; Storage.prototype.getItem = () => { throw new Error('blocked'); }; }
})();`);

async function open(hash = '') {
  await b.send('Page.navigate', { url: 'about:blank' }); await b.wait(40);
  await b.send('Page.navigate', { url: page + hash });
  await b.waitFor('document.readyState==="complete" && !!document.querySelector("#app h1")', 10000);
  await b.js('if (!window.__wrapped) { window.__wrapped = true; window.__sets = []; window.__fix = []; window.__plans = []; const rp = window.runPlan; window.runPlan = (p, m, f) => { window.__plans.push(p); return rp(p, m, f); }; const sk = window.sameKind; window.sameKind = (c, q) => { const n = sk(c, q); window.__fix.push(n); return n; }; const m = window.makeSet; window.makeSet = (c, n) => { const s = m(c, n); window.__sets.push(s); return s; }; const g = window.bigSet; window.bigSet = () => { const s = g(); window.__sets.push(s); return s; }; }');
}
const go = async (h) => { await b.js(`location.hash=${JSON.stringify(h)};`); await b.wait(120); };
const saved = () => b.js(`return JSON.parse(localStorage.getItem('${STORE}') || 'null');`);
const text = (sel = '#app') => b.js(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
const clickSel = (sel) => b.js(`const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('missing ${sel.replace(/'/g, '')}'); e.click();`);
const next = () => clickSel('.foot .btn:last-child');
/** Follow the newest worked example to its end, then tap "Now I try a new one". */
const watchExample = async () => { for (let t = 0; t < 16; t++) { const r = await b.js(`const h = [...document.querySelectorAll('.helpme')].pop(); const c = [...h.querySelectorAll('.tctl button')].find((x) => /Show step|Next step|Finish|Now I try/.test(x.textContent)); if (!c) return 'none'; const go = /Now I try/.test(c.textContent); c.click(); return go ? 'go' : 'step';`); await b.wait(25); if (r !== 'step') return r; } return 'stuck'; };
/** Answer question q of the last set (or, with fix, the newest "solve a new one" problem): right, or a wrong answer not
 *  tried yet. Returns false if no wrong answer is left. */
const answer = (q, right, fix = false) => b.js(`
  const fix = ${fix}; const Q = fix ? window.__fix[window.__fix.length - 1] : window.__sets[window.__sets.length - 1][${q}]; const right = ${right};
  const root = fix ? [...document.querySelectorAll('.fix-stage')].pop() : document.querySelector('.stage');
  if (Q.entry) { const ins = [...root.querySelectorAll('.abox input')]; if (!ins.length || ins[0].disabled) return false; const A = String(Q.entry.answer);
    const tried = (root.dataset.tried || '').split('|'); let v = A;
    if (!right) { const [a, d] = A.split('/'); const opts = Q.entry.kind === 'frac' ? [d + '/' + a, (+a + 1) + '/' + d, a + '/' + (+d + 1), (+a + 2) + '/' + d] : [+A + 1, +A + 2, +A + 3].map(String); v = opts.find((x) => x !== A && !tried.includes(x)); }
    root.dataset.tried = tried.concat(v).join('|'); v.split('/').forEach((x, i) => { ins[i].value = x; }); root.querySelector('.abox button.btn').click(); return true; }
  if (Q.tick) { const k = right ? Q.tick.k : [...Array(Q.tick.d - 1).keys()].map((i) => i + 1).find((k) => k !== Q.tick.k && !root.querySelector('[data-tried="'+k+'"]'));
    const hit = root.querySelector('[aria-label="tick ' + k + '"]'); if (!hit) return false; hit.setAttribute('data-tried', k); hit.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; }
  if (Q.build) { const want = right ? Q.build.k : (Q.build.k === Q.build.n ? 1 : Q.build.k + 1); const pieces = [...root.querySelectorAll('.slice[role=button]')];
    pieces.filter((p) => p.getAttribute('fill') !== '#FFF3DD').forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    [...root.querySelectorAll('.slice[role=button]')].slice(0, want).forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    root.querySelector('button.btn.blue').click(); return true; }
  const btns = [...root.querySelectorAll('.choices > button')]; const i = Q.choices.findIndex((c, k) => !!c.right === right && !btns[k].disabled);
  if (i < 0) return false; btns[i].click(); return true;`);

try {
  await b.viewport(1366, 650, false);
  await open();
  // ---------- 1. The menu ----------
  eq(await b.js('return [...document.querySelectorAll(".flavor")].filter((a) => /^#c\\d$/.test(a.getAttribute("href"))).length;'), 6, 'six flavors on the menu');
  expect(await b.js('return !!document.querySelector("a[href=\'#big\']");'), 'the Big Test is on the menu');
  expect(await b.js('return !!document.querySelector("a.ss-home[href=\'../index.html#week\']") && !!document.querySelector("a[href=\'chapter-8-review.html\']");'), 'links to Study Scoop Home and Chapter 8 Review');
  eq(await b.js('return [...document.querySelectorAll(".paper a")].map((a) => [a.getAttribute("href"), a.target]);'), [['fraction-flavors/paper-practice.pdf', '_blank'], ['fraction-flavors/answer-key.pdf', '_blank']], 'Paper Practice: the worksheet and the answer key open from the menu (D57)');
  expect(await b.js('return !/\\bnull\\b|undefined/.test(document.querySelector("#app").textContent);'), 'the menu shows no stray "null" or "undefined" text');
  eq(await b.js('return ["og:title","og:image","og:image:width","og:image:height"].map((k) => document.querySelector(`meta[property="${k}"]`)?.content);'), ['Fraction Flavors · Study Scoop', 'https://bazeocrisy.github.io/Study-Scoop/games/fraction-flavors/share.png', '1200', '630'], 'link previews: title and a 1200x630 thumbnail (D59)');
  { const r = await fetch(server.origin + BASE + 'games/fraction-flavors/share.png'); const head = Buffer.from(await r.arrayBuffer()).subarray(1, 4).toString('latin1'); expect(r.ok && head === 'PNG', 'the share thumbnail is served as a PNG'); }
  for (const f of ['paper-practice', 'answer-key']) {
    const r = await fetch(server.origin + BASE + `games/fraction-flavors/${f}.pdf`);
    const head = Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString('latin1');
    expect(r.ok && head === '%PDF-', `${f}.pdf is served as a real PDF`);
  }
  expect(/0 of 7 prizes/.test(await text()), 'the sundae starts empty');
  await shot('menu');

  const said0 = await b.js('return window.__speech.length;');
  await b.js('[...document.querySelectorAll(".tools button")].find((x) => /Teacher voice/.test(x.textContent)).click();');
  await go('#c1-learn'); eq(await b.js('return window.__speech.length;'), said0, 'Teacher voice off: lessons are not read aloud by themselves');
  await go('#home'); await b.js('[...document.querySelectorAll(".tools button")].find((x) => /Teacher voice/.test(x.textContent)).click();');
  await go('#c1-learn'); expect(await b.js('return window.__speech[window.__speech.length - 1].startsWith("This is ONE whole cake");'), 'Teacher voice on: each Teach Me step is read aloud when it opens');
  await go('#home');

  // ---------- 1a. Back and Home stay inside Fraction Flavors; one step bar per flavor (D58) ----------
  const navState = () => b.js('return [location.hash, ...[...document.querySelectorAll(".navrow button")].map((x) => x.disabled ? "off" : "on")].join(" ");');
  const navClick = async (label) => { await b.js(`[...document.querySelectorAll(".navrow button")].find((x) => x.textContent.includes(${JSON.stringify(label)})).click();`); await b.wait(120); };
  await go('#c3-practice'); await go('#c3-learn');
  await navClick('Back'); eq(await navState(), '#c3-practice on', 'Back returns to the last screen');
  eq(await b.js('return [...document.querySelectorAll("button,a")].filter((x) => /Forward/.test(x.textContent)).length;'), 0, 'no Forward button: only Back and Home beside the step bar');
  eq(await b.js('return document.querySelector(".stepper .tab.on").getAttribute("href") + " " + document.querySelector(".stepper .tab.on").getAttribute("aria-current");'), '#c3-practice page', 'the step bar marks the current step');
  await go('#c3'); await clickSel('.flavor-nav a[aria-label^="Next flavor"]'); await b.wait(120); eq(await navState(), '#c4 on', 'a flavor page links to the next flavor');
  await clickSel('a.home-pill'); await b.wait(120); eq(await navState(), '#home on', 'Home opens the flavor menu, not Study Scoop');
  eq(await b.js('return [...document.querySelectorAll(".tabs a")].length;'), 0, 'no step tabs on the menu');
  expect(await b.js('return !!document.querySelector(".top svg.mascot");'), 'the ice cream cone mascot is in the header');
  await open('#c5-test'); await navClick('Back'); eq(await navState(), '#c5 on', 'with no history, Back goes up one level inside the guide');
  eq(await b.js('return [...document.querySelectorAll(".tabs a")].map((a) => a.getAttribute("href")).join(" ");'), '#c5 #c5-words #c5-learn #c5-show #c5-work #c5-practice #c5-test', 'step bar: the flavor, then its six steps');
  eq(await b.js('return [...document.querySelectorAll(".flavor-nav a")].map((a) => a.getAttribute("href")).join(" ");'), '#c4 #c6', 'the flavor page links to the previous and next flavors');
  await go('#c6'); eq(await b.js('return [...document.querySelectorAll(".flavor-nav a")].map((a) => a.getAttribute("href")).join(" ");'), '#c5 #big', 'the last flavor leads to the Big Test');
  await open();

  // ---------- 1b. Read aloud picks the most natural voice on the device ----------
  const pickFrom = (list) => b.js(`window.speechSynthesis.getVoices = () => ${JSON.stringify(list)}; const v = voice(); return v && v.name;`);
  const V = (name, lang, local) => ({ name, lang, localService: local });
  eq(await pickFrom([V('Microsoft David - English (United States)', 'en-US', true), V('Microsoft Jenny Online (Natural) - English (United States)', 'en-US', false), V('Microsoft Zira - English (United States)', 'en-US', true)]), 'Microsoft Jenny Online (Natural) - English (United States)', 'Edge: a Natural voice beats the robotic ones');
  eq(await pickFrom([V('Chrome OS US English', 'en-US', true), V('Google UK English Male', 'en-GB', false), V('Google US English', 'en-US', false)]), 'Google US English', 'Chrome: Google US English');
  eq(await pickFrom([V('Fred', 'en-US', true), V('Samantha (Enhanced)', 'en-US', true), V('Albert', 'en-US', true)]), 'Samantha (Enhanced)', 'Mac: an Enhanced voice, never a novelty voice');
  eq(await pickFrom([V('Google Deutsch', 'de-DE', false), V('Microsoft Zira', 'en-US', true)]), 'Microsoft Zira', 'only English voices');
  await b.js('window.speechSynthesis.getVoices = () => [];');

  // ---------- 2. Every generator against an independent answer key ----------
  const oracle = await b.js(`
    const val = (s) => { const [a, b] = String(s).split('/').map(Number); return a / b; }; const same = (x, y) => Math.abs(x - y) < 1e-9;
    const TRUTH = { '1/2 of a big pizza is more than 1/2 of a small pizza.': true, 'To compare fractions, the wholes should be the same size.': true,
      '1/3 of a tiny cookie is the same amount as 1/3 of a giant cookie.': false, '1/4 of a huge cake can be more than 1/2 of a tiny cupcake.': true,
      '1/2 is always the same amount, no matter how big the whole is.': false, 'If two pizzas are the same size, 2/4 of one equals 1/2 of the other.': true,
      'You can compare 1/2 of a bus and 1/2 of a car and say they are equal.': false };
    const txt = (x) => { const d = document.createElement('div'); const add = (v) => { if (v == null) return; if (Array.isArray(v)) v.forEach(add); else if (v instanceof Node) d.append(v.cloneNode(true)); else d.append(String(v)); }; add(x); return d.textContent; };
    const nd = (node) => [Number(node.querySelector('.n').textContent), Number(node.querySelector('.d').textContent)];
    const bad = []; let n = 0; const kinds = new Set();
    for (const cid of ${JSON.stringify(CIDS)}) for (let t = 0; t < 2500; t++) {
      const q = GEN[cid](); const c = q.check; n++; kinds.add(cid + ':' + q.type); const B = (w) => bad.push(cid + '/' + q.type + ': ' + w + ' ' + JSON.stringify(c));
      if (/undefined|NaN|null|\\[object/.test([txt(q.ask), q.say, q.hint, ...q.show.lines].join(' '))) B('bad text');
      if (q.build) { const [a, d] = nd(q.ask[1]); if (q.build.k !== c.need || q.build.n !== c.parts || !same(a / d, c.need / c.parts) || c.need < 1 || c.need > c.parts) B('build'); const dg = diagnose(cid, q, c.need + 1); if (!dg || /undefined|NaN/.test(dg)) B('diagnose build'); continue; }
      if (q.tick) { const [a, d] = nd(q.ask[1]); if (q.tick.k !== a || q.tick.d !== d || d < 3 || a < 1 || a >= d) B('tick'); const dg = diagnose(cid, q, a === 1 ? 2 : a - 1); if (!dg || /undefined|NaN/.test(dg)) B('diagnose tick'); continue; }
      if (q.entry) { const A = String(q.entry.answer); let want;
        if (c.kind === 'frac') want = c.n + '/' + c.d; else if (c.kind === 'missing') want = c.n * c.D / c.d; else if (c.kind === 'missingDen') want = c.d * c.N / c.n;
        else if (c.kind === 'num') want = c.wing === 'left' ? c.p.a * c.p.d : c.wing === 'right' ? c.p.c * c.p.b : c.value; else B('entry kind ' + c.kind);
        if (A !== String(want) || !/^\\d+(\\/\\d+)?$/.test(A) || (q.entry.kind === 'frac') !== A.includes('/')) B('entry ' + A + ' vs ' + want);
        if (c.kind === 'missingDen' && (c.N / c.n !== +A / c.d || NAMES[+A] === undefined)) B('missingDen');
        for (const w of q.entry.kind === 'frac' ? [A.split('/').reverse().join('/'), (+A.split('/')[0] + 1) + '/' + A.split('/')[1], A.split('/')[0] + '/' + (+A.split('/')[1] + 1)] : [+A + 1, +A - 1, +A + 5].map(String)) {
          if (w === A) continue; const dg = diagnose(cid, q, w); if (!dg || /undefined|NaN/.test(dg) || (q.entry.kind === 'frac' && dg.includes(A))) B('diagnose ' + w + ': ' + dg); }
        continue; }
      const right = q.choices.filter((x) => x.right); if (right.length !== 1) { B('right answers ' + right.length); continue; }
      if (new Set(q.choices.map((x) => x.key)).size !== q.choices.length || q.choices.length < 2) B('choices');
      for (const x of q.choices) if (!x.right) { const dg = diagnose(cid, q, x.key); if (!dg || /undefined|NaN/.test(dg)) B('diagnose ' + x.key); }
      const R = right[0].key; const wrongEq = () => q.choices.forEach((x) => { if (!x.right && same(val(x.key), c.n / c.d)) B('a wrong choice is equivalent: ' + x.key); });
      if (c.kind === 'frac' || c.kind === 'pic') { if (R !== c.n + '/' + c.d) B('key'); wrongEq(); }
      else if (c.kind === 'equiv') { if (!same(val(R), c.n / c.d) || R === c.n + '/' + c.d) B('equiv'); wrongEq(); }
      else if (c.kind === 'missing') { if (R !== String(c.n * c.D / c.d) || !Number.isInteger(c.n * c.D / c.d)) B('missing'); }
      else if (c.kind === 'num') { const want = c.wing === 'left' ? c.p.a * c.p.d : c.wing === 'right' ? c.p.c * c.p.b : c.value; if (R !== String(want)) B('num'); }
      else if (c.kind === 'yesno') { const truth = c.statement ? TRUTH[c.statement] : c.sizes ? c.sizes[0] === c.sizes[1] : c.a != null ? same(c.a / c.b, c.c / c.d) : c.truth; if (truth === undefined || R !== (truth ? 'yes' : 'no')) B('yes/no'); }
      else if (c.kind === 'cmp') { const x = c.a / c.b, y = c.c / c.d; if (R !== (same(x, y) ? '=' : x > y ? '>' : '<')) B('symbol'); if (cid === 'c4' && c.a !== c.c && c.b !== c.d) B('flavor 4 needs a same top or bottom'); }
      else if (c.kind === 'bigger') { const x = c.a / c.b, y = c.c / c.d; if (same(x, y)) B('equal pair'); else if (R !== (c.names ? (x > y ? c.names[0] : c.names[1]) : (x > y ? c.a + '/' + c.b : c.c + '/' + c.d))) B('bigger'); }
      else if (c.kind === 'who') { if (R !== q.choices[c.bigFirst ? 0 : 1].key) B('who'); }
      else B('unknown kind');
    }
    const sets = []; for (const cid of ${JSON.stringify(CIDS)}) for (let t = 0; t < 200; t++) for (const k of [5, 8]) { const s = makeSet(cid, k); if (s.length !== k || s.some((q, i) => i && q.type === s[i - 1].type)) sets.push(cid); }
    const big = []; for (let t = 0; t < 200; t++) { const s = bigSet(); const m = {}; s.forEach((q) => (m[q.cid] = (m[q.cid] || 0) + 1)); if (s.length !== 15 || Object.entries(BIG_MIX).some(([k, v]) => m[k] !== v)) big.push(JSON.stringify(m)); }
    const kind = []; let fresh = 0, tries = 0;
    for (const cid of ${JSON.stringify(CIDS)}) for (let t = 0; t < 300; t++) { const q = GEN[cid](); const nq = sameKind(cid, q); tries++; if (nq.type !== q.type) kind.push(cid + ':' + q.type); if (qSig(nq) !== qSig(q)) fresh++; }
    const rows = []; for (const [a, d, m] of [[1, 2, 2], [1, 2, 3], [1, 2, 4], [2, 3, 2], [3, 4, 2]]) { const r = eqRow(a, d, m); const nums = [...r.querySelectorAll('.eq-work .eq-n, .eq-work .eq-d')].map((x) => +x.textContent);
      const want = [a, a * m, d, d * m]; const why = r.querySelector('.eq-why').textContent; const fr = [...r.querySelectorAll('.frac')].map((f) => f.getAttribute('aria-label'));
      const w = [...r.querySelectorAll('svg')].map((g) => g.getAttribute('width'));
      if (JSON.stringify(nums) !== JSON.stringify(want) || why !== 'Cut every piece into ' + m + '. Bottom: ' + d + ' × ' + m + ' = ' + (d * m) + ' pieces in the whole. Top: ' + a + ' × ' + m + ' = ' + (a * m) + ' pieces colored. So ' + a + '/' + d + ' = ' + (a * m) + '/' + (d * m) + '.'
        || fr.length !== 2 || fr[0] !== fracWords(a, d) || fr[1] !== fracWords(a * m, d * m) || w.length !== 2 || w[0] !== w[1] || a * m * d !== a * d * m) rows.push([a, d, m, nums, why, w]); }
    window.__sets = []; window.__fix = [];
    return { n, bad: bad.slice(0, 5), nbad: bad.length, kinds: kinds.size, sets: sets.slice(0, 3), big: big.slice(0, 3), kind: kind.slice(0, 3), fresh: fresh / tries, rows,
      cheat: /cheat/i.test(document.documentElement.outerHTML) };`);
  eq(oracle.bad, [], `${oracle.n} generated questions all match the independent answer key`);
  expect(oracle.kinds >= 24, `every question type was generated (${oracle.kinds})`);
  eq(oracle.sets, [], 'practice and test sets are full length with no kind twice in a row');
  eq(oracle.big, [], 'the Big Test always has 15 questions mixed like Monday (2, 3, 2, 3, 2, 3)');
  eq(oracle.kind, [], 'after "Show me", the new problem is always the same kind as the missed one');
  expect(oracle.fresh > 0.99, `after "Show me", the new problem has new numbers or words (${(oracle.fresh * 100).toFixed(1)}%)`);
  eq(oracle.rows, [], 'equivalent-fraction rows: arrows, work, words and same-size bars all agree (1/2 to 2/4, 3/6, 4/8; 2/3 to 4/6; 3/4 to 6/8)');
  eq(oracle.cheat, false, 'no "cheat code" wording anywhere');

  // ---------- 2b. Every teaching plan (Show Me, Work With Me, Help Me Understand) against independent arithmetic ----------
  const plans = await b.js(`
    const bad = []; let n = 0; const F = (s) => (s.match(/\\d+\\/\\d+/g) || []).map((x) => x.split('/').map(Number));
    const cmpN = (x, y) => (Math.abs(x - y) < 1e-9 ? '=' : x > y ? '>' : '<'); const int = (x) => Number.isInteger(x);
    const all = (p) => [p.ask, p.say, p.done, ...p.steps.flatMap((s) => [s.ask, s.why, s.pre || '', s.post || '', ...(s.choices || []).map((c) => c.label)])].join(' ');
    for (const [cid, list] of Object.entries(PLANS)) list.forEach((make, idx) => { for (let t = 0; t < 300; t++) {
      const p = make(); n++; const A = p.steps.map((s) => String(s.answer)); const B = (w) => bad.push(cid + '#' + idx + ' ' + w + ' | ' + p.ask + ' ' + JSON.stringify(A));
      const same = (want) => { if (JSON.stringify(A) !== JSON.stringify(want.map(String))) B('answers, want ' + JSON.stringify(want)); };
      if (/undefined|NaN|null|\\[object/.test(all(p))) B('text');
      for (const s of p.steps) {
        if (s.kind === 'choice' && !s.choices.some((c) => c.key === s.answer)) B('answer is not a choice');
        const ws = s.kind === 'frac' ? [String(s.answer).split('/').reverse().join('/')] : s.kind === 'choice' ? s.choices.filter((c) => c.key !== s.answer).map((c) => c.key) : s.kind === 'sym' ? ['<', '=', '>'].filter((x) => x !== s.answer) : [String(+s.answer + 1), String(Math.max(0, +s.answer - 1))];
        for (const w of ws) { if (w === String(s.answer)) continue; const fb = s.wrong ? s.wrong(w) : ''; if (!fb || /undefined|NaN/.test(fb)) B('no feedback for ' + w); }
      }
      const v = p.board(); v.at(0, false); const lines = [...v.node.querySelectorAll('.nline')].map((x) => +x.getAttribute('aria-label').match(/into (\\d+)/)[1]);
      const key = cid + '#' + idx;
      if (key === 'c1#0') { const sl = [...v.node.querySelectorAll('.slice')]; const k = sl.filter((x) => x.getAttribute('fill') !== EMPTY).length; same(['yes', sl.length, k, k + '/' + sl.length]); if (!p.done.includes(k + '/' + sl.length)) B('done'); }
      if (key === 'c1#1') { const [[k, d]] = F(p.ask); same([d, k, k]); }
      if (key === 'c2#0') { const m = p.ask.match(/^(\\d+)\\/(\\d+) = \\?\\/(\\d+)$/); const [nn, d, D] = m.slice(1).map(Number); same([d, D, D / d, D / d, nn * D / d]); if (!int(D / d) || !p.done.includes(nn + '/' + d + ' = ' + (nn * D / d) + '/' + D)) B('equivalent'); }
      if (key === 'c2#1') { const m = p.ask.match(/^(\\d+)\\/(\\d+) = (\\d+)\\/\\?$/); const [nn, d, N] = m.slice(1).map(Number); same([nn, N, N / nn, N / nn, d * N / nn]); if (!int(N / nn) || !NAMES[d * N / nn]) B('equivalent'); }
      if (key === 'c2#2') { const [[nn, d], [c, D]] = F(p.ask); same([D / d, nn * D / d, nn * D === c * d ? 'yes' : 'no']); if (!int(D / d)) B('factor'); }
      if (key === 'c3#0') { const k = +v.node.querySelector('.nline').getAttribute('aria-label').match(/dot at (\\d+)/)[1]; const d = lines[0]; same([d, k, k + '/' + d]); if (k < 1 || k >= d) B('dot'); }
      if (key === 'c3#1') { const [[k, d]] = F(p.ask); same([d, d, k, k]); if (lines[0] !== d || k < 1 || k >= d) B('line'); }
      if (key === 'c3#2') { const [[nn, d]] = F(p.ask); const D = lines[1]; same([d, D, D / d, nn * D / d]); if (lines[0] !== d || !int(D / d)) B('lines'); }
      if (cid === 'c4') { const [[a, bb], [c, d]] = F(p.ask); const den = bb === d; if (idx === 0 ? !den : !(a === c && bb !== d)) B('rule'); same([den ? 'den' : 'num', den ? 'same' : 'count', den ? Math.max(a, c) : Math.min(bb, d), cmpN(a / bb, c / d)]); if (A[3] === '=') B('equal pair'); }
      if (key === 'c5#0') { const kids = p.steps[2].choices.map((c) => c.key); const sizes = [...v.node.querySelectorAll('svg')].map((x) => +x.getAttribute('width')); const big = kids[sizes[0] > sizes[1] ? 0 : 1]; const [[a, bb], [c, d]] = F(p.ask.replace(/ of a cake/g, '')).concat(F(p.ask)); same(['yes', 'no', big, big]); if (sizes[0] === sizes[1]) B('sizes'); }
      if (key === 'c5#1') { const kids = p.steps[2].choices.map((c) => c.key); const [[a, bb], [c, d]] = F(p.ask); const s = cmpN(a / bb, c / d); same(['yes', 'yes', s === '>' ? kids[0] : kids[1]]); if (s === '=') B('equal'); const sizes = [...v.node.querySelectorAll('svg')].map((x) => +x.getAttribute('width')); if (sizes[0] !== sizes[1]) B('sizes'); }
      if (cid === 'c6') { const [[a, bb], [c, d]] = F(p.ask); same(['none', a * d, c * bb, cmpN(a * d, c * bb), cmpN(a / bb, c / d)]); if (a === c || bb === d) B('needs the butterfly'); if (!p.done.includes((a * d) + '/' + (bb * d)) || !p.done.includes((c * bb) + '/' + (bb * d))) B('why it works'); }
    } });
    const said = [spoken('2/3 = ?/6'), spoken('4 × 7 = 28'), spoken('3/8 ☐ 5/8'), spoken('1/2 = 2/?'), spoken('8/12 < 9/12')];
    return { n, bad: bad.slice(0, 5), nbad: bad.length, said };`);
  eq(plans.bad, [], `${plans.n} teaching problems: every step's answer and every "why it works" checked by separate arithmetic, and every wrong answer gets feedback`);
  eq(plans.said, ['two thirds equals how many sixths', '4 times 7 equals 28', 'three eighths box five eighths', 'one half equals 2 over what', '8 over 12 is less than 9 over 12'], 'the teacher voice reads fractions and symbols as words');

  // ---------- 3. Each flavor end to end ----------
  for (const cid of CIDS) {
    await go('#' + cid);
    eq(await b.js('return [...document.querySelectorAll(".step")].map((a) => a.getAttribute("href"));'), ['words', 'learn', 'show', 'work', 'practice', 'test'].map((s) => `#${cid}-${s}`), `${cid}: hub has Words, Teach Me, Show Me, Work With Me, My Turn, Test`);
    // Words: flip every card.
    await go(`#${cid}-words`);
    await b.js('for (const c of document.querySelectorAll(".wcard")) c.click();');
    await b.wait(100); expect((await saved())?.stars?.[cid]?.words, `${cid}: flipping every word card earns the Words star`);
    // Learn: every step can be finished, and Next stays locked until it is.
    await go(`#${cid}-learn`);
    const steps = await b.js(`return LEARN.${cid}.length;`);
    for (let s = 0; s < steps; s++) {
      expect(await b.js('return document.querySelector(".foot .btn:last-child").disabled;'), `${cid} learn ${s + 1}: Next waits for the child`);
      if (cid === 'c1' && s === steps - 1) await b.js('document.querySelector("button[aria-label=\'cut into 3\']").click(); const p=[...document.querySelectorAll(".stage .slice[role=button]")]; p[0].dispatchEvent(new MouseEvent("click",{bubbles:true})); [...document.querySelectorAll(".stage .slice[role=button]")][1].dispatchEvent(new MouseEvent("click",{bubbles:true})); [...document.querySelectorAll(".stage button")].find((x)=>x.textContent==="Check").click();');
      if (cid === 'c2' && s === steps - 1) await b.js('for (let k = 0; k < 3; k++) [...document.querySelectorAll(".stage .slice[role=button]")][k].dispatchEvent(new MouseEvent("click",{bubbles:true})); [...document.querySelectorAll(".stage button")].find((x)=>x.textContent==="Check").click();');
      let done = false;
      for (let t = 0; t < 160 && !done; t++) {
        done = await b.js(`const nb = document.querySelector('.foot .btn:last-child'); if (!nb.disabled) return true;
          const c = [...document.querySelectorAll('.stage [data-ck]:not([disabled])')]; if (c.length) c[(${t} * 7 + ${s} * 3) % c.length].dispatchEvent(new MouseEvent('click', { bubbles: true })); return false;`);
        if (!done) await b.wait(60);
      }
      expect(done, `${cid} learn ${s + 1}: the step can be finished`);
      if (cid === 'c2' && await b.js('return !!document.querySelector(".eq-rows");')) {
        eq(await b.js('return [...document.querySelectorAll(".eq-row")].map((r) => [...r.querySelectorAll(".frac")].map((f) => f.getAttribute("aria-label")).join(" to "));'),
          ['one half to two fourths', 'one half to three sixths', 'one half to four eighths'], 'c2 learn: each equivalent fraction is made from 1/2 on its own row, never chained');
        if (SHOTS) { await b.js('document.querySelector(".eq-rows").scrollIntoView();'); await shot('equivalent-rows'); }
      }
      await next(); await b.wait(60);
    }
    expect((await saved()).stars[cid].learn, `${cid}: finishing Teach Me earns the Learn star`);

    // Show Me: the teacher solves one problem of each kind, one step at a time, with the reason for every step.
    await go(`#${cid}-show`);
    const kinds = await b.js(`return PLANS.${cid}.filter((f, k, a) => a.indexOf(f) === k).length;`);
    for (let e = 0; e < kinds; e++) {
      expect(await b.js('return document.querySelectorAll(".tsteps li").length === 0 && !document.querySelector(".tans");'), `${cid} show ${e + 1}: nothing is shown until the child taps`);
      let said = true;
      for (let t = 0; t < 12; t++) {
        const r = await b.js(`const c = [...document.querySelectorAll('.tctl button')].find((x) => /Show step|Next step|Finish/.test(x.textContent)); if (!c) return null; c.click();
          const P = window.__plans[window.__plans.length - 1]; const li = [...document.querySelectorAll('.tsteps li')]; const st = P.steps[li.length - 1];
          return st && document.querySelector('.tsteps li.now') ? window.__speech[window.__speech.length - 1].startsWith(spoken(st.ask)) : true;`);
        if (r === null) break; said = said && r; await b.wait(20);
      }
      const st = await b.js('const P = window.__plans[window.__plans.length - 1]; return { steps: P.steps.length, lis: document.querySelectorAll(".tsteps li").length, ans: document.querySelectorAll(".tans").length, why: [...document.querySelectorAll(".twhy")].filter((x) => x.textContent.length > 12).length, done: !!document.querySelector(".tdone") };');
      eq(st, { steps: st.steps, lis: st.steps, ans: st.steps, why: st.steps, done: true }, `${cid} show ${e + 1}: every step is shown with its answer and why (${st.steps} steps)`);
      expect(said, `${cid} show ${e + 1}: the teacher reads each step as it appears`);
      if (cid === 'c2' && e === 0) await shot('show-me');
      await b.js('[...document.querySelectorAll(".foot button")].find((x) => /example/.test(x.textContent)).click();'); await b.wait(60);
    }
    // Work With Me: the child does every step; a wrong step gets feedback about that mistake, and Next waits.
    await go(`#${cid}-work`);
    const probs = await b.js(`return PLANS.${cid}.length;`);
    for (let pi = 0; pi < probs; pi++) {
      const n = await b.js('return window.__plans[window.__plans.length - 1].steps.length;');
      for (let k = 0; k < n; k++) {
        for (const right of [false, true]) {
          const r = await b.js(`const right = ${right}; const P = window.__plans[window.__plans.length - 1]; const li = document.querySelector('.tsteps li.now'); const st = P.steps[${k}]; const A = String(st.answer); let v;
            if (st.kind === 'num') { v = right ? A : String(+A + 1); li.querySelector('input').value = v; li.querySelector('.abox button').click(); }
            else if (st.kind === 'frac') { v = right ? A : A.split('/').reverse().join('/') === A ? (+A.split('/')[0] + 1) + '/' + A.split('/')[1] : A.split('/').reverse().join('/'); const ins = li.querySelectorAll('input'); v.split('/').forEach((x, i) => (ins[i].value = x)); li.querySelector('.abox button.btn').click(); }
            else if (st.kind === 'choice' || st.kind === 'sym') { const keys = st.kind === 'sym' ? ['<', '=', '>'] : st.choices.map((c) => c.key); const bt = [...li.querySelectorAll('.choices button')]; const i = right ? keys.indexOf(A) : keys.findIndex((x, j) => x !== A && !bt[j].disabled); v = keys[i]; bt[i].click(); }
            else if (st.kind === 'tick') { const t = right ? +A : (+A === 1 ? 2 : +A - 1); v = t; li.querySelector('[aria-label="tick ' + t + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }
            else { const want = right ? +A : +A + 1; v = want; const sl = () => [...li.querySelectorAll('.slice[role=button]')]; sl().filter((p) => p.getAttribute('fill') !== EMPTY).forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true }))); sl().slice(0, want).forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true }))); li.querySelector('.abox button.btn').click(); }
            const fb = li.querySelector('.tfb').textContent; const nextOn = [...document.querySelectorAll('.tctl button')].some((x) => /Next step|Finish/.test(x.textContent));
            return { fb, nextOn, why: li.querySelector('.twhy').textContent, expected: right ? '' : st.wrong(String(v)) };`);
          if (right) expect(/Yes/.test(r.fb) && r.why.length > 12 && r.nextOn, `${cid} work ${pi + 1} step ${k + 1}: a right answer explains why and moves on`);
          else expect(r.fb.replace(/[^a-z]/gi, '').includes(r.expected.replace(/[^a-z]/gi, '').slice(0, 24)) && !r.nextOn && !r.why, `${cid} work ${pi + 1} step ${k + 1}: a wrong answer gets feedback about that mistake and a retry`);
          await b.wait(20);
        }
        if (cid === 'c2' && pi === 0 && k === 2) await shot('work-with-me');
        await b.js('[...document.querySelectorAll(".tctl button")].find((x) => /Next step|Finish/.test(x.textContent)).click();'); await b.wait(20);
      }
      expect(await b.js('return !!document.querySelector(".tdone");'), `${cid} work ${pi + 1}: the problem ends with what it means`);
      await b.js('[...document.querySelectorAll(".foot button")].find((x) => /Next problem|Finish/.test(x.textContent)).click();'); await b.wait(60);
    }
    expect(await b.js('return /Great teamwork/.test(document.body.textContent) && !!document.querySelector(".result a[href$=\'-practice\']");'), `${cid} work: finishes and sends the child to My Turn`);

    // My Turn: a miss never shows the answer. The first names the mistake; then Help Me Understand: a worked example of
    // a similar problem, then a NEW problem solved alone before Next.
    await go(`#${cid}-practice`);
    const two = await b.js('const Q = window.__sets[window.__sets.length - 1][0]; return !!(Q.choices && Q.choices.length <= 2);');
    const noAnswer = () => b.js('return document.querySelectorAll(".stage .ch.right, .stage circle[fill=\'#22C3A0\']").length === 0;');
    const hidden = () => b.js('return getComputedStyle(document.querySelector(".foot .btn")).visibility === "hidden";');
    expect(await answer(0, false), `${cid} my turn: a wrong answer`); await b.wait(60);
    if (!two) {
      expect(await b.js('return !!document.querySelector(".hint") && !document.querySelector(".helpme");') && await noAnswer(), `${cid} my turn: the first miss names the mistake, with no answer`);
      expect(await answer(0, false), `${cid} my turn: a second wrong answer`); await b.wait(60);
    }
    expect(await b.js('return !!document.querySelector(".helpme .mis") && !!document.querySelector(".helpme .tutor[data-mode=show]");') && await noAnswer() && await hidden(), `${cid} my turn: Help Me Understand names the mistake and solves a similar problem, never this one`);
    eq(await watchExample(), 'go', `${cid} my turn: the worked example can be followed to the end`);
    expect(await b.js('return !!document.querySelector(".helpme .fix-stage");') && await hidden(), `${cid} my turn: then a NEW problem, and Next still waits`);
    await answer(0, false, true); await b.wait(60);
    expect(await b.js('return !!document.querySelector(".fixit .mis") && [...document.querySelectorAll(".fixit button")].some((x) => /Watch another example/.test(x.textContent));') && await hidden(), `${cid} my turn: missing the new problem explains the mistake and offers another example`);
    await b.js('[...document.querySelectorAll(".fixit button")].find((x) => /Try another new one/.test(x.textContent)).click();'); await b.wait(60);
    if (cid === 'c1') await shot('help-me-understand');
    await answer(0, true, true); await b.wait(60);
    expect(await b.js('return !!document.querySelector(".fixit.fixed");') && !(await hidden()), `${cid} my turn: solving the new problem alone unlocks Next`);
    if (cid === 'c1') await shot('practice-showme');
    for (let q = 0; q < 8; q++) { if (q) await answer(q, true); await b.wait(40); expect(await b.js('return getComputedStyle(document.querySelector(".foot .btn")).visibility === "visible";'), `${cid} practice ${q + 1}: Next appears once answered`); await next(); }
    eq((await text('.score')).trim(), '7 / 8', `${cid} practice: counts first-try answers`);
    // Test: no feedback while answering; 3 of 5 earns no prize; 4 of 5 earns the star and prize only after the miss is
    // fixed with a new problem; 5 of 5 keeps the star.
    for (const plan of [[1, 1, 1, 0, 0], [1, 1, 1, 1, 0], [1, 1, 1, 1, 1]]) {
      await go('#home'); await go(`#${cid}-test`);
      for (let q = 0; q < 5; q++) {
        await answer(q, !!plan[q]); await b.wait(30);
        eq(await b.js('return document.querySelectorAll(".hint,.showme,.msg.good,.msg.bad,.ch.right,.ch.wrong").length;'), 0, `${cid} test ${q + 1}: no hints or right/wrong while testing`);
        const pick = await b.js('return [...document.querySelectorAll(".stage .nline circle[r=\'13\']")].map((c) => c.getAttribute("fill"));');
        expect(pick.every((f) => f === '#5B6CFF'), `${cid} test ${q + 1}: a tapped mark is a neutral blue, not green or red`);
        await next();
      }
      const want = plan.reduce((x, y) => x + y);
      eq((await text('.score')).trim(), `${want} / 5`, `${cid} test: scored ${want} of 5`);
      await b.wait(1000);
      const modal = await b.js('return !!document.querySelector(".giftbox");');
      if (want === 4) {
        expect(!modal && !(await saved()).stars[cid]?.test && /Fix your miss/.test(await text('.result h2')), `${cid} test: 4 of 5 passes, but the star waits for the miss to be fixed`);
        await b.js('document.querySelector(".miss button").click();'); await b.wait(60);
        expect(await b.js('return !!document.querySelector(".miss .helpme .mis") && !!document.querySelector(".miss .tutor");'), `${cid} test: Help Me Understand names the mistake and works a similar problem`);
        eq(await watchExample(), 'go', `${cid} test: the example can be followed`);
        if (cid === 'c1') await shot('test-fixit');
        await answer(0, true, true); await b.wait(1000);
        expect(/The answer to this test question was/.test(await text('.miss')), `${cid} test: once fixed, the test question's answer is shown`);
        expect((await saved()).stars[cid].test && await b.js('return !!document.querySelector(".giftbox");'), `${cid} test: solving the new problem alone earns the star and opens the prize`);
        await b.js('document.querySelector(".giftbox").click();'); await b.wait(200);
        if (cid === 'c1') await shot('prize');
        await b.js('document.querySelector(".modal .btn").click();');
      } else if (want === 5) {
        expect(!modal && (await saved()).stars[cid].test && /Star flavor, again/.test(await text('.result h2')), `${cid} test: 5 of 5 keeps the star`);
      } else {
        expect(!modal && !(await saved()).stars[cid]?.test, `${cid} test: 3 of 5 shows the misses, no prize`);
        expect(await b.js('return document.querySelectorAll(".miss").length === 2;'), `${cid} test: lists the two misses with "Show me"`);
        await b.js('document.querySelector(".miss button").click();'); await b.wait(60); await watchExample(); await answer(0, true, true); await b.wait(300);
        expect(!(await saved()).stars[cid]?.test && !(await b.js('return !!document.querySelector(".giftbox");')), `${cid} test: fixing a miss on a failed test teaches, but earns no star`);
      }
    }
  }
  await go('#home'); expect(/6 of 7 prizes/.test(await text()), 'six scoops on the sundae');
  await go('#party'); expect(/waiting/.test(await text()) && !(await b.js('return !!document.querySelector(".cert");')), 'the party stays locked until the Big Test');

  // ---------- 4. Big Test, party, balloons ----------
  for (const right of [11, 12]) {
    await go('#home'); await go('#big');
    for (let q = 0; q < 15; q++) { await answer(q, q < right); await b.wait(20); await next(); }
    eq((await text('.score')).trim(), `${right} / 15`, `Big Test scored ${right} of 15`);
    await b.wait(1000);
    expect(!(await b.js('return !!document.querySelector(".giftbox");')) && !(await saved()).big, `Big Test: ${right} of 15 does not win the cherry yet`);
    if (right < 12) expect(await b.js('return [...document.querySelectorAll(".result a.pill")].length >= 1;'), 'Big Test: points to the flavors to practice');
    else {
      expect(/Fix your misses/.test(await text('.result h2')), 'Big Test: 12 of 15 passes, and the cherry waits for the 3 misses to be fixed');
      for (let k = 0; k < 3; k++) {
        await b.js(`document.querySelectorAll(".miss")[${k}].querySelector("button").click();`); await b.wait(60);
        await watchExample(); await answer(0, true, true); await b.wait(k < 2 ? 200 : 1000);
        eq(await b.js('return !!document.querySelector(".giftbox");'), k === 2, `Big Test: ${k + 1} of 3 misses fixed ${k === 2 ? 'wins' : 'does not win yet'} the cherry`);
      }
    }
  }
  await b.js('document.querySelector(".giftbox").click();'); await b.wait(200);
  expect(await b.js('return !!document.querySelector(".modal a[href=\'#party\']");'), 'the seventh prize opens the Sundae Party');
  await b.js('document.querySelector(".modal a[href=\'#party\']").click();'); await b.wait(400);
  expect(await b.js('return !!document.querySelector(".cert input") && !!document.querySelector(".sundae.party");'), 'the party has the dancing sundae and the certificate');
  await shot('party');
  await b.js('const i=document.querySelector(".cert input"); i.value="Test Kid"; i.dispatchEvent(new Event("input"));');
  expect(!JSON.stringify(await saved()).includes('Test Kid'), 'the name on the certificate is never saved');
  await go('#balloons'); await b.wait(2600);
  expect(await b.js('return document.querySelectorAll(".balloon").length > 0;'), 'balloons float up');
  const popped = await b.js(`let p = 0; for (let t = 0; t < 200 && p < 5; t++) { for (const bl of document.querySelectorAll('.balloon:not(.pop)')) { const a = +bl.querySelector('.n').textContent, d = +bl.querySelector('.d').textContent; if (a * 2 === d) { bl.click(); p++; break; } } await new Promise((r) => setTimeout(r, 200)); } return document.querySelector('.card h2').textContent;`);
  expect(/Round 2/.test(popped), 'five right pops in Balloon Pop move on to round 2');
  await shot('balloons');
  await go('#home'); await b.wait(1500);
  eq(await b.js('return document.querySelectorAll(".balloon").length;'), 0, 'Balloon Pop stops when you leave');

  // ---------- 5. Storage ----------
  const keys = await b.js('return Object.keys(localStorage);');
  eq(keys.filter((k) => k.startsWith('studyscoop-fraction')), [STORE], 'saves only under its own key');
  await b.js('[...document.querySelectorAll(".tools button")].find((x)=>/Start over/.test(x.textContent)).click();');
  expect((await saved()).big === true, 'one tap on Start over changes nothing');
  await b.js('[...document.querySelectorAll(".tools button")].find((x)=>/sure|again|Yes/i.test(x.textContent)).click();');
  eq((await saved()).stars, {}, 'the second tap starts over');
  await b.js('sessionStorage.setItem("block-storage", "1");'); await open('#c2-practice');
  expect(await b.js('return !!document.querySelector(".stage");'), 'works with storage blocked');
  await b.js('sessionStorage.removeItem("block-storage");');

  // ---------- 6. Layouts and touch targets ----------
  for (const [w, h] of [[1366, 650], [768, 1024], [360, 740]]) {
    await b.viewport(w, h, w < 1024);
    for (const r of ['#home', '#c1', '#c2-show', '#c3-work', '#c6-work', '#c3-practice', '#c6-learn', '#c4-test', '#big', '#party']) {
      await open(r); await b.wait(150);
      const over = await b.js('return document.documentElement.scrollWidth - document.documentElement.clientWidth;');
      expect(over <= 1, `${w}px ${r}: no sideways scrolling (${over})`);
      const small = await b.js('await document.fonts.ready; return [...document.querySelectorAll("button,a.btn,a.pill,a.ss-home,.ch,.choice-pic")].filter((e)=>{const r=e.getBoundingClientRect(); return r.width>0 && r.height<43.5;}).map((e)=>e.textContent.trim().slice(0,16)+" "+e.getBoundingClientRect().height.toFixed(1));');
      eq(small, [], `${w}px ${r}: touch targets at least 44px`);
    }
  }
  eq(await b.js('return [...document.querySelectorAll("button")].filter((x)=>!(x.textContent.trim()||x.getAttribute("aria-label"))).length;'), 0, 'every button has a name');
  eq(b.requests.filter((u) => !u.startsWith(server.origin) && !u.startsWith('about:') && !u.startsWith('data:')), [], 'loads nothing from other sites');
  eq(server.missing.filter((u) => !u.endsWith('favicon.ico')), [], 'no missing files');
  eq(b.errors, [], 'no script errors');
  console.log(`fraction-flavors.browser.js: ${checks} checks passed`);
} finally { b.close(); server.close(); }
