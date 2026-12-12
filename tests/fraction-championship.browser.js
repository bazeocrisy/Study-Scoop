// D53: Fraction Championship, Inning 7 (Butterfly Method) review slice, in a real browser.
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
const shot = async (name) => { if (SHOTS) await b.shot(path.join(SHOTS, `fc-${name}.png`)); };
const page = server.origin + BASE + 'games/fraction-championship.html';

// A recording stand-in for the browser voice, so narration can be checked without sound.
await b.initScript(`(() => {
  const log = []; window.__speech = log; let speaking = false;
  const synth = { speaking: false, paused: false, pending: false,
    getVoices: () => [{ name: 'Test US', lang: 'en-US', voiceURI: 'test-us', localService: true }],
    speak(u) { log.push({ t: 'speak', text: u.text }); setTimeout(() => u.onend && u.onend(), 5); },
    cancel() { log.push({ t: 'cancel' }); }, pause() { log.push({ t: 'pause' }); }, resume() { log.push({ t: 'resume' }); },
    addEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  if (sessionStorage.getItem('block-storage')) {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); }, configurable: true });
  }
})();`);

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

try {
  await b.viewport(1366, 900, false);

  // ---- Entry: one link inside Chapter 8 Review ----
  await open(server.origin + BASE + 'games/chapter-8-review.html');
  eq(await b.js('return [...document.querySelectorAll("a.fc-entry")].map(a=>a.getAttribute("href"));'), ['fraction-championship.html'], 'Chapter 8 Review has one Fraction Championship entry');
  eq(await b.js('return document.querySelectorAll(".menu > .tile").length;'), 4, 'the four existing review activities are unchanged');
  await click('a.fc-entry');
  await b.waitFor('location.pathname.endsWith("fraction-championship.html") && !!document.querySelector("main h1")', 10000);
  expect(/Fraction\s*Championship/i.test(await text('main h1')), 'entry opens the Fraction Championship');
  await b.js('localStorage.removeItem("studyscoop-fraction-championship-v1");'); await open(page);

  // ---- Home, placeholders, no answers anywhere ----
  const ph = await b.js('return [...document.querySelectorAll("figure.art")].map(f=>[f.dataset.asset,f.querySelector(".ph-tag")?.textContent,!!f.querySelector("img")]);');
  eq(ph, [['championship-hero', 'championship-hero • artwork pending', false]], 'hero art is a labelled placeholder until art is approved');
  expect(await b.js('return getComputedStyle(document.querySelector("figure.art")).aspectRatio!=="" ;'), 'placeholder keeps its frame');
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
  eq(await b.js('return [...document.querySelectorAll(".inning.live h3")].map(h=>h.textContent.trim());'), ['Inning 7: Butterfly Method'], 'Inning 7 is the playable inning');
  eq(await b.js('return document.querySelectorAll(".inning.later").length;'), 8, 'the other eight innings show their not-built-yet state');
  await shot('dugout');
  await click('.voice .vbtn[aria-pressed]'); // mute
  await clearSpeech(); await b.js('document.querySelector(".voice .vbtn[aria-label=\\"Say it again\\"]")?.click();');
  eq(await spoken(), [], 'muted: nothing is spoken');
  await click('.voice .vbtn[aria-pressed]'); // unmute

  // ---- Teach: teacher example 4/6 vs 3/7 ----
  await go('#/play', '.board');
  expect((await b.js('return location.hash;')) === '#/s7/teach', 'Play ball starts with Teach');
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
  expect(await b.js('return !!document.querySelector("figure.art[data-asset=championship-celebration] .ph-tag");'), 'celebration art placeholder shown');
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
  expect(await b.js('return [...document.querySelectorAll(".print-sheet")[1].querySelectorAll("svg text")].filter(t=>/^[<>=]$/.test(t.textContent)).length===8;'), 'answer key shows all 8 symbols');

  // ---- Blocked storage still works and says so ----
  await b.js('sessionStorage.setItem("block-storage","1");');
  await open(page + '#/s7/practice');
  expect(/not letting the page save/.test(await text('footer')), 'blocked storage: page works and tells the grown-up');
  await b.js('sessionStorage.removeItem("block-storage");');

  // ---- Layouts: no sideways scrolling, readable math ----
  for (const [w, h] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]]) {
    await b.viewport(w, h, w < 1024);
    for (const route of ['#/', '#/dugout', '#/s7/teach', '#/s7/practice', '#/s7/test', '#/parent']) {
      await open(page + route);
      const over = await b.js('return document.documentElement.scrollWidth - document.documentElement.clientWidth;');
      expect(over <= 1, `${w}px ${route}: no sideways scrolling (${over})`);
      const small = await b.js('return [...document.querySelectorAll("button,a.btn,.choice,.phase")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<44)}).map(e=>e.textContent.trim().slice(0,20));');
      eq(small, [], `${w}px ${route}: touch targets at least 44px`);
    }
    if (w === 390 || w === 1920) { await open(page + '#/s7/practice'); await shot(`practice-${w}`); }
  }
  eq(await b.js('return [...document.querySelectorAll("button")].filter(x=>!(x.textContent.trim()||x.getAttribute("aria-label"))).length;'), 0, 'every button has a name');
  const missing = server.missing.filter((u) => !u.endsWith('favicon.ico'));
  eq(missing, [], 'no missing files');
  console.log(`fraction-championship.browser.js: ${checks} checks passed`);
} finally { b.close(); server.close(); }
