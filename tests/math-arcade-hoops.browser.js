// Basketball Shootout (the fourth Math Arcade game) in a real browser: a round by touch on a phone and by keyboard on
// a laptop (a basket for a correct answer, a shot off the rim and the coach for a wrong one, a recovery shot for the
// answer worked out with the coach: assisted record and 2 stars only), the shooting streak and the records kept after
// a reload, each kind of unlockable bought, equipped and seen on the court, the pause holding a shot in the air, the
// daily challenge and the grown-up page naming the game, and no page errors. Division rounds run once division exists.
// SS_SHOTS=<folder> saves screenshots. --site <dir> runs against a built site.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';
import * as E from '../games/math-arcade/engine.js';

const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const SHOTS = process.env.SS_SHOTS;
const shot = async (name, settle = 300) => { if (SHOTS) { await b.wait(settle); await b.shot(path.join(SHOTS, `hoops-${name}.png`)); } };
const page = server.origin + BASE + 'games/math-arcade.html';
const KEY = 'studyscoop-math-arcade-v1';

// A silent stand-in for the browser voice.
await b.initScript(`(() => {
  const synth = { speaking: false, getVoices: () => [], speak(u) { setTimeout(() => u.onend && u.onend(), 5); }, cancel() {}, addEventListener() {} };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
})();`);

const open = async (hash = '') => {
  for (const url of ['about:blank', page + hash]) await b.send('Page.navigate', { url });
  await b.waitFor('document.body && document.body.dataset.ready', 10000);
};
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
const saved = () => b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}));`);
const seed = async (fn, arg = null) => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db, ${JSON.stringify(arg)}); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const answerOf = (id) => E.getFact(id).answer;
const tap = (digits) => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('.pad [data-k="' + d + '"]').click(); document.querySelector('.pad [data-k="go"]').click();`);
const key = async (k) => {
  const vk = /^\d$/.test(k) ? 48 + Number(k) : { Enter: 13, Escape: 27 }[k] || 0;
  for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: /^\d$/.test(k) ? `Digit${k}` : k, windowsVirtualKeyCode: vk, text: type === 'keyDown' && /^\d$/.test(k) ? k : undefined });
};
const typeKeys = async (digits) => { for (const d of String(digits)) await key(d); await key('Enter'); };
const count = (sel) => b.js(`return document.querySelectorAll(${JSON.stringify(sel)}).length;`);
const click = (sel) => b.js(`document.querySelector(${JSON.stringify(sel)}).click();`);
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
const nextAsked = (n) => b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${n} && __arcadePlay.state().phase === 'asking'`, 15000);
const counters = async () => (await saved()).profile.counters;
/**
 * The color the scene shows at a scene point (1600 x 900 space), read from the canvas. play.js draws the scene scaled
 * by k with the bottom edge on the canvas bottom; `view` (from the play state) says which part is visible.
 */
const sceneColor = (x, y) => b.js(`const s = __arcadePlay.state(), c = document.querySelector('.stage-canvas'), v = s.view;
  const k = c.width / (v.x1 - v.x0 - 4), oy = c.height - 900 * k, px = Math.round((${x} - (v.x0 + 2)) * k), py = Math.round(${y} * k + oy);
  return [...c.getContext('2d').getImageData(px, py, 1, 1).data].slice(0, 3);`);

/** One correct answer (touch or keys); returns the play state after the shot has scored. */
async function correct(how = 'touch') {
  const s = await st(); const ans = answerOf(s.fact);
  if (how === 'touch') await tap(ans); else await typeKeys(ans);
  return s;
}

try {
  // ---- A. Home: the fourth game card, the free-play route --------------------------------------------------------
  await b.viewport(390, 844, true);
  await open();
  eq(await b.js('return document.querySelector(".game-card").offsetWidth;'), 0, 'games wait until the learner chooses facts');
  await click('.op-switch [data-op="mul"]');
  await b.waitFor('document.querySelector(".practice-panel")?.offsetWidth > 0');
  await click('.quest-next');
  await b.waitFor('document.querySelector(".game-card")?.offsetWidth > 0');
  eq(await count('.game-card'), 4, 'four games on step three');
  eq(await b.js('return document.querySelector(\'.game-card[data-game="hoops"] strong\').textContent;'), 'Basketball Shootout', 'the new card is named Basketball Shootout');
  await b.waitFor('document.querySelector(".game-hoops img.game-pic")?.naturalWidth === 800', 8000);
  expect(await b.js('return document.querySelector(".game-hoops img.game-pic").naturalWidth === 800;'), 'real basketball cover loaded');
  eq(await b.js('return document.querySelector(\'.game-card[data-game="hoops"]\').getAttribute("href");'), '#/play/hoops', 'free play route');
  await shot('home-390', 400);

  // ---- B. A round by touch at 390 x 844 ----------------------------------------------------------------------------
  await click('.game-card[data-game="hoops"]');
  await asking();
  eq(await b.js('return document.querySelector(".play").dataset.game;'), 'hoops', 'the Basketball Shootout table is open');
  let s = await st();
  eq([s.scene.made, s.scene.tries, s.scene.points, s.scene.court, s.scene.uniform, s.scene.ballItem], [0, 0, 0, 'court-gym', 'uniform-home', 'ball-classic'], 'a new player starts in the School Gym with the free jersey and ball');
  expect((await b.js('const r = document.querySelector(".q-line").getBoundingClientRect(), p = document.querySelector(".pad").getBoundingClientRect(); return r.bottom <= innerHeight && p.bottom <= innerHeight + 1 && r.top >= 0;')), '390x844: question, answer and number pad on screen together');
  await b.waitFor('__arcadePlay.state().scene.art.court && __arcadePlay.state().scene.art.player',8000);
  await shot('ready-390', 900);
  const stars0 = (await saved()).profile.stars;
  // 1) correct: a swish
  const startX = (await st()).scene.player[0];
  await key('ArrowRight');
  expect((await st()).scene.player[0] > startX, 'keyboard moves the shooter before a shot');
  s = await st();
  for (const d of String(answerOf(s.fact))) await click('.pad [data-k="' + d + '"]');
  await b.waitFor('__arcadePlay.state().scene.last === "swish"', 4000);
  await b.waitFor('__arcadePlay.state().scene.net > 0', 6000);
  let sc = (await st()).scene;
  eq([sc.last, sc.made, sc.tries, sc.points, sc.run], ['swish', 1, 1, 2, 1], 'a correct answer is a basket: +2 points, 1 of 1, streak 1');
  await shot('swish-390', 0);
  await nextAsked(s.count);
  eq([(await counters()).baskets, (await counters()).hoopsStreak, (await counters()).hoopsRound], [1, 1, 1], 'the basket is counted and the records saved');
  // 2) correct again: streak 2
  s = await correct('touch'); await nextAsked(s.count);
  sc = (await st()).scene;
  eq([sc.made, sc.tries, sc.points, sc.run, sc.best, (await st()).streak], [2, 2, 4, 2, 2, 2], 'two in a row: the shooting streak and BEST are 2');
  eq((await counters()).hoopsStreak, 2, 'the best streak is saved');
  // 3) reload in the middle of the round: the round, the streak and the records carry on
  await open('#/play/hoops');
  await asking();
  s = await st();
  eq([s.streak, s.scene.best, (await counters()).baskets, s.scene.made, s.scene.tries, s.scene.points, s.scene.run], [2, 2, 2, 2, 2, 4, 2], 'after a reload the streak, the scoreboard and the records carry on');
  // 4) wrong: a shot off the rim, then the coach
  const missFact = s.fact, starsBeforeMiss = (await saved()).profile.stars;
  await tap(answerOf(missFact) + 1);
  await b.waitFor('__arcadePlay.state().scene.last === "rim-out"', 4000);
  await b.wait(500); await shot('miss-390', 0);
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  sc = (await st()).scene;
  eq([sc.last, sc.run, sc.rimOuts, await b.js('return !document.querySelector(".coach").hidden;')], ['rim-out', 0, 1, true], 'a wrong answer misses off the rim, the streak ends and the coach opens');
  await shot('coach-390', 200);
  eq(await count('.court-line'), 1, 'a single correction step');
  const firstHint = await b.js('return document.querySelector(".court-line").textContent;');
  await click('.court-help .btn-go');
  expect(await b.js('return document.querySelector(".court-line").textContent;') !== firstHint, 'next advances the hint');
  await click('.court-help .row button');
  eq(await b.js('return document.querySelector(".court-line").textContent;'), firstHint, 'back restores the first hint');
  // 5) the answer worked out with the coach: a recovery shot, assisted, 2 stars
  const ptsBefore = sc.points, madeBefore = sc.made;
  await tap(answerOf(missFact));
  await b.waitFor('__arcadePlay.state().scene.last === "recovery"', 4000);
  await b.waitFor('__arcadePlay.state().scene.net > 0', 6000); await shot('recovery-390', 0);
  sc = (await st()).scene;
  eq([sc.points - ptsBefore, sc.made - madeBefore, sc.recoveries, sc.run], [1, 1, 1, 0], 'the recovery shot goes in for 1 point and the streak stays at 0');
  expect(/YOU WORKED IT OUT/.test(await b.js('return document.querySelector(".banner").textContent;')), 'the banner says it was worked out');
  let db = await saved();
  eq([db.facts[missFact].assisted, db.facts[missFact].independentCorrect, db.facts[missFact].lastKind], [1, 0, 'assisted'], 'the fact is recorded as assisted, not independent');
  eq(db.profile.stars - starsBeforeMiss, 2, 'the recovery shot earns the 2 stars of a helped answer');
  eq([db.profile.counters.baskets, db.profile.counters.hoopsStreak], [2, 2], 'a recovery shot is not a basket made on your own and sets no streak record');
  expect(db.profile.stars - stars0 >= 22, 'stars from the two baskets (10 each) and the recovery shot (2)');
  // 6) finish the round: the end screen shows the game's scores; the most baskets in a round is a record
  for (let i = 0; i < 20 && await st(); i++) {
    s = await st();
    if (s.phase === 'judging') { await b.wait(200); continue; }
    if (s.phase !== 'asking' && s.phase !== 'retry') { await b.wait(200); continue; }
    await tap(answerOf(s.fact));
    await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${s.count} || __arcadePlay.state().phase === 'done'`, 15000);
  }
  await b.waitFor('!!document.querySelector(".done")', 15000);
  const tiles = await b.js('return [...document.querySelectorAll(".done .tile small")].map((x) => x.textContent);');
  expect(tiles.includes('Points') && tiles.includes('Baskets'), 'the round-complete screen shows Points and Baskets');
  db = await saved();
  expect(db.profile.counters.hoopsRound >= 10, `most baskets in one round is saved (${db.profile.counters.hoopsRound})`);
  eq(db.sessions[db.sessions.length - 1].game, 'hoops', 'the round is logged as a Basketball Shootout round');
  await shot('done-390', 300);

  // ---- C. Keyboard at 1366 x 768 -----------------------------------------------------------------------------------
  await b.viewport(1366, 768, false);
  await open('#/play/hoops');
  await asking();
  await shot('ready-1366', 900);
  const k0 = await st();
  s = await correct('keys');
  await b.waitFor('__arcadePlay.state().scene.net > 0', 6000);
  eq((await st()).scene.last, 'swish', 'keyboard: digits and Enter shoot a basket');
  await shot('swish-1366', 0);
  await nextAsked(s.count);
  s = await st();
  await typeKeys(answerOf(s.fact) + 1);
  await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
  eq((await st()).scene.last, 'rim-out', 'keyboard: a wrong answer misses');
  await shot('coach-1366', 200);
  await typeKeys(answerOf(s.fact));
  await b.waitFor('__arcadePlay.state().scene.last === "recovery"', 4000);
  eq((await saved()).facts[s.fact].lastKind, 'assisted', 'keyboard: the recovery shot is assisted');
  expect(k0.scene.made === 0, 'a new round starts a new scoreboard');

  // ---- D. Pause holds the shot -------------------------------------------------------------------------------------
  await nextAsked(s.count);
  s = await st();
  await tap(answerOf(s.fact));
  await b.waitFor('__arcadePlay.state().scene.shotT > 300', 4000);
  await key('Escape');
  await b.waitFor('__arcadePlay.state().paused', 2000);
  const held = (await st()).scene.shotT; const ballHeld = (await st()).scene.ball;
  await b.wait(900);
  eq([(await st()).scene.shotT, (await st()).scene.ball, (await st()).phase], [held, ballHeld, 'judging'], 'paused: the ball stays in the air and the next question waits');
  await shot('paused-1366', 0);
  await key('Escape');
  await nextAsked(s.count);
  expect((await st()).scene.shotT === 0, 'after the pause the shot finishes and the next question comes');

  // ---- E. Unlock and equip each kind of item; each is drawn on the court -------------------------------------------
  await seed((d) => { d.profile.stars = 5000; d.freeRun = null; });
  await open('#/rewards');
  eq(await b.js('return [...document.querySelectorAll(".shop-game h2")].map((x) => x.textContent);').then((x) => x.slice(-1)), ['Basketball Shootout'], 'the shop has a Basketball Shootout section');
  eq(await b.js('const g = [...document.querySelectorAll(".shop-game")].pop(); return [...g.querySelectorAll("h3")].map((x) => x.textContent);'), ['Courts', 'Jerseys', 'Basketballs'], 'with courts, jerseys and basketballs');
  eq(await count('.shop-item[data-item^="court-"] img.swatch-art'), 4, 'all four courts have photo thumbnails');
  eq(await count('.shop-item[data-item^="uniform-"] .swatch svg'), 4, 'jerseys have drawn previews');
  eq(await count('.shop-item[data-item^="ball-"] img.swatch-art'), 4, 'all four balls have photo previews');
  await shot('shop-1366', 300);
  const picks = { court: 'court-park', uniform: 'uniform-royal', ball: 'ball-glow' };
  for (const id of Object.values(picks)) {
    await click(`.shop-item[data-item="${id}"] .btn-go`);
    await b.waitFor(`document.querySelector('.shop-item[data-item="${id}"]').classList.contains('on')`, 3000);
  }
  db = await saved();
  eq([db.profile.equipped.court, db.profile.equipped.uniform, db.profile.equipped.ball], Object.values(picks), 'bought and equipped (saved)');
  for (const [w, h] of [[1366, 768], [390, 844]]) {
    await b.viewport(w, h, w < 1024);
    await open('#/play/hoops');
    await asking(); await b.wait(700);
    await b.js('__arcadePlay.pose(0)'); await b.wait(150);
    s = await st();
    eq([s.scene.court, s.scene.uniform, s.scene.ballItem], Object.values(picks), `${w}: the scene uses the equipped court, jersey and ball`);
    eq([s.scene.art.court, s.scene.art.player], [true,true], `${w}: real court and player artwork loaded`);
    // The installed set-pose sprite's neutral top and shorts are at these scene points.
    // The old (640,665) point is now the player's bare leg, which must NOT be tinted.
    const jersey = await Promise.all([[600, 541], [600, 559], [617, 602]].map(([x,y]) => sceneColor(x,y)));
    expect(jersey.every(([r,g,b]) => b > r + 20 && b > g + 20), `${w}: royal blue uniform tint visible (${JSON.stringify(jersey)})`);
    const skin = await sceneColor(640, 665);
    expect(skin[0] > skin[2] + 10, `${w}: player skin is not tinted (${skin})`);
    const [bx, by] = s.scene.ball;
    const ballPx = await sceneColor(Math.round(bx + 27 * 0.25), Math.round(by - 27 * 0.6));
    expect(s.scene.art.ball && ballPx[2] > ballPx[0] + 20 && ballPx[1] > ballPx[0], `${w}: the glow ball is drawn (${ballPx})`);
    await shot(`equipped-${w}`, 0);
    await b.js('__arcadePlay.pose(null)');
  }

  for (const court of ['gym','arena','championship']) {
    await seed((d, selected) => { const id='court-'+selected; if (!d.profile.owned.includes(id)) d.profile.owned.push(id); d.profile.equipped.court=id; d.freeRun=null; }, court);
    await open('#/play/hoops'); await asking();
    await b.waitFor('__arcadePlay.state().scene.art.court && __arcadePlay.state().scene.art.player',8000);
    eq((await st()).scene.court,'court-'+court,'equipped realistic '+court+' court loads');
  }

  // ---- F. Other screens: daily challenge game choice, the grown-up page, and screenshots of each size --------------
  await b.viewport(1366, 768, false);
  await open('#/daily');
  await b.waitFor('document.querySelector(".choose .game-card")', 5000);
  eq(await count('.choose .game-card'), 4, 'the daily challenge offers all four games');
  await click('.choose .game-card[data-game="hoops"]');
  await b.waitFor('document.querySelector(".play-hoops")', 8000);
  expect(true, 'Basketball Shootout opens as the daily challenge game');
  await open('#/grownups');
  expect(await b.js('return document.body.textContent.includes("Basketball Shootout");'), 'the grown-up page names the game');
  for (const [w, h] of [[844, 390], [768, 1024], [320, 568]]) {
    await b.viewport(w, h, true);
    await open('#/play/hoops'); await asking(); await b.wait(800);
    expect(await b.js('const r = document.querySelector(".q-line").getBoundingClientRect(), p = document.querySelector(".pad").getBoundingClientRect(); return r.bottom <= innerHeight + 1 && p.bottom <= innerHeight + 1;'), `${w}x${h}: question and pad on screen`);
    await shot(`ready-${w}x${h}`, 0);
  }

  // ---- G. Reduced motion -------------------------------------------------------------------------------------------
  await seed((d) => { d.settings.motion = 'on'; });
  await b.viewport(1366, 768, false);
  await open('#/play/hoops'); await asking();
  s = await st();
  eq(s.reduced, true, 'the reduced-motion setting reaches the game');
  await tap(answerOf(s.fact));
  await b.waitFor('__arcadePlay.state().scene.net > 0', 3000);
  eq((await st()).scene.last, 'swish', 'with reduced motion a correct answer is still a basket (a shorter, calmer shot)');
  await nextAsked(s.count);
  await seed((d) => { d.settings.motion = 'auto'; });

  // ---- H. Division (runs once division mode exists) ----------------------------------------------------------------
  const divReady = Array.isArray(E.DIV_FACTS) && E.DIV_FACTS.length === 144;
  if (divReady) {
    await open('#/play/hoops?facts=56/7,72/9,42/6');
    await asking();
    s = await st();
    const op = await b.js('return document.querySelector(".q-line").dataset.op || "";');
    if (op === 'div') {
      eq(E.getFact(s.fact).op, 'div', 'division: the question is a division fact');
      expect(await b.js('return !!document.querySelector(".q-line .ldiv");'), 'division: long-division notation in the question area');
      await tap(answerOf(s.fact)); await b.waitFor('__arcadePlay.state().scene.net > 0', 6000);
      eq((await st()).scene.last, 'swish', 'division: a correct quotient is a basket');
      await shot('div-swish-1366', 0);
      await nextAsked(s.count); s = await st();
      await tap(answerOf(s.fact) + 1); await b.waitFor('__arcadePlay.state().phase === "retry"', 8000);
      eq((await st()).scene.last, 'rim-out', 'division: a wrong quotient misses and the coach opens');
      await shot('div-coach-1366', 200);
      await tap(answerOf(s.fact)); await b.waitFor('__arcadePlay.state().scene.last === "recovery"', 4000);
      const book = await b.js('const d = JSON.parse(localStorage.getItem("studyscoop-math-arcade-v1")); return JSON.stringify(d).includes(\'"assisted":1\');');
      expect(book, 'division: the recovery shot is recorded as assisted');
    } else console.log('math-arcade-hoops.browser: division facts exist but the question area does not show them yet: division steps skipped');
  } else console.log('math-arcade-hoops.browser: division mode not present: division steps skipped');

  // Touch movement and auto-submit use real browser events without pressing GO.
  await b.viewport(390, 844, true);
  await open('#/play/hoops?facts=12x12,7x8');
  await asking();
  await b.waitFor('__arcadePlay.state().view && __arcadePlay.state().fact === "12x12"');
  const beforeMove = (await st()).scene.player;
  const point = await b.js('const r=document.querySelector(".stage-canvas").getBoundingClientRect(); return {x:r.left+r.width*.3,y:r.top+r.height*.65};');
  await b.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[point] });
  await b.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{x:point.x+54,y:point.y-22}] });
  await b.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await b.waitFor('__arcadePlay.state().scene.player[0] > ' + beforeMove[0]);
  expect((await st()).scene.player[1] < beforeMove[1], 'dragging moves the shooter up and right');
  await key('1'); await key('4'); await b.wait(850);
  eq((await st()).scene.tries, 0, 'a partial answer waits for the last digit');
  await b.js('for(const k of ["5","del"]) document.querySelector(".pad [data-k=\\""+k+"\\"]").click();');
  await b.wait(850);
  eq([(await st()).input, (await st()).scene.tries], ['14', 0], 'erasing cancels the pending shot');
  await key('4');
  await b.waitFor('__arcadePlay.state().scene.last === "swish"', 4000);
  eq((await st()).scene.tries, 1, 'a complete keyboard answer shoots exactly once without Enter');

  eq(b.errors, [], 'no script or console errors');
  eq(b.failures.filter((f) => !/\/games\/math-arcade\/art\//.test(String(f))), [], 'no failed requests');
  console.log(`math-arcade-hoops.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close();
}

