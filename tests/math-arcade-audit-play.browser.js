// Math Arcade internal audit: regression checks for the game table, the tests (Quick Check, assessment, timed round),
// sound and narration. Each section names the register entry (docs/audit/math-arcade/DEFECT-REGISTER.md) it proves.
// Keys and clicks are real browser input (CDP Input.dispatchKeyEvent / dispatchMouseEvent), not script calls.
// Synthetic data only, fresh browser profile. `--site _site` runs against the built site.
// SS_SOFT=1 lists every failing check instead of stopping at the first (used to show which checks fail on older code).
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';

const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const SOFT = !!process.env.SS_SOFT, failed = [];
const check = (fn, label) => { try { fn(); checks++; } catch (e) { if (!SOFT) throw e; failed.push(label); console.log(`FAIL: ${label}\n      ${String(e.message).split('\n').slice(0, 6).join(' | ').slice(0, 400)}`); } };
const expect = (v, label) => check(() => assert.ok(v, label), label);
const eq = (a, e, label) => check(() => assert.deepEqual(a, e, label), label);
const page = server.origin + BASE + 'games/math-arcade.html';
const KEY = 'studyscoop-math-arcade-v1';

// A recording stand-in for the browser voice and for Web Audio nodes. `sessionStorage['audit-voices']` picks the voice
// list a page gets: "both" (an online voice that the browser calls its default, and a device voice), "online" (only the
// online voice) or nothing (one device voice). Every started sound source and every spoken line is recorded.
await b.initScript(`(() => {
  let mode = ''; try { mode = sessionStorage.getItem('audit-voices') || ''; } catch { /* about:blank */ }
  const online = { name: 'Google US English', lang: 'en-US', voiceURI: 'online', localService: false, default: true };
  const local = { name: 'Device Voice', lang: 'en-US', voiceURI: 'local', localService: true, default: false };
  const voices = mode === 'both' ? [online, local] : mode === 'online' ? [online] : [local];
  const log = []; window.__speech = log;
  const synth = { speaking: false, getVoices: () => voices,
    speak(u) { log.push({ t: 'speak', text: u.text, voice: u.voice ? u.voice.name : null, local: u.voice ? u.voice.localService : null, volume: u.volume }); setTimeout(() => u.onend && u.onend(), 5); },
    cancel() { log.push({ t: 'cancel' }); }, addEventListener() {} };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.voice = null; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  // Spy on real Web Audio: every source that is started, with the master gain at that moment.
  window.__started = [];
  const AC = window.AudioContext;
  if (AC) {
    const gains = new WeakMap();
    const cg = AC.prototype.createGain;
    AC.prototype.createGain = function () { const g = cg.call(this); if (!gains.has(this)) { gains.set(this, g); window.__master = g; } return g; };
    for (const make of ['createOscillator', 'createBufferSource']) {
      const orig = AC.prototype[make];
      AC.prototype[make] = function () { const n = orig.call(this); const start = n.start; n.start = function (...a) { window.__started.push({ kind: make, master: window.__master ? window.__master.gain.value : null }); return start.apply(this, a); }; return n; };
    }
  }
})();`);

const open = async (hash = '') => {
  for (const url of ['about:blank', page + hash]) await b.send('Page.navigate', { url });
  await b.waitFor('document.body && document.body.dataset.ready', 10000);
};
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
const data = () => b.js('return __arcade.data();');
const away = async () => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
};
/** Change (or with `null` erase) the saved data from a page of this site that is not running the arcade. */
const seed = async (fn) => {
  await away();
  if (fn === null) await b.js(`localStorage.removeItem(${JSON.stringify(KEY)}); sessionStorage.clear();`);
  else await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const session = async (k, v) => { await away(); await b.js(v === null ? `sessionStorage.removeItem(${JSON.stringify(k)});` : `sessionStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`); };
const product = (id) => { const [x, y] = id.split('x').map(Number); return x * y; };
const text = (sel) => b.js(`const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null;`);
const count = (sel) => b.js(`return document.querySelectorAll(${JSON.stringify(sel)}).length;`);
const VK = { Enter: 13, Backspace: 8, Escape: 27, Tab: 9, ' ': 32 };
/** A real key: down (with the character a keyboard would send), optional auto-repeats, up. */
const key = async (k, { repeat = 0, shift = false } = {}) => {
  const digit = /^\d$/.test(k), vk = digit ? 48 + Number(k) : VK[k] || 0, code = digit ? `Digit${k}` : k === ' ' ? 'Space' : k;
  const t = digit ? k : k === 'Enter' ? '\r' : k === ' ' ? ' ' : undefined, modifiers = shift ? 8 : 0;
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: t, modifiers });
  for (let i = 0; i < repeat; i++) await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: t, autoRepeat: true, modifiers });
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers });
};
const type = async (digits) => { for (const d of String(digits)) await key(d); };
const focused = () => b.js('const a = document.activeElement; return a ? { tag: a.tagName, id: a.id, k: a.dataset ? a.dataset.k || "" : "", act: a.dataset ? a.dataset.act || "" : "", cls: a.className || "", text: (a.textContent || "").trim().slice(0, 30) } : null;');
/** Press Tab until the element matching `sel` has focus (as a keyboard user would reach it). */
const tabTo = async (sel) => {
  for (let i = 0; i < 60; i++) { if (await b.js(`return !!document.activeElement && document.activeElement.matches(${JSON.stringify(sel)});`)) return true; await key('Tab'); }
  return false;
};
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
const spoken = () => b.js('return window.__speech.filter((x) => x.t === "speak");');
const hide = (on) => b.js(`Object.defineProperty(document, "hidden", { configurable: true, get: () => ${on} }); document.dispatchEvent(new Event("visibilitychange"));`);
const history = async (id) => { const f = (await data()).facts[id]; return f ? f.history : []; };

/** One group of checks. With SS_SOFT=1 a group that cannot go on (the page never gets there) is reported and the next one runs. */
const section = async (name, fn) => {
  try { await fn(); } catch (e) { if (!SOFT) throw e; failed.push(`${name}: stopped`); console.log(`FAIL: ${name}: could not go on\n      ${String(e.message).split('\n')[0].slice(0, 300)}`); }
};
let quizFact;

try {
  await b.viewport(1280, 800, false);

  await section('R-03', async () => {
  // ==== R-03 (P1). After "I don't know yet", a typed answer entered with Enter is stored as that answer ==============
  // Run the same way in the Quick Check, a part of the full assessment and the timed round.
  quizFact = () => b.js('const q = document.querySelector(".quiz"); return q ? q.dataset.fact : null;');
  const quizBox = () => b.js('return document.querySelector(".quiz .q-ans").textContent.trim();');
  async function skipSuite(name, answers) {
    const n = async () => (await answers()).length;
    const settle = async (want) => { await b.waitFor(`(${answers.page}).length === ${want}`, 4000).catch(() => {}); await b.wait(260); return answers(); };
    let a, id;
    // 1. a real mouse click on "I don't know yet": stored as skipped, and the button does not keep keyboard focus
    id = await quizFact();
    await b.clickAt('.quiz [data-act="skip"]');
    a = await settle(1);
    eq(a.map((x) => [x.id, x.answer]), [[id, null]], `${name}: a click on "I don't know yet" is stored as skipped`);
    const f1 = await focused();
    expect(f1.act !== 'skip' && f1.tag !== 'BODY', `${name}: after the click, focus is on the question, not on the skip button or the page body (${JSON.stringify(f1)})`);
    // 2. the next question: the RIGHT answer typed on the keyboard, then Enter
    id = await quizFact();
    await type(product(id));
    eq(await quizBox(), String(product(id)), `${name}: the typed digits show in the answer box`);
    await key('Enter');
    a = await settle(2);
    eq([a.length, a[1] && a[1].id, a[1] && a[1].answer], [2, id, product(id)], `${name}: after a skip, a right answer typed and entered with Enter is stored as typed (not as skipped)`);
    const h2 = (await history(id)).at(-1);
    eq([h2[1], h2[5]], ['i', product(id)], `${name}: and the fact's record shows an independent correct answer`);
    // 3. a WRONG answer typed, then Enter: stored as the wrong number that was typed, not as a skip
    id = await quizFact();
    const wrong = product(id) + 1;
    await type(wrong); await key('Enter');
    a = await settle(3);
    eq([a.length, a[2] && a[2].id, a[2] && a[2].answer], [3, id, wrong], `${name}: a wrong answer typed and entered with Enter is stored as the number typed`);
    // 4. negative: Enter with an empty box does nothing (no answer, no skip), also pressed several times
    id = await quizFact();
    await key('Enter'); await key('Enter', { repeat: 3 }); await b.wait(350);
    eq([await n(), await quizFact()], [3, id], `${name}: Enter with an empty answer box does nothing`);
    // 5. a held or repeated Enter sends one answer only, and never answers or skips the question after it
    await type(product(id));
    await key('Enter', { repeat: 5 }); await key('Enter'); await key('Enter');
    a = await settle(4); await b.wait(300);
    a = await answers();
    eq([a.length, a[3] && a[3].answer], [4, product(id)], `${name}: a held and repeated Enter stores one answer, not two`);
    // 6. a keyboard user who moves to "I don't know yet" with Tab and presses Enter means it: skipped on purpose
    id = await quizFact();
    expect(await tabTo('.quiz [data-act="skip"]'), `${name}: Tab reaches "I don't know yet"`);
    await key('Enter');
    a = await settle(5);
    eq([a.length, a[4] && a[4].id, a[4] && a[4].answer], [5, id, null], `${name}: Enter on the skip button reached with Tab skips on purpose`);
    eq((await focused()).act, 'skip', `${name}: and focus stays there for a keyboard user`);
    //    ... Space as well
    id = await quizFact();
    await key(' ');
    a = await settle(6);
    eq([a.length, a[5] && a[5].id, a[5] && a[5].answer], [6, id, null], `${name}: Space on the focused skip button skips on purpose`);
    // 7. the edge the defect lived on: the skip button HAS focus, digits are typed, Enter: the typed answer is stored
    id = await quizFact();
    eq((await focused()).act, 'skip', `${name}: (the skip button still has focus)`);
    await type(product(id)); await key('Enter');
    a = await settle(7);
    eq([a.length, a[6] && a[6].id, a[6] && a[6].answer], [7, id, product(id)], `${name}: with the skip button focused, a typed answer and Enter store the typed answer`);
    // 8. the on-screen pad and GO, by mouse
    id = await quizFact();
    for (const d of String(product(id))) await b.clickAt(`.quiz .pad [data-k="${d}"]`);
    await b.clickAt('.quiz .pad [data-k="go"]');
    a = await settle(8);
    eq([a.length, a[7] && a[7].id, a[7] && a[7].answer], [8, id, product(id)], `${name}: the on-screen number pad and GO still work`);
    // 9. digits clicked on the pad, then Enter on the keyboard (a pad key has focus from the click): the answer is sent as typed
    id = await quizFact();
    for (const d of String(product(id))) await b.clickAt(`.quiz .pad [data-k="${d}"]`);
    await key('Enter');
    a = await settle(9);
    eq([a.length, a[8] && a[8].id, a[8] && a[8].answer], [9, id, product(id)], `${name}: digits clicked on the pad and Enter on the keyboard store exactly that answer`);
    eq(a.filter((x) => x.answer === null).length, 3, `${name}: only the three deliberate skips are stored as skipped`);
  }
  // V1-01 and its two notes (round 2): Tab onto a pad key with digits typed, a held Enter on the skip button, and
  // Space on the skip button with digits typed. Runs after skipSuite, in the part and in the timed round.
  async function tabSuite(name, answers) {
    const base = (await answers()).length;
    const settle = async (want) => { await b.waitFor(`(${answers.page}).length === ${base + want}`, 4000).catch(() => {}); await b.wait(260); return (await answers()).slice(base); };
    const down = (k, autoRepeat) => b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k === ' ' ? 'Space' : k, windowsVirtualKeyCode: VK[k], text: k === 'Enter' ? '\r' : ' ', autoRepeat });
    const up = (k) => b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k === ' ' ? 'Space' : k, windowsVirtualKeyCode: VK[k] });
    let a, id;
    // 1. the verifier's steps: click "I don't know yet", Tab once (focus lands on pad key 1), type the answer, Enter
    await b.clickAt('.quiz [data-act="skip"]');
    a = await settle(1);
    await key('Tab');
    eq((await focused()).k, '1', `${name} V1-01: one Tab after the click puts focus on pad key 1`);
    id = await quizFact();
    await type(product(id));
    await key('Enter');
    a = await settle(2);
    eq([a.length, a[1] && a[1].id, a[1] && a[1].answer, await quizBox()], [2, id, product(id), ''], `${name} V1-01: with a pad key focused by Tab, a typed answer and Enter send the typed answer (no extra digit, nothing stuck)`);
    // 2. negative: the same pad key, nothing typed: Enter presses that key (a keyboard user's way to type), so does Space
    id = await quizFact();
    eq((await focused()).k, '1', `${name} V1-01: (pad key 1 still has focus)`);
    await key('Enter');
    eq([await quizBox(), (await settle(2)).length], ['1', 2], `${name} V1-01: Enter on a pad key reached with Tab, with nothing typed, presses that key`);
    await key(' ');
    eq([await quizBox(), (await answers()).length - base], ['11', 2], `${name} V1-01: Space on a pad key always presses that key`);
    await key('Backspace'); await key('Backspace');
    eq(await quizBox(), '', `${name} V1-01: (erased)`);
    // 3. Enter HELD on the skip button reached with Tab: one skip, however long it is held (repeats come 250 ms apart,
    //    longer than the pause between two questions)
    expect(await tabTo('.quiz [data-act="skip"]'), `${name} V1-01: Tab reaches "I don't know yet"`);
    id = await quizFact();
    await down('Enter', false);
    for (let i = 0; i < 4; i++) { await b.wait(250); await down('Enter', true); }
    await up('Enter');
    a = await settle(3); await b.wait(300);
    a = (await answers()).slice(base);
    eq([a.length, a[2] && a[2].id, a[2] && a[2].answer], [3, id, null], `${name} V1-01: Enter held down on the skip button skips one question, not several`);
    // 4. Space on the skip button while digits are typed: the typed answer is not thrown away; Enter then sends it
    id = await quizFact();
    eq((await focused()).act, 'skip', `${name} V1-01: (the skip button still has focus)`);
    await type(product(id));
    await key(' '); await b.wait(350);
    eq([(await answers()).length - base, await quizBox(), await quizFact()], [3, String(product(id)), id], `${name} V1-01: Space on the skip button with digits typed does nothing (the answer is kept)`);
    // W1-02: ...and it says why, on the screen and to a screen reader (it was a dead key with no feedback)
    const HINT = 'Press GO to send your answer, or clear it first.';
    const hintNow = () => b.js('const p = document.querySelector(".quiz-saved"), r = p.getBoundingClientRect(); return { text: p.textContent, role: p.getAttribute("role"), live: p.getAttribute("aria-live"), seen: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(p).visibility === "visible", size: parseFloat(getComputedStyle(p).fontSize) };');
    let hn = await hintNow();
    eq([hn.text, hn.role, hn.live, hn.seen, hn.size >= 14], [HINT, 'status', 'polite', true, true], `${name} W1-02: Space on "I don't know yet" with digits typed shows and announces a hint`);
    eq((await focused()).act, 'skip', `${name} W1-02: (focus stays on the button)`);
    //        the hint goes with the next key; erasing the digits makes the button work again (Space skips)
    await key('Backspace');
    eq((await hintNow()).text, '', `${name} W1-02: the hint goes with the next key`);
    await type(String(product(id)).slice(-1));
    eq(await quizBox(), String(product(id)), `${name} W1-02: (typed again)`);
    //        Space on "Save and leave" with digits typed: the same hint, and the quiz is not left
    expect(await tabTo('.quiz [data-act="leave"]'), `${name} W1-02: Tab reaches "Save and leave"`);
    await key(' '); await b.wait(350);
    hn = await hintNow();
    eq([hn.text, await b.js('return !!document.querySelector(".quiz");'), await quizBox(), (await answers()).length - base], [HINT, true, String(product(id)), 3], `${name} W1-02: Space on "Save and leave" with digits typed shows the hint; nothing is left or sent`);
    expect(await tabTo('.quiz [data-act="skip"]'), `${name} W1-02: (back on the skip button)`);
    await key('Enter');
    a = await settle(4);
    eq([a.length, a[3] && a[3].id, a[3] && a[3].answer], [4, id, product(id)], `${name} V1-01: and Enter sends the typed answer`);
    eq((await hintNow()).text !== HINT, true, `${name} W1-02: the hint is gone once the answer is sent`);
    //    ... with nothing typed, Space on the skip button still skips (as before)
    id = await quizFact();
    await key(' ');
    a = await settle(5);
    eq([a.length, a[4] && a[4].id, a[4] && a[4].answer], [5, id, null], `${name} V1-01: Space on the skip button with nothing typed skips`);
  }
  const runAnswers = (expr) => Object.assign(() => b.js(`return (${expr});`), { page: expr });

  // -- Quick Check (the end of the daily challenge)
  await open('#/daily');
  await b.waitFor('document.querySelector(".choose")');
  await seed((db) => { db.current.index = db.current.queue.length; db.current.game = 'derby'; });
  await open('#/daily');
  await b.waitFor('document.querySelector("[data-act=\\"start-check\\"]")');
  expect((await data()).current.check.length >= 10, 'Quick Check has at least ten questions');
  await b.clickAt('[data-act="start-check"]');
  await b.waitFor('document.querySelector(".quiz")');
  await skipSuite('Quick Check', runAnswers('__arcade.data().current.checkRun.answers'));

  // -- a part of the full assessment
  await seed(null);
  await open('#/assess');
  await b.clickAt('[data-act="part-0"]');
  await b.waitFor('document.querySelector(".quiz")');
  await skipSuite('Assessment part', runAnswers('__arcade.data().assessRun.answers'));
  await tabSuite('Assessment part', runAnswers('__arcade.data().assessRun.answers'));

  // -- the timed round
  await seed(null);
  await open('#/assess');
  await b.clickAt('[data-act="fluency"]');
  await b.waitFor('document.querySelector("[data-act=\\"start-clock\\"]")');
  await b.clickAt('[data-act="start-clock"]');
  await b.waitFor('window.__arcadeQuiz && __arcadeQuiz.state().running');
  const f0 = await focused();
  expect(f0.tag !== 'BODY', `Timed round: focus is on the question after "Start the clock" (${JSON.stringify(f0)})`);
  await skipSuite('Timed round', runAnswers('__arcade.data().assessRun.answers'));
  await tabSuite('Timed round', runAnswers('__arcade.data().assessRun.answers'));
  });

  await section('R-11', async () => {
  // ==== R-11. Keys in the games: Enter sends the typed answer whatever has focus; a focused pad key works ============
  await seed(null);
  await open('#/play/derby?facts=7x8,6x7,3x4,2x5,4x4');
  await asking();
  // R-57: when a game starts, keyboard focus is on the arcade's main region, not lost on the page body
  const start = await focused();
  eq([start.tag, start.id], ['MAIN', 'arcade'], 'R-57: when a game starts, focus is on the arcade region, not on BODY');
  await type(55); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  await b.clickAt('.coach-foot .btn');                       // "Hear it" keeps focus after a mouse click
  eq((await focused()).text.includes('Hear it'), true, 'R-11: (the Hear it button has focus after it is clicked)');
  const heard = (await spoken()).length;
  await type(56);
  eq((await st()).input, '56', 'R-11: digits typed on the keyboard still work with Hear it focused');
  await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 1', 3000).catch(() => {});
  eq([(await st()).answered, (await spoken()).length - heard <= 1], [1, true], 'R-11: with Hear it focused, Enter sends the typed answer (it does not replay the speech)');
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "6x7"', 9000);
  eq((await focused()).tag !== 'BODY', true, 'R-57: after the coach closes, focus is not left on BODY');
  await b.clickAt('.q-wrap .hear');                          // "Hear the question"
  await type(42); await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 2', 3000).catch(() => {});
  eq((await st()).answered, 2, 'R-11: with 🔈 Hear the question focused, Enter sends the typed answer');
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "3x4"', 9000);
  await b.clickAt('.hud .icon-btn:last-child');              // the sound button: now off
  eq((await data()).settings.muted, true, 'R-11: (the sound button was clicked: sound is off)');
  await type(12); await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 3', 3000).catch(() => {});
  eq([(await st()).answered, (await data()).settings.muted], [3, true], 'R-11: with the sound button focused, Enter sends the answer and does not switch the sound');
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "2x5"', 9000);
  // a pad key reached with Tab: Space and Enter press that key
  expect(await tabTo('.pad [data-k="1"]'), 'R-11: Tab reaches the number pad');
  await key(' ');
  eq((await st()).input, '1', 'R-11: Space on a focused pad key presses that key');
  await tabTo('.pad [data-k="0"]');
  await key('Enter');
  eq([(await st()).input, (await st()).phase], ['10', 'asking'], 'R-11: Enter on a focused pad key presses that key (it is not GO)');
  await tabTo('.pad [data-k="del"]'); await key(' ');
  eq((await st()).input, '1', 'R-11: Space on the focused Erase key erases');
  await key('0');
  expect(await tabTo('.pad [data-k="go"]'), 'R-11: Tab reaches GO once a number is typed');
  await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 4', 3000).catch(() => {});
  eq((await st()).answered, 4, 'R-11: Enter on the focused GO key sends the answer once');
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().count === 5', 9000);
  // digits clicked with the mouse, then Enter on the keyboard: send, do not type the last digit again
  const fifth = (await st()).fact;                           // (the missed fact comes back here)
  for (const d of String(product(fifth))) await b.clickAt(`.pad [data-k="${d}"]`);
  await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 5', 3000).catch(() => {});
  eq([(await st()).answered, (await history(fifth)).at(-1)[5]], [5, product(fifth)], 'R-11: digits clicked on the pad, then Enter on the keyboard: the answer is sent as typed');
  });

  await section('R-07 / R-47 + R-16', async () => {
  // ==== R-07 / R-47. Nothing that was scheduled happens while paused or hidden; time counts only on screen ==========
  const logLen = () => b.js('return { say: window.__speech.filter((x) => x.t === "speak").length, fx: __arcade.audioLog.length, started: window.__started.length };');
  for (const game of ['derby', 'galaxy', 'racers']) {
    await seed(null);
    await open(`#/play/${game}?facts=7x8,6x7`);
    await asking();
    await type(56); await key('Enter');
    await key('Escape');                                     // pause inside the celebration
    await b.waitFor('document.querySelector(".pause-card")');
    const p0 = await st(), l0 = await logLen();
    await b.wait(4000);
    const p1 = await st(), l1 = await logLen();
    eq([p0.phase, p1.phase, p1.fact, p1.count, p1.paused], ['judging', 'judging', '7x8', 1, true], `R-07 ${game}: paused in a celebration, the next question does not start behind the pause card`);
    eq([l1.say - l0.say, l1.fx - l0.fx, l1.started - l0.started], [0, 0, 0], `R-07 ${game}: and nothing is spoken or played while paused`);
    expect(p1.held >= 1, `R-07 ${game}: the next step is held, not lost (${p1.held} held)`);
    await key('Escape');                                     // Escape resumes
    await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "6x7"', 9000);
    await b.wait(1500);
    await type(42); await key('Enter');
    await b.waitFor('__arcadePlay.state().answered === 2', 3000);
    const h = (await history('6x7')).at(-1);
    expect(h[1] === 'i' && h[2] >= 1400 && h[2] < 4000 && h[6] >= 1400 && h[6] <= h[2], `R-07 ${game}: the answer time counts from when the question was shown: about 1.5 s thinking gives ms ${h[2]}, recall ${h[6]} (never 0)`);
  }
  // pause right after a wrong answer: the coach waits for the resume
  await seed(null);
  await open('#/play/derby?facts=7x8');
  await asking();
  await type(55); await key('Enter'); await key('Escape');
  await b.waitFor('document.querySelector(".pause-card")');
  const w0 = await logLen();
  await b.wait(3500);
  const w1 = await logLen();
  eq([await b.js('return document.querySelector(".coach").hidden;'), (await st()).phase, w1.say - w0.say, w1.fx - w0.fx], [true, 'judging', 0, 0], 'R-07: paused after a miss, the coach does not open or speak behind the pause card');
  await b.clickAt('.pause-card .btn-go');
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  eq(await b.js('return document.querySelector(".coach").hidden;'), false, 'R-07: after "Keep playing" the coach opens');
  // a hidden tab: the question was shown 1 s, the tab is away 3 s, the pause card is up 1 s more, then 1 s of thinking
  await seed(null);
  await open('#/play/derby?facts=6x7,7x8');
  await asking();
  await b.wait(1000);
  await hide(true);
  const v0 = await logLen(), c0 = (await st()).clock;
  await b.wait(3000);
  await hide(false);
  await b.wait(1000);
  const v1 = await st();
  eq([v1.paused, v1.phase, await count('.pause-card')], [true, 'asking', 1], 'R-07: a hidden tab pauses the game');
  expect(Math.abs(v1.clock - c0) < 30, `R-07: the game clock stands still while hidden and paused (${Math.round(v1.clock - c0)} ms in 4 s)`);
  await key('Escape');
  await b.wait(1000);
  await type(42); await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 1', 3000);
  const hv = (await history('6x7')).at(-1);
  expect(hv[2] >= 1900 && hv[2] < 3600, `R-07: 2 s on screen with 4 s away is recorded as about 2 s (${hv[2]} ms), not 6 s and not 0`);
  // hidden during a celebration: the next question is not asked or read aloud from a background tab
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "7x8"', 9000);
  await type(56); await key('Enter');
  await hide(true);
  const g0 = await logLen();
  await b.wait(3500);
  const g1 = await logLen(), gs = await st();
  eq([gs.phase, gs.count, g1.say - g0.say, g1.fx - g0.fx], ['judging', 2, 0, 0], 'R-07: with the tab hidden in a celebration, nothing more is asked, played or spoken');
  await hide(false);
  // R-47: pausing as a part ends does not skip the next part's intro card
  await seed(null);
  await open('#/daily');
  await b.waitFor('document.querySelector(".choose")');
  await seed((db) => {
    const q = db.current.queue, i = q.findIndex((x, n) => n + 1 < q.length && q[n + 1].part !== x.part);
    db.current.index = i; db.current.game = 'derby'; db.current.intros = { [q[i].part]: 1 };
  });
  await open('#/daily');
  await asking();
  const cur = (await data()).current, at = cur.index, nextPart = cur.queue[at + 1].part;
  expect(nextPart !== cur.queue[at].part, 'R-47: (the question on screen is the last of its part)');
  await type(product(cur.queue[at].id)); await key('Enter');
  await key('Escape');
  await b.waitFor('document.querySelector(".pause-card")');
  await b.wait(3500);
  eq([(await st()).phase, (await st()).count], ['judging', 1], 'R-47: paused as a part ends, nothing moves on');
  await key('Escape');
  await b.waitFor('__arcadePlay.state().phase !== "judging"', 9000);
  eq([(await st()).phase, (await st()).count, await count('.intro-card')], ['intro', 1, 1], `R-47: after the resume the "${nextPart}" intro card is shown before its first question`);
  eq((await data()).current.intros[nextPart], undefined, 'R-47: and that intro is not marked as shown before it was seen');

  // ==== R-16 (pause part). Pause is modal: Tab stays inside, the game behind is inert, Escape resumes ===============
  eq((await focused()).cls.includes('btn-go'), true, 'R-16: the part intro card takes focus');
  for (let i = 0; i < 4; i++) await key('Tab');
  expect(await b.js('return document.querySelector(".overlay").contains(document.activeElement);'), 'R-16: Tab stays inside the part intro card');
  eq(await b.js('return [".hud", ".stage", ".dock"].map((s) => document.querySelector(s).hasAttribute("inert"));'), [true, true, true], 'R-16: the game behind the intro card is inert');
  await key('Enter');                                        // "Keep going"
  await asking();
  eq([await b.js('return [".hud", ".stage", ".dock"].some((s) => document.querySelector(s).hasAttribute("inert"));'), (await focused()).tag !== 'BODY'], [false, true], 'R-16 / R-57: after the intro the game can be used again and focus is not on BODY');
  await tabTo('.pad [data-k="5"]');
  await key('Escape');
  await b.waitFor('document.querySelector(".pause-card")');
  eq(await b.js('return [".hud", ".stage", ".dock"].map((s) => document.querySelector(s).hasAttribute("inert"));'), [true, true, true], 'R-16: paused, the game behind the card is inert');
  const inCard = [];
  for (let i = 0; i < 14; i++) { await key('Tab'); inCard.push(await b.js('return document.querySelector(".overlay").contains(document.activeElement);')); }
  for (let i = 0; i < 9; i++) { await key('Tab', { shift: true }); inCard.push(await b.js('return document.querySelector(".overlay").contains(document.activeElement);')); }
  eq(inCard.every(Boolean), true, 'R-16: Tab and Shift+Tab never leave the pause card (23 presses)');
  await b.js('document.querySelector(".icon-btn").click(); document.querySelector(".icon-btn").click();');   // the Pause button behind the card
  eq(await count('.pause-card'), 1, 'R-16: the pause card cannot be opened twice');
  const inputBefore = (await st()).input;
  await key('7'); await key('8');
  eq([(await st()).input, (await st()).phase, (await st()).paused], [inputBefore, 'asking', true], 'R-16: typed digits do not reach the game behind the pause card');
  await key('Escape');
  await b.waitFor('!__arcadePlay.state().paused');
  const back = await focused();
  eq([back.k, await b.js('return document.querySelector(".overlay").hidden;'), await b.js('return [".hud", ".stage", ".dock"].some((s) => document.querySelector(s).hasAttribute("inert"));')], ['5', true, false], 'R-16: Escape resumes, the card closes and focus goes back to where it was');
  });

  await section('R-27', async () => {
  // ==== R-27. Practice time is real time, whatever the frame rate; a celebration is finished before the next question
  for (const game of ['derby', 'racers']) {
    await seed(null);
    await open('#/');
    await b.js('window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 200); window.cancelAnimationFrame = clearTimeout;');   // 5 frames a second
    await b.js(`location.hash = '#/play/${game}?facts=3x4,6x7';`);
    await asking();
    const total = () => b.js('return Object.values(__arcade.data().days).reduce((n, d) => n + d.activeMs, 0);');
    const m0 = await total(), t0 = Date.now();
    await b.wait(3000);
    const m1 = await total(), wall = Date.now() - t0;
    expect((m1 - m0) / wall > 0.9 && (m1 - m0) / wall < 1.1, `R-27 ${game}: at 5 frames a second practice time is still real time (${Math.round(m1 - m0)} of ${wall} ms)`);
    const end = await b.js(`for (const d of '12') document.querySelector('.pad [data-k="' + d + '"]').click(); document.querySelector('.pad [data-k="go"]').click();
      let last = null; const t0 = performance.now();
      return await new Promise((r) => { const id = setInterval(() => { const s = __arcadePlay.state(); if (s.count > 1 || performance.now() - t0 > 9000) { clearInterval(id); r(last); } else last = s.scene; }, 5); });`);
    if (game === 'derby') eq(end.ballShown, false, 'R-27 derby: at 5 frames a second the ball has left the screen before the next pitch (the hit is not cut off)');
    else eq(end.turbo, 0, 'R-27 racers: at 5 frames a second the turbo boost has finished before the next question');
  }
  });

  await section('R-35', async () => {
  // ==== R-35. Practice minutes stop counting 60 s after the last key press, click or tap ============================
  await seed(null);
  await open('#/');
  // A page clock that the test can move forward, so two minutes of "nothing happens" take a few seconds here.
  await b.js('const real = performance.now.bind(performance); let skew = 0; performance.now = () => real() + skew; window.__skip = (ms) => { skew += ms; };');
  await b.js('location.hash = "#/play/derby?facts=3x4,6x7";');
  await asking();
  {
    const total = () => b.js('return Object.values(__arcade.data().days).reduce((n, d) => n + d.activeMs, 0);');
    const frames = (n) => b.js(`for (let i = 0; i < ${n}; i++) await new Promise((r) => requestAnimationFrame(r));`);
    await key('1');                                          // the last input
    const m0 = await total();
    for (let i = 0; i < 150; i++) { await b.js('window.__skip(800);'); await frames(2); }   // 120 s with a question up and no input
    const m1 = await total();
    expect(m1 - m0 > 57000 && m1 - m0 < 63000, `R-35: with a question up and no input for 2 minutes, 60 s of practice are counted (${Math.round((m1 - m0) / 1000)} s)`);
    await b.js('window.__skip(800);'); await frames(3);
    eq(Math.round(await total() - m1), 0, 'R-35: and nothing more is added while idle');
    await key('2'); await frames(2);
    await b.js('window.__skip(800);'); await frames(3);
    expect(await total() - m1 > 700, 'R-35: the next key press starts the count again');
    await b.js('window.__skip(600000);'); await frames(3);
    expect(await total() - m1 < 3000, `R-35: one long gap (a sleeping device) adds at most a second (${Math.round(await total() - m1)} ms)`);
  }
  });

  await section('R-30', async () => {
  // ==== R-30. The "mastered!" toast names the fact that was mastered ===============================================
  await seed(null);
  await open('#/');
  await seed((db) => {
    const y = new Date(Date.now() - 86400000), yk = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    db.facts['6x7'] = { id: '6x7', attempts: 2, firstCorrect: 2, independentCorrect: 2, incorrect: 0, assisted: 0, rtCount: 2, rtTotal: 4000, rtLast: 2000, rtBest: 2000, lastPracticed: Date.now() - 86400000, nextReview: 0, level: 1, streak: 2, runDays: [yk], runMixed: 2, indDays: [yk], mixedCorrect: 2, mastered: false, masteredAt: 0, lapses: 0, lastKind: 'independent', history: [] };
  });
  await open('#/play/derby?facts=6x7,9x9');
  await asking();
  await type(42); await key('Enter');
  await b.wait(465);                                         // typing ahead is allowed from 450 ms; the toast shows at 500 ms
  await key('8');
  const ahead = (await st()).fact;
  await b.waitFor('document.querySelector(".toast").textContent.includes("mastered")', 3000).catch(() => {});
  eq([(await data()).facts['6x7'].mastered, ahead, await text('.toast')], [true, '9x9', '⭐ 6 × 7 mastered!'], 'R-30: typing ahead to the next question, the toast still names the mastered fact');
  expect((await b.js('return document.querySelector(".play > .sr-only[role=status]").textContent;')).includes('6 × 7 mastered'), 'R-30: and so does the screen-reader announcement');
  });

  await section('R-41 + R-18', async () => {
  // ==== R-41. Recall time is measured to the first key of the answer that was sent ==================================
  await seed(null);
  await open('#/play/derby?facts=7x8');
  await asking();
  await key('9'); await key('Backspace');                    // a digit typed at once and erased
  eq(Number.isNaN((await st()).keyMs) || (await st()).keyMs === null, true, 'R-41: erasing the whole answer clears the first-key time');
  await b.wait(1500);
  await type(56); await key('Enter');
  await b.waitFor('__arcadePlay.state().answered === 1', 3000);
  const r41 = (await history('7x8')).at(-1);
  expect(r41[6] >= 1400 && r41[6] <= r41[2], `R-41 game: a digit erased, then 1.5 s of thinking: recall time is ${r41[6]} ms (answer time ${r41[2]} ms)`);
  await seed(null);
  await open('#/assess');
  await b.clickAt('[data-act="part-0"]');
  await b.waitFor('document.querySelector(".quiz")');
  const qid = await quizFact();
  await key('9'); await key('Backspace');
  await b.wait(1500);
  await type(product(qid)); await key('Enter');
  await b.waitFor('__arcade.data().assessRun.answers.length === 1 && document.querySelector(".quiz-count").textContent === "Question 2 of 24"', 3000);
  const r41q = (await history(qid)).at(-1);
  expect(r41q[6] >= 1400 && r41q[6] <= r41q[2], `R-41 test: a digit erased, then 1.5 s of thinking: recall time is ${r41q[6]} ms (answer time ${r41q[2]} ms)`);

  // ==== R-18. Each test question is announced in a polite live region ==============================================
  {
    const live = () => b.js('const el = document.querySelector(".quiz [data-live=\\"question\\"]"); return el ? { text: el.textContent, live: el.getAttribute("aria-live"), role: el.getAttribute("role"), inCard: !!el.closest("[hidden]") } : null;');
    const id2 = await quizFact(), [qa, qb] = id2.split('x');
    await b.waitFor('(document.querySelector(".quiz [data-live=\\"question\\"]") || {}).textContent', 2000).catch(() => {});
    const lv = await live();
    eq(lv && [lv.text, lv.live, lv.role], [`Question 2 of 24: ${qa} times ${qb}`, 'polite', 'status'], 'R-18: the question is in a polite live region ("Question 2 of 24: a times b")');
    await type(product(id2)); await key('Enter');
    await b.waitFor('__arcade.data().assessRun.answers.length === 2 && document.querySelector(".quiz-count").textContent === "Question 3 of 24"', 3000);
    const id3 = await quizFact(), [qc, qd] = id3.split('x');
    await b.waitFor(`(document.querySelector(".quiz [data-live=\\"question\\"]") || {}).textContent === ${JSON.stringify(`Question 3 of 24: ${qc} times ${qd}`)}`, 2000).catch(() => {});
    eq(((await live()) || {}).text, `Question 3 of 24: ${qc} times ${qd}`, 'R-18: and the next question is announced when it appears');
    expect(!/right|wrong|correct/i.test(((await live()) || {}).text || ''), 'R-18: the announcement never says right or wrong');
  }
  });

  await section('R-56 + R-60', async () => {
  // ==== R-56. The revealed answer in coaching is announced =========================================================
  await seed(null);
  await open('#/play/derby?facts=7x8');
  await asking();
  const liveText = () => b.js('return document.querySelector(".play > .sr-only[role=status]").textContent;');
  await type(55); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses === 1', 8000);
  const first = await liveText();
  expect(first.length > 10 && !/\b56\b/.test(first), `R-56: after the first miss the announcement gives the strategy without the answer ("${first}")`);
  await type(54); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses === 2', 8000);
  const second = await liveText();
  eq([await b.js('return document.querySelector(".coach").dataset.reveal;'), second.includes('7 times 8 equals 56'), second.includes(await text('.coach-steps .final'))], ['true', true, true], `R-56: when the coach reveals the answer, the announcement says it ("${second}")`);

  // ==== R-60. Hear buttons with sound off, and in landscape ========================================================
  await b.clickAt('.hud .icon-btn:last-child');              // sound off
  eq((await data()).settings.muted, true, 'R-60: (sound is off)');
  const s0 = (await spoken()).length;
  await b.clickAt('.coach-foot .btn');
  const sp1 = (await spoken()).slice(s0);
  eq([sp1.length, sp1[0] && sp1[0].text.includes('7 times 8 equals 56'), sp1[0] && sp1[0].volume > 0, (await data()).settings.muted], [1, true, true, true], 'R-60: with sound off, pressing "Hear it" still speaks that one line, and sound stays off');
  await type(56); await key('Enter');
  await b.waitFor('!window.__arcadePlay || __arcadePlay.state().phase !== "retry"', 4000);
  await seed((db) => { db.settings.muted = true; });
  await b.viewport(667, 375, true);
  await open('#/play/galaxy?facts=6x7,7x8');
  await asking();
  await b.wait(300);
  eq((await spoken()).length, 0, 'R-60: with sound off, questions are not read aloud by themselves');
  const hb = await b.js('const r = document.querySelector(".q-wrap .hear").getBoundingClientRect(), d = document.querySelector(".dock").getBoundingClientRect(), p = document.querySelector(".pad").getBoundingClientRect(); return { w: r.width, h: r.height, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, padIn: p.bottom <= innerHeight + 0.5 && p.right <= innerWidth + 0.5, dockIn: d.bottom <= innerHeight + 0.5, scroll: document.documentElement.scrollWidth <= innerWidth };');
  eq([hb.w >= 44, hb.h >= 44, hb.inView, hb.padIn, hb.dockIn, hb.scroll], [true, true, true, true, true, true], `R-60: the Hear the question button is on screen in landscape (667 x 375), at least 44 px, and the pad still fits (${JSON.stringify(hb)})`);
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 1, y: 1 }] }).catch(() => {});
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
  await b.js('document.querySelector(".q-wrap .hear").click();');
  const sp2 = await spoken();
  eq([sp2.length, sp2[0] && sp2[0].text], [1, '6 times 7'], 'R-60: pressed there with sound off, it reads the question');
  await b.viewport(1280, 800, false);
  });

  await section('R-34', async () => {
  // ==== R-34. Only a voice on the device itself is ever used =======================================================
  eq(await count('script[src*="natural-voice"]'), 0, 'R-34: the arcade page does not load the shared voice script (which prefers online voices)');
  await seed(null);
  await session('audit-voices', 'both');
  await open('#/play/derby?facts=7x8,6x7');
  await asking();
  await b.clickAt('.pad [data-k="5"]'); await b.clickAt('.pad [data-k="5"]'); await b.clickAt('.pad [data-k="go"]');
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  await b.clickAt('.coach-foot .btn'); await b.clickAt('.q-wrap .hear');
  const both = await spoken();
  expect(both.length >= 3, `R-34: (narration ran: ${both.length} lines)`);
  eq([...new Set(both.map((x) => `${x.voice}/${x.local}`))], ['Device Voice/true'], 'R-34: with an online default voice and a device voice on offer, every line uses the device voice');
  eq((await b.js('return __arcade.audio();')).voice, 'Device Voice', 'R-34: the arcade reports the device voice as its voice');
  await seed(null);
  await session('audit-voices', 'online');
  await open('#/play/derby?facts=7x8,6x7');
  await asking();
  await b.clickAt('.q-wrap .hear');
  expect(((await text('.toast')) || '').includes('no voice'), 'R-34 / R-60: a Hear button then says kindly that this device has no voice');
  await type(56); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "6x7"', 9000);
  eq([(await spoken()).length, (await st()).answered, (await b.js('return __arcade.audio();')).voice], [0, 1, null], 'R-34: with only an online voice, nothing is spoken and the game plays on');
  await session('audit-voices', null);
  });

  await section('R-67', async () => {
  // ==== R-67. Sound set-up that fails is handled: no script errors, no contexts left open ==========================
  {
    const errs = b.errors.length;
    await seed(null);
    await open('#/');
    await b.js('window.__resumes = 0; const AC = window.AudioContext; window.AudioContext = class extends AC { get state() { return "suspended"; } resume() { window.__resumes++; return Promise.reject(new DOMException("not allowed", "NotAllowedError")); } };');
    await b.js('location.hash = "#/play/derby?facts=3x4,6x7";');
    await asking();
    await type(12); await key('Enter');
    await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "6x7"', 9000);
    await b.wait(200);
    eq([await b.js('return window.__resumes > 0;'), b.errors.slice(errs)], [true, []], 'R-67: a browser that refuses to start sound causes no script errors');
    await open('#/');
    await b.js('window.__made = 0; window.__closed = 0; const AC = window.AudioContext; window.AudioContext = class extends AC { constructor() { super(); window.__made++; } createBuffer() { throw new Error("no buffers"); } close() { window.__closed++; return super.close(); } };');
    await b.js('location.hash = "#/play/derby?facts=3x4,6x7";');
    await asking();
    for (let i = 0; i < 5; i++) { await key('1'); await key('Backspace'); }
    await type(12); await key('Enter');
    await b.waitFor('__arcadePlay.state().phase === "asking" && __arcadePlay.state().fact === "6x7"', 9000);
    eq([await b.js('return [window.__made, window.__closed];'), b.errors.slice(errs)], [[1, 1], []], 'R-67: when sound set-up throws, the one context is closed and no new one is opened on every key (13 key presses)');
  }
  });

  await section('Round 2', async () => {
  // ==== Round 2 (independent verification): V4-06, V3-09, V3-07, V3-08 ================================================
  const right = async () => { const s0 = await st(); await type(product(s0.fact)); await key('Enter'); await b.waitFor(`!window.__arcadePlay || (__arcadePlay.state().count > ${s0.count} && __arcadePlay.state().phase === 'asking')`, 20000); };
  const missThenRight = async () => {
    const s0 = await st();
    await type(product(s0.fact) + 1); await key('Enter');
    await b.waitFor('__arcadePlay.state().phase === "retry"', 10000);
    await type(product(s0.fact)); await key('Enter');
    await b.waitFor(`!window.__arcadePlay || (__arcadePlay.state().count > ${s0.count} && __arcadePlay.state().phase === 'asking')`, 20000);
  };
  const tiles = () => b.js('return Object.fromEntries([...document.querySelectorAll(".done .tile")].map((t) => [t.querySelector("small").textContent, t.querySelector("b").textContent]));');
  // ---- V4-06: nine misses, a reload before question 10, one right answer: not a win
  await seed(null);
  await open('#/play/racers'); await asking();
  for (let i = 0; i < 9; i++) await missThenRight();
  const before = (await st()).scene;
  eq([(await st()).n, before.asked], [10, 10], 'V4-06: (question 10 of 10 is on screen after nine misses)');
  await open('#/play/racers'); await asking();
  const after = (await st()).scene;
  eq([(await st()).n, after.rivals, after.race], [10, before.rivals, 1], 'V4-06: after a reload it is still question 10, and the rivals are where they were (not back at the start)');
  expect(after.me > 0 && after.me <= before.me && after.place === before.place && after.place > 1, `V4-06: the learner's car is where the nine helped answers left it (${after.me}, place ${after.place})`);
  await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  let d = await data();
  eq([(await tiles()).Wins, (await tiles()).Place !== '1st', d.profile.counters.wins, d.profile.counters.races, !!d.profile.trophies.checkered], ['0', true, 0, 1, false], 'V4-06: nine misses, a reload and one right answer finish the race truthfully: no win, no Checkered Flag');
  // ---- the other side: every answer right, with a reload in the middle: still a win, and the streak carried on
  await seed(null);
  await open('#/play/racers'); await asking();
  for (let i = 0; i < 5; i++) await right();
  const mid = await st();
  await open('#/play/racers'); await asking();
  eq([(await st()).n, (await st()).streak, (await st()).scene.me, (await st()).scene.rivals], [6, mid.streak, mid.scene.me, mid.scene.rivals], 'V4-06: a reload after five right answers keeps the race and the streak');
  for (let i = 0; i < 5; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  d = await data();
  eq([(await tiles()).Wins, (await tiles()).Place, d.profile.counters.wins, !!d.profile.trophies.checkered], ['1', '1st', 1, true], 'V4-06: a child who answers everything right wins although the page was reloaded');
  // ---- V3-09: one fact named ten times: no race win and no trophy from typing one answer ten times
  await seed(null);
  await open('#/play/racers?facts=' + Array(10).fill('7x8').join(',')); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  d = await data();
  eq([(await tiles()).Wins, d.profile.counters.wins, d.profile.counters.races, Object.keys(d.profile.trophies).sort(), d.profile.counters.correct], ['0', 0, 1, ['first-hit'], 1], 'V3-09: one fact answered ten times by address wins no race and earns no trophy beyond the first answer');
  // ---- V3-09: the same one-fact address opened again and again: the first-answer stars are paid once a day
  await seed(null);
  const stars = async () => (await data()).profile.stars;
  await open('#/play/derby?facts=6x7'); await asking();
  await right();
  const first = await stars();
  const got = [];
  for (let i = 0; i < 3; i++) { const s0 = await stars(); await open('#/play/derby?facts=6x7'); await asking(); await right(); got.push((await stars()) - s0); }
  eq([first, got, (await data()).profile.counters.correct, (await data()).facts['6x7'].level], [10, [2, 2, 2], 1, 2], 'V3-09: a one-fact address pays 10 stars the first time that day and 2 for each reload after it (answer counter and review level do not climb)');
  //      negative: an ordinary round, and ten different facts named by address, are paid as always
  await seed(null);
  await open('#/play/derby?facts=2x2,2x3,2x4,2x5,3x3,3x4,3x5,4x4,4x5,5x5'); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  d = await data();
  eq([d.profile.counters.correct, d.profile.counters.bestStreak, d.profile.stars >= 130, Object.values(d.facts).every((f) => f.level === 2)], [10, 10, true, true], 'V3-09: ten different facts named by address earn full stars, the streak and their levels');
  // ---- W1-04: ten DIFFERENT named facts are an ordinary round even when each was answered alone earlier that day:
  //      full stars, the streak and the race (round 2 called it a drill: 2 stars each, streak 0, 4th place).
  const TEN = '2x2,2x3,2x4,2x5,3x3,3x4,3x5,4x4,4x5,5x5';
  // (stars for the answers themselves: a round goal met on the way pays its own 15, taken off here)
  const raceTen = async () => { await open('#/play/racers?facts=' + TEN); await asking(); const s0 = (await data()).profile; let streak = 0; for (let i = 0; i < 10; i++) { await right(); const s = await st(); if (s) streak = Math.max(streak, s.streak); } await b.waitFor('document.querySelector(".done")', 15000); const p = (await data()).profile; return { stars: p.stars - s0.stars - 15 * ((p.counters.missions || 0) - (s0.counters.missions || 0)), wins: p.counters.wins - s0.counters.wins, correct: p.counters.correct - s0.counters.correct, best: p.counters.bestStreak, place: (await tiles()).Place }; };
  await seed(null);
  await open('#/play/derby?facts=' + TEN); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  // the same day, those ten facts as they are after any other practice (a daily challenge, an ordinary round): answered
  // alone today, and not yet paid as facts named in an address
  await seed('(db) => { delete db.namedPaid; }');
  await open('#/'); await b.waitFor('document.querySelector(".home")');
  d = await data();
  expect(Object.values(d.facts).length === 10 && Object.values(d.facts).every((f) => f.lastKind === 'independent' && f.runDays.length === 1), 'W1-04: (all ten facts were answered alone earlier today)');
  let ten = await raceTen();
  eq([ten.stars, ten.wins, ten.place, ten.correct, ten.best], [130, 1, '1st', 10, 10], `W1-04: ten different named facts already answered alone today: full stars (${ten.stars}), a streak of 10, the race won`);
  eq(Object.values((await data()).facts).map((f) => f.level), Array(10).fill(2), 'W1-04: (their review levels still rise at most once a day by address: the named rule is unchanged)');
  // Edge: the same ten-fact address opened again: the first-answer stars were paid once today (2 each now), but it is
  // still not a drill: the streak runs and the race is won by ten right answers.
  ten = await raceTen();
  eq([ten.stars, ten.wins, ten.place, ten.correct, ten.best], [20 + 0, 1, '1st', 0, 10], 'W1-04: the same address again that day pays 2 stars an answer, counts no answer trophy, and is still a real race');
  // ---- Galaxy's end screen agrees with its counter in a repeated-fact round (it said "Blasted 10", the counter rose by 1)
  await seed(null);
  await open('#/play/galaxy?facts=' + Array(10).fill('7x8').join(',')); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  d = await data();
  eq([(await tiles()).Blasted, d.profile.counters.asteroids, d.profile.counters.correct], ['1', 1, 1], 'one fact ten times in Galaxy: the end screen says Blasted 1, as the counter does');
  //      negative: ten different facts in Galaxy are all counted
  await seed(null);
  await open('#/play/galaxy?facts=' + TEN); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  d = await data();
  eq([(await tiles()).Blasted, d.profile.counters.asteroids], ['10', 10], 'ten different facts in Galaxy: Blasted 10 on the end screen and in the counter');
  // ---- W1-05: a toast still waiting its turn when the round ends is shown on the end screen
  //      (ten right in Racers: "Unstoppable" and "Checkered Flag" are earned on the last answer; only the first had time)
  await seed(null);
  await open('#/play/racers'); await asking();
  for (let i = 0; i < 9; i++) await right();
  await b.js('window.__toasts = []; new MutationObserver(() => { const s = document.querySelector(".toast span"); if (s && !window.__toasts.includes(s.textContent)) window.__toasts.push(s.textContent); }).observe(document.querySelector(".toast"), { childList: true, subtree: true });');
  const s9 = await st(); await type(product(s9.fact)); await key('Enter');
  await b.waitFor('document.querySelector(".done")', 15000);
  const shownToasts = await b.js('return window.__toasts;');
  const earned = await b.js('const u = document.querySelector(".done .earned"); return u ? { role: u.getAttribute("role"), items: [...u.querySelectorAll("li")].map((li) => li.textContent), inView: u.getBoundingClientRect().top >= 0 && u.getBoundingClientRect().bottom <= innerHeight } : null;');
  d = await data();
  expect(!!d.profile.trophies.checkered && !!earned, `W1-05: the Checkered Flag was earned on the last answer and the end screen has a list of what was just earned (${JSON.stringify(earned)})`);
  expect(shownToasts.concat(earned.items).some((t) => /Checkered Flag/.test(t)) && earned.items.some((t) => /Checkered Flag/.test(t)) && !shownToasts.some((t) => /Checkered Flag/.test(t)), `W1-05: the Checkered Flag toast had no time to show (${JSON.stringify(shownToasts)}), so the end screen says it (${JSON.stringify(earned.items)})`);
  eq([earned.items.filter((t) => shownToasts.includes(t)), earned.role, earned.inView], [[], 'status', true], 'W1-05: nothing already shown as a toast is repeated; the list is announced and on screen');
  //      negative: a round that ends with nothing waiting has no such list
  await seed(null);
  await open('#/play/derby?facts=' + Array(10).fill('7x8').join(',')); await asking();
  for (let i = 0; i < 10; i++) await right();
  await b.waitFor('document.querySelector(".done")', 15000);
  eq(await b.js('return document.querySelectorAll(".done .earned").length;'), 0, 'W1-05: a round with nothing left to say shows no list');
  // ---- V3-07: "mastered!" is not wiped out by a trophy earned on the same answer: the toasts take turns
  await seed(null);
  await open('#/'); await b.waitFor('document.querySelector(".home")');
  await seed((db) => {
    const day = (t) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const y = Date.now() - 86400000;
    db.facts['6x7'] = { id: '6x7', attempts: 2, firstCorrect: 2, independentCorrect: 2, incorrect: 0, assisted: 0, rtCount: 2, rtTotal: 4000, rtLast: 2000, rtBest: 2000, lastPracticed: y, nextReview: y, level: 3, streak: 2, runDays: [day(y)], runMixed: 1, indDays: [day(y)], mixedCorrect: 1, mastered: false, masteredAt: 0, lapses: 0, lastKind: 'independent', recallCount: 2, recallTotal: 3000, recallLast: 1500, openHelp: 0, history: [[y, 'i', 2000, 'derby', 1, 42, 1500], [y + 1000, 'i', 2000, 'derby', 1, 42, 1500]] };
  });
  await open('#/play/derby?facts=6x7,9x9'); await asking();
  await type(42); await key('Enter');
  const toast = () => b.js('return document.querySelector(".toast").textContent;');
  await b.waitFor('/mastered/.test(document.querySelector(".toast").textContent)', 4000);
  const t0 = Date.now();
  await b.wait(1300);
  eq([/6 × 7 mastered/.test(await toast()), (await data()).profile.trophies['first-hit'] > 0], [true, true], 'V3-07: 1.3 s after it appeared the "mastered" toast is still there, although a trophy was earned on the same answer');
  await b.waitFor('/Trophy: First Hit/.test(document.querySelector(".toast").textContent)', 6000);
  const gap = Date.now() - t0;
  expect(gap >= 2300 && gap < 4500, `V3-07: the trophy toast follows when the first one is over (${gap} ms later)`);
  const liveNow = await b.js('return document.querySelector(".play > .sr-only[role=status]").textContent;');
  expect(/Trophy: First Hit/.test(liveNow), `V3-07: and a screen reader is told each one in turn (${liveNow})`);
  // ---- V3-08: once the answer is shown, the voice reads the skip count as the card shows it
  await seed(null);
  await open('#/play/derby?facts=7x8'); await asking();
  await type(1); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses === 1', 10000);
  await type(2); await key('Enter');
  await b.waitFor('__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses === 2', 10000);
  await b.wait(200);
  const said = (await spoken()).map((x) => x.text).at(-1);
  const card = await b.js('return [...document.querySelectorAll(".coach-steps li")].map((li) => li.textContent);');
  eq([await b.js('return document.querySelector(".coach").dataset.strategy;'), card.includes('8, 16, 24, 32, 40, 48, 56'), said], ['skip', true, 'Count by 8, 7 times: 8, 16, 24, 32, 40, 48, 56. 7 times 8 equals 56.'], 'V3-08: on the reveal the voice reads the whole count, as the card shows it, with no "What comes next?"');
  await b.clickAt('.coach-foot button'); await b.wait(150);
  eq((await spoken()).map((x) => x.text).at(-1), 'Count by 8, 7 times: 8, 16, 24, 32, 40, 48, 56. 7 times 8 equals 56.', 'V3-08: "Hear it" says the same');
  });

  eq(b.errors, [], 'no script or console errors in the whole run');
  if (failed.length) { console.log(`math-arcade-audit-play.browser: ${failed.length} FAILED, ${checks} passed`); process.exitCode = 1; }
  else console.log(`math-arcade-audit-play.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close();
}
