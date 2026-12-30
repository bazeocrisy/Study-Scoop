// Math Arcade division (D64) in a real browser: the Multiplication / Division choice, a division round in every game
// with a miss, the coach and a helped answer (assisted, never independent), long-division layout on phones, tablets and
// laptops with the keypad on screen, a division daily challenge and Quick Check, the assessment and timed round, the
// grown-up dashboard kept apart by operation, reload, multiplication progress left exactly as it was, and a save with
// division data opened by the production arcade (rollback). `--site <dir>` runs it on a built site.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';
import * as E from '../games/math-arcade/engine.js';
import { simulate } from './lib/arcade-sim.js';

const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const page = server.origin + BASE + 'games/math-arcade.html';
const KEY = 'studyscoop-math-arcade-v1';
const MUL_FIELDS = ['facts', 'days', 'sessions', 'current', 'assessments', 'plan', 'goal'];

await b.initScript(`(() => { const synth = { speaking: false, getVoices: () => [], speak(u) { setTimeout(() => u.onend && u.onend(), 5); }, cancel() {}, addEventListener() {} };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); })();`);
const open = async (hash = '', base = page) => { for (const url of ['about:blank', base + hash]) await b.send('Page.navigate', { url }); await b.waitFor('document.body && document.body.dataset.ready', 10000); };
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
const saved = () => b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}));`);
const seedOn = async (origin, text) => {
  for (const url of ['about:blank', origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`localStorage.clear(); localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(text)});`);
};
const seed = async (fn) => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const answerOf = (id) => E.getFact(id).answer;
const tap = (digits, pad = '.pad') => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('${pad} [data-k="' + d + '"]').click();`);
const go = (pad = '.pad') => b.js(`document.querySelector('${pad} [data-k="go"]').click();`);
const text = (sel) => b.js(`const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null;`);
const click = (sel) => b.js(`document.querySelector(${JSON.stringify(sel)}).click();`);
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && ["asking"].includes(__arcadePlay.state().phase)', t);
/** Where the long-division parts are, and whether the question, the answer box and every key are on the screen. */
const layout = () => b.js(`
  const r = (el) => { if (!el) return null; const x = el.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
  const W = innerWidth, H = innerHeight, inView = (x) => !!x && x.w > 0 && x.l >= -1 && x.t >= -1 && x.r <= W + 1 && x.b <= H + 1;
  const ans = r(document.querySelector('.ldiv .q-ans')), dvs = r(document.querySelector('.ldiv-divisor')), house = r(document.querySelector('.ldiv-house')), dd = r(document.querySelector('.ldiv-dividend'));
  const keys = [...document.querySelectorAll('.pad .key')].map(r);
  return { ans, dvs, house, dd, allKeys: keys.length === 12 && keys.every(inView), keysMin: Math.min(...keys.map((k) => Math.min(k.w, k.h))), ansIn: inView(ans), houseIn: inView(house), dvsIn: inView(dvs),
    above: !!ans && !!house && ans.b <= house.t + 6, left: !!dvs && !!house && dvs.r <= house.l + 4, inside: !!dd && !!house && dd.l >= house.l && dd.r <= house.r + 1,
    over: !!ans && !!dd && ans.l < dd.r && ans.r > dd.l, pageScroll: document.documentElement.scrollWidth > W + 1 };`);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-div-'));
let prod = null;
try {
  // ---- A. A learner with multiplication progress chooses Division -----------------------------------------------------
  await b.viewport(1280, 800, false);
  const sim = simulate({ days: 4, accuracy: 0.85, seed: 11 });
  await seedOn(server.origin, JSON.stringify({ schema: 1, ...sim.state, profile: { stars: 500, starsEarned: 500 }, settings: { motion: 'on' } }));
  await open('#/');
  const before = await saved();
  const mulBefore = JSON.stringify(MUL_FIELDS.map((k) => before[k] ?? null));
  const masteredBefore = E.masteredCount(before);
  expect((await text('.meter')).includes(`${masteredBefore} of 144`), 'home shows multiplication mastery');
  eq(await text('.hero-kicker'), 'Multiplication facts 1 to 12', 'multiplication is the default');
  eq(await b.js('return [...document.querySelectorAll(".op-switch [data-op]")].map((x) => [x.dataset.op, x.offsetWidth > 0]);'), [['mul', true], ['div', true]], 'a clear Multiplication / Division choice');
  eq(await b.js('return [...document.querySelectorAll(".game-card strong")].map((x) => x.textContent).slice(0, 3);'), ['Home Run Derby', 'Math Galaxy', 'Math Racers'], '"Math Racers" is the name shown');
  await click('.op-switch [data-op="div"]');
  await b.waitFor('document.querySelector(".hero-kicker").textContent === "Division facts 1 to 12"');
  eq((await saved()).settings.op, 'div', 'the choice is remembered');
  expect((await text('.meter')).includes('0 of 144 facts mastered'), 'division mastery starts at 0 of 144');
  eq(await b.js('return document.activeElement?.textContent;'), 'Division', 'focus moves to the new step heading');
  eq(await b.js('return document.querySelectorAll(".table-grid button").length;'), 13, 'free play: all mixed or one or more tables');
  expect((await text('.table-grid [data-pick="table-7"]')).includes('÷ 7'), 'division tables are divisors');

  // ---- B. Each game in division: bracket, a miss, the coach, a helped answer, then an independent one -----------------
  const games = await b.js('return [...document.querySelectorAll(".game-card")].map((x) => x.dataset.game);');
  expect(['derby', 'galaxy', 'racers'].every((g) => games.includes(g)), 'the three games are on the home screen');
  const plan = { derby: ['56/7', '24/6', '81/9'], galaxy: ['42/6', '63/9', '12/3'], racers: ['72/8', '35/5', '96/12'], hoops: ['54/9', '32/4', '18/2'] };
  for (const game of games.filter((g) => plan[g])) {
    const [miss, solo] = plan[game], f = E.getFact(miss);
    await open(`#/play/${game}?facts=${plan[game].join(',')}`);
    await asking();
    eq((await st()).fact, miss, `${game}: the named division fact is asked`);
    eq(await b.js('return [document.querySelector(".q-line").dataset.op, document.querySelector(".q-line").getAttribute("aria-label"), document.querySelector(".ldiv-divisor").textContent, document.querySelector(".ldiv-dividend").textContent, document.querySelector(".q-fact").textContent];'),
      ['div', `${f.a} divided by ${f.b} equals`, String(f.b), String(f.a), `${f.a} ÷ ${f.b}`], `${game}: long division with a spoken label`);
    const L = await layout();
    expect(L.above && L.left && L.inside && L.over, `${game}: the answer box is above the bracket, over the dividend; the divisor is outside on the left (${JSON.stringify(L)})`);
    await tap(f.answer + 1); await go();
    await b.waitFor('__arcadePlay.state().phase === "retry"', 12000);
    const coach = await b.js('return { strategy: document.querySelector(".coach").dataset.strategy, reveal: document.querySelector(".coach").dataset.reveal, text: document.querySelector(".coach").innerText, svg: document.querySelector(".coach-viz svg") ? document.querySelector(".coach-viz svg").getAttribute("aria-label") : "" };');
    eq([coach.strategy, coach.reveal], ['family', 'false'], `${game}: the coach teaches with the fact family first`);
    if (game === 'hoops') {
      expect(coach.text.includes(`${f.b} × ? = ${f.a}`) && !coach.text.includes('How many jumps'), 'basketball shows only the first hint');
      await click('.court-help .btn-go');
      expect((await text('.court-line')).includes('How many jumps'), 'next gives a single counting prompt');
    } else expect(coach.text.includes(`${f.b} × ? = ${f.a}`) && coach.text.includes(`Your turn: ${f.a} ÷ ${f.b} = ?`), `${game}: missing factor and the try-again line`);
    expect(!(coach.text.match(/\d+/g) || []).map(Number).includes(f.answer), `${game}: the coach does not give the answer before the reveal`);
    await tap(f.answer); await go();
    await b.waitFor(`__arcadePlay.state().fact === ${JSON.stringify(solo)} && __arcadePlay.state().phase === "asking"`, 15000);
    await tap(answerOf(solo)); await go();
    await b.waitFor('__arcadePlay.state().answered >= 2', 9000);
    const db = await saved();
    eq([db.div.facts[miss].incorrect, db.div.facts[miss].assisted, db.div.facts[miss].independentCorrect], [1, 1, 0], `${game}: the helped answer is assisted, not independent`);
    eq([db.div.facts[solo].independentCorrect, db.div.facts[solo].history[0][3]], [1, game], `${game}: the next fact, answered alone, is independent and recorded for this game`);
    eq(JSON.stringify(MUL_FIELDS.map((k) => db[k] ?? null)), mulBefore, `${game}: multiplication progress is unchanged`);
  }
  // a second miss shows the whole solution (the reveal)
  await open('#/play/derby?facts=48/8');
  await asking();
  for (const n of [1, 2]) { await tap(7); await go(); await b.waitFor(`__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses >= ${n}`, 12000); }
  const rev = await b.js('return { reveal: document.querySelector(".coach").dataset.reveal, strategy: document.querySelector(".coach").dataset.strategy, text: document.querySelector(".coach").innerText };');
  eq([rev.reveal, rev.strategy], ['true', 'missing'], 'a second miss: the second strategy, with the answer');
  expect(rev.text.includes('48 ÷ 8 = 6') && rev.text.includes('Now type it: 48 ÷ 8 = 6'), 'the reveal states 48 ÷ 8 = 6');
  await tap(6); await go(); await b.waitFor('__arcadePlay.state().answered >= 1', 9000);
  eq((await saved()).div.facts['48/8'].assisted, 1);

  // ---- C. Layout: phones, tablet and laptop, with the keypad, and with the coach open ----------------------------------
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [844, 390], [768, 1024], [1366, 768]]) {
    await b.viewport(w, h, w < 1024);
    await open('#/play/galaxy?facts=144/12,8/1');
    await asking();
    await b.wait(150);
    let L = await layout();
    expect(L.ansIn && L.houseIn && L.dvsIn && L.allKeys && L.above && L.left && !L.pageScroll, `${w}x${h}: question, answer box and all 12 keys on screen (${JSON.stringify(L)})`);
    expect(L.keysMin >= 44, `${w}x${h}: keys at least 44 px (${L.keysMin})`);
    await tap(13); await go();
    await b.waitFor('__arcadePlay.state().phase === "retry"', 12000); await b.wait(200);
    L = await layout();
    const c = await b.js('const card = document.querySelector(".coach-card").getBoundingClientRect(), foot = document.querySelector(".coach-foot").getBoundingClientRect(), pic = document.querySelector(".coach-viz svg").getBoundingClientRect(); return { cardIn: card.top >= -1 && card.bottom <= innerHeight + 1, footIn: foot.bottom <= innerHeight + 1 && foot.top >= 0, pic: pic.height > 40 && pic.top >= card.top - 1 && pic.bottom <= foot.top + 2 };');
    expect(c.cardIn && c.footIn && c.pic, `${w}x${h}: the coach card, its picture and "Your turn" fit (${JSON.stringify(c)})`);
    expect(L.ansIn && L.allKeys, `${w}x${h}: with the coach open the answer box and keys stay on screen (${JSON.stringify(L)})`);
    await tap(12); await go(); await b.waitFor('__arcadePlay.state().answered >= 1', 9000);   // closes the coaching
  }
  await b.viewport(1280, 800, false);

  // ---- D. Division daily challenge and its Quick Check ----------------------------------------------------------------
  await open('#/daily');
  await b.waitFor('document.querySelector(".choose .game-card")');
  await click('.choose .game-card[data-game="racers"]');
  await b.waitFor('window.__arcadePlay && ["asking", "intro"].includes(__arcadePlay.state().phase)', 15000);
  for (let i = 0; i < 3; i++) {
    let s = await st();
    if (s.phase === 'intro') { await click('.intro-card .btn-go'); await asking(); s = await st(); }
    expect(s.fact.includes('/'), `daily question ${i + 1} is a division fact (${s.fact})`);
    await tap(answerOf(s.fact)); await go();
    await b.waitFor(`__arcadePlay.state().count > ${s.count} || __arcadePlay.state().phase === "intro"`, 15000);
  }
  let db = await saved();
  expect(db.div.current && db.div.current.queue.length === 54 && db.div.current.index >= 3 && db.div.current.queue.every((q) => q.id.includes('/')), 'the division challenge is saved in the division book (54 questions)');
  eq(JSON.stringify(MUL_FIELDS.map((k) => db[k] ?? null)), mulBefore, 'the multiplication challenge is not touched');
  // jump to the Quick Check (the practice part was tested above)
  await seed((d) => { d.div.current.index = d.div.current.queue.length; });
  await b.viewport(390, 844, true);
  await open('#/daily');
  await click('[data-act="start-check"]');
  await b.waitFor('document.querySelector(".quiz .ldiv")');
  let L = await layout();
  expect(L.ansIn && L.houseIn && L.allKeys && L.above && L.left, `Quick Check at 390x844: long division and the keypad on screen (${JSON.stringify(L)})`);
  eq(await text('.quiz .q-fact'), E.factText(E.getFact(await b.js('return document.querySelector(".quiz").dataset.fact;'))), 'the Quick Check asks division');
  for (let i = 0; ; i++) {
    const id = await b.js('const q = document.querySelector(".quiz"); return q ? q.dataset.fact : null;');
    if (!id) break;
    const n = await text('.quiz-count');
    if (i === 1) await click('.quiz [data-act="skip"]'); else { await tap(answerOf(id)); await go(); }
    await b.waitFor(`!document.querySelector('.quiz') || document.querySelector('.quiz-count').textContent !== ${JSON.stringify(n)}`, 5000);
  }
  await b.waitFor('document.querySelector("[data-daily=done]")');
  db = await saved();
  const daily = db.div.sessions.find((s) => s.type === 'daily');
  expect(daily && daily.check.total === db.div.current.check.length && daily.check.correct === daily.check.total - 1, 'the division challenge and check are recorded in the division history');
  expect(db.div.assessments.some((a) => a.kind === 'check' && a.items.every((x) => x.id.includes('/'))), 'the Quick Check result is a division result');
  eq(JSON.stringify(MUL_FIELDS.map((k) => db[k] ?? null)), mulBefore, 'multiplication unchanged after the division challenge');
  expect(db.profile.stars > 500, 'stars from division go into the one wallet');

  // ---- E. Assessment and timed round in division ---------------------------------------------------------------------
  await b.viewport(1280, 800, false);
  await open('#/assess');
  expect((await text('.assess h2')).includes('all 144 division facts'), 'the full assessment is the division one');
  db = await saved();
  eq(db.div.plan.parts.flatMap((p) => p.items).sort(), E.DIV_FACTS.map((f) => f.id).sort(), 'its plan covers the 144 division facts');
  eq(db.plan ?? null, before.plan ?? null, 'the multiplication assessment plan is untouched');
  await click('[data-act="part-0"]');
  await b.waitFor('document.querySelector(".quiz .ldiv")');
  const first = await b.js('return document.querySelector(".quiz").dataset.fact;');
  await tap(answerOf(first)); await go(); await b.wait(400);
  await click('.quiz [data-act="leave"]');
  await b.waitFor('location.hash === "#/" || document.querySelector(".home")');
  db = await saved();
  eq([db.div.assessRun.kind, db.div.assessRun.answers.length, db.div.facts[first].attempts >= 1], ['part', 1, true], 'an assessment answer goes to the division book');
  await seed((d) => { d.div.assessRun = null; });
  await open('#/assess');
  await click('[data-act="fluency"]');
  await b.waitFor('document.querySelector("[data-act=start-clock]")');
  await click('[data-act="start-clock"]');
  await b.waitFor('document.querySelector(".quiz .ldiv")');
  expect((await b.js('return document.querySelector(".quiz").dataset.fact;')).includes('/'), 'the timed round asks division');
  eq((await saved()).div.assessRun.items.length, 144, 'over all 144 division facts');
  await click('.quiz [data-act="leave"]');
  await seed((d) => { d.div.assessRun = null; });

  // ---- F. Grown-up dashboard: each operation reported apart; printing includes both ------------------------------------
  await open('#/grownups');
  eq(await b.js('return document.querySelector(".dash").dataset.reportOp;'), 'div', 'the dashboard opens on the chosen operation');
  db = await saved();
  const divGrid = await b.js('return [...document.querySelectorAll(".grid .cell")].map((c) => c.dataset.fact);');
  eq(divGrid.length, 144, 'a 12 x 12 division grid');
  expect(divGrid.every((id) => id.includes('/')) && divGrid[0] === '1/1' && divGrid[12 * 6 + 7] === '56/7', 'rows are divisors (row 7, column 8 is 56 ÷ 7)');
  expect((await text('[data-tile="mastery"] span')).includes(`${E.masteredCount(db.div)} of 144`), 'division mastery tile');
  expect((await text('.dash-sub')).includes('division facts'), 'the report says it is the division report');
  eq(await b.js('return document.querySelector(\'.grid [data-fact="56/7"]\').getAttribute("aria-label").split(":")[0];'), '56 divided by 7', 'grid cells are read as divisions');
  await click('.grid [data-fact="56/7"]');
  expect((await text('.fact-detail h3')) === '56 ÷ 7 = 8' && (await b.js('return document.querySelectorAll(".fact-detail tbody tr").length;')) >= 2, 'a division fact\'s own history');
  expect((await b.js('return document.querySelectorAll("[data-table=sessions] tbody tr").length;')) === db.div.sessions.length, 'the session history is the division one');
  await click('[data-report="mul"]');
  await b.waitFor('document.querySelector(".dash").dataset.reportOp === "mul"');
  const mulGrid = await b.js('return [...document.querySelectorAll(".grid .cell")].map((c) => c.dataset.fact);');
  expect(mulGrid.length === 144 && mulGrid.every((id) => /^\d+x\d+$/.test(id)), 'the multiplication report has its own grid');
  expect((await text('[data-tile="mastery"] span')).includes(`${masteredBefore} of 144`), 'and its own mastery');
  eq(await b.js('return document.querySelectorAll("[data-table=sessions] tbody tr").length;'), before.sessions.length, 'and its own session history');
  await b.js('window.dispatchEvent(new Event("beforeprint"));');
  eq(await b.js('const o = document.querySelector("[data-print-op]"); return o ? [o.dataset.printOp, o.querySelectorAll(".grid .cell").length, o.querySelector(".grid .cell").dataset.fact] : null;'), ['div', 144, '1/1'], 'printing adds the division report after the multiplication one');
  await b.js('window.dispatchEvent(new Event("afterprint"));');
  eq(await b.js('return document.querySelectorAll("[data-print-op]").length;'), 0, 'and takes it away after printing');
  eq((await saved()).settings.op, 'div', 'looking at the other report does not change what the child practices');

  // ---- G. Reload keeps both operations' progress; switching back to multiplication ------------------------------------
  db = await saved();
  await open('#/');
  eq(await text('.hero-kicker'), 'Division facts 1 to 12', 'after a reload the arcade is still on division');
  expect((await text('.meter')).includes(`${E.masteredCount(db.div)} of 144`), 'with the division progress');
  const after = await saved();
  eq(JSON.stringify(after.div.facts), JSON.stringify(db.div.facts), 'division records kept across the reload');
  eq(JSON.stringify(MUL_FIELDS.map((k) => after[k] ?? null)), mulBefore, 'multiplication records kept across the reload, unchanged by all the division play');
  await click('.op-switch [data-op="mul"]');
  await b.waitFor('document.querySelector(".hero-kicker").textContent === "Multiplication facts 1 to 12"');
  expect((await text('.meter')).includes(`${masteredBefore} of 144`), 'back on multiplication, its mastery is as it was');
  await open('#/play/derby');
  await asking();
  expect(/^\d+x\d+$/.test((await st()).fact) && (await text('.q-fact')).includes('×') && !(await b.js('return !!document.querySelector(".ldiv");')), 'multiplication is asked on one line, as before');
  // a single table: only that table's facts, and no mixed-practice credit
  await open('#/facts');
  await click('.table-grid [data-pick="table-9"]');
  await open('#/play/galaxy');
  for (let i = 0; i < 3; i++) {
    await asking(); const s = await st();
    expect(E.inTable(E.getFact(s.fact), 9), `only the 9s table (${s.fact})`);
    await tap(answerOf(s.fact)); await go(); await b.waitFor(`__arcadePlay.state().count > ${s.count}`, 15000);
  }
  db = await saved();
  expect(db.freeRun && db.freeRun.solo.every((id) => db.facts[id].history.slice(-1)[0][4] === 0), 'one chosen table earns no mixed-practice credit');

  // Multiple tables and an exact problem are selectable without touching the daily challenge.
  await open('#/facts');
  await click('.table-grid [data-pick="table-7"]');
  eq(await b.js('return [...document.querySelectorAll(".table-grid button[aria-pressed=true]")].map(x=>x.dataset.pick).sort();'), ['table-7','table-9'], 'two table choices are active');
  await open('#/facts');
  eq(await b.js('return [...document.querySelectorAll(".table-grid button[aria-pressed=true]")].map(x=>x.dataset.pick).sort();'), ['table-7','table-9'], 'two table choices survive reload');
  await click('.exact-practice summary');
  await click('.exact-grid [data-pick="fact-7x8"]');
  expect((await text('.practice-status')).includes('1 chosen fact'), 'individual choice is shown');
  await open('#/play/hoops');
  for (let i=0;i<2;i++) {
    await asking(); const q=await st();
    eq(q.fact,'7x8','exact chosen fact is used in Basketball Shootout');
    await tap(answerOf(q.fact)); await go(); await b.waitFor(`__arcadePlay.state().count > ${q.count}`,15000);
  }
  await open('#/facts');
  expect((await text('.practice-status')).includes('1 chosen fact'), 'individual choice survives reload');
  await click('.table-grid [data-pick="all"]');
  expect((await text('.practice-status')).includes('All facts mixed'), 'all mixed clears custom choices');

  // ---- H. Rollback: the production arcade opens a save with division data ---------------------------------------------
  // The pre-division production release is immutable; the moving main ref is already division-aware after merge.
  // CI fetches full history so this compatibility test runs rather than silently skipping.
  const ref = 'e55b9938b7e2b1ad0f8b5713dff22bcd577f01e1';
  {
    execFileSync('git', ['cat-file', '-e', `${ref}:games/math-arcade/store.js`], { cwd: ROOT, stdio: 'ignore' });
    execFileSync('sh', ['-c', `git archive ${ref} games/math-arcade.html games/math-arcade images/cone.svg | tar -x -C "${dir}"`], { cwd: ROOT });
    prod = await startServer({ root: dir });
    const text0 = JSON.stringify(await saved());
    await seedOn(prod.origin, text0);
    const errs = b.errors.length;
    await open('#/', prod.origin + BASE + 'games/math-arcade.html');
    const pdb = await b.js('return window.__arcade.data();');
    const mine = JSON.parse(text0);
    eq([await b.js('return document.body.dataset.recover || document.body.dataset.error || "";'), pdb.div], ['', undefined], `production (${ref}) opens it, without the division book`);
    for (const k of ['facts', 'days', 'assessments', 'goal']) eq(JSON.stringify(pdb[k]), JSON.stringify(mine[k]), `production keeps multiplication ${k}`);
    // The pre-basketball reader only recognizes derby, galaxy and racers. It retains the full session
    // record and normalizes the unfamiliar game label to an empty string. No score, time or tally may change.
    expect(mine.sessions.some((session) => session.game === 'hoops'), 'the new save contains a basketball session');
    const legacySessions = mine.sessions.map((session) => session.game === 'hoops' ? { ...session, game: '' } : session);
    eq(pdb.sessions, legacySessions, 'production keeps every multiplication session, including basketball scores and times, with only the unknown game label normalized');
    eq([pdb.profile.stars, pdb.profile.starsEarned], [mine.profile.stars, mine.profile.starsEarned], 'and the stars');
    expect((await text('.meter')).includes(`${E.masteredCount(mine)} of 144`), 'its home screen shows the multiplication mastery');
    eq(b.errors.slice(errs), [], 'no script errors in production with division data');
  }

  eq(b.errors, [], 'no script or console errors');
  console.log(`math-arcade-division.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close(); if (prod) prod.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

