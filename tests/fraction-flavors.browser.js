// D54: Fraction Flavors in a real browser. Every question generator is checked against an independent answer key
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
  await b.js('if (!window.__wrapped) { window.__wrapped = true; window.__sets = []; const m = window.makeSet; window.makeSet = (c, n) => { const s = m(c, n); window.__sets.push(s); return s; }; const g = window.bigSet; window.bigSet = () => { const s = g(); window.__sets.push(s); return s; }; }');
}
const go = async (h) => { await b.js(`location.hash=${JSON.stringify(h)};`); await b.wait(120); };
const saved = () => b.js(`return JSON.parse(localStorage.getItem('${STORE}') || 'null');`);
const text = (sel = '#app') => b.js(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
const clickSel = (sel) => b.js(`const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('missing ${sel.replace(/'/g, '')}'); e.click();`);
const next = () => clickSel('.foot .btn:last-child');
/** Answer question q of the last set: right, or a wrong answer not tried yet. Returns false if no wrong answer is left. */
const answer = (q, right) => b.js(`
  const Q = window.__sets[window.__sets.length - 1][${q}]; const right = ${right};
  if (Q.tick) { const k = right ? Q.tick.k : [...Array(Q.tick.d - 1).keys()].map((i) => i + 1).find((k) => k !== Q.tick.k && !document.querySelector('.stage [data-tried="'+k+'"]'));
    const hit = document.querySelector('.stage [aria-label="tick ' + k + '"]'); if (!hit) return false; hit.setAttribute('data-tried', k); hit.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; }
  if (Q.build) { const want = right ? Q.build.k : (Q.build.k === Q.build.n ? 1 : Q.build.k + 1); const pieces = [...document.querySelectorAll('.stage .slice[role=button]')];
    pieces.filter((p) => p.getAttribute('fill') !== '#FFF3DD').forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    [...document.querySelectorAll('.stage .slice[role=button]')].slice(0, want).forEach((p) => p.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    document.querySelector('.stage button.btn.blue').click(); return true; }
  const btns = [...document.querySelectorAll('.stage .choices > button')]; const i = Q.choices.findIndex((c, k) => !!c.right === right && !btns[k].disabled);
  if (i < 0) return false; btns[i].click(); return true;`);

try {
  await b.viewport(1366, 650, false);
  await open();
  // ---------- 1. The menu ----------
  eq(await b.js('return [...document.querySelectorAll(".flavor")].filter((a) => /^#c\\d$/.test(a.getAttribute("href"))).length;'), 6, 'six flavors on the menu');
  expect(await b.js('return !!document.querySelector("a[href=\'#big\']");'), 'the Big Test is on the menu');
  expect(await b.js('return !!document.querySelector("a.ss-home[href=\'../index.html#week\']") && !!document.querySelector("a[href=\'chapter-8-review.html\']");'), 'links to Study Scoop Home and Chapter 8 Review');
  expect(/0 of 7 prizes/.test(await text()), 'the sundae starts empty');
  await shot('menu');

  // ---------- 1a. Back, Forward and Flavors Home stay inside Fraction Flavors ----------
  const navState = () => b.js('return [location.hash, ...[...document.querySelectorAll(".navrow button")].map((x) => x.disabled ? "off" : "on")].join(" ");');
  const navClick = async (label) => { await b.js(`[...document.querySelectorAll(".navrow button")].find((x) => x.textContent.includes(${JSON.stringify(label)})).click();`); await b.wait(120); };
  await go('#c3-practice'); await go('#c3-learn');
  await navClick('Back'); eq(await navState(), '#c3-practice on on', 'Back returns to the last screen and Forward lights up');
  await navClick('Forward'); eq(await navState(), '#c3-learn on off', 'Forward goes forward again');
  await clickSel('.tabs a[aria-label^="Next flavor"]'); await b.wait(120); eq(await navState(), '#c4 on off', 'the tabs move to the next flavor');
  await clickSel('a.home-pill'); await b.wait(120); eq(await navState(), '#home on off', 'Flavors Home opens the flavor menu, not Study Scoop');
  eq(await b.js('return [...document.querySelectorAll(".tabs a")].length;'), 0, 'no step tabs on the menu');
  await open('#c5-test'); await navClick('Back'); eq(await navState(), '#c5 on on', 'with no history, Back goes up one level inside the guide');
  eq(await b.js('return [...document.querySelectorAll(".tabs a")].map((a) => a.getAttribute("href")).join(" ");'), '#c4 #c5 #c5-words #c5-learn #c5-practice #c5-test #c6', 'step tabs: previous flavor, the flavor, its four steps, next flavor');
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
      if (q.build) { const [a, d] = nd(q.ask[1]); if (q.build.k !== c.need || q.build.n !== c.parts || !same(a / d, c.need / c.parts) || c.need < 1 || c.need > c.parts) B('build'); continue; }
      if (q.tick) { const [a, d] = nd(q.ask[1]); if (q.tick.k !== a || q.tick.d !== d || d < 3 || a < 1 || a >= d) B('tick'); continue; }
      const right = q.choices.filter((x) => x.right); if (right.length !== 1) { B('right answers ' + right.length); continue; }
      if (new Set(q.choices.map((x) => x.key)).size !== q.choices.length || q.choices.length < 2) B('choices');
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
    window.__sets = [];
    return { n, bad: bad.slice(0, 5), nbad: bad.length, kinds: kinds.size, sets: sets.slice(0, 3), big: big.slice(0, 3) };`);
  eq(oracle.bad, [], `${oracle.n} generated questions all match the independent answer key`);
  expect(oracle.kinds >= 24, `every question type was generated (${oracle.kinds})`);
  eq(oracle.sets, [], 'practice and test sets are full length with no kind twice in a row');
  eq(oracle.big, [], 'the Big Test always has 15 questions mixed like Monday (2, 3, 2, 3, 2, 3)');

  // ---------- 3. Each flavor end to end ----------
  for (const cid of CIDS) {
    await go('#' + cid);
    eq(await b.js('return [...document.querySelectorAll(".step")].map((a) => a.getAttribute("href"));'), ['words', 'learn', 'practice', 'test'].map((s) => `#${cid}-${s}`), `${cid}: hub has Words, Learn, Practice, Test`);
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
      await next(); await b.wait(60);
    }
    expect((await saved()).stars[cid].learn, `${cid}: finishing Learn earns the Learn star`);
    // Practice: wrong once gives a hint; wrong again shows "Show me" with the answer; the rest right.
    await go(`#${cid}-practice`);
    expect(await answer(0, false), `${cid} practice: a wrong answer`);
    expect(await b.js('return !!document.querySelector(".hint") && !document.querySelector(".showme");'), `${cid} practice: first miss gives a hint, not the answer`);
    if (await answer(0, false)) { await b.wait(60); expect(await b.js('return !!document.querySelector(".showme li");'), `${cid} practice: second miss shows the answer step by step`); }
    else await answer(0, true);
    if (cid === 'c1') await shot('practice-showme');
    for (let q = 0; q < 8; q++) { if (q) await answer(q, true); await b.wait(40); expect(await b.js('return getComputedStyle(document.querySelector(".foot .btn")).visibility === "visible";'), `${cid} practice ${q + 1}: Next appears once answered`); await next(); }
    eq((await text('.score')).trim(), '7 / 8', `${cid} practice: counts first-try answers`);
    // Test: no feedback while answering; 3 of 5 earns no prize; 5 of 5 earns the star and the prize.
    for (const plan of [[1, 1, 1, 0, 0], [1, 1, 1, 1, 1]]) {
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
      if (want === 5) {
        expect(modal && (await saved()).stars[cid].test, `${cid} test: passing earns the star and opens the prize`);
        await b.js('document.querySelector(".giftbox").click();'); await b.wait(200);
        if (cid === 'c1') await shot('prize');
        await b.js('document.querySelector(".modal .btn").click();');
      } else expect(!modal && !(await saved()).stars[cid]?.test, `${cid} test: 3 of 5 shows the misses, no prize`);
      if (want === 3) expect(await b.js('return document.querySelectorAll(".miss").length === 2;'), `${cid} test: lists the two misses with "Show me"`);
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
    eq(await b.js('return !!document.querySelector(".giftbox");'), right >= 12, `Big Test: ${right} of 15 ${right >= 12 ? 'wins' : 'does not win'} the cherry`);
    if (right < 12) expect(await b.js('return [...document.querySelectorAll(".result a.pill")].length >= 1;'), 'Big Test: points to the flavors to practice');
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
    for (const r of ['#home', '#c1', '#c3-practice', '#c6-learn', '#c4-test', '#big', '#party']) {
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
