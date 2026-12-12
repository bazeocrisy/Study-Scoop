// D53: Fraction Championship in a real browser. Part 1 walks Inning 7 (the Butterfly Method) by hand, checking each
// teaching move. Part 2 plays every inning end to end (Teach, Practice with the ? tutor, Mastery Test, Fix it), then the
// 50-question Championship, the unscored preview, every printable (page counts from a real PDF) and layouts.
// Entry from Chapter 8 Review; Teach (teacher example 4/6 vs 3/7, products typed by the child); Practice with the ? tutor,
// assisted vs independent and a fresh question after help; a no-help Mastery Test with a blank guard; an unchangeable first
// score; fix-it (learn, retry, fresh on your own) to 100%; resume after reload; blocked storage; voice (start gesture,
// neutral test narration, cancel on navigation); grown-up report, demo isolation and two-step reset; print; layouts 360-1920.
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
const shot = async (name) => { if (SHOTS) { await b.wait(600); await b.shot(path.join(SHOTS, `fc-${name}.png`)); } };
const page = server.origin + BASE + 'games/fraction-championship.html';

// A recording stand-in for the browser voice, so narration can be checked without sound.
await b.initScript(`(() => {
  const log = []; window.__speech = log; let speaking = false; const handlers = [];
  const synth = { speaking: false, paused: false, pending: false,
    // One local US voice by default; sessionStorage 'voice-cfg' (a JSON list of { local, lang }) sets zero, one or several voices.
    // 'voice-late': no voices until window.__fireVoices() (some browsers load them after the page). 'voice-stuck': the
    // browser ignores the chosen voice and keeps its own default.
    getVoices: () => { if (sessionStorage.getItem('voice-late') && !window.__voicesReady) return [];
      const cfg = JSON.parse(sessionStorage.getItem('voice-cfg') || 'null');
      return cfg ? cfg.map((c, i) => ({ name: 'Voice ' + (i + 1), lang: c.lang || 'en-US', voiceURI: 'v' + i, localService: c.local }))
        : [{ name: 'Test US', lang: 'en-US', voiceURI: 'test-us', localService: true }]; },
    speak(u) { log.push({ t: 'speak', text: u.text, voice: u.voice ? u.voice.voiceURI : null }); setTimeout(() => u.onend && u.onend(), 5); },
    cancel() { log.push({ t: 'cancel' }); }, pause() { log.push({ t: 'pause' }); }, resume() { log.push({ t: 'resume' }); },
    addEventListener(type, f) { if (type === 'voiceschanged') handlers.push(f); } };
  window.__fireVoices = () => { window.__voicesReady = true; handlers.forEach((f) => f()); };
  // The real utterance only accepts the browser's own voice objects, so the stand-in voices need a stand-in utterance.
  const stuck = !!sessionStorage.getItem('voice-stuck');
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this._v = null; }
    get voice() { return this._v; } set voice(v) { if (!stuck) this._v = v; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  if (sessionStorage.getItem('block-storage')) {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); }, configurable: true });
  }
})();`);

// Approved artwork: the real picture is shown at its own size, never stretched (object-fit: cover keeps the proportions), with its alt text and no placeholder label.
const artCheck = (id) => `const f=document.querySelector('figure.art[data-asset=${id}]'); if(!f) return 'no frame'; const i=f.querySelector('img'); if(!i) return 'no image'; if(!i.complete) await new Promise((r)=>{i.onload=r;i.onerror=r;}); return [i.getAttribute('src'), i.naturalWidth+'x'+i.naturalHeight, getComputedStyle(i).objectFit, !!i.getAttribute('alt'), !!f.querySelector('.ph-tag'), getComputedStyle(f).aspectRatio!==''].join(' ');`;

async function open(url, sel = 'h1') {
  await b.send('Page.navigate', { url: 'about:blank' }); await b.wait(40);
  await b.send('Page.navigate', { url });
  await b.waitFor(`document.readyState==="complete" && !!document.querySelector(${JSON.stringify(sel)})`, 10000);
}
const go = async (h, sel = 'main h1') => { await b.js(`location.hash=${JSON.stringify(h)};`); await b.waitFor(`location.hash===${JSON.stringify(h.replace(/^#?/, '#'))} || true`); await b.waitFor(`!!document.querySelector(${JSON.stringify(sel)})`); await b.wait(30); };
const click = (sel) => b.js(`const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('missing ${sel.replace(/'/g, '')}'); e.click();`);
const text = (sel = 'main') => b.js(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
const spoken = () => b.js('return window.__speech.filter(x=>x.t==="speak").map(x=>x.text);');
const clearSpeech = () => b.js('window.__speech.length=0;');
async function typeNumber(v, scope = 'main') {
  await b.js(`const i=document.querySelector(${JSON.stringify(scope + ' .numrow input:not([disabled])')}); i.value=${JSON.stringify(String(v))}; i.dispatchEvent(new Event('input')); i.nextElementSibling.click();`);
}
/** The fractions shown in the question, read from the page. */
const qFracs = (scope = 'main .question') => b.js(`return [...document.querySelectorAll(${JSON.stringify(scope + ' .fr')})].map(f=>[+f.children[0].textContent,+f.children[1].textContent]);`);
/** Answer the question on screen correctly, working it out from the numbers shown (never from the page's own data). */
async function answerRight(scope = 'main') {
  const q = await text(scope + ' .question');
  const fr = await qFracs(scope + ' .question');
  const [[a, b1], [c, d]] = [fr[0], fr[1]];
  const L = a * d, R = c * b1;
  if (/Which symbol/.test(q)) return click(`${scope} .choice[data-v="${L > R ? '>' : L < R ? '<' : '='}"]`);
  if (/Which fraction is greater/.test(q)) return click(`${scope} .choice[data-v="${L > R ? 'L' : 'R'}"]`);
  if (/goes above/.test(q)) { const left = fr[2][0] === a && fr[2][1] === b1; return typeNumber(left ? L : R, scope); }
  if (/missing fewer pieces/.test(q)) return click(`${scope} .choice[data-v="no"]`);
  if (/Where do you write/.test(q)) { const m = /(\d+) × (\d+) = (\d+)/.exec(q); return click(`${scope} .choice[data-v="${+m[1] === a && +m[2] === d ? 'left' : 'right'}"]`); }
  throw new Error('unknown question: ' + q);
}
/** Work through Coach's steps: numbers from the coach's own "What is a × b?" question; choices tried in order. */
async function solveSteps(scope) {
  for (let guard = 0; guard < 40; guard++) {
    const st = await b.js(`const h=document.querySelector(${JSON.stringify(scope)}); if(!h) return {gone:true};
      const said=h.querySelector('.say')?.textContent||''; const num=h.querySelector('.numrow input:not([disabled])'); const ch=[...h.querySelectorAll('.choice:not([disabled])')].map(x=>x.dataset.v);
      const next=[...h.querySelectorAll('.actions-row .btn.gold')].map(x=>x.textContent); return {said,num:!!num,ch,next,ok:!!h.querySelector('.fb.ok')};`);
    if (st.gone) return;
    if (st.next.length && (st.ok || (!st.num && !st.ch.length))) { const last = /Back to my question|Try my question again|Get a fresh one|Next example|Go to practice/.test(st.next[0]); await b.js(`document.querySelector(${JSON.stringify(scope)}).querySelector('.actions-row .btn.gold').click();`); await b.wait(20); if (last) return; continue; }
    if (st.num) {
      const m = /What is (\d+) × (\d+)\?/.exec(st.said.replace(/\n/g, ' '));
      if (!m) throw new Error('number step without a multiplication: ' + st.said);
      await typeNumber(+m[1] * +m[2], scope); continue;
    }
    for (const v of st.ch) {
      await b.js(`document.querySelector(${JSON.stringify(scope)}).querySelector('.choice[data-v="${v}"]').click();`);
      if (await b.js(`return !!document.querySelector(${JSON.stringify(scope)}).querySelector('.fb.ok');`)) break;
    }
  }
  throw new Error('steps did not finish');
}


/* ---------- Part 2 helpers: an in-page reader of the exact question or step on screen ---------- */
// The oracle below uses the app's own question objects only to know WHICH question is on screen; the math in those
// answers is verified independently in tests/unit/fraction-championship-innings.test.js.
const HELPER = `(async () => {
  if (window.__fc) return;
  const Q = await import(new URL('fraction-championship/sections.js', location.href).href);
  const KEY = 'studyscoop-fraction-championship-v1';
  const store = () => JSON.parse(localStorage.getItem(KEY) || '{"sections":{}}');
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const norm = (s) => String(s).replace(/\\[\\[(\\d+|\\?)\\/(\\d+|\\?)\\]\\]/g, '$1$2').replace(/[\\s"“”]/g, '');
  const secOf = () => { const m = /^#\\/(s[1-9]|final)/.exec(location.hash); return m[1] === 'final' ? Q.FINALSEC : Q.SECTIONS[+m[1].slice(1) - 1]; };
  function fixTarget(x, st, id) {
    const r = st.test.review[id], orig = x.test.find((y) => y.id === id);
    if (r.phase === 'retry') return orig;
    if (r.phase === 'fresh') {
      const others = x.final ? Q.SECTIONS.flatMap((s) => [...s.practice, ...s.test]) : [...x.practice];
      const avoid = [...others, ...x.test, ...(st.practice.run || []), ...r.fresh.map((y) => y.q)];
      try { return Q.freshLike({ ...orig, id }, hash(id) + r.fresh.length * 104729 + 3, avoid); } catch { return Q.freshLike({ ...orig, id }, hash(id) + r.fresh.length * 104729 + 3, []); }
    }
    return r.fresh.length && !r.fresh[r.fresh.length - 1].correct ? r.fresh[r.fresh.length - 1].q : orig;
  }
  function currentQ() {
    const x = secOf(), h = location.hash, st = store().sections[x.id];
    if (/\\/practice/.test(h)) return st.practice.run[st.practice.idx];
    if (/\\/(test|preview)/.test(h)) { const n = +/Question (\\d+) of/.exec(document.querySelector('main .board-top').textContent)[1]; return x.test[n - 1]; }
    if (/\\/fix\\//.test(h)) return fixTarget(x, st, h.split('/').pop());
    throw new Error('no question here: ' + h);
  }
  const info = (ask) => ({ type: ask.type, answer: String(ask.answer), options: (ask.options || []).map((o) => String(o.v)), parts: ask.parts, d: ask.d });
  window.__fc = {
    Q,
    question(scope) {
      const q = currentQ(), P = Q.prompt(q), shown = document.querySelector(scope + ' .question');
      if (shown && norm(shown.textContent) !== norm(P.text)) throw new Error('question mismatch: ' + shown.textContent + ' vs ' + P.text);
      return { id: q.id, kind: q.kind, ...info({ ...P.input, answer: Q.answerOf(q) }) };
    },
    step(scope) {
      const host = document.querySelector(scope);
      const k = [...host.querySelectorAll('.steps-dots i')].findIndex((i) => i.classList.contains('now'));
      let steps;
      if (scope.startsWith('.sheet')) steps = Q.tutorFor(currentQ());
      else if (/\\/teach/.test(location.hash)) { const x = secOf(); const cur = [...document.querySelectorAll('.ex-tab')].findIndex((b) => b.getAttribute('aria-selected') === 'true'); steps = x.teach[cur].steps; }
      else steps = Q.tutorFor(currentQ());
      const s = steps[k];
      const said = norm(host.querySelector('.say').textContent.replace(/^Coach Scoop/, ''));
      if (!said.endsWith(norm(s.coach))) throw new Error('step mismatch: ' + said.slice(-80) + ' vs ' + norm(s.coach).slice(-80));
      return s.ask ? info(s.ask) : { type: 'none' };
    },
  };
})()`;
const helper = () => b.js(HELPER);
/** Give an answer through the real controls: right, or a believable wrong one. */
async function give(scope, a, right = true) {
  let v = a.answer;
  if (!right) {
    if (a.type === 'choice') v = a.options.find((o) => o !== a.answer);
    else if (a.type === 'fraction') { const [n, d] = v.split('/'); v = `${d}/${n}`; if (v === a.answer) v = '1/12'; }
    else if (a.type === 'number') v = String(+v + 1);
    else if (a.type === 'shade') v = String(+v === 1 ? 2 : +v - 1);
    else if (a.type === 'tick') v = String(+v + 1 <= a.d ? +v + 1 : +v - 1);
  }
  const S = JSON.stringify(scope), V = JSON.stringify(v);
  if (a.type === 'choice') return b.js(`document.querySelector(${S}).querySelector('.choice[data-v=' + JSON.stringify(${V}) + ']:not([disabled])').click();`);
  if (a.type === 'number') return b.js(`const i=document.querySelector(${S}).querySelector('.numrow input:not([disabled])'); i.value=${V}; i.dispatchEvent(new Event('input')); i.parentElement.querySelector('.btn').click();`);
  if (a.type === 'fraction') return b.js(`const r=document.querySelector(${S}).querySelector('.fracrow'); const [t,u]=r.querySelectorAll('input'); const [n,d]=${V}.split('/'); t.value=n; u.value=d; t.dispatchEvent(new Event('input')); u.dispatchEvent(new Event('input')); r.querySelector('.btn').click();`);
  if (a.type === 'shade') return b.js(`const w=document.querySelector(${S}).querySelector('.shade-wrap'); const p=[...w.querySelectorAll('.part')]; p.forEach((x,i)=>{ if((x.getAttribute('aria-pressed')==='true') !== (i < +${V})) x.click(); }); w.querySelector('.btn').click();`);
  if (a.type === 'tick') return b.js(`document.querySelector(${S}).querySelectorAll('.tick')[+${V}].click();`);
  throw new Error('cannot answer ' + a.type);
}
const goldNext = (scope) => b.js(`const g=document.querySelector(${JSON.stringify(scope)})?.querySelector('.actions-row .btn.gold'); if(g){g.click(); return true;} return false;`);
/** Work through every step in `scope` with the right answers (optionally one wrong answer first, checked for a reason). */
async function runAll(scope, { until, wrongOnce = false, max = 80 } = {}) {
  let wrongDone = !wrongOnce;
  for (let i = 0; i < max; i++) {
    if (until && await b.js(`return ${until};`)) return;
    if (!(await b.js(`return !!document.querySelector(${JSON.stringify(scope)});`))) return;
    if (await b.js(`return !!document.querySelector(${JSON.stringify(scope)}).querySelector('.fb.ok') || !document.querySelector(${JSON.stringify(scope)}).querySelector('.choice:not([disabled]), .numrow input:not([disabled]), .part:not([disabled]), .tick:not([disabled])');`)) {
      if (!(await goldNext(scope))) return; await b.wait(15); continue;
    }
    await helper();
    const a = await b.js(`return window.__fc.step(${JSON.stringify(scope)});`);
    if (a.type === 'none') { await goldNext(scope); await b.wait(15); continue; }
    if (!wrongDone) {
      await give(scope, a, false);
      const why = await b.js(`return document.querySelector(${JSON.stringify(scope)}).querySelector('.fb.notyet')?.textContent || '';`);
      expect(why.length > 15, `a wrong step answer gets a reason (${a.type}): ${why.slice(0, 60)}`);
      wrongDone = true;
    }
    await give(scope, a, true);
    if (!(await b.js(`return !!document.querySelector(${JSON.stringify(scope)}).querySelector('.fb.ok');`))) throw new Error('right answer not accepted at ' + await b.js('return location.hash;'));
  }
  if (until) throw new Error('did not reach ' + until);
}
const answerQ = async (scope, right = true) => { await helper(); const a = await b.js(`return window.__fc.question(${JSON.stringify(scope)});`); await give(scope, a, right); return a; };
const pdfPages = async () => { const r = await b.send('Page.printToPDF', { paperWidth: 8.5, paperHeight: 11, preferCSSPageSize: true, printBackground: true }); const pdf = (() => { if (!r.result) throw new Error('printToPDF failed: ' + JSON.stringify(r.error)); return Buffer.from(r.result.data, 'base64'); })().toString('latin1'); return (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length; };

/** Plays one inning from Teach to mastery, with a wrong step, a ? lesson, a fresh problem, one test miss and its fix. */
async function playInning(x) {
  const sl = x.id.toLowerCase(), n = x.test.length;
  await go(`#/${sl}/teach`, '.board');
  eq(await b.js('return document.querySelectorAll(".ex-tab").length;'), 4, `${x.id}: warm-up and three examples`);
  await runAll('main .board', { until: `location.hash==="#/${sl}/practice"`, wrongOnce: true, max: 160 });
  await b.waitFor('!!document.querySelector("main .question")');
  // Practice 1: wrong first, then the ? lesson, then right → "with help" and a fresh one on your own.
  await answerQ('main', false);
  const why = await text('main .fb.notyet');
  expect(/Not yet/.test(why) && why.length > 40, `${x.id}: a wrong practice answer gets a specific reason`);
  await click('main button.help'); await b.waitFor('!!document.querySelector(".sheet[role=dialog]")');
  expect(/\?/.test(await text('.sheet .say')), `${x.id}: the ? lesson starts with a question`);
  await runAll('.sheet .board', { until: '!document.querySelector(".sheet")', wrongOnce: true });
  await answerQ('main');
  expect(/With help/.test(await text('main .fb.ok')), `${x.id}: right after help counts as with help`);
  expect(/fresh one/.test(await text('main .fb.ok')), `${x.id}: a fresh problem follows`);
  await goldNext('main');
  await b.waitFor('/Fresh one/.test(document.querySelector(".board-top").textContent)');
  expect(!(await b.js('return !!document.querySelector("main button.help");')), `${x.id}: help is hidden on the fresh one until it is answered`);
  await answerQ('main');
  expect(/On your own/.test(await text('main .fb.ok')), `${x.id}: the fresh one counts as on your own`);
  for (let i = 0; i < 40; i++) {
    await goldNext('main'); await b.wait(15);
    if (/Practice complete/.test(await text('.board-top'))) break;
    await answerQ('main');
    expect(!!(await b.js('return !!document.querySelector("main .fb.ok");')), `${x.id}: practice answer accepted`);
  }
  expect(/Practice complete/.test(await text('.board-top')), `${x.id}: practice complete`);
  // Mastery test: one miss (question 2), the rest right; nothing shows right or wrong until it is turned in.
  await click(`a[href="#/${sl}/test"]`); await b.waitFor('/Mastery test/.test(document.querySelector(".board-top")?.textContent||"")');
  eq(await b.js('return document.querySelectorAll("main button.help").length;'), 0, `${x.id}: no help on the test`);
  for (let k = 1; k <= n; k++) {
    await answerQ('main', k !== 2);
    if (k === 1) expect(!(await b.js('return !!document.querySelector("main .fb");')), `${x.id}: no right or wrong during the test`);
    if (k < n) { await click('main .actions-row .btn:last-child'); await b.waitFor(`/Question ${k + 1} of ${n}/.test(document.querySelector(".board-top").textContent)`); }
  }
  await click('main .actions-row .btn.gold');
  await b.waitFor(`location.hash==="#/${sl}/results"`);
  expect(new RegExp(`${n - 1}\\s*/ ${n}`).test(await text('.result-band')), `${x.id}: first try ${n - 1} of ${n}`);
  const id = await b.js('return document.querySelector(".fixlist a").getAttribute("href").split("/").pop();');
  await click('.fixlist a'); await b.waitFor('/Step 1 of 3/.test(document.body.textContent)');
  expect(/You answered/.test(await text('main .say')), `${x.id}: reteach starts from the child's own answer`);
  await runAll('main .board', { until: '/Step 2 of 3/.test(document.body.textContent)' });
  await answerQ('main'); await goldNext('main');
  await b.waitFor('/Step 3 of 3/.test(document.body.textContent)');
  const freshQ = await answerQ('main');
  expect(freshQ.id !== id, `${x.id}: the fresh question is a new one`);
  await goldNext('main');
  await b.waitFor(`location.hash==="#/${sl}/results"`);
  expect(new RegExp(`${n}\\s*/ ${n}`).test(await text('.result-band')) && /mastered/i.test(await text('main')), `${x.id}: mastered at 100%, first try kept at ${n - 1}`);
}

try {
  await b.viewport(1366, 900, false);

  // ---- Entry: one link inside Chapter 8 Review ----
  await open(server.origin + BASE + 'games/chapter-8-review.html');
  eq(await b.js('return [...document.querySelectorAll("a.fc-entry")].map(a=>a.getAttribute("href"));'), ['fraction-flavors.html', 'fraction-championship.html'], 'Chapter 8 Review has the Fraction Flavors (D54) and one Fraction Championship entry');
  eq(await b.js('return document.querySelectorAll(".menu > .tile").length;'), 4, 'the four existing review activities are unchanged');
  await click('a.fc-entry[href="fraction-championship.html"]');
  await b.waitFor('location.pathname.endsWith("fraction-championship.html") && !!document.querySelector("main h1")', 10000);
  expect(/Fraction\s*Championship/i.test(await text('main h1')), 'entry opens the Fraction Championship');
  await b.js('localStorage.removeItem("studyscoop-fraction-championship-v1");'); await open(page);

  // ---- Home, approved artwork, no answers anywhere ----
  eq(await b.js('return [...document.querySelectorAll("figure.art")].map(f=>f.dataset.asset);'), ['championship-hero'], 'home shows the hero picture');
  eq(await b.js(artCheck('championship-hero')), 'fraction-championship/art/championship-hero.webp 1600x900 cover true false true', 'hero art: approved picture, full size, not stretched, described, no placeholder label');
  await go('#/s7/teach', '.coach-col');
  eq(await b.js(artCheck('coach-teaching')), 'fraction-championship/art/coach-teaching.webp 1024x1024 cover true false true', 'coach-teaching art: approved picture in its square frame, not stretched');
  await go('#/', '.scoreboard');
  expect(/0 of 9 innings mastered/i.test(await text('.scoreboard')), 'empty scoreboard state');
  await shot('home');

  // ---- Voice: nothing until the start tap; then Coach speaks; navigation cancels ----
  eq(await spoken(), [], 'no speech before the start gesture');
  await click('.vbtn.start');
  await b.waitFor(`window.__speech.some(x=>x.t==="speak" && /Coach Scoop/.test(x.text))`).catch(async (e) => { console.log(await b.js("return JSON.stringify([window.__speech, localStorage.getItem(\"studyscoop-fraction-championship-voice-v1\")])")); throw e; });
  expect(true, 'after the start tap Coach greets');
  expect(await b.js('return document.querySelectorAll(".voice .vbtn").length>=3 && !!document.querySelector(".voice select");'), 'pause, replay, mute and speed controls appear');
  await clearSpeech();
  await go('#/dugout', '.innings');
  expect(await b.js('return window.__speech[0]?.t==="cancel";'), 'navigation cancels speech before the next line');
  eq(await b.js('return [...document.querySelectorAll(".inning.live h3")].map(h=>h.textContent.trim())[6];'), 'Inning 7: Butterfly Method', 'Inning 7 is in the dugout');
  await shot('dugout');
  await click('.voice .vbtn[aria-pressed]'); // mute
  await clearSpeech(); await b.js('document.querySelector(".voice .vbtn[aria-label=\\"Say it again\\"]")?.click();');
  eq(await spoken(), [], 'muted: nothing is spoken');
  await click('.voice .vbtn[aria-pressed]'); // unmute

  // ---- Teach: teacher example 4/6 vs 3/7 ----
  await go('#/s7', '.board');
  expect((await b.js('return location.hash;')) === '#/s7/teach', 'an inning starts with Teach');
  await click('.ex-tab:nth-child(2)'); await b.waitFor('/Teacher/.test(document.querySelector(".board-top").textContent)');
  expect(/denominators\?/.test(await text('.say')), 'first step asks one question and waits');
  await click('.choice[data-v="num"]');
  expect(/numerators/.test(await text('.fb.notyet')), 'choosing the tops explains numerators vs denominators');
  await click('.choice[data-v="den"]'); await click('.actions-row .btn.gold');
  await click('.choice[data-v="no"]'); await click('.actions-row .btn.gold');
  await click('.choice[data-v="no"]'); await click('.actions-row .btn.gold');
  await click('.choice[data-v="count"]');
  expect(/only works when the bottoms match/.test(await text('.fb.notyet')), 'wrong tool choice is explained');
  await click('.choice[data-v="bf"]'); await click('.actions-row .btn.gold');
  expect(/What is 4 × 7\?/.test(await text('.say')), 'child is asked 4 × 7');
  expect(await b.js('return [...document.querySelectorAll(".visual svg text")].some(t=>t.textContent==="4 × 7" && +t.getAttribute("x")===168);'), '4 × 7 is shown above the LEFT fraction while working');
  await typeNumber(11);
  expect(/You added/.test(await text('.fb.notyet')), 'adding instead of multiplying gets its own explanation');
  await typeNumber(21); await typeNumber(21);
  expect(await b.js('return !!document.querySelector(".visual .groups-svg");'), 'after two misses Coach demonstrates with equal groups');
  await typeNumber(28);
  expect(await b.js('return [...document.querySelectorAll(".visual svg text")].some(t=>t.textContent==="28" && +t.getAttribute("x")===168);'), '28 appears above the left fraction 4/6');
  await click('.actions-row .btn.gold');
  await click('.choice[data-v="right"]'); expect(/started the wing/.test(await text('.fb.notyet')), 'placing 28 on the wrong side is explained');
  await click('.choice[data-v="left"]'); await click('.actions-row .btn.gold');
  expect(/What is 3 × 6\?/.test(await text('.say')), 'then 3 × 6');
  await typeNumber(18);
  expect(await b.js('return [...document.querySelectorAll(".visual svg text")].some(t=>t.textContent==="18" && +t.getAttribute("x")===472);'), '18 appears above the right fraction 3/7');
  await click('.actions-row .btn.gold');
  await click('.choice[data-v=">"]'); await click('.actions-row .btn.gold');
  await click('.choice[data-v=">"]');
  expect(/is greater than/.test(await text('.fb.ok')), 'reads the comparison as words');
  await click('.actions-row .btn.gold');
  expect(/42 same-size pieces/.test(await text('.say')) && await b.js('return !!document.querySelector(".bars-svg");'), 'why it works: common denominator 42 with equal-length bars');
  await shot('teach-why');
  await click('.actions-row .btn.gold');
  await b.waitFor('/Example 2/.test(document.querySelector(".board-top").textContent)');
  await solveSteps('main .board');
  await b.waitFor('/Example 3/.test(document.querySelector(".board-top").textContent)');
  expect(/missing 1 piece/.test(await text('.say')), 'example 3 opens with the missing-pieces trap');
  await solveSteps('main .board');
  await b.waitFor('location.hash==="#/s7/practice" && !!document.querySelector(".question")');
  expect(true, 'finishing the three examples moves to Practice');

  // ---- Practice: ? tutor, assisted, fresh one on your own ----
  await click('.choice[data-v="<"]');
  expect(/Not yet/.test(await text('.fb.notyet')) && /Check the wings/.test(await text('.fb.notyet')), 'a wrong practice answer gets a specific reason, not just "try again"');
  await click('button.help');
  await b.waitFor('!!document.querySelector(".sheet[role=dialog]")');
  expect(/denominators\?/.test(await text('.sheet .say')), 'the ? opens a mini-lesson for this exact problem that starts with a question');
  expect(!/2\/3 > 3\/5|is greater than three fifths/.test(await text('.sheet .say')), 'the first help does not reveal the answer');
  await shot('tutor');
  await b.key('Escape');
  await b.waitFor('!document.querySelector(".sheet")');
  expect(await b.js('return document.activeElement?.classList.contains("help");'), 'closing help returns focus to the ? button');
  await click('button.help'); await b.waitFor('!!document.querySelector(".sheet")');
  await solveSteps('.sheet');
  await b.waitFor('!document.querySelector(".sheet")');
  await click('.choice[data-v=">"]');
  expect(/With help/.test(await text('.fb.ok')) && /fresh one/.test(await text('.fb.ok')), 'a right answer after help counts as "with help" and a fresh one follows');
  await click('.actions-row .btn.gold');
  await b.waitFor('/Fresh one/.test(document.querySelector(".board-top").textContent)');
  expect(!(await b.js('return !!document.querySelector("main button.help");')), 'the fresh one hides ? until answered');
  const fresh = await qFracs();
  expect(JSON.stringify(fresh) !== JSON.stringify([[2, 3], [3, 5]]), 'the fresh one has new numbers');
  await answerRight();
  expect(/On your own/.test(await text('.fb.ok')), 'fresh one answered alone counts as independent');
  await shot('practice-fresh');
  for (let i = 0; i < 12 && !(await b.js('return /Practice complete/.test(document.querySelector(".board-top")?.textContent||"");')); i++) {
    await click('.actions-row .btn.gold'); await b.wait(20);
    if (await b.js('return /Practice complete/.test(document.querySelector(".board-top")?.textContent||"");')) break;
    await answerRight();
  }
  expect(/Practice complete/.test(await text('.board-top')), 'practice summary');
  expect(/9\s*\/ 10/.test(await text('.result-band')), 'summary: 9 of 10 on your own first try (one was with help)');

  // ---- Mastery test: neutral, no help, blank guard ----
  await click('a[href="#/s7/test"]'); await b.waitFor('/Mastery test/.test(document.querySelector(".board-top")?.textContent||"")');
  eq(await b.js('return document.querySelectorAll("main button.help, .sheet").length;'), 0, 'no ? help during the test');
  const testSpeech = (await spoken()).at(-1) || '';
  expect(/^Question 1\./.test(testSpeech) && !/multiply|wing|bigger|Coach/i.test(testSpeech), 'test narration reads only the question and choices: ' + testSpeech);
  // Answer 1-9: question 1 wrong, question 4 wrong, the rest right; leave 10 blank to check the guard.
  for (let k = 1; k <= 9; k++) {
    if (k === 1) await click('main .choice[data-v="<"]');
    else if (k === 4) await typeNumber(6);
    else await answerRight();
    expect(!(await b.js('return !!document.querySelector(".fb");')), `test question ${k}: no right/wrong shown before turning in`);
    await click('.actions-row .btn:last-child');
    await b.waitFor(`/Question ${k + 1} of 10/.test(document.querySelector(".board-top").textContent)`);
  }
  await click('.actions-row .btn.gold');
  expect(/Still blank: question 10/.test(await text('.notice.warn')), 'cannot turn in with a blank question');
  // Resume after reload keeps answers.
  await open(page + '#/s7/test');
  expect(/Question 10 of 10/.test(await text('.board-top')) && await b.js('return document.querySelectorAll(".bases button.filled").length===9;'), 'reload resumes the test with 9 answers kept');
  await shot('test');
  await answerRight();
  await click('.actions-row .btn.gold');
  await b.waitFor('location.hash==="#/s7/results"');
  expect(/8\s*\/ 10/.test(await text('.result-band')), 'first try 8 of 10');
  eq(await b.js('return document.querySelectorAll(".fixlist li").length;'), 2, 'only the two misses are offered for fixing');
  await open(page + '#/s7/test');
  expect((await b.js('return location.hash;')) === '#/s7/results', 'the test cannot be retaken over the first score');
  await shot('results');

  // ---- Fix it: learn, retry, fresh on your own (one fresh miss first) ----
  await click('.fixlist a[href="#/s7/fix/S7-T01"]'); await b.waitFor('/Step 1 of 3/.test(document.body.textContent)');
  expect(/You answered "<"/.test(await text('.say')), 'reteach starts from the child’s own answer');
  await solveSteps('main .board');
  await b.waitFor('/Step 2 of 3/.test(document.body.textContent)');
  eq(await b.js('return document.querySelectorAll("main button.help").length;'), 0, 'retry has no help');
  await answerRight(); await click('.actions-row .btn.gold');
  await b.waitFor('/Step 3 of 3/.test(document.body.textContent)');
  const f1 = await qFracs();
  expect(JSON.stringify(f1) !== JSON.stringify([[3, 5], [4, 7]]), 'fresh question has new numbers');
  const L1 = f1[0][0] * f1[1][1], R1 = f1[1][0] * f1[0][1];
  await click(`main .choice[data-v="${L1 > R1 ? '<' : '>'}"]`); // miss the fresh one on purpose
  await click('.actions-row .btn.gold');
  await b.waitFor('/Step 1 of 3/.test(document.body.textContent)');
  expect(JSON.stringify(await qFracs()) === JSON.stringify(f1), 'a missed fresh one is retaught with its own numbers');
  await solveSteps('main .board');
  await b.waitFor('/Step 3 of 3/.test(document.body.textContent)');
  const f2 = await qFracs();
  expect(JSON.stringify(f2) !== JSON.stringify(f1), 'then another fresh question');
  await answerRight(); await click('.actions-row .btn.gold');
  await b.waitFor('location.hash==="#/s7/results"');
  await click('.fixlist a[href="#/s7/fix/S7-T04"]'); await b.waitFor('/Step 1 of 3/.test(document.body.textContent)');
  await open(page + '#/s7/fix/S7-T04');
  expect(/Step 1 of 3/.test(await text()), 'fix-it resumes at its step after reload');
  await solveSteps('main .board');
  await b.waitFor('/Step 2 of 3/.test(document.body.textContent)');
  await answerRight(); await click('.actions-row .btn.gold');
  await b.waitFor('/Step 3 of 3/.test(document.body.textContent)');
  await answerRight(); await click('.actions-row .btn.gold');
  await b.waitFor('location.hash==="#/s7/results"');
  expect(/8\s*\/ 10/.test(await text('.result-band')) && /10\s*\/ 10/.test(await text('.result-band')), 'first try stays 8 of 10; mastery now 10 of 10');
  expect(/Inning 7 mastered/.test(await text()), 'Inning 7 mastered');
  eq(await b.js(artCheck('championship-celebration')), 'fraction-championship/art/championship-celebration.webp 1600x900 cover true false true', 'celebration art: approved picture, not stretched');
  eq(await b.js(artCheck('coach-encouraging')), 'fraction-championship/art/coach-encouraging.webp 1024x1024 cover true false true', 'coach-encouraging art on the mastered results');
  await shot('mastered');
  await go('#/', '.scoreboard');
  expect(/1 of 9 innings mastered/i.test(await text('.scoreboard')), 'scoreboard shows the mastered inning');

  // ---- Grown-up report, demo isolation, reset ----
  await go('#/parent', 'table.report');
  const rep = await text('table.report');
  expect(/8 \/ 10/.test(rep) && /10 \/ 10 · mastered/.test(rep) && /1 with help/.test(rep), 'report: first try, mastery, assisted count');
  const before = await b.js('return localStorage.getItem("studyscoop-fraction-championship-v1");');
  await go('#/parent/demo', '.demo-flag');
  expect(/Demo: sample data/.test(await text()), 'demo is clearly marked');
  eq(await b.js('return localStorage.getItem("studyscoop-fraction-championship-v1");'), before, 'demo does not change the child’s progress');
  await go('#/parent', 'table.report');
  await b.js('[...document.querySelectorAll("button")].find(x=>/Reset all progress/.test(x.textContent)).click();');
  expect((await b.js('return localStorage.getItem("studyscoop-fraction-championship-v1");')) === before, 'first reset press only asks to confirm');
  await b.js('[...document.querySelectorAll("button")].find(x=>/Press again/.test(x.textContent)).click();');
  expect(!/8 \/ 10/.test(await text('table.report')), 'second press resets');

  // ---- Print: student sheet has no answers; key is separate ----
  await go('#/print/butterfly', '.print-sheet');
  await b.media('print');
  expect(await b.js('return getComputedStyle(document.querySelector(".bar")).display==="none";'), 'print hides the app bar');
  const student = await b.js('const p=document.querySelectorAll(".print-sheet")[1]; return [...p.querySelectorAll(".bf-prod text"), ...[...p.querySelectorAll("svg text")].filter(t=>/^[<>=]$/.test(t.textContent))].map(t=>t.textContent);');
  eq(student, [], 'student practice page shows no wing numbers or symbols');
  await b.media('');
  await go('#/print/butterfly-key', '.print-sheet');
  expect(await b.js('return [...document.querySelectorAll(".print-sheet")[0].querySelectorAll("svg text")].filter(t=>/^[<>=]$/.test(t.textContent)).length===8 && document.querySelectorAll(".print-sheet").length===1;'), 'answer key is one separate page with all 8 symbols');

  // ---- Blocked storage still works and says so ----
  await b.js('sessionStorage.setItem("block-storage","1");');
  await open(page + '#/s7/practice');
  expect(/not letting the page save/.test(await text('footer')), 'blocked storage: page works and tells the grown-up');
  await b.js('sessionStorage.removeItem("block-storage");');


  // ================= Part 2: every inning, the Championship, printables =================
  await open(page);
  await b.js('localStorage.removeItem("studyscoop-fraction-championship-v1");');
  await b.viewport(1280, 900, false);
  await open(page + '#/dugout', '.innings');
  eq(await b.js('return document.querySelectorAll(".inning.live").length;'), 9, 'all nine innings are playable');
  expect(/Locked/.test(await text('.final-row')), 'the Championship starts locked');
  await go('#/play', '.board');
  eq(await b.js('return location.hash;'), '#/s1/teach', 'Play ball starts at Inning 1');
  await go('#/final', 'main h1');
  expect(/unlocks when all nine innings are mastered\. 9 to go/.test(await text('main')), 'locked Championship explains what is left');
  await go('#/final/test', 'main h1');
  eq(await b.js('return location.hash;'), '#/final', 'the Championship test cannot be opened early');
  // Unscored grown-up preview: clearly marked, saves nothing.
  const pre = await b.js('return localStorage.getItem("studyscoop-fraction-championship-v1");');
  await go('#/final/preview', '.board');
  expect(/unscored/i.test(await text('.preview-flag')) && /Question 1 of 50/.test(await text('.board-top')), 'preview of all 50 questions is marked unscored');
  await answerQ('main');
  eq(await b.js('return localStorage.getItem("studyscoop-fraction-championship-v1");'), pre, 'the preview saves nothing');

  const SECTION_LIST = await b.js(`await (${HELPER}); return window.__fc.Q.SECTIONS.map((x) => ({ id: x.id, test: x.test.map((q) => q.id) }));`);
  for (const x of SECTION_LIST) {
    await playInning(x);
    if (x.id === 'S2' || x.id === 'S9') await shot(`results-${x.id}`);
  }
  await go('#/', '.scoreboard');
  expect(/9 of 9 innings mastered/i.test(await text('.scoreboard')), 'all nine innings mastered');

  // ---- The Championship: unlocked, 50 questions, neutral narration, resume, 3 misses, line score, fix one ----
  await go('#/play', '.board');
  eq(await b.js('return location.hash;'), '#/final/test', 'Play ball now goes to the Championship');
  expect(/Question 1 of 50/.test(await text('.board-top')) && await b.js('return document.querySelectorAll(".bases button").length===50;'), '50 questions with a base for each');
  eq(await b.js('return document.querySelectorAll("main button.help").length;'), 0, 'no help in the Championship');
  const WRONG = new Set([3, 17, 42]);
  for (let k = 1; k <= 50; k++) {
    if (k === 2) { if (await b.js('return !!document.querySelector(".vbtn.start");')) await click('.vbtn.start'); await clearSpeech(); await click('.test-head .btn'); const said = (await spoken()).at(-1) || ''; expect(/^Question 2\./.test(said) && !/Coach|hint|Not yet|Yes!|Try again/i.test(said), 'Read it to me reads only the question and choices: ' + said.slice(0, 80)); }
    await answerQ('main', !WRONG.has(k));
    if (k === 25) { await open(page + '#/final/test', '.board'); expect(/Question 25 of 50/.test(await text('.board-top')) && await b.js('return document.querySelectorAll(".bases button.filled").length===25;'), 'the Championship resumes after a reload'); }
    if (k < 50) { await click('main .actions-row .btn:last-child'); await b.waitFor(`/Question ${k + 1} of 50/.test(document.querySelector(".board-top").textContent)`); }
  }
  await shot('final-test');
  await click('main .actions-row .btn.gold');
  await b.waitFor('location.hash==="#/final/results"');
  expect(/47\s*\/ 50/.test(await text('.result-band')), 'Championship first try 47 of 50');
  eq(await b.js('return document.querySelectorAll(".fixlist li").length;'), 3, 'three misses to fix');
  expect(await b.js('return document.querySelectorAll(".linescore .ls-row:not(.h) [role=cell]").length===9;'), 'line score by inning');
  await shot('final-results');
  await click('.fixlist a'); await b.waitFor('/Step 1 of 3/.test(document.body.textContent)');
  await runAll('main .board', { until: '/Step 2 of 3/.test(document.body.textContent)' });
  await answerQ('main'); await goldNext('main');
  await b.waitFor('/Step 3 of 3/.test(document.body.textContent)');
  await answerQ('main'); await goldNext('main');
  await b.waitFor('location.hash==="#/final/results"');
  expect(/47\s*\/ 50/.test(await text('.result-band')) && /48\s*\/ 50/.test(await text('.result-band')), 'first try stays 47; mastery now 48 of 50');

  // ---- Report after a full run ----
  await go('#/parent', 'table.report');
  const full = await text('main');
  expect(/Championship \(50\)/.test(full) && /47 \/ 50/.test(full) && /48 \/ 50/.test(full), 'report shows the Championship first try and mastery');
  expect(/Overall completion/.test(full) && /9\s*\/ 9/.test(await text('.report-band')), 'report shows overall completion and innings mastered');
  expect(/Concepts needing instruction/.test(full) && await b.js('return document.querySelectorAll(".need li").length>=3;'), 'concepts needing instruction are listed');
  expect(/to fix/.test(await text('table.report')) && /fixed/.test(await text('table.report')), 'misses show as fixed or still to fix');
  await shot('report-full');

  // ---- Printables: every sheet, keys separate, exact Letter page counts from a real PDF ----
  await go('#/print', '.print-list');
  const prints = await b.js(`const m = await import(new URL('fraction-championship/print.js', location.href).href); return m.PRINTS.map((p) => ({ key: p.key, pages: p.pages, hasKey: !!p.hasKey }));`);
  eq(prints.length, 8, 'eight printables');
  for (const p of prints) {
    for (const k of p.hasKey ? [p.key, p.key + '-key'] : [p.key]) {
      await go(`#/print/${k}`, '.print-sheet');
      const isKey = k.endsWith('-key');
      if (!isKey && p.hasKey) eq(await b.js('return document.querySelectorAll(".print-sheet .key-ans").length;'), 0, `${k}: the student pages show no answers`);
      if (isKey && k !== 'butterfly-key') expect(await b.js('return document.querySelectorAll(".print-sheet .key-ans, .print-sheet .keytbl td, .print-sheet .box.filled").length>0;'), `${k}: the key shows answers`);
      const sheets = await b.js('return document.querySelectorAll(".print-sheet").length;');
      const pages = await pdfPages();
      eq(pages, sheets, `${k}: ${sheets} sheet(s) print as exactly ${sheets} Letter page(s), no blank or spilled pages`);
      if (!isKey) eq(sheets, p.pages, `${k}: page count matches the printables list`);
      const clip = await b.js('await document.fonts.ready; return [...document.querySelectorAll(".print-sheet svg")].filter((s)=>{const r=s.getBoundingClientRect(), p=s.closest(".print-sheet").getBoundingClientRect(); return r.right>p.right+1||r.left<p.left-1;}).length;');
      eq(clip, 0, `${k}: no picture is cut off at the page edge`);
    }
  }
  await go('#/print/test', '.print-sheet');
  eq(await b.js('return document.querySelectorAll(".print-sheet .titem").length;'), 50, 'paper test has 50 questions');

  // ---- Voice controls with zero, one and several voices: never stray "null", "undefined", "NaN" or "[object" text (F-1) ----
  const STRAY = /\bnull\b|\bundefined\b|\bNaN\b|\[object/;
  const startVoice = async () => { await b.js('document.querySelector(".vbtn.start")?.click();'); await b.wait(80); };
  const saidNow = () => b.js('return (window.__speech||[]).filter((x)=>x.t==="speak").map((x)=>x.text).join(" | ");');
  for (const [label, cfg, menus] of [['no US voices', [], 1], ['one voice', [{ local: true }], 1], ['three voices', [{ local: true }, { local: true }, { local: false }], 2]]) {
    await b.js(`sessionStorage.setItem('voice-cfg', ${JSON.stringify(JSON.stringify(cfg))});`);
    for (const r of ['#/', '#/dugout', '#/s7/teach', '#/s7/practice', '#/s7/results', '#/final/results', '#/parent', '#/print']) {
      await open(page + r); await startVoice();
      const t = await b.js('return document.body.innerText;');
      expect(!STRAY.test(t), `${label} ${r}: no stray null/undefined/NaN/object text (${(t.match(STRAY) || [''])[0]})`);
      eq(await b.js('return document.querySelectorAll(".voice .vsel").length;'), menus, `${label} ${r}: speed menu${menus > 1 ? ' and voice menu' : ' only'}`);
    }
  }

  // ---- Voice privacy: a voice that may run online never hears the nickname, scores or progress ----
  await b.js('sessionStorage.removeItem("voice-cfg");');
  await open(page + '#/', '#nick');
  await b.js('const n=document.getElementById("nick"); n.value="Ace"; n.dispatchEvent(new Event("change"));');
  await b.waitFor('/Ace/.test(document.body.textContent)');
  const PERSONAL = /Ace|\d+ (out )?of \d+|First try|\d+ to go|on your own on the first try/;
  // A voice on this device: the personal line is spoken as written.
  await b.js(`sessionStorage.setItem('voice-cfg', '[{"local":true},{"local":false}]');`);
  await open(page + '#/'); await startVoice();
  expect(/Welcome, Ace!/.test(await saidNow()), 'a voice on this device greets the child by nickname');
  expect(/Voice 2 \(online\)/.test(await b.js('return document.querySelector(".voice").textContent;')), 'online voices are labelled in the voice menu');
  // The child picks the online voice: the same screen now speaks the plain line; the nickname stays on screen.
  await b.js('const s=[...document.querySelectorAll(".voice .vsel")].pop(); s.value="v1"; s.dispatchEvent(new Event("change"));');
  await b.js('window.__speech.length=0; document.querySelector(".voice .vbtn[aria-label=\\"Say it again\\"]").click();'); await b.wait(60);
  const again = await saidNow();
  expect(/Welcome!/.test(again) && !PERSONAL.test(again), `online voice: replay says the plain welcome (${again})`);
  expect(/Ace/.test(await text()), 'the nickname is still shown on screen');
  // Only online voices, or a browser default of unknown kind: every personal line is replaced on every screen.
  for (const cfg of ['[{"local":false},{"local":false}]', '[]']) {
    await b.js(`sessionStorage.setItem('voice-cfg', '${cfg}'); localStorage.removeItem('studyscoop-fraction-championship-voice-v1');`);
    for (const r of ['#/', '#/dugout', '#/s7/results', '#/s2/results', '#/final/results']) {
      await open(page + r); await startVoice();
      const said = await saidNow();
      expect(said.length > 0 && !PERSONAL.test(said), `voices ${cfg} ${r}: narration has no nickname, score or progress (${said.slice(0, 80)})`);
    }
  }
  // Voices that load late, a browser that ignores the chosen voice, a saved voice that is gone, and no US English voice:
  // each of these must fall back to the plain line, with no stray text, and a voice on this device is still preferred.
  const freshVoice = async (cfg, extra = {}) => {
    await b.js(`sessionStorage.setItem('voice-cfg', '${cfg}'); ['voice-late','voice-stuck'].forEach((k)=>sessionStorage.removeItem(k)); ${Object.keys(extra).filter((k) => k !== 'uri').map((k) => `sessionStorage.setItem("${k}","1");`).join('')} localStorage.setItem('studyscoop-fraction-championship-voice-v1', JSON.stringify({ voiceURI: ${JSON.stringify(extra.uri || '')} }));`);
    await b.js('window.__speech && (window.__speech.length=0);');
    await open(page + '#/'); await startVoice();
  };
  await freshVoice('[{"local":true}]', { 'voice-late': 1 });
  let said = await saidNow();
  expect(/Welcome!/.test(said) && !PERSONAL.test(said), `voices not loaded yet: the plain welcome is spoken (${said})`);
  expect(!STRAY.test(await text('body')), 'voices not loaded yet: no stray text');
  await b.js('window.__fireVoices(); window.__speech.length=0;'); await b.wait(40);
  await b.js('document.querySelector(".voice .vbtn[aria-label=\\"Say it again\\"]").click();'); await b.wait(60);
  said = await saidNow();
  expect(/Welcome, Ace!/.test(said), `voices loaded later: a voice on this device then greets by nickname (${said})`);
  expect(!STRAY.test(await text('body')), 'voices loaded later: no stray text');
  await freshVoice('[{"local":true}]', { 'voice-stuck': 1 });
  said = await saidNow();
  expect(/Welcome!/.test(said) && !PERSONAL.test(said), `browser keeps its own default voice: the plain welcome is spoken (${said})`);
  await freshVoice('[{"local":true,"lang":"en-GB"}]');
  said = await saidNow();
  expect(/Welcome!/.test(said) && !PERSONAL.test(said), `no US English voice (browser default): the plain welcome is spoken (${said})`);
  eq(await b.js('return document.querySelectorAll(".voice .vsel").length;'), 1, 'no US English voice: speed menu only');
  await freshVoice('[{"local":false},{"local":true}]', { uri: 'gone' });
  said = await b.js('return JSON.stringify(window.__speech.filter((x)=>x.t==="speak"&&x.text.trim()).pop()||{});');
  expect(/Welcome, Ace!/.test(said) && /"voice":"v1"/.test(said), `saved voice gone: the voice on this device is chosen over the online one (${said})`);
  await b.js(`['voice-cfg','voice-late','voice-stuck'].forEach((k)=>sessionStorage.removeItem(k)); localStorage.removeItem('studyscoop-fraction-championship-voice-v1');`);
  // Contrast: the nickname field's placeholder meets WCAG AA (4.5:1) against the field (the browser default grey did not).
  await open(page + '#/', '#nick');
  const phRatio = await b.js(`const e=document.querySelector('#nick'); const lin=(v)=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;}; const L=(c)=>{const m=c.match(/[\\d.]+/g).map(Number);return 0.2126*lin(m[0])+0.7152*lin(m[1])+0.0722*lin(m[2]);}; const a=L(getComputedStyle(e,'::placeholder').color), b=L(getComputedStyle(e).backgroundColor); return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);`);
  expect(phRatio >= 4.5, `nickname placeholder contrast ${phRatio.toFixed(2)}:1 meets 4.5:1`);
  // F-03: the privacy statements say what the browser voice may do; they never claim that nothing is sent.
  await open(page + '#/', 'footer');
  const foot = await text('footer');
  expect(/some of those run online/.test(foot) && /never the nickname or scores/.test(foot) && !/Nothing is sent/.test(foot), `footer privacy statement is accurate (${foot.slice(0, 160)})`);
  await open(page + '#/print/coach', '.print-sheet');
  const coachSheet = await text('body');
  expect(/\(online\)/.test(coachSheet) && !/Nothing is sent/.test(coachSheet), 'printed coach guide privacy note is accurate');
  await open(page + '#/final/results'); await startVoice();
  expect(/47\s*\/ 50/.test(await text('.result-band')), 'scores are still shown on screen (text fallback)');
  await b.js('sessionStorage.removeItem("voice-cfg"); localStorage.removeItem("studyscoop-fraction-championship-voice-v1"); const s=JSON.parse(localStorage.getItem("studyscoop-fraction-championship-v1")); s.nickname=""; localStorage.setItem("studyscoop-fraction-championship-v1", JSON.stringify(s));');

  // ---- Layouts: no sideways scrolling, readable math ----
  for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]]) {
    await b.viewport(w, h, w < 1024);
    for (const route of ['#/', '#/dugout', '#/s7/teach', '#/s7/practice', '#/s1/practice', '#/s2/teach', '#/s3/practice', '#/s9/practice', '#/final/results', '#/final/preview', '#/parent', '#/print']) {
      await open(page + route);
      const over = await b.js('return document.documentElement.scrollWidth - document.documentElement.clientWidth;');
      const wide = over > 1 ? await b.js('const W=document.documentElement.clientWidth; return [...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>W+1).slice(-4).map(e=>e.tagName+"."+e.className+":"+Math.round(e.getBoundingClientRect().right)).join(" ");') : '';
      expect(over <= 1, `${w}px ${route}: no sideways scrolling (${over}) ${wide}`);
      // Measured once the page has settled (fonts loaded, two frames painted). The half-pixel allowance absorbs subpixel layout (a 44 px button can measure 43.99).
      const small = await b.js('await document.fonts.ready; await new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))); return [...document.querySelectorAll("button,a.btn,.choice,.phase")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<43.5)}).map(e=>e.textContent.trim().slice(0,20)+" "+e.getBoundingClientRect().height.toFixed(2)+"px");');
      eq(small, [], `${w}px ${route}: touch targets at least 44px`);
    }
    if (w === 390 || w === 768 || w === 1920) for (const r of ['#/', '#/s2/practice', '#/final/results']) { await open(page + r); await shot(`${r.replace(/[#/]+/g, '-')}-${w}`); }
  }
  eq(await b.js('return [...document.querySelectorAll("button")].filter(x=>!(x.textContent.trim()||x.getAttribute("aria-label"))).length;'), 0, 'every button has a name');
  const missing = server.missing.filter((u) => !u.endsWith('favicon.ico'));
  eq(missing, [], 'no missing files');
  console.log(`fraction-championship.browser.js: ${checks} checks passed`);
} finally { b.close(); server.close(); }
