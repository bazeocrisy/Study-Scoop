// Math Arcade (D60) in a real browser: the three games played from start to finish, the coach after a miss, the
// independent / assisted records, mastery across two days, the daily challenge (refresh, game switch, quick check),
// the assessment, the grown-up dashboard checked against the saved data, rewards, sound and motion settings, blocked
// storage and layouts from phone to desktop. SS_SHOTS=<folder> saves screenshots for review.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';
import * as E from '../games/math-arcade/engine.js';
import { simulate } from './lib/arcade-sim.js';

const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const SHOTS = process.env.SS_SHOTS;
const shot = async (name, settle = 500) => { if (SHOTS) { await b.wait(settle); await b.shot(path.join(SHOTS, `arcade-${name}.png`)); } };
const page = server.origin + BASE + 'games/math-arcade.html';
const KEY = 'studyscoop-math-arcade-v1', CLOCK = 'studyscoop-math-arcade-clock', DAY = 86400000;

// A recording stand-in for the browser voice, so narration can be checked without sound.
await b.initScript(`(() => {
  const log = []; window.__speech = log;
  const synth = { speaking: false, getVoices: () => [{ name: 'Test US', lang: 'en-US', voiceURI: 'test-us', localService: true }],
    speak(u) { log.push({ t: 'speak', text: u.text }); setTimeout(() => u.onend && u.onend(), 5); }, cancel() { log.push({ t: 'cancel' }); }, addEventListener() {} };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  let blocked = false; try { blocked = !!sessionStorage.getItem('block-storage'); } catch { /* about:blank has no storage */ }
  if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); }, configurable: true });
  // A spy on real Web Audio (PERF-15): every sound source that is started, with the master gain at that moment.
  window.__started = [];
  const AC = window.AudioContext;
  if (AC) {
    const cg = AC.prototype.createGain;
    AC.prototype.createGain = function () { const g = cg.call(this); if (!this.__first) { this.__first = g; window.__master = g; } return g; };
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
const saved = () => b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}));`);
// Change the saved data from a page of this site that is not running the arcade (the arcade saves again when its page closes).
const seed = async (fn) => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const product = (id) => { const [x, y] = id.split('x').map(Number); return x * y; };
const tap = (digits, pad = '.pad') => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('${pad} [data-k="' + d + '"]').click();`);
const go = () => b.js('document.querySelector(\'.pad [data-k="go"]\').click();');
const text = (sel) => b.js(`const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null;`);
const count = (sel) => b.js(`return document.querySelectorAll(${JSON.stringify(sel)}).length;`);
const click = (sel) => b.js(`document.querySelector(${JSON.stringify(sel)}).click();`);
const key = async (k) => {
  const vk = /^\d$/.test(k) ? 48 + Number(k) : { Enter: 13, Backspace: 8, Escape: 27 }[k] || 0;
  for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: /^\d$/.test(k) ? `Digit${k}` : k, windowsVirtualKeyCode: vk, text: type === 'keyDown' && /^\d$/.test(k) ? k : undefined });
};
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
/** Answer the question on screen: `wrong` wrong tries first (each brings the coach), then the correct answer. */
async function step({ wrong = 0 } = {}) {
  let s = await st();
  if (s.phase === 'intro') { await click('.intro-card .btn-go'); await b.waitFor('__arcadePlay.state().phase !== "intro"'); s = await st(); }
  const c = s.count, ans = product(s.fact);
  for (let i = 0; i < wrong; i++) { await tap(ans + 1); await go(); await b.waitFor(`__arcadePlay.state().phase === 'retry' && __arcadePlay.state().misses >= ${i + 1}`, 10000); }
  await tap(ans); await go();
  await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().phase === 'intro' || __arcadePlay.state().count > ${c} && ['asking', 'retry'].includes(__arcadePlay.state().phase)`, 15000);
  return s.fact;
}
const quiz = async (answerFor) => {
  for (;;) {
    const id = await b.js('const q = document.querySelector(".quiz"); return q ? q.dataset.fact : null;');
    if (!id) break;
    const n = await text('.quiz-count');
    const a = answerFor(id);
    if (a === null) await click('.quiz [data-act="skip"]'); else { await tap(a); await go(); }
    await b.waitFor(`!document.querySelector('.quiz') || document.querySelector('.quiz-count').textContent !== ${JSON.stringify(n)}`, 5000);
  }
};

try {
  // ---- A. Entry, home, settings ------------------------------------------------------------------------------------
  await b.viewport(1280, 800, false);
  await b.load(server.origin + BASE + 'index.html#math');
  expect(await b.js('return !!document.querySelector(\'.math-games a[href="games/math-arcade.html"]\');'), 'the Math page links to Math Arcade');
  eq(await count('.math-games a'), 3, 'and still links the two earlier fact games');
  await open();
  eq(await text('.hero-title'), 'MathQuest Arcade', 'home title');
  eq(await text('[data-act="daily"]'), 'Start Today\'s Challenge', 'one prominent challenge button');
  eq(await count('.game-card'), 4, 'four games (Basketball Shootout is the fourth)');
  expect(await b.js('return !!document.querySelector(\'a.ss-home[href="../index.html#week"]\');'), 'Study Scoop Home link');
  expect((await text('.meter')).includes('0 of 144 facts mastered'), 'mastery meter starts at 0 of 144');
  await shot('home');
  await click('[data-act="settings"]');
  eq(await count('[data-dialog="settings"] input'), 8, 'settings: sound, volume, narration, two paces, three motion choices');
  await click('[data-dialog="settings"] input[name="motion"][value="on"]');
  await click('[data-dialog="settings"] [data-act="close"]');
  eq((await saved()).settings.motion, 'on', 'less motion is saved');

  // ---- B. Home Run Derby: correct answers, keyboard, double-submit guard, full motion ---------------------------------
  await seed((db) => { db.settings.motion = 'off'; });
  await open('#/play/derby?facts=3x4,6x7,7x8,2x5');
  await asking();
  let s = await st();
  eq([s.fact, s.reduced, s.pace, s.scene.stadium], ['3x4', false, 'relaxed', 'stadium-sandlot'], 'derby starts with the first fact, full motion, relaxed pace');
  eq(await text('.q-fact'), '3 × 4', 'large question');
  const x1 = s.scene.ballX; await b.wait(500);
  expect((await st()).scene.ballX < x1, 'the pitched ball travels toward the batter');
  expect(await b.js('const c = document.querySelector(".stage-canvas"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 997) seen.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return seen.size > 20;'), 'the stadium is drawn (many colors on the canvas)');
  expect(await b.js('return document.querySelector(".pad .key-go").disabled;'), 'GO is off until a number is typed');
  await key('Enter');
  eq((await st()).phase, 'asking', 'Enter with no answer does nothing');
  for (const k of ['a', '-', '.']) await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, text: k });
  eq((await st()).input, '', 'letters and symbols are ignored');
  for (const k of ['1', '2', '3', '4']) await key(k);
  eq((await st()).input, '123', 'at most three digits');
  for (let i = 0; i < 3; i++) await key('Backspace');
  await key('1'); await key('2');
  eq(await text('.q-ans'), '12', 'typed answer shows in the box');
  await shot('derby-ask', 300);
  // Two Enters and two GO clicks at once: scored once.
  await b.js('const go = document.querySelector(".pad .key-go"); go.click(); go.click(); for (let i = 0; i < 2; i++) window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));');
  await b.wait(250);
  let db = await saved();
  eq([db.facts['3x4'].attempts, db.facts['3x4'].independentCorrect, db.facts['3x4'].history.length], [1, 1, 1], 'a double tap is scored once');
  eq(db.profile.stars, 10, '10 stars for an independent answer');
  expect((await text('.banner strong')).length > 3, 'a hit banner shows');
  expect((await st()).scene.runs >= 1, 'the scoreboard runs go up');
  await shot('derby-hit', 350);
  await b.waitFor('__arcadePlay.state().count === 2 && __arcadePlay.state().phase === "asking"', 12000);
  eq((await st()).fact, '6x7', 'next pitch');
  eq(await text('[data-chip="streak"] b'), '1', 'streak chip');

  // ---- C. A miss: the coach, a second miss, an assisted answer, and the fact comes back ------------------------------
  await step();                                         // 6x7 correct
  eq((await st()).fact, '7x8', '7 x 8 is up');
  await tap(54); await go();
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  db = await saved();
  eq([db.facts['7x8'].attempts, db.facts['7x8'].incorrect, db.facts['7x8'].independentCorrect, db.facts['7x8'].history[0][5]], [1, 1, 0, 54], 'the miss is recorded with the answer given');
  expect(await b.js('return !document.querySelector(".coach").hidden;'), 'the coach appears');
  expect(/try|effort|swing|close|Thanks/i.test(await text('.coach-kind')), 'the attempt is acknowledged kindly');
  eq(await text('.coach h2'), 'Break 7 into 5 and 2', 'a strategy is named');
  eq(await b.js('return [...document.querySelectorAll(".coach-steps li")].map((li) => li.textContent);'), ['5 × 8 = 40', '2 × 8 = 16', '40 + 16 = ?'], 'the steps, with the last one left to finish');
  eq(await count('.coach-viz svg .dot'), 56, 'the array picture has 7 rows of 8 dots');
  eq(await text('.coach-try'), 'Your turn: 7 × 8 = ?', 'he is asked to try again');
  expect(!(await b.js('return document.querySelector(".coach").textContent;')).includes('56'), 'the answer is not given away on the first miss');
  eq(await text('[data-chip="streak"] b'), '0', 'the streak resets');
  await shot('derby-coach');
  await click('.coach .btn-small');
  expect((await b.js('return window.__speech.filter((x) => x.t === "speak").map((x) => x.text);')).some((t) => /Break 7 into 5 and 2/.test(t)), '"Hear it" reads the strategy aloud');
  await tap(55); await go();
  await b.waitFor('__arcadePlay.state().misses === 2 && __arcadePlay.state().phase === "retry"', 8000);
  eq(await b.js('return document.querySelector(".coach").dataset.reveal;'), 'true', 'a second miss shows the whole solution');
  expect((await b.js('return document.querySelector(".coach-steps").textContent;')).includes('So 7 × 8 = 56.'), 'with the final line');
  expect(await b.js('return document.querySelector(".coach h2").textContent !== "Break 7 into 5 and 2";'), 'and a different strategy');
  await shot('derby-coach-2');
  await tap(56); await go();
  await b.wait(200);
  db = await saved();
  eq([db.facts['7x8'].attempts, db.facts['7x8'].firstCorrect, db.facts['7x8'].incorrect, db.facts['7x8'].assisted, db.facts['7x8'].independentCorrect, db.facts['7x8'].mastered], [1, 0, 2, 1, 0, false], 'the helped answer is assisted, never independent');
  eq(await text('.banner strong'), 'YOU WORKED IT OUT!', 'a supportive banner');
  eq(db.profile.stars, 10 + 10 + 2, 'a helped answer earns 2 stars');
  await b.waitFor('__arcadePlay.state().count === 4 && __arcadePlay.state().phase === "asking"', 12000);
  const order = [await step()];
  for (let i = 0; i < 3; i++) { s = await st(); if (!s) break; order.push(s.fact); if (s.fact === '7x8') break; await step(); }
  expect(order.includes('7x8') && order.indexOf('7x8') >= 2, `7 x 8 returns later among other questions (${order})`);
  await step();
  db = await saved();
  eq([db.facts['7x8'].attempts, db.facts['7x8'].independentCorrect, db.facts['7x8'].streak, db.facts['7x8'].mastered], [2, 1, 1, false], 'answered alone the second time: one independent answer, not mastered');
  // finish the round of 10
  while (await st()) await step();
  eq(await text('.done h1'), 'Round complete!', 'derby round plays to the end');
  db = await saved();
  eq(db.sessions.length, 1, 'the round is in the session history');
  eq([db.sessions[0].type, db.sessions[0].game, db.sessions[0].asked, db.sessions[0].assisted, db.sessions[0].incorrect], ['free', 'derby', 10, 1, 1], 'with its totals');
  expect(db.days[Object.keys(db.days)[0]].activeMs > 3000, 'practice time is counted');

  // ---- D. Mastery needs two days ------------------------------------------------------------------------------------
  await seed((db) => { db.settings.motion = 'on'; });
  await open('#/play/derby?facts=7x8,2x2,7x8,3x3,7x8');
  await asking();
  for (let i = 0; i < 5; i++) await step();
  db = await saved();
  eq([db.facts['7x8'].independentCorrect, db.facts['7x8'].streak, db.facts['7x8'].runDays.length, db.facts['7x8'].mastered], [4, 4, 1, false], 'four independent answers in one day are not mastery');
  await b.js(`sessionStorage.setItem(${JSON.stringify(CLOCK)}, String(${DAY}));`);
  await open('#/play/derby?facts=7x8');
  await asking();
  await step();
  await b.waitFor('document.querySelector(".toast") && /mastered/.test(document.querySelector(".toast").textContent)', 4000);
  eq(await text('.toast'), '⭐ 7 × 8 mastered!', 'the next day, one more independent answer masters the fact');
  db = await saved();
  eq([db.facts['7x8'].mastered, db.facts['7x8'].runDays.length, db.facts['8x7'] ? db.facts['8x7'].mastered : false], [true, 2, false], 'mastered on day two; 8 x 7 is its own fact');
  expect(E.meetsMastery(db.facts['7x8']), 'the saved record meets the engine rule');

  // ---- E. Math Galaxy: full round, sector warp, arcade pace ---------------------------------------------------------
  await seed((db) => { db.settings.pace = 'arcade'; db.settings.motion = 'off'; });
  await open('#/play/galaxy?facts=9x9');
  await asking();
  s = await st();
  eq([s.pace, s.scene.ship, s.scene.sector], ['arcade', 'ship-comet', 0], 'galaxy starts in sector 1 at arcade pace');
  const r1 = s.scene.rockX; await b.wait(1500);
  expect((await st()).scene.rockX < r1 && (await st()).scene.rockShown, 'the asteroid approaches');
  await shot('galaxy-ask', 200);
  await tap(81); await go();
  await b.wait(120);
  s = await st();
  expect(s.scene.particles > 20 && !s.scene.rockShown, 'a correct answer fires the blast and the asteroid explodes');
  eq(await text('.banner strong'), 'BLAST!', 'blast banner');
  await shot('galaxy-hit', 150);
  await seed((db) => { db.settings.motion = 'on'; db.settings.pace = 'relaxed'; });
  await open('#/play/galaxy');
  await asking();
  await step({ wrong: 1 });
  expect((await st()).scene.blasted === 1, 'a helped answer still destroys the asteroid');
  for (let i = 0; i < 7; i++) await step();
  s = await st();
  eq([s.scene.sector, s.scene.blasted], [1, 8], 'eight asteroids clear the sector and the ship warps to sector 2');
  expect((await text('.chips')).includes('Sector2'), 'the sector chip updates');
  while (await st()) await step();
  eq(await text('.done h1'), 'Round complete!', 'galaxy round plays to the end');
  eq((await saved()).profile.counters.sectors, 1, 'sector progress is saved');

  // ---- F. Multiplication Racers: the math decides the race ----------------------------------------------------------
  await open('#/play/racers');
  await asking();
  s = await st();
  eq([s.scene.me, s.scene.place, s.scene.finish], [0, 1, 1000], 'race start');
  await step();
  s = await st();
  eq(s.scene.me, 100, 'a correct answer is one full boost');
  expect(s.scene.rivals.every((r) => r > 50 && r < 100), `rivals move less than a boost (${s.scene.rivals})`);
  await step({ wrong: 1 });
  s = await st();
  eq(s.scene.me, 100 + 20 + 50, 'a miss gives a small push and the helped answer half a boost');
  await shot('racers-ask', 200);
  let raced = 2, over = false;
  // PERF-15: `over` used to be worked out and never checked. The race ends inside the last answer's celebration, so it
  // is watched from the page while the round plays (after the round the game is gone and cannot be asked).
  await b.js('window.__sawOver = false; const id = setInterval(() => { const z = window.__arcadePlay ? __arcadePlay.state() : null; if (!z) clearInterval(id); else if (z.scene.over) window.__sawOver = true; }, 10);');
  while (await st()) { await step(); raced++; const z = await st(); if (z && z.scene.over) over = true; }
  over = over || await b.js('return !!window.__sawOver;');
  eq(raced, 10, 'ten questions');
  expect(over, 'the race is finished when the ten-question round ends (R-28: it does not stop mid-race)');
  eq(await text('.done h1'), 'Round complete!', 'racers round plays to the end');
  // A perfect race is a win.
  await open('#/play/racers');
  await asking();
  let won = '', lead = true;
  while (await st()) {
    const z = await st(), c = z.count;
    await tap(product(z.fact)); await go();
    await b.wait(200);
    const now = await st(), words = await text('.banner strong');
    if (now && !now.scene.over && now.scene.me <= Math.max(...now.scene.rivals)) lead = false;
    if (words === 'YOU WIN THE RACE!') won = `question ${c}`;
    await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c} && __arcadePlay.state().phase === 'asking'`, 15000);
  }
  expect(lead, 'answering correctly keeps the lead');
  expect(won, `all-correct answers win the race (${won})`);
  db = await saved();
  eq([db.profile.counters.wins >= 1, db.profile.counters.races >= 1, !!db.profile.trophies.checkered], [true, true, true], 'the win and its trophy are saved');

  // ---- G. Today's challenge: build, resume after refresh (also mid-coaching), switch games, quick check ----------------
  await b.js(`sessionStorage.setItem(${JSON.stringify(CLOCK)}, String(${2 * DAY}));`);
  await seed((db) => { db.settings.size = 'short'; });
  await open();
  await click('[data-act="daily"]');
  await b.waitFor('document.querySelector(".choose")');
  eq(await count('.choose .game-card'), 4, 'the child picks the game (one of four)');
  db = await saved();
  const plan = db.current.queue.map((q) => `${q.part}:${q.id}`);
  const parts = [...new Set(db.current.queue.map((q) => q.part))];
  expect(parts.includes('missed') || parts.includes('warmup'), `the session has parts (${parts})`);
  expect(parts.includes('fresh') && parts.includes('mixed'), 'new facts and mixed practice are included');
  eq(db.current.check.length, 6, 'and a short independent check');
  const now2 = Date.now() + 2 * DAY;
  const due = Object.values(db.facts).filter((r) => !r.mastered && (r.level === 0 || r.lastKind !== 'independent')).map((r) => r.id);
  expect(due.every((id) => db.current.queue.some((q) => q.id === id && q.part === 'missed')), `every fact missed earlier is in Tricky Facts (${due})`);
  expect(db.current.queue.filter((q) => q.part === 'fresh').every((q) => !db.facts[q.id]), 'New Facts were never asked before');
  await click('.choose .game-card[data-game="derby"]');
  await b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "intro"');
  expect((await text('.intro-card h2')).length > 3, 'each part starts with a short card');
  await shot('daily-intro');
  for (let i = 0; i < 3; i++) await step();
  db = await saved();
  eq([db.current.index, db.current.game], [3, 'derby'], 'progress is saved after every question');
  await open();
  eq(await text('[data-act="daily"]'), 'Keep Going: Today\'s Challenge', 'after leaving, the button offers to continue');
  await click('[data-act="daily"]');
  await b.waitFor('window.__arcadePlay');
  s = await st();
  if (s.phase === 'intro') { await click('.intro-card .btn-go'); await asking(); s = await st(); }
  eq([s.n, s.scene.stadium], [4, 'stadium-sandlot'], 'a refresh resumes at the same question in the same game');
  // refresh in the middle of coaching
  const fid = s.fact; await tap(product(fid) + 1); await go();
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  const mid = await saved();
  const before = mid.current.queue.length; const helpedBefore = mid.facts[fid].assisted;
  await open('#/daily');
  await b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "retry"', 8000);
  s = await st();
  eq([s.fact, s.helped, s.n], [fid, true, 4], 'a refresh during coaching comes back to the same fact, still marked as helped');
  expect(await b.js('return !document.querySelector(".coach").hidden;'), 'with the coach open');
  await tap(product(fid)); await go();
  await b.wait(200);
  db = await saved();
  eq([db.facts[fid].assisted - helpedBefore, db.facts[fid].lastKind, db.current.queue.length, db.current.tally.incorrect], [1, 'assisted', before, 1], 'so it is assisted, counted once, and queued to return once');
  expect(db.current.queue.slice(db.current.index).some((q) => q.id === fid && q.part === 'again'), 'the fact is scheduled later in the session');
  await b.waitFor('__arcadePlay.state().phase === "asking" || __arcadePlay.state().phase === "intro"', 12000);
  // switch games from the pause menu
  await key('Escape');
  await b.waitFor('document.querySelector(".pause-card")');
  expect((await st()).paused, 'Escape pauses');
  await shot('pause');
  await b.js('[...document.querySelectorAll(".pause-card .btn")].find((x) => x.textContent === "Switch game").click();');
  await b.waitFor('document.querySelector(".choose")');
  await click('.choose .game-card[data-game="galaxy"]');
  await b.waitFor('window.__arcadePlay');
  s = await st();
  if (s.phase === 'intro') { await click('.intro-card .btn-go'); await asking(); s = await st(); }
  eq([s.n, s.scene.ship], [5, 'ship-comet'], 'the same challenge continues in Math Galaxy');
  let asked = 0;
  while (await st()) { await step({ wrong: asked === 2 ? 1 : 0 }); asked++; if (asked === 6) { await key('Escape'); await b.waitFor('document.querySelector(".pause-card")'); await b.js('[...document.querySelectorAll(".pause-card .btn")].find((x) => x.textContent === "Switch game").click();'); await click('.choose .game-card[data-game="racers"]'); await b.waitFor('window.__arcadePlay'); } }
  await b.waitFor('document.querySelector("[data-act=\\"start-check\\"]")');
  db = await saved();
  eq(db.current.index, db.current.queue.length, 'every question of the challenge was answered');
  expect(db.current.queue.length >= plan.length + 2, 'missed facts were added back in');
  await click('[data-act="start-check"]');
  await b.waitFor('document.querySelector(".quiz")');
  eq([await count('.coach'), await count('.hear'), await count('.quiz .key')], [0, 0, 12], 'the check has no coach and no hints, only the number pad');
  expect((await text('.quiz-rule')).includes('no hints'), 'and says so');
  await shot('quick-check');
  const checkIds = (await saved()).current.check;
  let qi = 0;
  await tap(product(checkIds[0]), '.quiz'); await go();
  await b.waitFor('document.querySelector(".quiz-count").textContent === "Question 2 of 6"');
  expect(!/correct|wrong|right/i.test(await text('.quiz-card')), 'no right-or-wrong feedback during the check');
  await open('#/daily');
  await b.waitFor('document.querySelector(".quiz")');
  eq(await text('.quiz-count'), 'Question 2 of 6', 'a refresh resumes the check');
  await quiz((id) => { qi++; return qi === 1 ? product(id) + 2 : qi === 2 ? null : product(id); });
  await b.waitFor('document.querySelector(".done")');
  eq(await text('.done h1'), 'Challenge complete!', 'the challenge ends with a summary');
  db = await saved();
  const sess = db.sessions[db.sessions.length - 1];
  eq([sess.type, sess.check.correct, sess.check.total, db.current.done], ['daily', 4, 6, true], 'check score: 4 of 6 (one wrong, one skipped)');
  eq(sess.asked, db.current.queue.length, 'questions asked');
  eq(sess.firstCorrect + sess.assisted, sess.asked, 'every question ended as first-try or helped');
  eq(db.assessments[db.assessments.length - 1].missed.length, 2, 'the two missed check facts are listed');
  eq(db.profile.counters.challenges, 1, 'challenge counted');
  expect(!!db.profile.trophies['daily-1'], 'trophy for the first challenge');
  await shot('daily-done');
  await open();
  eq(await text('[data-act="daily"]'), 'Play a Bonus Challenge', 'home shows today is done');

  // ---- H. Assessment ------------------------------------------------------------------------------------------------
  await open('#/assess');
  eq(await count('.parts li'), 6, 'six parts');
  db = await saved();
  eq(new Set(db.plan.parts.flatMap((p) => p.items)).size, 144, 'the plan covers all 144 facts');
  eq(db.plan.parts.map((p) => p.items.length), [24, 24, 24, 24, 24, 24], '24 questions a part');
  await click('[data-act="part-0"]');
  await b.waitFor('document.querySelector(".quiz")');
  eq(await count('.coach, .hear, .hint'), 0, 'no hints in the assessment');
  const part0 = db.plan.parts[0].items; let k = 0;
  for (let i = 0; i < 5; i++) { const id = await b.js('return document.querySelector(".quiz").dataset.fact;'); eq(id, part0[i], 'questions follow the saved random order'); await tap(product(id)); await go(); await b.waitFor(`document.querySelector('.quiz-count').textContent === 'Question ${i + 2} of 24'`); }
  await open('#/assess');
  expect((await text('.assess .card')).includes('5 of 24 answered'), 'an unfinished part can be resumed');
  await click('[data-act="resume"]');
  await b.waitFor('document.querySelector(".quiz")');
  await quiz((id) => { k++; return k <= 3 ? product(id) + 1 : k === 4 ? null : product(id); });
  await b.waitFor('document.querySelector(".result")');
  eq(await text('.result-score'), '20 of 24 correct (83%)', 'score: 20 of 24');
  eq(await count('.result > div .result-list li'), 4, 'four facts to practice');
  await shot('assessment-result');
  db = await saved();
  const a0 = db.assessments[db.assessments.length - 1];
  eq([a0.correct, a0.total, a0.percent, a0.missed.length, db.plan.parts[0].assessmentId === a0.id, db.assessRun], [20, 24, 83, 4, true, null], 'the result is saved against part 1');
  eq(a0.items.filter((i) => i.ok).length, 20, 'item results match the score');
  for (const it of a0.items) eq(it.ok, it.answer === product(it.id), `assessment item ${it.id} is scored by its product`);
  for (const id of a0.missed) eq(db.facts[id].lastKind, 'incorrect', `${id} missed in the assessment is due for review`);
  await open('#/assess');
  eq(await b.js('return document.querySelector("[data-coverage]").dataset.coverage;'), '24', 'coverage: 24 of 144');
  expect((await count('.grid.mini td.ok')) >= 20 && (await count('.grid.mini td.no')) >= 4, 'the report grid shows right and missed facts');
  // new plan with 12 parts
  await b.js('document.querySelector(\'[data-act="plan-parts"]\').value = "12";');
  await click('[data-act="new-plan"]');
  await click('[data-act="new-plan-yes"]'); // audit R-48: a started plan asks before it is replaced
  eq(await count('.parts li'), 12, 'the assessment plan is configurable');
  // the untimed part's clock: time on screen, question by question
  {
    const sum = a0.items.reduce((n, i) => n + i.ms, 0);
    expect(a0.elapsedMs >= sum - 24 && a0.elapsedMs <= sum + 24 * 400 + 1500, `an untimed part's time is the time its questions were on screen (${a0.elapsedMs} ms for ${sum} ms of answers)`);
    eq([a0.seconds, a0.answered, a0.skipped, a0.unanswered], [Math.round(a0.elapsedMs / 1000), 23, 1, 0], 'time, answered and skipped are stored with the result');
    // the page works from the unrounded time, so the last digit may differ by one from this whole-millisecond sum
    if (a0.elapsedMs >= 5000) expect(Math.abs(a0.perMinute - 20 / (a0.elapsedMs / 60000)) <= 0.06, `correct per minute is worked out from that time (${a0.perMinute})`);
    else eq(a0.perMinute, null, 'no rate for a part under five seconds');
  }
  // ---- H2. Timed round: the clock (audit correction, priority 3) --------------------------------------------------
  const quizState = () => b.js('return window.__arcadeQuiz ? __arcadeQuiz.state() : null;');
  await click('[data-act="fluency"]');
  await b.waitFor('document.querySelector(".quiz-clock")');
  eq([await text('.quiz-clock'), await b.js('return document.querySelector(".quiz").dataset.clock;'), await count('[data-act="start-clock"]')], ['3:00', 'stopped', 1], 'the timed round waits at 3:00 until the learner starts the clock');
  await b.wait(700);
  eq((await quizState()).elapsed, 0, 'no time passes before the clock is started');
  await tap('7'); eq((await b.js('return document.querySelector(".q-ans").textContent.trim();')), '', 'and nothing can be answered before it starts');
  let wall = Date.now();
  await click('[data-act="start-clock"]');
  for (let i = 0; i < 3; i++) { const id = await b.js('return document.querySelector(".quiz").dataset.fact;'); await tap(product(id)); await go(); await b.waitFor(`document.querySelector('.quiz-count').textContent === 'Answered: ${i + 1}'`); }
  await b.wait(900);   // the fourth question is on screen, unanswered
  let q = await quizState(); wall = Date.now() - wall;
  expect(q.running && Math.abs(q.elapsed - wall) < 450, `the clock follows real time while a question is showing (${Math.round(q.elapsed)} ms of ${wall} ms)`);
  expect(q.qMs >= 700, 'time on the unanswered question is counted');
  // refresh in the middle of a question: the time already used is kept, and time away is not counted
  await open('#/assess');
  db = await saved();
  expect(db.assessRun.elapsed >= q.elapsed - 50 && db.assessRun.elapsed <= q.elapsed + 600, `a refresh keeps the time used, including the unanswered question (${Math.round(db.assessRun.elapsed)} of ${Math.round(q.elapsed)} ms)`);
  expect(/Timed round: 3 answered, \d+ seconds left\. The clock is stopped/.test(await text('.assess .card p')), 'the test page says the clock is stopped');
  const kept = db.assessRun.elapsed;
  await b.wait(1300);
  await click('[data-act="resume"]');
  await b.waitFor('document.querySelector("[data-act=\\"start-clock\\"]")');
  await b.wait(500);
  q = await quizState();
  eq([Math.round(q.elapsed), q.running, q.answered], [Math.round(kept), false, 3], 'coming back does not restart, extend or run the clock by itself');
  eq(await text('.overlay:not([hidden]) h2'), 'Ready to keep going?', 'the learner restarts the clock');
  expect(Math.abs(q.left - (180000 - kept)) < 2, 'time left = three minutes less the time used');
  await click('[data-act="start-clock"]');
  await b.waitFor('__arcadeQuiz.state().running');
  // another tab or app covers the page: the clock stops, and waits for the learner
  await b.wait(300);
  await b.js('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"));');
  const hid = await quizState();
  await b.wait(700);
  eq([(await quizState()).elapsed, (await quizState()).running], [hid.elapsed, false], 'time away from the page is not assessment time');
  await b.js('Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange"));');
  eq([await count('.overlay:not([hidden]) [data-act="start-clock"]'), (await quizState()).running], [1, false], 'back on the page, the round waits for "Keep going"');
  db = await saved();
  expect(Math.abs(db.assessRun.elapsed - hid.elapsed) < 2, 'the stopped time is saved');
  // time runs out with a question unanswered (the three-minute clock is shortened here)
  const limit = Math.ceil(hid.elapsed / 1000) + 4;
  await seed((db) => { db.assessRun.seconds = Math.ceil(db.assessRun.elapsed / 1000) + 4; });
  await open('#/assess'); await click('[data-act="resume"]');
  await b.waitFor('document.querySelector("[data-act=\\"start-clock\\"]")');
  await click('[data-act="start-clock"]');
  await tap('1');   // typed but never entered
  await b.waitFor('document.querySelector(".result")', 8000);
  expect((await text('.result-score')).startsWith('3 of 3 correct (100%)'), 'when time is up, the unanswered question is not counted');
  db = await saved();
  const fl = db.assessments[db.assessments.length - 1];
  eq([fl.kind, fl.total, fl.correct, fl.limitSeconds, fl.seconds, db.assessRun], ['fluency', 3, 3, limit, limit, null], 'the result records the whole time allowed');
  expect(fl.elapsedMs <= limit * 1000 && fl.elapsedMs > limit * 1000 - 300, `the clock stopped at the limit (${fl.elapsedMs} ms)`);
  eq(fl.perMinute, Math.round((3 / (fl.elapsedMs / 60000)) * 10) / 10, 'correct per minute = correct answers / minutes on the clock');
  expect((await text('.result-time')).includes(`${fl.perMinute} correct per minute`) && (await text('.result-time')).includes('Time: 0:'), 'the result shows the time and the rate');
  // a round ended early is scored on the time actually used
  await open('#/assess');
  await click('[data-act="fluency"]'); await click('[data-act="start-clock"]');
  { const id = await b.js('return document.querySelector(".quiz").dataset.fact;'); await tap(product(id)); await go(); await b.waitFor('document.querySelector(".quiz-count").textContent === "Answered: 1"'); }
  await click('.quiz [data-act="skip"]'); await b.waitFor('document.querySelector(".quiz-count").textContent === "Answered: 2"');
  await b.wait(5200);
  await click('.quiz [data-act="leave"]');
  await open('#/assess'); await click('[data-act="end-run"]');
  await b.waitFor('document.querySelector(".result")');
  db = await saved();
  const early = db.assessments[db.assessments.length - 1];
  eq([early.total, early.correct, early.skipped, early.answered, db.assessRun], [2, 1, 1, 1, null], 'ended early: one right, one skipped');
  expect(early.elapsedMs > 5200 && early.elapsedMs < 9000 && early.seconds < 10, `its time is the time used, not three minutes (${early.elapsedMs} ms)`);
  // the page works from the unrounded time, so the last digit may differ by one from this whole-millisecond sum
  expect(Math.abs(early.perMinute - 1 / (early.elapsedMs / 60000)) <= 0.06, `and so is its rate (${early.perMinute} a minute)`);
  expect((await text('.result-time')).includes('1 skipped'), 'skipped questions are shown');

  // ---- I. Rewards ---------------------------------------------------------------------------------------------------
  await seed((db) => { db.profile.stars = 160; });
  await open('#/rewards');
  expect(await b.js('return document.querySelector(\'[data-item="stadium-night"] button\').disabled && !document.querySelector(\'[data-item="stadium-city"] button\').disabled;'), 'only things the learner can afford can be unlocked');
  await click('[data-item="stadium-city"] button');
  db = await saved();
  eq([db.profile.stars, db.profile.owned.includes('stadium-city'), db.profile.equipped.stadium], [10, true, 'stadium-city'], 'unlocking spends stars and equips the stadium');
  expect((await count('.trophies li.got')) >= 3, 'earned trophies are shown');
  await shot('rewards');
  await open('#/play/derby');
  await asking();
  eq((await st()).scene.stadium, 'stadium-city', 'the unlocked stadium is used in the game');

  // ---- J. Sound and narration ---------------------------------------------------------------------------------------
  await b.clickAt('.pad [data-k="1"]');
  await b.wait(150);
  s = await b.js('return __arcade.audio();');
  expect(s.running, 'sound starts after the first tap');
  const fact = (await st()).fact, [fa, fb] = fact.split('x');
  expect((await b.js('return window.__speech.filter((x) => x.t === "speak").map((x) => x.text);')).includes(`${fa} times ${fb}`), 'the question is read aloud');
  expect((await b.js('return __arcade.audioLog.filter((x) => x.kind === "sfx" && !x.muted).map((x) => x.what);')).includes('tap'), 'effects play');
  expect(await b.js('return window.__started.length > 0 && window.__started.every((x) => x.master > 0) && window.__master.gain.value > 0;'), 'effects play: real sound sources are started through an open master gain');
  await b.clickAt('.hud .icon-btn:last-child');
  eq((await saved()).settings.muted, true, 'the sound button mutes and the choice is saved');
  const spoken = await b.js('return window.__speech.filter((x) => x.t === "speak").length;');
  const startedBefore = await b.js('return window.__started.length;');
  await b.clickAt('.pad [data-k="del"]');
  await step();
  eq(await b.js('return window.__speech.filter((x) => x.t === "speak").length;'), spoken, 'nothing is spoken while muted');
  // PERF-15: checked on the real audio nodes (not on the setting copied into the log): with sound off no source is
  // started at all and the master gain is closed, although effects were asked for (a key tap, a pitch, a hit).
  expect((await b.js('return __arcade.audioLog.length;')) > 3, '(effects were asked for while muted)');
  eq(await b.js(`return [window.__started.length - ${startedBefore}, window.__master.gain.value];`), [0, 0], 'and effects are silent: no sound source is started and the master gain is 0');
  expect((await st()).phase === 'asking', 'the game plays on with sound off');
  await key('Escape');
  await b.waitFor('document.querySelector(".pause-card")');
  await b.js('const r = document.querySelector(\'.pause-card input[type="range"]\'); r.value = "0.3"; r.dispatchEvent(new Event("input", { bubbles: true }));');
  eq((await saved()).settings.volume, 0.3, 'volume control');
  await b.js('const c = document.querySelector(\'.pause-card input[type="checkbox"]\'); c.click();');
  eq((await saved()).settings.narration, false, 'narration can be turned off');
  await seed((db) => { db.settings.muted = false; db.settings.narration = true; db.settings.volume = 0.7; });

  // ---- K. Dashboard: every number matches the saved records -----------------------------------------------------------
  // One fact is mastered for certain here (earlier random questions may or may not have left others mastered): three
  // independent answers on two days, written with the same engine the page uses.
  db = await saved();
  for (const at of [Date.now(), Date.now() + 1000, Date.now() + DAY]) E.submit(db, '12x12', { answer: 144, now: at, mixed: true, ms: 2500, game: 'derby' });
  expect(db.facts['12x12'].mastered, '12 x 12 is mastered in the saved data');
  await seed(`(db) => { const fresh = ${JSON.stringify(db)}; for (const k of Object.keys(db)) delete db[k]; Object.assign(db, fresh); }`);
  await open('#/grownups?tools');
  db = await saved();
  const t = Date.now() + 2 * DAY + 1000, sum = E.summary(db, t);
  const tile = (name) => b.js(`return [...document.querySelector('[data-tile="${name}"]').children].map((x) => x.textContent);`);
  eq(await tile('mastery'), ['Overall mastery', `${sum.masteryPercent}%`, `${sum.counts.mastered} of 144 facts`], 'mastery tile');
  eq((await tile('firsttry')).slice(1), [`${sum.firstTryPercent}%`, `${sum.firstCorrect} of ${sum.attempts} questions`], 'first-try tile');
  eq((await tile('indep')).slice(1), [`${sum.independent} / ${sum.assisted}`, `${sum.incorrect} wrong answers`], 'independent versus assisted tile');
  eq((await tile('seen'))[1], String(144 - sum.counts.new), 'facts practiced tile');
  eq((await tile('due'))[1], String(sum.dueNow), 'due tile');
  expect(sum.counts.mastered >= 1 && sum.assisted >= 3 && sum.incorrect >= 8, 'the test data has mastered, assisted and missed facts');
  eq(await count('.grid .cell[data-fact]'), 144, 'a 12 by 12 grid');
  const cells = await b.js('return Object.fromEntries([...document.querySelectorAll(".grid .cell[data-fact]")].map((c) => [c.dataset.fact, c.dataset.status + "|" + c.querySelector(".cell-n").textContent]));');
  for (const f of E.FACTS) eq(cells[f.id], `${E.statusOf(db.facts[f.id])}|${f.answer}`, `grid cell ${f.id}`);
  eq(cells['12x12'], 'mastered|144', '12 x 12 shows as mastered');
  await b.clickAt('.grid .cell[data-fact="7x8"]');
  const r78 = db.facts['7x8'];
  eq(await text('.fact-detail h3'), '7 × 8 = 56', 'choosing a fact opens its history');
  eq(await count('.fact-detail tbody tr'), r78.history.length, 'one row per recorded answer');
  const dl = await b.js('const d = [...document.querySelectorAll(".facts-dl dt")]; return Object.fromEntries(d.map((x) => [x.textContent, x.nextElementSibling.textContent]));');
  eq([dl['Times asked'], dl['Correct, independent'], dl['Correct with help'], dl['Wrong answers']], [String(r78.attempts), String(r78.independentCorrect), String(r78.assisted), String(r78.incorrect)], 'fact detail numbers');
  expect((await text('.fact-detail tbody')).includes('Correct with help') && (await text('.fact-detail tbody')).includes('Missed'), 'the history shows the helped answer and the misses');
  const rows = E.dayRows(db, new Date(`${Object.keys(db.days).sort()[0]}T12:00:00`).getTime(), now2 + 11 * DAY);
  const shown = await b.js('return [...document.querySelectorAll(\'[data-table="days"] tbody tr\')].map((tr) => [tr.dataset.day, ...[...tr.querySelectorAll("td")].map((td) => td.textContent)]);');
  eq(shown.length, 14, 'fourteen days');
  for (let i = 0; i < 3; i++) eq(shown[i].slice(0, 7), [rows[i].day, String(rows[i].minutes), String(rows[i].attempts), rows[i].accuracy === null ? '–' : `${rows[i].accuracy}%`, String(rows[i].independent), String(rows[i].assisted), String(rows[i].incorrect)], `day ${i + 1} row matches the day log`);
  eq(rows.reduce((n, r) => n + r.attempts, 0), sum.attempts, 'the days add up to the total questions');
  eq(rows.reduce((n, r) => n + r.assisted, 0), sum.assisted, 'and to the total helped answers');
  expect(rows[0].minutes > 0 && rows[2].minutes > 0, 'practice minutes are recorded per day');
  eq(await count('[data-table="sessions"] tbody tr'), db.sessions.length, 'session history lists every session');
  eq(await count('[data-table="assessments"] tbody tr'), db.assessments.length, 'assessment scores list every assessment');
  expect((await text('[data-table="assessments"]')).includes('20 of 24'), 'including the 20 of 24');
  eq(await count('.chart'), 5, 'five trend charts');
  expect((await count('.review-list li')) >= 4, 'facts needing review are listed');
  await shot('dashboard');
  // print
  await b.media('print');
  eq(await b.js('return [getComputedStyle(document.querySelector(".no-print")).display, getComputedStyle(document.querySelector(".ss-bar")).display, getComputedStyle(document.querySelector(".grid")).display];'), ['none', 'none', 'table'], 'the printed report hides buttons and keeps the grid');
  const pdf = await b.send('Page.printToPDF', { printBackground: false });
  expect(pdf.result.data.length > 20000, 'the report prints');
  await b.media('');
  // testing tool: one day later
  await click('[data-act="tomorrow"]');
  eq(await b.js(`return sessionStorage.getItem(${JSON.stringify(CLOCK)});`), String(3 * DAY), 'the testing tool moves the pretend date one day on');
  // nickname stays local; reset needs two steps
  await b.js('const i = document.querySelector(\'[data-act="nickname"]\'); i.value = "Ace<b>"; i.dispatchEvent(new Event("change", { bubbles: true }));');
  eq((await saved()).profile.nickname, 'Aceb', 'the nickname is cleaned and saved on this device');
  await click('[data-act="reset"]');
  expect((await saved()).sessions.length > 0, 'one tap does not erase progress');

  // ---- K2. Backup and restore: the file holds the saved progress, and restoring it brings every record back (D62) ------
  {
    const fs = await import('node:fs'), os = await import('node:os');
    await open('#/grownups');
    const before = await saved();
    // catch the file the button hands to the browser instead of letting the browser save it
    await b.js(`window.__blobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { window.__blobs.push(blob); return make(blob); }; HTMLAnchorElement.prototype.click = function () { window.__file = this.download; };`);
    await click('[data-act="backup"]');
    const file = await b.js('return { name: window.__file, text: window.__blobs[0] ? await window.__blobs[0].text() : "" };');
    eq(file.name, 'math-arcade-progress.json', 'Save a backup file offers a file with a plain name');
    const backup = JSON.parse(file.text);
    eq([backup.schema, Object.keys(backup.facts).length, backup.sessions.length, backup.profile.stars], [before.schema, Object.keys(before.facts).length, before.sessions.length, before.profile.stars], 'the backup holds the saved facts, sessions and stars');
    eq(backup.facts['12x12'], before.facts['12x12'], 'a fact record in the backup equals the saved record');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-backup-'));
    const good = path.join(dir, 'math-arcade-progress.json'), bad = path.join(dir, 'not-a-backup.json');
    fs.writeFileSync(good, file.text); fs.writeFileSync(bad, '{"hello": 1}');
    // progress is lost (as on a new device), then restored from the file through the real file input
    await seed((db) => { db.facts = {}; db.sessions = []; db.days = {}; db.profile.stars = 0; db.profile.owned = db.profile.owned.slice(0, 1); });
    await open('#/grownups');
    eq([(await saved()).sessions.length, Object.keys((await saved()).facts).length], [0, 0], 'before restoring, this browser has no progress');
    const choose = async (f) => {
      const { root } = (await b.send('DOM.getDocument', {})).result;
      const { nodeId } = (await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-act="restore"]' })).result;
      await b.send('DOM.setFileInputFiles', { nodeId, files: [f] });
    };
    await choose(bad); await b.wait(400);
    eq(await b.js('return document.querySelector(\'[data-act="restore"]\').validationMessage;'), 'That file is not a Math Arcade backup.', 'a file that is not a backup is refused with a plain message');
    eq((await saved()).sessions.length, 0, 'and changes nothing');
    await choose(good); await b.wait(600);
    await click('[data-act="restore-yes"]'); await b.wait(400); // audit R-12: restoring asks first
    const after = await saved();
    eq([Object.keys(after.facts).length, after.sessions.length, after.profile.stars, after.profile.owned.length], [Object.keys(before.facts).length, before.sessions.length, before.profile.stars, before.profile.owned.length], 'restoring brings back the facts, sessions, stars and rewards');
    eq(after.facts['12x12'], before.facts['12x12'], 'and each fact record exactly');
    eq(after.days, before.days, 'and the daily totals');
    expect(await count('[data-fact]') >= 144, 'the dashboard is drawn again from the restored progress');
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // ---- L. Mastered facts lose mastery after a later miss; due facts lead free play -----------------------------------
  await b.js(`sessionStorage.setItem(${JSON.stringify(CLOCK)}, String(${9 * DAY}));`);
  // Use the restored 12x12 record with enough unrelated review facts for all six draws.
  // Random earlier rounds can otherwise leave too few eligible facts after turnaround exclusions.
  const review = E.blankState();
  review.facts['12x12'] = (await saved()).facts['12x12'];
  for (let n = 2; n <= 9; n++) {
    E.submit(review, n + 'x' + n, { answer: n % 2 ? n * n : 0, now: Date.now(), ms: 2400, mixed: true, game: 'derby' });
  }
  await seed(`(db) => { db.settings.motion = 'on'; db.facts = ${JSON.stringify(review.facts)}; db.freeRun = null; }`);
  const lapsesBefore = (await saved()).facts['12x12'].lapses;
  await open('#/play/galaxy?facts=12x12');
  await asking();
  await step({ wrong: 1 });
  db = await saved();
  eq([db.facts['12x12'].mastered, db.facts['12x12'].lapses, db.facts['12x12'].level], [false, lapsesBefore + 1, 0], 'a later miss takes mastery away until it is earned again');
  const g = E.groups(db, Date.now() + 9 * DAY);
  const seen = [];
  for (let i = 0; i < 6 && await st(); i++) { seen.push((await st()).fact); await step(); }
  // Check the real picker, including the scheduled return of the missed 12x12.
  const needy = new Set([...g.missed, ...g.due, ...g.advance]);
  expect(seen.filter((id) => needy.has(id)).length >= 5, `free play asks missed, due and nearly-there facts first (${seen})`);
  expect(seen.includes('12x12'), `the fact just missed comes back in free play (${seen})`);

  // ---- M. Blocked storage ------------------------------------------------------------------------------------------
  await b.js('sessionStorage.setItem("block-storage", "1");');
  await open();
  expect((await text('.warn')).includes('not saving progress'), 'with storage blocked the home screen says so');
  await click('.op-switch [data-op="mul"]');
  await b.waitFor('document.querySelector(".practice-panel")?.offsetWidth > 0');
  await click('.quest-next');
  await b.waitFor('document.querySelector(".game-card")?.offsetWidth > 0');
  await click('.game-card[data-game="derby"]');
  await asking();
  await step();
  expect((await st()).count === 2, 'and the game still plays');
  await b.js('sessionStorage.removeItem("block-storage");');

  // ---- N. Layouts: phone, phone on its side, tablet, laptop, desktop -------------------------------------------------
  await seed((db) => { db.settings.motion = 'off'; });
  for (const [w, h, name] of [[360, 740, 'phone'], [844, 390, 'phone-wide'], [768, 1024, 'tablet'], [1024, 768, 'tablet-wide'], [1366, 768, 'laptop'], [1920, 1080, 'desktop']]) {
    await b.viewport(w, h, w < 1100);
    await open();
    eq(await b.js('return document.documentElement.scrollWidth <= window.innerWidth;'), true, `${name}: home fits the width`);
    expect(await b.js('return [...document.querySelectorAll(".quest-op")].filter(x => x.offsetWidth >= 200 && x.offsetHeight >= 60 && x.getBoundingClientRect().top < innerHeight * 1.6).length === 2;'), `${name}: both math choices are large and near the top`);
    expect(await b.js('const r = document.querySelector(\'[data-act="daily"]\').getBoundingClientRect(); return r.width >= 200 && r.height >= 60 && r.top >= 0 && r.bottom <= document.documentElement.scrollHeight;'), `${name}: the secondary challenge button is large and reachable`);
    if (w === 360) await shot('home-phone');
    for (const game of ['derby', 'galaxy', 'racers']) {
      await open(`#/play/${game}?facts=12x12`);
      await asking();
      const m = await b.js(`const vw = window.innerWidth, vh = window.innerHeight; const inside = (el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1; };
        const keys = [...document.querySelectorAll('.pad .key')], c = document.querySelector('.stage-canvas').getBoundingClientRect(), q = document.querySelector('.q-line');
        return { keys: keys.length, keysIn: keys.every(inside), small: Math.min(...keys.map((k) => Math.min(k.getBoundingClientRect().width, k.getBoundingClientRect().height))), q: inside(q), qSize: parseFloat(getComputedStyle(q).fontSize), cw: c.width, ch: c.height, scroll: document.documentElement.scrollWidth <= vw, hud: [...document.querySelectorAll('.hud .icon-btn')].every(inside) };`);
      eq([m.keys, m.keysIn, m.q, m.scroll, m.hud], [12, true, true, true, true], `${name} ${game}: the pad, question and buttons are all on screen`);
      expect(m.small >= 44, `${name} ${game}: keys are at least 44 px (${m.small})`);
      expect(m.qSize >= 30, `${name} ${game}: large numbers (${m.qSize}px)`);
      expect(m.cw >= 300 && m.ch >= 150, `${name} ${game}: the scene has room (${Math.round(m.cw)} x ${Math.round(m.ch)})`);
      await shot(`${name}-${game}`, 900);
      if (game === 'derby') {
        await tap(1); await go();
        await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
        expect(await b.js('const r = document.querySelector(".coach-card").getBoundingClientRect(), s = document.querySelector(".stage").getBoundingClientRect(); const k = document.querySelector(".pad .key-go").getBoundingClientRect(); return r.width > 200 && r.left >= s.left - 1 && r.right <= s.right + 1 && k.bottom <= window.innerHeight + 1;'), `${name}: the coach fits beside the number pad`);
        eq(await count('.coach-viz svg .dot'), 144, `${name}: the 12 by 12 array is drawn`);
        await shot(`${name}-coach`);
        await tap(144); await go(); await b.wait(250);   // finish the coaching, or the next game would rightly reopen it
      }
    }
    await open('#/grownups');
    expect(await b.js('return document.querySelector(".grid").getBoundingClientRect().right <= document.documentElement.clientWidth + 1 || (() => { const box = document.querySelector(".grid").closest(".table-scroll"); return !!box && getComputedStyle(box).overflowX === "auto" && box.tabIndex === 0 && box.getBoundingClientRect().right <= document.documentElement.clientWidth + 1; })();'), `${name}: the mastery grid is reachable`);   // audit R-49: the grid scrolls in its own box, the page does not
    if (w === 360) await shot('dashboard-phone');
  }
  // touch: a real tap on the number pad
  await b.viewport(390, 844, true);
  await open('#/play/galaxy?facts=4x5');
  await asking();
  for (const d of ['2', '0']) { const [x, y] = await b.js(`const r = document.querySelector('.pad [data-k="${d}"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2];`); for (const type of ['touchStart', 'touchEnd']) await b.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x, y }] : [] }); await b.wait(60); }
  eq((await st()).input, '20', 'touch taps type the answer');
  await b.viewport(1280, 800, false);

  // ---- O. Reduced motion and no errors -------------------------------------------------------------------------------
  await b.media('', [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await seed((db) => { db.settings.motion = 'auto'; });
  await open('#/play/derby?facts=5x5');
  await asking();
  eq((await st()).reduced, true, 'the device setting for less motion is followed');
  await tap(25); await go(); await b.wait(150);
  eq((await st()).scene.particles, 0, 'no particle bursts with less motion');
  await b.media('');
  const outside = b.requests.filter((u) => /^https?:/.test(u) && !u.startsWith(server.origin));
  eq(outside, [], 'nothing is requested from another site');
  eq(b.errors, [], 'no script or console errors');
  eq(b.failures, [], 'no failed requests');
  // ==== Audit corrections (D61) =====================================================================================
  // Replace everything saved (from a page of this site that is not running the arcade).
  const setData = async (state) => {
    for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
    await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
    await b.js(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(state))}); try { sessionStorage.removeItem(${JSON.stringify(CLOCK)}); } catch {}`);
  };
  await b.viewport(1366, 768);

  // ---- Q. The 14-day plan: full sessions, targets and the daily report (priority 1) -----------------------------------
  {
    const morning = new Date(); morning.setHours(8, 0, 0, 0);
    const sim = simulate({ size: 'standard', days: 3, seed: 6, start: morning.getTime() - 3 * DAY });
    await setData(sim.state);
    await open();
    db = await saved();
    let sum;
    let ps = E.planStatus(db, Date.now());
    eq([ps.day, ps.days, ps.onTrack, ps.seen, ps.mastered], [4, 14, true, sim.seen, sim.mastered], 'three perfect days: day 4 of the plan, on track');
    eq(await text('.hero-plan'), `Day 4 of 14 · ${ps.seen} of 144 facts started · right on track`, 'home shows the plan day and progress');
    const live = await b.js('return __arcade.plan();');
    eq([live.day, live.seen, live.mastered, live.targetSeen, live.targetMastered, live.retention.checks], [ps.day, ps.seen, ps.mastered, ps.targetSeen, ps.targetMastered, ps.retention.checks], 'the page reports the same plan numbers as the engine');
    const before = E.groups(db, Date.now());
    await open('#/daily');
    db = await saved();
    eq([db.current.queue.length, db.current.check.length, db.current.planDay], [54, 10, 4], 'day 4 is a full session (54 questions and a 10-question check), not a short one');
    expect(before.advance.length > 10 && before.advance.every((id) => db.current.queue.some((x) => x.id === id && x.mixed)), `all ${before.advance.length} facts one day from mastery are in today's session`);
    expect(db.current.queue.filter((x) => x.part === 'fresh').length >= 20, 'with new facts at the planned pace');
    expect(db.current.queue.some((x) => x.part === 'mixed' && db.facts[x.id] && db.facts[x.id].mastered), 'and retention checks on mastered facts');
    eq(db.goal, { startDay: ps.startDay, days: 14 }, 'the plan start is fixed when the challenge is made');
    await seed((db) => { db.current = null; });
    await open('#/grownups');
    db = await saved(); ps = E.planStatus(db, Date.now()); sum = E.summary(db, Date.now());
    expect((await text('.plan-status')).startsWith(`Day 4 of 14. Facts started: ${ps.seen} of 144 (target by today ${ps.targetSeen}). Mastered: ${ps.mastered} of 144 (target by today ${ps.targetMastered}). On track.`), 'the dashboard states the plan day, coverage and mastery against targets');
    const planRows = await b.js('return [...document.querySelectorAll(\'[data-table="plan"] tbody tr\')].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent));');
    eq(planRows.length, 14, 'one row for each day of the plan');
    for (let i = 0; i < 3; i++) eq(planRows[i].slice(1, 6), [String(ps.rows[i].seen), String(ps.rows[i].targetSeen), String(ps.rows[i].mastered), String(ps.rows[i].targetMastered), ps.rows[i].retChecks ? `${ps.rows[i].retKept} of ${ps.rows[i].retChecks} kept` : '–'], `plan day ${i + 1} matches the day log`);
    expect(planRows[0][0].startsWith('64 questions') && planRows[2][0].startsWith('64 questions') && planRows[5][0] === '', 'each practiced day shows its 64 questions; days to come are blank');
    eq(await b.js('return document.querySelector(\'[data-table="plan"] tr.is-today\').dataset.planRow;'), '4', 'today is marked');
    expect(ps.retention.checks > 0, 'retention checks happened');
    eq((await tile('retention'))[1], `${ps.retention.kept} of ${ps.retention.checks}`, 'retention checks are reported');
    await shot('dashboard-plan');

    // ---- R. Accuracy and fluency are reported apart (priority 2) -------------------------------------------------------
    eq((await tile('mastery'))[1], `${sum.masteryPercent}%`, 'mastery tile');
    eq((await tile('accuracy')).slice(1), [`${sum.accuratePercent}%`, `${sum.accurate} of 144 facts answered alone the last time`], 'recall accuracy has its own tile');
    eq((await tile('fluent')).slice(1), [`${sum.fluent} of 144`, 'recalled within 3 s, 3 times running'], 'automatic facts have their own tile');
    eq((await tile('recall'))[1], `${(sum.avgRecallMs / 1000).toFixed(1)} s`, 'average recall time (typing taken out)');
    expect(sum.fluent > 20 && sum.avgRecallMs < sum.avgMs, 'the simulated learner is automatic on many facts; recall time is shorter than answer time');
    eq(await count('.grid .cell[data-fluent="true"]'), sum.fluent, 'the grid marks exactly the automatic facts');
    const mastBefore = sum.counts.mastered;
    await b.js('const s = document.querySelector(\'[data-act="goal"]\'); s.value = "2000"; s.dispatchEvent(new Event("change", { bubbles: true }));');
    db = await saved(); sum = E.summary(db, Date.now());
    eq([db.settings.fluencyGoalMs, sum.goalMs, sum.fluent, sum.counts.mastered], [2000, 2000, 0, mastBefore], 'a stricter goal changes the fluency count and leaves mastery alone');
    eq((await tile('fluent')).slice(1), ['0 of 144', 'recalled within 2 s, 3 times running'], 'the tile follows the chosen goal');
    eq([await count('.grid .cell[data-fluent="true"]'), await count('.grid .cell[data-status="mastered"]')], [0, mastBefore], 'and so does the grid');
    await b.js('const s = document.querySelector(\'[data-act="goal"]\'); s.value = "3000"; s.dispatchEvent(new Event("change", { bubbles: true }));');
    // plan length is a setting
    await b.js('const s = document.querySelector(\'[data-act="plan-days"]\'); s.value = "21"; s.dispatchEvent(new Event("change", { bubbles: true }));');
    db = await saved();
    eq([db.goal.days, await count('[data-table="plan"] tbody tr'), E.planStatus(db, Date.now()).introduceByDay], [21, 21, 12], 'the plan length can be changed');
    await click('[data-act="plan-restart"]');
    await click('[data-act="plan-restart-yes"]'); // audit R-48: restarting the plan asks first
    db = await saved();
    eq([db.goal.startDay, E.planStatus(db, Date.now()).day, Object.keys(db.facts).length], [E.dayKey(Date.now()), 1, sim.seen], 'the plan can be restarted today and progress is kept');
  }
  // recall time is measured in play, and practice stays untimed
  await setData(E.blankState());
  await open('#/play/derby?facts=3x4,9x9');
  await asking();
  eq(await count('.play [role="timer"], .play .quiz-clock'), 0, 'no clock in practice');
  await b.wait(700);
  await tap('1'); await b.wait(600); await tap('2'); await go();
  db = await saved();
  {
    const e = db.facts['3x4'].history[0];
    eq([e[1], e[5], e.length], ['i', 12, 7], 'the answer is stored with its recall time');
    expect(e[6] >= 600 && e[6] <= e[2] - 500, `recall time (${e[6]} ms) is the time to the first digit, without the typing (${e[2]} ms in all)`);
    eq(db.facts['3x4'].recallLast, e[6], 'and kept on the fact record');
    expect(db.days[E.dayKey(Date.now())].fast === 1, 'an answer within the goal is counted for the day');
  }

  // ---- S. Free play after an interruption (priority 4) ---------------------------------------------------------------
  await setData(E.blankState());
  await open('#/play/derby?facts=7x8');
  await asking();
  await tap(55); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  await tap(57); await go(); await b.waitFor('__arcadePlay.state().misses === 2 && document.querySelector(".coach").dataset.reveal === "true"', 8000);
  expect((await text('.coach-try')).includes('7 × 8 = 56'), 'after two misses the coach shows the answer');
  await open('#/play/derby?facts=7x8');   // refresh with the answer on screen
  await b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "retry"', 8000);
  s = await st();
  eq([s.fact, s.helped], ['7x8', true], 'restarting the same question in free play brings back the coach, still marked as helped');
  eq(await text('.coach-kind'), 'Welcome back. Let\'s finish this one together.', 'the coach says so');
  await tap(56); await go(); await b.wait(250);
  db = await saved();
  eq([db.facts['7x8'].independentCorrect, db.facts['7x8'].assisted, db.facts['7x8'].attempts, db.facts['7x8'].firstCorrect, db.facts['7x8'].streak, db.facts['7x8'].lastKind], [0, 1, 1, 0, 0, 'assisted'], 'the answer counts as assisted: it never became an independent success');
  // the same holds when the question is restarted in another game
  await open('#/play/derby?facts=6x7'); await asking();
  await tap(41); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  await open('#/play/galaxy?facts=6x7');
  await b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "retry"', 8000);
  await tap(42); await go(); await b.wait(250);
  db = await saved();
  eq([db.facts['6x7'].independentCorrect, db.facts['6x7'].assisted], [0, 1], 'another game cannot turn the helped fact into an independent answer either');
  // a round interrupted by a refresh comes back to the same question, and is logged once
  await setData(E.blankState());
  await open('#/play/racers'); await asking();
  for (let i = 0; i < 3; i++) await step();
  await asking();
  const at4 = await st();
  eq(at4.n, 4, 'three answered');
  await open('#/play/racers'); await asking();
  s = await st();
  eq([s.n, s.fact], [4, at4.fact], 'a refresh in free play returns to the same question of the same round');
  await tap(product(s.fact) + 1); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  await open('#/play/racers');
  await b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "retry"', 8000);
  s = await st();
  eq([s.n, s.fact, s.helped], [4, at4.fact, true], 'a refresh during coaching returns to that fact, helped');
  await tap(product(s.fact)); await go();
  await b.waitFor('__arcadePlay.state().n === 5 && __arcadePlay.state().phase === "asking"', 12000);
  db = await saved();
  eq([db.freeRun.n, db.freeRun.tally.asked, db.freeRun.tally.firstCorrect, db.freeRun.tally.assisted, db.freeRun.tally.incorrect, db.facts[at4.fact].assisted, db.facts[at4.fact].independentCorrect], [4, 4, 3, 1, 1, 1, 0], 'the round kept its score: the miss is counted once and the answer is assisted');
  for (let i = 0; i < 20 && await st(); i++) { await step(); await b.wait(60); }
  await b.waitFor('document.querySelector(".done")', 15000);
  db = await saved();
  const frees = db.sessions.filter((x) => x.type === 'free');
  eq([frees.length, frees[0].asked, db.freeRun, db.days[E.dayKey(Date.now())].sessions], [1, frees[0].asked, null, 1], 'the interrupted round is logged as one session');
  expect(frees[0].asked >= 10 && frees[0].firstCorrect + frees[0].assisted === frees[0].asked, 'with every question of the round in it');
  // a round that was abandoned is closed and logged the next time the arcade opens
  await open('#/play/galaxy'); await asking();
  await step(); await step(); await asking();
  await seed((db) => { db.freeRun.at -= 31 * 60000; });
  await open();
  db = await saved();
  eq([db.freeRun, db.sessions.filter((x) => x.type === 'free').length, db.sessions[db.sessions.length - 1].asked, db.sessions[db.sessions.length - 1].game], [null, 2, 2, 'galaxy'], 'an abandoned round is logged with what was answered');

  // ---- T. Two tabs cannot overwrite each other (priority 4) -----------------------------------------------------------
  await setData(E.blankState());
  await open('#/play/derby?facts=3x3,4x4'); await asking();
  await tap(9); await go(); await b.wait(300);
  expect((await saved()).facts['3x3'].independentCorrect === 1, 'the first tab saved an answer');
  // a second copy of the arcade opens (a second document sharing the same storage, as another tab does)
  await b.js('const f = document.createElement("iframe"); f.id = "tab2"; f.src = location.pathname + "#/play/galaxy?facts=5x5"; f.style.cssText = "position:fixed;left:0;top:0;width:900px;height:600px;z-index:99"; document.body.append(f);');
  await b.waitFor('document.body.dataset.stale === "true"', 10000);
  eq([await text('.stale h1'), await count('[data-act="use-here"]'), await st(), await b.js('return __arcade.stale();')], ['Math Arcade is open in another tab', 1, null, true], 'the first tab stops and says the arcade is open elsewhere');
  await b.waitFor('(() => { const w = document.getElementById("tab2").contentWindow; return w.__arcadePlay && w.__arcadePlay.state().phase === "asking"; })()', 10000);
  await b.js('const d = document.getElementById("tab2").contentDocument; for (const k of ["2", "5", "go"]) d.querySelector(\'.pad [data-k="\' + k + \'"]\').click();');
  await b.waitFor(`(() => { const o = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); return o.facts['5x5'] && o.facts['5x5'].independentCorrect === 1; })()`, 5000);
  // the first tab tries to save its older copy: on a timer, and when it closes
  await b.js('window.dispatchEvent(new Event("pagehide"));');
  db = await saved();
  eq([db.facts['3x3'].independentCorrect, db.facts['5x5'].independentCorrect], [1, 1], 'the stopped tab does not overwrite the newer progress');
  await setData(db);   // leaving the page (its real pagehide) must not overwrite either
  db = await saved();
  eq(Object.keys(db.facts).sort(), ['3x3', '5x5'], 'both tabs\' answers are still saved after the first tab closes');
  await open('#/play/derby?facts=4x4'); await asking();
  eq(await b.js('return __arcade.stale();'), false, 'a reloaded tab reads the latest progress and plays on');
  eq(Object.keys(await b.js('return __arcade.data().facts;')).sort(), ['3x3', '5x5'], 'with nothing lost');

  // ---- U. Pacing and the round goal (priority 5) ---------------------------------------------------------------------
  for (const gm of ['derby', 'galaxy', 'racers']) {
    await setData(E.blankState());
    await open(`#/play/${gm}?facts=2x2,2x3,2x4`); await asking();
    const goal = await b.js('return __arcadePlay.state().mission;');
    eq([await count('.chips [data-chip="mission"]'), goal.done, goal.count], [1, false, 0], `${gm}: the round has a goal`);
    for (const k of ['4', 'Enter']) await key(k);
    let t0 = Date.now();
    await b.waitFor('__arcadePlay.state().count === 2 && __arcadePlay.state().phase === "asking"', 6000);
    const gap = Date.now() - t0;
    expect(gap < 2700, `${gm}: the next question arrives ${gap} ms after a correct answer`);
    // typing the next answer cuts the celebration short
    for (const k of ['6', 'Enter']) await key(k);
    await b.wait(520);
    t0 = Date.now(); await key('8');
    s = await st();
    eq([s.count, s.phase, s.input, s.fact], [3, 'asking', '8', '2x4'], `${gm}: typing during the celebration goes straight to the next question and keeps the digit`);
    await key('Enter'); await b.wait(200);
    db = await saved();
    eq([db.facts['2x2'].independentCorrect, db.facts['2x3'].independentCorrect, db.facts['2x4'].independentCorrect, db.facts['2x4'].attempts], [1, 1, 1, 1], `${gm}: each answer is still scored once`);
  }
  // a whole round, answered at once: how often a math decision comes up, and the round goal's reward
  await setData(E.blankState());
  await open('#/play/derby'); await asking();
  {
    const t0 = Date.now();
    for (let i = 0; i < 10; i++) {
      const cur = await st();
      await tap(product(cur.fact)); await go();
      if (i === 5) { await b.wait(300); await open('#/play/derby'); await asking(); continue; }   // a refresh mid-round
      if (i < 9) { await b.wait(520); await tap('1'); await b.waitFor(`__arcadePlay.state().count > ${cur.count} && __arcadePlay.state().phase === "asking"`, 6000); await b.js('document.querySelector(\'.pad [data-k="del"]\').click();'); }
    }
    await b.waitFor('document.querySelector(".done")', 15000);
    const secs = (Date.now() - t0) / 1000;
    expect(secs < 30, `ten facts answered in ${secs.toFixed(1)} s when the learner is ready: about one decision every ${(secs / 10).toFixed(1)} s`);
    db = await saved();
    eq([db.profile.counters.missions, db.sessions[0].asked, db.sessions[0].firstCorrect], [1, 10, 10], 'the round goal is met once, even across a refresh');
    eq(db.profile.starsEarned, db.profile.stars, 'every star earned is still there');
    expect(db.profile.stars >= 10 * 10 + 15, 'and its 15-star reward is paid');
  }

  // ---- V. The artwork: all 40 slots, in the games (D62) ----------------------------------------------------------------
  const withGear = (eq2, extra = {}) => ({ ...E.blankState(), profile: { equipped: eq2, owned: Object.values(eq2), counters: extra.counters || {}, stars: extra.stars || 0 }, settings: extra.settings || {} });
  const colors = () => b.js('const c = document.querySelector(".stage-canvas"), g = c.getContext("2d"); const d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 997) seen.add((d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4)); return seen.size;');
  {
    const manifest = JSON.parse(await b.js(`return await (await fetch(${JSON.stringify(server.origin + BASE + 'games/math-arcade/asset-manifest.json')})).text();`));
    const installed = manifest.assets.filter((x) => x.status === 'installed');
    eq([manifest.assets.length, installed.length], [52, 51], '52 slots, 51 installed');
    const mark = b.requests.length, errs = b.errors.length, fails = b.failures.length;
    await setData(E.blankState());
    await open(); await b.wait(500);
    expect(await b.js('const i = document.querySelector(".hero-art"); return !!i && i.complete && i.naturalWidth === 1600;'), 'the home screen shows the hero picture');
    const fetched = () => [...new Set(b.requests.slice(mark).filter((u) => u.includes('/games/math-arcade/art/')).map((u) => u.split('/art/')[1].split('?')[0]))].sort();
    eq(await fetched(), ['arcade-hero.webp', 'mathquest-logo.webp'], 'the home screen downloads only its visible artwork');
    await open('#/games');
    await b.waitFor('[...document.querySelectorAll("img.game-pic")].length === 4 && [...document.querySelectorAll("img.game-pic")].every(i => i.complete && i.naturalWidth === 800)',8000);
    eq(await fetched(), ['arcade-hero.webp', 'card-derby.webp', 'card-galaxy.webp', 'card-hoops.webp', 'card-racers.webp', 'mathquest-logo.webp'], 'the four game covers download when the chooser is opened');

    // Home Run Derby: every stadium, jersey and bat, each on its own field
    const plates = {};
    for (const [stadium, jersey, bat] of [['sandlot', 'blue', 'wood'], ['city', 'red', 'bolt'], ['night', 'green', 'flame'], ['dome', 'gold', 'gold']]) {
      await setData(withGear({ stadium: `stadium-${stadium}`, jersey: `jersey-${jersey}`, bat: `bat-${bat}` }));
      await open('#/play/derby?facts=7x8,6x7'); await asking(); await b.wait(700);
      let sc = (await st()).scene;
      eq([sc.stadium, sc.jersey, sc.bat], [`stadium-${stadium}`, `jersey-${jersey}`, `bat-${bat}`], `derby ${stadium}: the equipped stadium, jersey and bat are in play`);
      eq(sc.art, { stadium: true, batter: true, bat: true, pitcher: true, ball: true }, `derby ${stadium}: every picture is showing (no drawn stand-in)`);
      expect((await colors()) > 60, `derby ${stadium}: the scene is painted with artwork`);
      plates[stadium] = sc.field.px;
      if (stadium === 'sandlot') eq(await fetched(), ['arcade-hero.webp', 'card-derby.webp', 'card-galaxy.webp', 'card-hoops.webp', 'card-racers.webp', 'mathquest-logo.webp', 'derby-ball.png', 'derby-bat-wood.png', 'derby-batter-blue.png', 'derby-pitcher.png', 'derby-stadium-sandlot.webp'].sort(), 'a first game downloads only the equipped stadium, batter and bat');
      // the players stand on this stadium's own mound and plate, and the bat meets the ball beside the plate
      expect(sc.field.mx > sc.field.px && sc.field.my < sc.field.py - 200, `derby ${stadium}: the mound is beyond the plate (${sc.field.mx}, ${sc.field.my} and ${sc.field.px}, ${sc.field.py})`);
      expect(Math.abs(sc.zone[0] - sc.field.px) < 160 && sc.zone[1] < sc.field.py && sc.zone[1] > sc.field.py - 260, `derby ${stadium}: bat meets ball at the plate (${sc.zone})`);
      await shot(`art-derby-${stadium}`, 300);
      // each swing frame can be shown (ready, swing start, contact, follow-through)
      for (const n of [1, 2, 3]) { await b.js(`__arcadePlay.pose(${n});`); await b.wait(120); eq((await st()).scene.frame, n, `derby ${jersey}: swing frame ${n}`); if (n === 2) await shot(`art-swing-${jersey}`, 100); }
      await b.js('__arcadePlay.pose(null);');
      // a correct answer still hits, a wrong one still brings the coach, with the artwork in place
      const before = (await st()).scene.runs;
      await tap(product((await st()).fact)); await go(); await b.waitFor('__arcadePlay.state().phase === "asking"', 9000);
      expect((await st()).scene.runs > before, `derby ${stadium}: a correct answer scores a run`);
      await tap(1); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
      // (the picture is fetched when the coach opens: wait for it to load, then require the same thing as before)
      await b.waitFor('(() => { const i = document.querySelector("img.coach-face"); return !!i && i.complete; })()', 8000);
      expect(await b.js('const i = document.querySelector("img.coach-face"); return !!i && i.complete && i.naturalWidth === 512;'), `derby ${stadium}: the coach portrait shows on a miss`);
      if (stadium === 'sandlot') await shot('art-coach');
    }
    eq(new Set(Object.values(plates)).size, 4, 'each stadium has its own plate position');

    // Math Galaxy: every ship and every sector
    for (const [ship, sector] of [['comet', 0], ['falcon', 1], ['viper', 2], ['titan', 3], ['comet', 4]]) {
      await setData(withGear({ ship: `ship-${ship}` }, { counters: { sectors: sector } }));
      await open('#/play/galaxy?facts=7x8,6x7'); await asking(); await b.wait(900);
      const sc = (await st()).scene;
      eq([sc.ship, sc.sector], [`ship-${ship}`, sector], `galaxy: ${ship} flies in sector ${sector + 1}`);
      eq(sc.art, { ship: true, sector: true, asteroid: true }, `galaxy sector ${sector + 1}: ship, background and asteroid pictures are showing`);
      expect(sc.tip.tx > 160 && Math.abs(sc.tip.ty) < 60 && sc.tip.rx < -120, `galaxy ${ship}: the blast leaves from the ship's nose and the flame from its engine (${JSON.stringify(sc.tip)})`);
      expect((await colors()) > 40, `galaxy sector ${sector + 1}: the scene is painted with artwork`);
      await shot(`art-galaxy-${sector + 1}-${ship}`, 200);
      if (sector === 2) {
        // Space is never mirrored: just outside the 16:9 scene the picture carries on instead of reflecting.
        const diff = await b.js(`const c = document.querySelector('.stage-canvas'), g = c.getContext('2d'), v = __arcadePlay.state().view, k = c.width / (v.x1 - v.x0), edge = Math.round((0 - v.x0) * k);
          if (edge < 70) return -1; let sum = 0, n = 0;
          for (let y = 20; y < c.height - 20; y += 9) for (let d = 8; d < 64; d += 4) { const a = g.getImageData(edge - d, y, 1, 1).data, m = g.getImageData(edge + d, y, 1, 1).data; sum += Math.abs(a[0] - m[0]) + Math.abs(a[1] - m[1]) + Math.abs(a[2] - m[2]); n++; }
          return sum / n;`);
        expect(diff > 12, `galaxy: the background is not mirrored beside the scene (difference ${Math.round(diff)})`);
      }
      await tap(product((await st()).fact)); await go(); await b.waitFor('__arcadePlay.state().scene.blasted === 1', 5000);
    }

    // Multiplication Racers: every car, every paint, every track, and the three rivals
    const cars = [['zip', 'red', 'meadow'], ['bolt', 'blue', 'desert'], ['rumble', 'lime', 'city'], ['rocket', 'gold', 'rainbow']];
    for (const [car, paint, track] of cars) {
      await setData(withGear({ car: `car-${car}`, paint: `paint-${paint}`, track: `track-${track}` }));
      await open('#/play/racers?facts=7x8,6x7'); await asking(); await b.wait(900);
      const sc = (await st()).scene;
      eq([sc.car, sc.paint, sc.track], [`car-${car}`, `paint-${paint}`, `track-${track}`], `racers: ${car} in ${paint} on ${track}`);
      eq(sc.art, { car: true, track: true, rivals: true }, `racers ${track}: car, background and rival pictures are showing`);
      expect((await colors()) > 60, `racers ${track}: the scene is painted with artwork`);
      // the paint really colors the car: the car's body takes the hue of the paint
      const hue = await b.js(`const c = document.querySelector('.stage-canvas'), g = c.getContext('2d'), v = __arcadePlay.state().view, k = c.width / (v.x1 - v.x0), oy = c.height - 900 * k;
        const d = g.getImageData(Math.round((440 - 105 - v.x0) * k), Math.round(oy + (782 - 78) * k), Math.round(210 * k), Math.round(62 * k)).data; const n = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (hi - lo < 70 || hi < 90) continue; n[3]++; if (d[i] === hi && d[i + 1] < d[i] * 0.6) n[0]++; else if (d[i + 2] === hi) n[2]++; else if (d[i + 1] === hi) n[1]++; else n[0]++; }
        return n;`);
      const want = { red: 0, blue: 2, lime: 1, gold: 0 }[paint];
      expect(hue[3] > 200 && hue[want] / hue[3] > 0.45, `racers ${car}: the body is painted ${paint} (${hue})`);
      const s1 = sc.scroll; await b.wait(300);
      expect((await st()).scene.scroll > s1, `racers ${track}: the road and wheels are moving`);
      await shot(`art-racers-${track}-${car}`, 100);
      await tap(product((await st()).fact)); await go(); await b.waitFor('__arcadePlay.state().scene.me > 0', 5000);
    }

    const asked = b.requests.slice(mark).filter((u) => u.includes('/games/math-arcade/art/')).map((u) => u.split('/art/')[1]);
    eq([...new Set(asked)].sort(), installed.filter(x => !x.id.startsWith('hoops-')).map((x) => x.file.replace('art/', '')).sort(), 'all original game artwork, four covers and the logo are loaded');
    eq(b.failures.slice(fails).filter((f) => String(f).includes('/art/')), [], 'no picture failed to load');
    eq(b.errors.slice(errs), [], 'no errors with the artwork');

    // Unlock, equip and keep: through the Rewards screen, on synthetic data, and the game then shows the new pictures
    await setData(withGear({}, { stars: 2000 }));
    await open('#/rewards');
    eq(await b.js('return [...document.querySelectorAll("img.swatch-art")].length;'), 32, 'the shop shows the real picture of every stadium, bat, jersey, ship, car and track');
    // thumbnails further down the page are fetched as they come near the screen, so scroll through the shop first
    for (const y of [0.33, 0.66, 1, 0]) { await b.js(`window.scrollTo(0, document.documentElement.scrollHeight * ${y});`); await b.wait(350); }
    await b.waitFor('[...document.querySelectorAll("img.swatch-art")].every((i) => i.complete)', 15000);
    eq(await b.js('return [...document.querySelectorAll("img.swatch-art")].filter((i) => i.naturalWidth > 0).length;'), 32, 'and all 32 thumbnails have loaded');
    await shot('rewards-art', 400);
    for (const id of ['stadium-night', 'jersey-gold', 'bat-flame']) await click(`.shop-item[data-item="${id}"] button`);
    let db = await saved();
    eq([db.profile.equipped.stadium, db.profile.equipped.jersey, db.profile.equipped.bat, db.profile.stars], ['stadium-night', 'jersey-gold', 'bat-flame', 2000 - 400 - 500 - 300], 'unlocking spends the stars and equips the item');
    await click('.shop-item[data-item="jersey-blue"] button');
    eq((await saved()).profile.equipped.jersey, 'jersey-blue', 'an owned item can be put back on');
    await click('.shop-item[data-item="jersey-gold"] button');
    await open('#/play/derby?facts=7x8'); await asking(); await b.wait(500);
    let sc = (await st()).scene;
    eq([sc.stadium, sc.jersey, sc.bat, sc.art.stadium && sc.art.batter && sc.art.bat], ['stadium-night', 'jersey-gold', 'bat-flame', true], 'after a fresh page load the unlocked items are still equipped and are what the game draws');
    db = await saved();
    expect(['stadium-night', 'jersey-gold', 'bat-flame'].every((x) => db.profile.owned.includes(x)), 'and they stay owned');

    // phone: the answer pad and scoreboard stay whole with artwork behind them
    await b.viewport(390, 844, true); await open('#/play/racers?facts=7x8'); await asking(); await b.wait(500);
    expect(await b.js('const r = document.querySelector(".pad").getBoundingClientRect(), h = document.querySelector(".hud").getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 && h.top >= 0;'), 'phone: the number pad and score bar are fully on screen');
    await shot('art-phone-racers');
    await b.viewport(1366, 768);
  }

  // ---- W. The independent reviewer's layout findings (D62) --------------------------------------------------------------
  {
    await setData(E.blankState());
    for (const [w, hgt] of [[360, 740], [390, 844]]) {
      await b.viewport(w, hgt, true);
      await open("#/games"); await b.waitFor('[...document.querySelectorAll("img.game-pic")].every((i) => i.complete && i.naturalWidth > 0)', 8000);
      const pics = await b.js('return [...document.querySelectorAll("img.game-pic")].map((i) => { const r = i.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });');
      expect(pics.length === 4 && pics.every(([pw, ph]) => pw >= 110 && Math.abs(pw / ph - 4 / 3) < 0.05), `${w} px: the game-card pictures keep their 4:3 shape (${JSON.stringify(pics)})`);
      expect(await b.js('return [...document.querySelectorAll(".game-card")].every((c) => c.getBoundingClientRect().height < 220);'), `${w} px: the game cards are compact`);
      eq(await b.js('return document.documentElement.scrollWidth <= window.innerWidth;'), true, `${w} px: home fits the width`);
      await shot(`home-${w}`);
      for (const game of ['derby', 'galaxy', 'racers']) {
        await open(`#/play/${game}?facts=7x8`); await asking(); await b.wait(500);
        const m = await b.js(`const s = __arcadePlay.state(), c = document.querySelector('.stage-canvas').getBoundingClientRect(), v = s.view, k = c.width / (v.x1 - v.x0);
          const keys = [...document.querySelectorAll('.pad .key')].map((x) => x.getBoundingClientRect());
          return { gap: Math.max(0, -v.y0 * k), stage: c.height, seen: v.x1 - v.x0, small: Math.min(...keys.map((r) => Math.min(r.width, r.height))), padIn: keys.every((r) => r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1), q: document.querySelector('.q-line').getBoundingClientRect().width > 100 };`);
        expect(m.gap <= m.stage * 0.06, `${w} px ${game}: the scene fills the space above the pad (unused ${Math.round(m.gap)} of ${Math.round(m.stage)} px)`);
        expect(m.seen >= 796 && m.seen <= 1610, `${w} px ${game}: the players and the question stay in view (${Math.round(m.seen)} scene units across)`);
        expect(m.small >= 44 && m.padIn && m.q, `${w} px ${game}: keys are at least 44 px and on screen`);
        const sc = (await st()).scene, v = (await st()).view;
        if (game === 'derby') expect(sc.zone[0] > v.x0 + 150 && sc.zone[0] < v.x1 - 150 && sc.field.mx < v.x1 - 100, `${w} px derby: batter, plate and pitcher are on screen`);
        if (game === 'galaxy') { await b.waitFor(`Math.abs(__arcadePlay.state().scene.rockX - Math.min(1010, ${v.x1} - 180)) < 30`, 6000); expect((await st()).scene.rockX < v.x1 - 120, `${w} px galaxy: the asteroid waits on screen`); }
        await shot(`portrait-${w}-${game}`, 300);
      }
    }
    // a phone on its side
    await b.viewport(844, 390, true);
    for (const game of ['derby', 'galaxy', 'racers']) {
      await open(`#/play/${game}?facts=7x8`); await asking(); await b.wait(400);
      const m = await b.js('const s = __arcadePlay.state(), v = s.view; const keys = [...document.querySelectorAll(".pad .key")].map((x) => x.getBoundingClientRect()); return { y0: v.y0, small: Math.min(...keys.map((r) => Math.min(r.width, r.height))), in: keys.every((r) => r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1) };');
      expect(m.y0 >= -3 && m.small >= 44 && m.in, `phone on its side, ${game}: the scene fills its space and the keys are whole (${JSON.stringify(m)})`);
      await shot(`landscape-${game}`, 300);
    }
    await b.viewport(1366, 768);
  }

  // ---- P. A picture that fails to load: the game draws its own and plays on ---------------------------------------------
  if (arg < 0) {
    const gone = 'tests/fixtures/math-arcade/no-such-picture';
    const broken = await startServer({ overlay: Object.fromEntries(['derby-pitcher.png', 'derby-batter-blue.png', 'derby-stadium-sandlot.webp', 'galaxy-ship-comet.png', 'galaxy-bg-sector-1.webp', 'racers-car-zip.png', 'racers-bg-meadow.webp', 'coach.png', 'card-derby.webp'].map((f) => [`games/math-arcade/art/${f}`, gone])) });
    const errs = b.errors.length;
    try {
      const at = (hash) => broken.origin + BASE + 'games/math-arcade.html' + hash;
      for (const url of ['about:blank', at('#/games')]) await b.send('Page.navigate', { url });
      await b.waitFor('document.body && document.body.dataset.ready', 10000); await b.wait(600);
      expect(await b.js('return !document.querySelector(".game-derby img.game-pic") && !!document.querySelector(".game-derby .game-pic svg");'), 'a missing card picture is replaced by the drawn one');
      for (const [game, miss] of [['derby', { stadium: false, batter: false, pitcher: false }], ['galaxy', { ship: false, sector: false }], ['racers', { car: false, track: false }]]) {
        for (const url of ['about:blank', at(`#/play/${game}?facts=6x6`)]) await b.send('Page.navigate', { url });
        await asking(); await b.wait(500);
        const sc = (await st()).scene;
        eq(Object.fromEntries(Object.keys(miss).map((k) => [k, sc.art[k]])), miss, `${game}: the missing pictures are not used`);
        expect((await colors()) > 12, `${game}: the scene is still drawn`);
        if (game === 'derby') {
          await shot('art-missing');
          await tap(1); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
          // the coach picture is asked for when coaching opens; the drawn coach takes its place once the request has failed
          const swapped = await b.waitFor('!document.querySelector("img.coach-face") && !!document.querySelector(".coach-face svg")', 8000).then(() => true, () => false);
          expect(swapped, 'a missing coach picture is replaced by the drawn coach');
        }
        await tap(36); await go(); await b.waitFor('__arcadePlay.state().answered >= 1 && __arcadePlay.state().phase !== "retry"', 9000);
      }
      eq(b.errors.slice(errs), [], 'no script errors when pictures are missing');
    } finally { broken.close(); }
  }
  // PERF-14: script errors and failed requests are checked for the WHOLE run, not only up to section O. The only
  // failures allowed are the pictures that section P leaves out on purpose (asked for from its own server).
  eq(b.errors, [], 'no script or console errors in the whole run');
  eq(b.failures.filter((f) => !/\/games\/math-arcade\/art\//.test(String(f))), [], 'no failed requests in the whole run (apart from the pictures left out on purpose)');
  console.log(`math-arcade.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close();
}

