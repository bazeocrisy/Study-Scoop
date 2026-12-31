// Math Arcade audit corrections (data, home, daily flow, rewards, grown-up page), in a real browser. One section for each
// finding in docs/audit/math-arcade/DEFECT-REGISTER.md that this file covers:
//   R-01 R-29 R-12 restore · R-02 stale tab · R-06 unreadable data and the error screen · R-05 dashboard markup
//   R-13 R-36 R-46 R-70 R-43 daily challenge and rewards · R-16 settings dialog · R-17 skip link · R-26 start-up
//   R-31 game ids · R-33 full storage · R-45 sound after erase and restore · R-48 plan restart · R-49 phone dashboard
//   R-57 titles and headings · R-25 shop thumbnails
// Synthetic data only, a fresh browser profile. Run: node tests/math-arcade-audit-data.browser.js [--site _site]
import assert from 'node:assert/strict';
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
const KEY = 'studyscoop-math-arcade-v1', ASIDE = `${KEY}-unreadable`, TABKEY = `${KEY}-tab`, DAY = 86400000;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-audit-data-'));

// Test switches, read before the page's own scripts run (sessionStorage, so they last for this tab only):
//   aa-full      storage is full: every write to localStorage throws as a browser does (window.__full flips it live)
//   aa-manifest  the picture list: "hang" never answers; "null", "list", "entry" answer with JSON of the wrong shape
//   aa-break     "date": the browser's date formatting throws (a stand-in for any error while a screen is drawn)
//   aa-free      a number: storage has room for only that many more characters than it holds when the page starts
//                (names and values counted, as browsers do); a write that needs more throws a quota error
await b.initScript(`(() => {
  let full = '', manifest = '', brk = '';
  try { full = sessionStorage.getItem('aa-full') || ''; manifest = sessionStorage.getItem('aa-manifest') || ''; brk = sessionStorage.getItem('aa-break') || ''; } catch { /* about:blank */ }
  window.__full = full === '1';
  const set = Storage.prototype.setItem;
  let free = null; try { free = sessionStorage.getItem('aa-free'); } catch { /* about:blank */ }
  const used = () => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + localStorage.getItem(k).length; } return n; };
  const limit = free === null ? Infinity : used() + Number(free);
  Storage.prototype.setItem = function (k, v) {
    if (window.__full && this === window.localStorage) throw new DOMException('quota', 'QuotaExceededError');
    if (limit !== Infinity && this === window.localStorage) { const old = this.getItem(k); if (used() - (old === null ? 0 : k.length + old.length) + k.length + String(v).length > limit) throw new DOMException('quota', 'QuotaExceededError'); }
    return set.call(this, k, v);
  };
  if (manifest) {
    const real = window.fetch.bind(window);
    window.fetch = (url, ...rest) => {
      if (!String(url).includes('asset-manifest.json')) return real(url, ...rest);
      if (manifest === 'hang') return new Promise(() => {});
      const body = { null: '{"assets":null}', list: '[]', entry: '{"assets":[null,{"id":"x"}]}', empty: '{}' }[manifest] || 'nope';
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    };
  }
  if (brk === 'date') Date.prototype.toLocaleDateString = function () { throw new Error('pretend drawing error'); };
})();`);

const blankPage = server.origin + BASE + 'games/math-arcade/asset-manifest.json';
/** Go to a page of this site that is not running the arcade (so storage can be changed without the arcade saving over it). */
const away = async () => {
  for (const url of ['about:blank', blankPage]) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
};
const open = async (hash = '', timeout = 10000) => {
  for (const url of ['about:blank', page + hash]) await b.send('Page.navigate', { url });
  await b.waitFor('document.body && document.body?.dataset.ready', timeout);
};
const rawSaved = () => b.js(`return localStorage.getItem(${JSON.stringify(KEY)});`);
const saved = async () => JSON.parse(await rawSaved());
/** Replace everything saved (text is stored as it is; an object as JSON). Clears the test switches unless told to keep them. */
const setData = async (state, { keep = false } = {}) => {
  await away();
  await b.js(`${keep ? '' : 'sessionStorage.clear();'} localStorage.clear(); ${state === null ? '' : `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(typeof state === 'string' ? state : JSON.stringify(state))});`}`);
};
const flag = (k, v) => b.js(`sessionStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`);
const text = (sel) => b.js(`const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null;`);
const count = (sel) => b.js(`return document.querySelectorAll(${JSON.stringify(sel)}).length;`);
const click = (sel) => b.js(`document.querySelector(${JSON.stringify(sel)}).click();`);
const hash = async (h) => { const before = await b.js('return document.body?.dataset.ready;'); await b.js(`location.hash = ${JSON.stringify(h)};`); await b.waitFor(`!!document.body && document.body.dataset.ready !== ${JSON.stringify(before)}`); };
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
const tap = (digits) => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('.pad [data-k="' + d + '"]').click();`);
const go = () => b.js('document.querySelector(\'.pad [data-k="go"]\').click();');
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
const product = (id) => { const [x, y] = id.split('x').map(Number); return x * y; };
const key = (k, shift = false) => b.key(k, shift);
const escape = async () => { for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); };
const chooseFile = async (file, selector = '[data-act="restore"]') => {
  const { root } = (await b.send('DOM.getDocument', {})).result;
  const { nodeId } = (await b.send('DOM.querySelector', { nodeId: root.nodeId, selector })).result;
  await b.send('DOM.setFileInputFiles', { nodeId, files: [file] });
};
const write = (name, content) => { const f = path.join(tmp, name); fs.writeFileSync(f, typeof content === 'string' ? content : JSON.stringify(content)); return f; };
const today = () => E.dayKey(Date.now());
const errorsFrom = (i) => b.errors.slice(i);

const PROFILE = () => ({ nickname: '', stars: 0, starsEarned: 0, owned: ['stadium-sandlot', 'bat-wood', 'jersey-blue', 'ship-comet', 'blaster-spark', 'car-zip', 'track-meadow', 'paint-red'],
  equipped: { stadium: 'stadium-sandlot', bat: 'bat-wood', jersey: 'jersey-blue', ship: 'ship-comet', blaster: 'blaster-spark', car: 'car-zip', track: 'track-meadow', paint: 'paint-red' }, trophies: {},
  counters: { correct: 0, bestStreak: 0, homeRuns: 0, asteroids: 0, races: 0, wins: 0, challenges: 0, sectors: 0, challengeDays: 0, lastChallengeDay: '' } });
const SETTINGS = () => ({ volume: 0.7, muted: false, narration: true, motion: 'on', pace: 'relaxed', size: 'short', fluencyGoalMs: 3000 });
const blank = () => ({ ...E.blankState(), profile: PROFILE(), settings: SETTINGS() });
/** Real-looking progress: a simulated learner over the last few days. */
function progress(days = 5, extra = {}) {
  const morning = new Date(); morning.setHours(8, 0, 0, 0);
  const sim = simulate({ size: 'standard', days, seed: 4, accuracy: 0.8, start: morning.getTime() - days * DAY });
  const s = { ...blank(), ...sim.state };
  s.profile.nickname = 'Tester'; s.profile.stars = 321; s.profile.starsEarned = 500;
  return Object.assign(JSON.parse(JSON.stringify(s)), extra);
}
/** Today's short challenge with the practice part finished and `left` Quick Check questions to go. */
function nearlyDone(state, { left = 1, firstCorrect, checkAnswer = (id) => product(id), day = Date.now() } = {}) {
  const s = E.buildSession(state, day, { size: 'short', seed: 9 });
  s.intros = { warmup: 1, missed: 1, fresh: 1, mixed: 1 }; s.pending = null; s.game = 'derby';
  s.index = s.queue.length;
  s.tally = { asked: s.queue.length, firstCorrect: firstCorrect ?? s.queue.length, assisted: s.queue.length - (firstCorrect ?? s.queue.length), incorrect: s.queue.length - (firstCorrect ?? s.queue.length), checkCorrect: 0 };
  s.checkRun = { kind: 'check', items: s.check, answers: s.check.slice(0, s.check.length - left).map((id) => ({ id, answer: checkAnswer(id), ms: 900 })), elapsed: 5000, qMs: 0 };
  state.current = s;
  return s;
}
/** Answer the Quick Check questions on screen. */
async function finishCheck(answerFor) {
  for (;;) {
    const id = await b.js('const q = document.querySelector(".quiz"); return q ? q.dataset.fact : null;');
    if (!id) break;
    const n = await text('.quiz-count');
    const a = answerFor(id);
    if (a === null) await click('.quiz [data-act="skip"]'); else { await tap(a); await go(); }
    await b.waitFor(`!document.querySelector('.quiz') || document.querySelector('.quiz-count').textContent !== ${JSON.stringify(n)}`, 5000);
  }
}

// Every damaged file the auditors used, by name (original-code.md CODE-01 / CODE-06, original-func.md FUNC-02 / FUNC-04).
const base = (extra = {}) => ({ schema: 1, facts: {}, days: {}, sessions: [], ...extra });
const DAMAGED = {
  sessions_null: base({ sessions: [null] }),
  fact_record_string: base({ facts: { '7x8': 'hello' } }),
  junkfact: base({ facts: { '7x8': 'junk' } }),
  fact_record_garbage: base({ facts: { '7x8': { attempts: 1, history: 'zzz', runDays: 5, indDays: null } } }),
  assessment_unknown_fact: base({ assessments: [{ id: 'a1', at: 1, kind: 'part', label: 'x', items: [{ id: '99x99', ok: false, answer: 1 }], missed: ['99x99'], correct: 0, total: 1, percent: 0 }] }),
  goal_garbage: base({ goal: { startDay: 'banana', days: 14 } }),
  current_no_queue: base({ current: { day: today(), done: false, index: 0 } }),
  assessments_not_array: base({ assessments: { a: 1 } }),
  plan_empty: base({ plan: { parts: [] } }),
  badplan: base({ plan: { parts: [] }, assessRun: { kind: 'part' } }),
  days_garbage: base({ days: { [today()]: 'x', 'not-a-day': null } }),
  assessRun_garbage: base({ assessRun: { kind: 'part', part: 99, items: ['zz'], answers: [] } }),
  freeRun_garbage: base({ freeRun: { game: 'derby', day: today(), at: Date.now(), n: 0, cur: 'zz', tally: {}, first: 'x', returns: [], recent: [] } }),
  profile_string: base({ profile: 'abc' }),
  badprofile: base({ profile: { stars: 'lots', owned: 'x', equipped: 7, nickname: '<b>X</b>'.repeat(30) }, settings: { volume: 'loud', pace: 'warp', size: 'huge', motion: 5 } }),
  unknownfact: base({ facts: { '13x13': { id: '13x13', attempts: 5, mastered: true }, '99x99': { attempts: 1, mastered: true } } }),
  junk_mastered_keys: base({ facts: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`junk${i}`, { attempts: 3, mastered: true }])) }),
};
const PROTO = '{"schema":1,"facts":{"__proto__":{"mastered":true,"attempts":5}},"days":{},"sessions":[],"__proto__":{"polluted":"yes","stale":1},"profile":{"__proto__":{"x":1},"counters":{"__proto__":{"correct":999}}}}';
const XSS = '"><img id="pwn" src="x" onerror="window.__pwned=1"><a id="pwn2" href="https://example.invalid/phish">Tap here to fix your progress</a><meta http-equiv="refresh" content="9999;url=https://example.invalid/"><x y="';
const ROUTES = ['#/', '#/daily', '#/assess', '#/rewards', '#/grownups', '#/play/derby'];
/** Every route draws a real screen (never "Warming up", never the error screen), with no script error. */
async function walk(label) {
  const from = b.errors.length;
  for (const h of ROUTES) {
    await open(h);
    await b.wait(150);
    const seen = await b.js('return { loading: !!document.querySelector("#arcade .loading"), error: document.body?.dataset.error || "", recover: document.body?.dataset.recover || "", h1: document.querySelectorAll("#arcade h1").length };');
    eq(seen, { loading: false, error: '', recover: '', h1: 1 }, `${label}: ${h} draws its screen`);
  }
  eq(errorsFrom(from), [], `${label}: no script errors on any route`);
  await setDataQuietly();
}
let setDataQuietly = async () => {};

try {
  await b.viewport(1280, 800, false);

  // Shared-browser family workflow: Home always saves, reset is explicit and scoped.
  {
    await setData(blank());
    await open('#/');
    for (const [w, hgt] of [[320, 568], [768, 1024], [1280, 800]]) {
      await b.viewport(w, hgt, w < 1024);
      eq(await b.js('const e = document.querySelector("[data-act=open-reset]"); const r=e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth;'), true, 'Reset progress is visible and reachable on the home screen');
    }
    for (const game of ['derby', 'galaxy', 'racers', 'hoops']) {
      await open('#/play/' + game + '?facts=2x3');
      await asking();
      await tap(6); await go();
      await b.waitFor('__arcadePlay.state().answered === 1');
      eq(await b.js('const el=document.querySelector("[data-act=arcade-home]"); const r=el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));'), true, 'Desktop Home is visible and clickable in ' + game);
      await b.clickAt('[data-act="arcade-home"]');
      await b.waitFor('document.querySelector(".home")?.dataset.step === "1"');
      expect((await saved()).facts['2x3'].attempts > 0, 'Home saves practice in ' + game);
    }
    await b.viewport(390, 844, true);
    await open('#/play/hoops?facts=7x8'); await asking();
    await click('.hud [aria-label="Pause"]');
    await b.js('[...document.querySelectorAll(".pause-card button")].find(b=>b.textContent.includes("Home")).click();');
    await b.waitFor('document.querySelector(".home")?.dataset.step === "1"');
    await open('#/play/derby?facts=56/7'); await asking();
    await tap(8); await go(); await b.waitFor('__arcadePlay.state().answered === 1');
    await open('#/');
    await click('[data-act="open-reset"]');
    await b.waitFor('document.querySelector(".reset-progress")');
    const before = await rawSaved();
    expect(Object.keys(JSON.parse(before).div?.facts || {}).length > 0, "Division progress exists before reset");
    await b.js('localStorage.setItem("unrelated-study-scoop-data","keep");');
    await click('[data-act="reset"]');
    await click('[data-act="reset-no"]');
    eq(await rawSaved(), before, 'Cancel reset keeps the existing record');
    await click('[data-act="reset"]'); await click('[data-act="reset-yes"]');
    await b.waitFor('document.querySelector(".home")?.dataset.step === "1"');
    const after = await saved();
    eq([Object.keys(after.facts).length, Object.keys(after.div?.facts || {}).length, after.profile.stars, after.profile.nickname], [0, 0, 0, ''], 'Reset returns both operations and profile to fresh state');
    eq(await b.js('return localStorage.getItem("unrelated-study-scoop-data");'), 'keep', 'Reset does not clear unrelated Study Scoop storage');
    await b.viewport(1280, 800, false);
  }

  // Real profile changes reload the document. Wait across the transition without evaluating in a dying context.
  {
    await setData(progress());
    await open('#/');
    await b.waitFor('document.querySelector(".quest-logo")?.naturalWidth > 0');
    eq(await text('.brand p'), 'by Transforming Youth, Inc.', 'Arcade publisher credit');
    const change = async (selector, slot) => {
      await b.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)}).click()` });
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        const r = await b.send('Runtime.evaluate', { expression: 'document.querySelector("[data-slot]")?.dataset.slot' });
        if (r.result?.result?.value === String(slot)) return;
        await b.wait(50);
      }
      throw new Error('Learner ' + slot + ' did not load');
    };
    await click('[data-act=learners]');
    await b.js('document.querySelector("#new-nickname").value = "Rocket";');
    await change('[data-act=add-learner]', 2);
    const first = await rawSaved();
    eq([JSON.parse(first).profile.nickname, JSON.parse(first).profile.stars], ['Tester', 321], 'The existing save remains Learner 1');
    const profile = () => b.js('const d = __arcade.data(); return [d.profile.nickname, d.profile.stars, Object.keys(d.facts).length];');
    eq(await profile(), ['Rocket', 0, 0], 'Learner 2 has an independent profile');
    await hash('#/play/derby?facts=2x3'); await asking(); await tap(6); await go();
    await b.waitFor('__arcadePlay.state().answered === 1');
    await hash('#/');
    await click('[data-act=learners]');
    await change('[data-learner="1"]', 1);
    eq((await profile()).slice(0, 2), ['Tester', 321], 'Switching restores the first profile');
    await click('[data-act=learners]');
    await change('[data-learner="2"]', 2);
    eq((await profile())[2], 1, 'Practice survives switching away and back');
    await hash('#/reset');
    await click('[data-act=reset]'); await click('[data-act=reset-yes]');
    await b.waitFor('document.querySelector(".home")');
    eq(await profile(), ['', 0, 0], 'Only selected profile resets');
    eq(await rawSaved(), first, 'Sibling save stays byte-for-byte intact');
    await setData(null);
  }

  // ==== R-01 / R-29: a damaged backup never destroys progress ==========================================================
  {
    const mine = progress();
    await setData(mine);
    await open('#/grownups');
    await b.js('window.dispatchEvent(new Event("pagehide"));');   // the arcade's own save, so "before" is what it writes
    const before = await rawSaved();
    const beforeTiles = await text('[data-tile="mastery"]');
    expect(JSON.parse(before).profile.nickname === 'Tester' && Object.keys(JSON.parse(before).facts).length > 30, 'R-01: there is real progress on this device');
    const from = b.errors.length;
    const refuse = async (name, content, pattern) => {
      await chooseFile(write(`${name}.json`, content));
      await b.waitFor('document.querySelector(".restore-msg").textContent !== ""', 5000);
      const seen = await b.js('return { msg: document.querySelector(".restore-msg").textContent, kind: document.querySelector(".restore-msg").dataset.kind, ask: !document.querySelector(".restore-confirm").hidden, valid: document.querySelector(\'[data-act="restore"]\').validationMessage };');
      expect(pattern.test(seen.msg) && seen.kind === 'error' && seen.valid === seen.msg, `R-01 ${name}: refused with a plain message (${seen.msg})`);
      eq(seen.ask, false, `R-01 ${name}: no "replace?" question is offered`);
      eq(await rawSaved(), before, `R-01 ${name}: the saved progress is byte-identical`);
      eq(await b.js('return JSON.stringify(__arcade.data());') === JSON.stringify(JSON.parse(before)), true, `R-01 ${name}: the progress in the page is unchanged`);
      await b.js('document.querySelector(".restore-msg").textContent = "";');
    };
    for (const [name, payload] of Object.entries(DAMAGED)) await refuse(name, payload, /damaged\. Nothing was changed\./);
    await refuse('proto_key', PROTO, /damaged\. Nothing was changed\./);
    for (const [name, content] of Object.entries({ empty: '', notjson: 'hello this is not json', null: 'null', array: '[]', html: '<html></html>', hello: '{"hello": 1}', truncated: JSON.stringify(mine).slice(0, 900) })) await refuse(name, content, /^That file is not a Math Arcade backup\.$/);
    await refuse('wrongschema', { ...mine, schema: 2 }, /newer Math Arcade/);
    await refuse('huge_6mb', JSON.stringify(base({ profile: { nickname: 'x'.repeat(6 * 1024 * 1024) } })), /too big/);
    eq(await b.js('return ({}).polluted === undefined && __arcade.data().polluted === undefined && Object.getPrototypeOf(__arcade.data().profile) === Object.prototype;'), true, 'R-29: a "__proto__" key in a file reaches no prototype');
    eq(await text('[data-tile="mastery"]'), beforeTiles, 'R-01: the dashboard still shows the same progress');
    eq(errorsFrom(from), [], 'R-01: refusing files raises no script error');
    // the arcade still starts, on every route, with the same progress
    await open('#/grownups');
    eq([await text('[data-tile="mastery"]'), (await saved()).profile.nickname], [beforeTiles, 'Tester'], 'R-01: after a reload the progress is all there');
    setDataQuietly = async () => {};
    await walk('R-01 after the refused files');
    eq(Object.keys((await saved()).facts).length, Object.keys(mine.facts).length, 'R-01: and it is still saved after visiting every screen');

    // A slow first selection must never replace a newer confirmation or clear it on failure.
    for (const fail of [false, true]) {
      await open('#/grownups');
      const confirmed = await b.js(`
        const input = document.querySelector('[data-act="restore"]');
        const original = File.prototype.text;
        const contents = new Map();
        let release;
        const slow = new Promise(resolve => { release = resolve; });
        File.prototype.text = async function () {
          if (this.name === 'First.json') {
            await slow;
            if (${fail}) throw new Error('Read failed');
          }
          return contents.get(this.name);
        };
        function select(name) {
          const data = __arcade.data();
          data.profile.nickname = name;
          const transfer = new DataTransfer();
          transfer.items.add(new File([JSON.stringify(data)], name + '.json'));
          contents.set(name + '.json', JSON.stringify(data));
          input.files = transfer.files;
          input.dispatchEvent(new Event('change'));
        }
        select('First'); select('Second');
        await new Promise(resolve => setTimeout(resolve, 0));
        release();
        await new Promise(resolve => setTimeout(resolve, 0));
        File.prototype.text = original;
        return [input.files[0]?.name, document.querySelector('.restore-table tr:last-child td')?.textContent];
      `);
      eq(confirmed, ['Second.json', 'Second'], 'A late read cannot change the selected backup or confirmation');
    }

    // ---- R-12: a usable file asks first, showing the file beside this device ---------------------------------------
    await setData(mine);
    await open('#/grownups');
    await b.js('window.dispatchEvent(new Event("pagehide"));');
    const kept = await rawSaved();
    const other = progress(2); other.profile.nickname = 'Other'; other.profile.stars = 77;
    const otherFile = write('other.json', JSON.stringify(other, null, 1));
    await chooseFile(otherFile);
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    eq(await rawSaved(), kept, 'R-12: choosing a file changes nothing');
    eq(await b.js('return document.activeElement === document.querySelector(".restore-confirm h3");'), true, 'R-12: focus moves to the question');
    const table = await b.js('return [...document.querySelectorAll(".restore-table tbody tr")].map((r) => [...r.children].map((c) => c.textContent));');
    const row = (label) => table.find((r) => r[0] === label).slice(1);
    eq([row('Facts practiced'), row('Facts mastered'), row('Stars'), row('Nickname')],
      [[String(E.seenCount(other)), String(E.seenCount(mine))], [String(E.masteredCount(other)), String(E.masteredCount(mine))], ['77', '321'], ['Other', 'Tester']], 'R-12: the file and this device are shown side by side');
    // by keyboard: Tab to "Replace", Tab to "Keep what is here", Enter keeps
    await key('Tab');
    eq(await b.js('return document.activeElement.dataset.act;'), 'restore-yes', 'R-12: Tab reaches "Replace the progress on this device"');
    await key('Tab');
    eq(await b.js('return document.activeElement.dataset.act;'), 'restore-no', 'R-12: then "Keep what is here"');
    await key('Enter');
    await b.waitFor('document.querySelector(".restore-confirm").hidden');
    eq([await rawSaved(), await text('.restore-msg'), await b.js('return document.activeElement.dataset.act;')], [kept, 'Nothing was changed.', 'restore'], 'R-12: keeping changes nothing and focus returns to the file field');
    // choosing again and confirming replaces the progress
    await chooseFile(otherFile);
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await click('[data-act="restore-yes"]');
    await b.waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).profile.nickname === 'Other'`);
    let db = await saved();
    eq([db.profile.stars, Object.keys(db.facts).length, db.sessions.length], [77, Object.keys(other.facts).length, other.sessions.length], 'R-12: after "Replace", the progress is the file\'s');
    eq(db.facts, other.facts, 'R-01: a valid backup restores every fact record exactly');
    expect((await text('.dash-sub')).startsWith('Other\'s'), 'R-12: and the dashboard is drawn from it');
    // an older backup (first-version fields only) and an empty backup still restore
    const old = JSON.parse(JSON.stringify(mine));
    for (const r of Object.values(old.facts)) { delete r.recallCount; delete r.recallTotal; delete r.recallLast; delete r.openHelp; for (const e of r.history) e.length = 6; }
    for (const d of Object.values(old.days)) { delete d.fast; delete d.recallTotal; delete d.retChecks; delete d.retKept; delete d.seen; }
    delete old.goal; delete old.plan; delete old.freeRun; delete old.assessRun; old.profile.counters = { correct: 12, challenges: 2 }; delete old.settings.fluencyGoalMs;
    await chooseFile(write('older.json', old));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await click('[data-act="restore-yes"]');
    await b.waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).profile.nickname === 'Tester'`);
    db = await saved();
    eq([E.seenCount(db), E.masteredCount(db), db.profile.counters.challenges], [E.seenCount(mine), E.masteredCount(mine), 2], 'R-01: an older backup restores with the same facts and mastery');
    await chooseFile(write('minimal.json', '{"schema":1,"facts":{},"days":{},"sessions":[]}'));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    eq(await b.js('return [...document.querySelectorAll(".restore-table tbody tr")][0].children[1].textContent;'), '0', 'R-12: an empty backup is shown as empty before it replaces anything');
    await click('[data-act="restore-yes"]');
    await b.waitFor(`Object.keys(JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).facts).length === 0`);
    eq([(await saved()).sessions.length, (await saved()).profile.stars], [0, 0], 'R-01: an empty backup restores to a clean start');
    // wrong types that can be set right are, and the grown-up is told
    await chooseFile(write('stars_string.json', base({ profile: { stars: '5', starsEarned: '5', nickname: '<img src=x onerror=alert(1)>Zed' }, settings: { volume: 'loud', pace: 5, motion: {}, narration: 'no' } })));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    eq(await count('.restore-confirm [data-note="fixed"]'), 1, 'R-29: values that will be set right are mentioned before restoring');
    await click('[data-act="restore-yes"]');
    await b.waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).profile.stars === 5`);
    db = await saved();
    eq([db.profile.stars, typeof db.profile.stars, db.profile.nickname, db.settings.volume, db.settings.pace, db.settings.motion, db.settings.narration], [5, 'number', 'img srcx onerror', 0.7, 'relaxed', 'auto', false], 'R-29: numbers are numbers, settings are known choices, the nickname rule is applied');
    await open('#/play/derby?facts=2x2,3x3'); await asking();
    await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 1');
    eq(typeof (await saved()).profile.stars, 'number', 'R-29: stars restored from text still add up as a number (not "510")');
    eq(errorsFrom(from), [], 'R-01/R-12: no script errors through the restores');
  }

  // Losing ownership before the event arrives must also block destructive operations.
  for (const action of ['reset', 'clearAside', 'startFresh']) {
    await setData(action === 'startFresh' ? 'unreadable' : progress());
    await open('#/grownups');
    const result = await b.js(`
      const s = await import(new URL('./math-arcade/store.js', location.href).href);
      localStorage.setItem(s.TAB_KEY, 'other-tab');
      localStorage.setItem(s.KEY, 'new progress');
      localStorage.setItem(s.ASIDE_KEY, 'new backup');
      s.${action}();
      return [s.isStale(), localStorage.getItem(s.KEY), localStorage.getItem(s.ASIDE_KEY)];
    `);
    eq(result, [true, 'new progress', 'new backup'], action + ' cannot erase a newer tab’s data');
  }

  // ==== R-02: a tab that lost ownership never plays or saves =============================================================
  {
    await setData(blank());
    const from = b.errors.length;
    // a normal single tab is unaffected: it routes, plays and saves
    await open('#/');
    // Isolate this navigation scenario from earlier fixtures. Chromium can evict same-document
    // entries when a long test fills its history, sending Back into an unrelated fixture.
    await b.waitFor('document.readyState === "complete"');
    const resetHistory = await b.send('Page.resetNavigationHistory');
    if (resetHistory.error) throw new Error(resetHistory.error.message);
    await hash('#/rewards');
    await hash('#/play/derby?facts=3x3,4x4'); await asking();
    await tap(9); await go(); await b.waitFor('__arcadePlay.state().answered >= 1');
    eq([(await saved()).facts['3x3'].independentCorrect, await b.js('return __arcade.stale();'), await b.js('return document.body?.dataset.stale || "";')], [1, false, ''], 'R-02: a single tab plays and saves as before');
    // a second copy of the arcade opens (another document sharing the storage, as a second tab does) and plays
    await b.js('const f = document.createElement("iframe"); f.id = "tab2"; f.src = location.pathname + "#/play/galaxy?facts=5x5"; f.style.cssText = "position:fixed;left:0;top:0;width:900px;height:600px;z-index:99"; document.body.append(f);');
    await b.waitFor('document.body?.dataset.stale === "true"', 10000);
    await b.waitFor('(() => { const w = document.getElementById("tab2").contentWindow; return w.__arcadePlay && w.__arcadePlay.state().phase === "asking"; })()', 10000);
    await b.js('const d = document.getElementById("tab2").contentDocument; for (const k of ["2", "5", "go"]) d.querySelector(\'.pad [data-k="\' + k + \'"]\').click();');
    await b.waitFor(`(() => { const o = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); return o.facts['5x5'] && o.facts['5x5'].independentCorrect === 1; })()`, 5000);
    await b.js('document.getElementById("tab2").remove();');
    const newer = await rawSaved();
    const stopped = () => b.js('return { h1: document.querySelector("#arcade h1")?.textContent, stale: document.body?.dataset.stale, game: !!window.__arcadePlay, quiz: !!document.querySelector(".quiz"), home: !!document.querySelector(".home"), reload: document.querySelectorAll(\'[data-act="use-here"]\').length, flag: __arcade.stale() };');
    const STOP = { h1: 'Math Arcade is open in another tab', stale: 'true', game: false, quiz: false, home: false, reload: 1, flag: true };
    eq(await stopped(), STOP, 'R-02: the first tab stops');
    // Back and Forward
    for (const step of ['back', 'back', 'forward', 'back']) {
      // Navigate from the browser, outside the execution context being tested.
      // Wait for the intended route and its render, even on a loaded runner.
      const { currentIndex, entries } = (await b.send('Page.getNavigationHistory')).result;
      const target = entries[currentIndex + (step === 'back' ? -1 : 1)];
      expect(target && target.url.startsWith(page + '#/'), 'R-02: history stays inside the arcade');
      const before = await b.js('return document.body.dataset.ready;');
      const move = await b.send('Page.navigateToHistoryEntry', { entryId: target.id });
      if (move.error) throw new Error(move.error.message);
      await b.waitFor(`location.href === ${JSON.stringify(target.url)} && document.body?.dataset.ready !== ${JSON.stringify(before)}`);
      eq(await stopped(), STOP, `R-02: browser ${step} keeps the stopped screen (address ${await b.js('return location.hash;')})`);
    }
    // typed addresses, every kind of screen
    for (const h of ['#/', '#/play/derby', '#/play/galaxy?facts=6x6', '#/daily', '#/assess', '#/rewards', '#/grownups', '#/nonsense', '#arcade']) {
      await b.js(`location.hash = ${JSON.stringify(h)};`); await b.wait(200);
      eq(await stopped(), STOP, `R-02: the address ${h} keeps the stopped screen`);
    }
    // nothing the stopped tab does is saved: its own save calls, the page being hidden, the page being left
    await b.js('window.dispatchEvent(new Event("pagehide")); document.dispatchEvent(new Event("visibilitychange"));');
    eq(await rawSaved(), newer, 'R-02: the stopped tab saved nothing over the newer progress');
    eq(await b.js('return document.title;'), 'Open in another tab · MathQuest Arcade · Transforming Youth, Inc.', 'R-02: the page title says so too');
    // "Play here instead" reloads: the tab reads the newest progress and owns it again
    await b.js('location.hash = "#/play/derby?facts=4x4";'); await b.wait(150);
    const readyBefore = await b.js('return document.body?.dataset.ready;');
    await click('[data-act="use-here"]');
    await b.waitFor(`document.body?.dataset.stale !== "true" && document.body?.dataset.ready && window.__arcadePlay && __arcadePlay.state().phase === "asking"`, 15000);
    eq([await b.js('return __arcade.stale();'), Object.keys(await b.js('return __arcade.data().facts;')).sort()], [false, ['3x3', '5x5']], 'R-02: "Play here instead" takes over with the newest progress');
    expect(readyBefore !== undefined, 'R-02: (the page was reloaded)');
    await tap(16); await go(); await b.waitFor('__arcadePlay.state().answered >= 1');
    eq(Object.keys((await saved()).facts).sort(), ['3x3', '4x4', '5x5'], 'R-02: and what is played there is saved');

    // edge: ownership lost with no storage event at all (the marker simply names another tab when this one next looks)
    await open('#/rewards');
    const mineNow = await rawSaved();
    await b.js(`localStorage.setItem(${JSON.stringify(TABKEY)}, 'some-other-tab');`);
    eq(await b.js('return __arcade.stale();'), false, 'R-02: (no storage event fires in the same document)');
    await b.js('location.hash = "#/play/derby";'); await b.wait(400);
    eq(await stopped(), STOP, 'R-02: the next route change looks at the marker first: no game is started');
    eq(await rawSaved(), mineNow, 'R-02: and nothing is written (free play used to save a new round here)');
    // edge: the same, discovered by a button on a finished screen rather than by the address
    await setData(blank());
    await open('#/play/derby?facts=2x2,2x3,2x4,2x5,2x6,2x7,2x8,2x9,3x3,3x4');
    for (let i = 0; i < 10; i++) { await asking(); const f = (await st()).fact; const c = (await st()).count; await tap(product(f)); await go(); await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c}`, 15000); }
    await b.waitFor('document.querySelector(\'[data-act="again"]\')', 15000);
    await b.js(`localStorage.setItem(${JSON.stringify(TABKEY)}, 'some-other-tab');`);
    await click('[data-act="again"]'); await b.wait(300);
    eq(await stopped(), STOP, 'R-02: "Play again" in a tab that lost ownership shows the stopped screen, not a game');
    // edge: in the middle of a game, the tab comes back to the front after another tab took over
    await setData(blank());
    await open('#/play/derby?facts=7x7'); await asking();
    await b.js(`localStorage.setItem(${JSON.stringify(TABKEY)}, 'some-other-tab'); document.dispatchEvent(new Event('visibilitychange'));`);
    await b.waitFor('document.body?.dataset.stale === "true"');
    eq(await stopped(), STOP, 'R-02: a game in progress stops when the tab is looked at again');
    eq(errorsFrom(from), [], 'R-02: no script errors');
  }

  // ==== R-06: unreadable saved data, and the error screen =================================================================
  {
    const from = b.errors.length;
    const good = write('good.json', progress(3));
    for (const [label, raw, kind, words] of [['cut-off JSON', '{"schema":1,"facts":{"7x8":{"attempts":3', 'damaged', 'is damaged'], ['another version', JSON.stringify({ schema: 2, facts: { '7x8': { attempts: 9 } }, days: {}, sessions: [], newThing: 1 }), 'newer', 'newer Math Arcade'], ['a list', '[]', 'damaged', 'is damaged']]) {
      await setData(raw);
      await open('#/');
      eq([await text('#arcade h1'), await b.js('return document.body?.dataset.recover;'), await count('.home'), await count('#arcade .loading')], ['Saved progress could not be read', kind, 0, 0], `R-06 ${label}: a plain screen says the saved progress could not be read`);
      expect((await text('.recover')).includes(words) && (await text('.recover')).includes('Nothing has been erased'), `R-06 ${label}: with the right reason (not "private mode")`);
      eq([await rawSaved(), await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`)], [raw, raw], `R-06 ${label}: the saved text is untouched and a copy is kept aside`);
      eq([await b.js('return __arcade.stale();'), await b.js('return __arcade.saveState();'), await count('.warn')], [false, 'ok', 0], `R-06 ${label}: it is not treated as another tab or as blocked storage`);
      // no way round the screen, and nothing is saved over the data
      for (const h of ['#/play/derby', '#/daily', '#/grownups', '#/rewards']) { await b.js(`location.hash = ${JSON.stringify(h)};`); await b.wait(150); eq([await text('#arcade h1'), !!(await st())], ['Saved progress could not be read', false], `R-06 ${label}: ${h} stays on the screen`); }
      await b.js('window.dispatchEvent(new Event("pagehide"));');
      await open('#/');
      eq([await rawSaved(), await text('#arcade h1')], [raw, 'Saved progress could not be read'], `R-06 ${label}: after a reload nothing was overwritten and the choice is still offered`);
      eq(await count('[data-act="start-fresh"]') + await count('.recover [data-act="restore"]') + await count('[data-act="aside-file"]'), 3, `R-06 ${label}: start fresh, restore a backup, or save the old data as a file`);
    }
    // the old data can be kept as a file
    await b.js(`window.__blobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { window.__blobs.push(blob); return make(blob); }; HTMLAnchorElement.prototype.click = function () { window.__file = this.download; };`);
    await click('[data-act="aside-file"]');
    eq(await b.js('return [window.__file, await window.__blobs[0].text()];'), ['math-arcade-old-data.txt', '[]'], 'R-06: "Save the old data as a file" hands over the text as it was');
    // start fresh
    await click('[data-act="start-fresh"]');
    await b.waitFor('document.querySelector(".home")');
    let db = await saved();
    eq([db.schema, Object.keys(db.facts).length, await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`), await b.js('return document.body?.dataset.recover || "";')], [1, 0, '[]', ''], 'R-06: "Start fresh" starts a clean arcade and keeps the copy');
    await open('#/play/derby?facts=2x2'); await asking(); await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 1');
    eq((await saved()).facts['2x2'].attempts, 1, 'R-06: and from then on progress is saved again (it never was before)');
    await open('#/grownups');
    expect((await text('[data-notice="aside"]')).includes('copy of the saved data'), 'R-06: the grown-up page says a copy of the old data is kept');
    await click('[data-act="aside-clear"]');
    eq([await count('[data-notice="aside"]'), await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`)], [0, null], 'R-06: and lets the grown-up remove it');
    // restore a backup straight from the recover screen
    await setData('{"schema":1,"facts":{');
    await open('#/');
    await chooseFile(good, '.recover [data-act="restore"]');
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await click('[data-act="restore-yes"]');
    await b.waitFor('document.querySelector(".home")');
    eq([(await saved()).profile.nickname, await text('.hero-kicker')], ['Tester', 'Welcome back, Tester!'], 'R-06: a backup can be restored from that screen');

    // partly damaged saved data (the auditors' 12 dead cases and more): every screen still draws, the text is kept aside
    for (const [name, payload] of Object.entries({ ...DAMAGED, proto_key: JSON.parse(PROTO), session_null_with_progress: { ...progress(2), sessions: [null], current: { day: today(), done: false, index: 0 }, plan: { parts: [] }, goal: { startDay: 'banana' } } })) {
      const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
      setDataQuietly = async () => {};
      await setData(raw);
      await open('#/');
      eq([await count('.home'), await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)}) === ${JSON.stringify(raw)};`), await count('[data-notice="aside"]')], [1, true, 1], `R-06 ${name}: the arcade starts, says some progress could not be read, and keeps the text aside`);
      await walk(`R-06 ${name}`);
    }
    eq(errorsFrom(from), [], 'R-06: no script errors with damaged saved data');

    // the error screen: a screen that cannot be drawn says so and leaves a way on
    await setData(progress(2));
    await b.js('sessionStorage.setItem("aa-break", "date");');
    const errs = b.errors.length;
    await open('#/grownups');
    eq([await text('#arcade h1'), await b.js('return document.body?.dataset.error;'), await count('#arcade .loading'), await b.js('return document.title;')], ['Something went wrong', 'true', 0, 'Something went wrong · MathQuest Arcade · Transforming Youth, Inc.'], 'R-06: a screen that cannot be drawn shows a plain error screen, not "Warming up"');
    expect((await text('.oops')).includes('Your saved progress has not been changed'), 'R-06: it says the progress is safe');
    eq([await count('[data-act="error-home"]'), await count('[data-act="error-grownups"]'), await count('.oops [data-act="backup"]'), await count('.oops [data-act="restore"]'), await count('.oops [data-act="reset"]')], [1, 1, 1, 1, 1], 'R-06: with Home, For Grown-ups, and the tools to back up, restore or erase');
    expect(b.errors.slice(errs).some((e) => /pretend drawing error/.test(e)), 'R-06: (the error is still reported to the console for a developer)');
    await click('[data-act="error-home"]');
    await b.waitFor('document.querySelector(".home")');
    eq([await b.js('return document.body?.dataset.error || "";'), await text('.hero-kicker')], ['', 'Welcome back, Tester!'], 'R-06: "Back to the arcade" works');
    await hash('#/grownups');
    eq(await text('#arcade h1'), 'Something went wrong', 'R-06: (the dashboard still cannot be drawn)');
    await b.js('document.querySelector(".oops details").open = true;');
    await click('.oops [data-act="reset"]'); await click('.oops [data-act="reset-yes"]');
    await b.waitFor('document.querySelector(".home")');
    eq([Object.keys((await saved()).facts).length, (await saved()).profile.nickname], [0, ''], 'R-06: the two-step erase can be reached from the error screen');
    await b.js('sessionStorage.removeItem("aa-break");');
  }

  // ==== R-05: nothing from saved data or a file becomes markup on the dashboard ============================================
  {
    const from = b.errors.length;
    const evil = progress(2);
    const dayKeys = Object.keys(evil.days);
    evil.days[dayKeys[0]].mastered = XSS; evil.days[dayKeys[0]].attempts = XSS; evil.days[dayKeys[1]].activeMs = XSS;
    evil.profile.nickname = '<img id="pwn3" src=x onerror="window.__pwned=3">';
    evil.sessions.push({ id: XSS, type: 'free', day: dayKeys[0], at: 5, game: XSS, asked: XSS, firstCorrect: 1, assisted: 0, incorrect: 0, check: null, activeMs: 5 });
    const f0 = Object.keys(evil.facts)[0];
    evil.facts[f0].history.push([Date.now(), 'i', 900, 'x', 1, 4, 600]);
    evil.assessments.push({ id: 'ax', at: 5, kind: 'part', label: XSS, part: 0, items: [{ id: '2x2', answer: 4, ms: 1 }], correct: 1, total: 1, percent: 100, missed: [], answered: 1, skipped: 0, unanswered: 0, seconds: 1, elapsedMs: 1000, limitSeconds: null, perMinute: null });
    const probe = 'return { img: document.querySelectorAll("#pwn, #pwn3, img[onerror]").length, link: document.querySelectorAll("#pwn2, a[href*=\\"example.invalid\\"]").length, meta: document.querySelectorAll("#arcade meta, #arcade x").length, ran: window.__pwned || 0, charts: document.querySelectorAll(".chart svg").length, strange: [...document.querySelectorAll(".chart svg *")].filter((el) => !["line", "text", "rect", "polyline", "circle"].includes(el.tagName)).length };';
    // through storage
    await setData(evil);
    await open('#/grownups');
    eq(await b.js(probe), { img: 0, link: 0, meta: 0, ran: 0, charts: 5, strange: 0 }, 'R-05: markup in saved numbers and names never reaches the dashboard (from storage)');
    await click(`[data-fact="${f0}"]`);
    eq(await b.js(probe), { img: 0, link: 0, meta: 0, ran: 0, charts: 5, strange: 0 }, 'R-05: nor the fact history');
    expect((await b.js('return document.querySelector(".chart svg").getAttribute("aria-label");')).startsWith('Facts mastered, running total: '), 'R-05: the chart label is plain text');
    // through a backup file (the auditors' payload: days[].mastered)
    await setData(blank());
    await open('#/grownups');
    await chooseFile(write('xss_days_mastered.json', base({ days: { [today()]: { attempts: 1, firstCorrect: 1, independent: 1, activeMs: 1, mastered: XSS } }, goal: { startDay: today(), days: 14 }, profile: { nickname: '<img id="pwn3" src=x onerror="window.__pwned=3">' } })));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    eq(await b.js(probe), { img: 0, link: 0, meta: 0, ran: 0, charts: 5, strange: 0 }, 'R-05: the "replace?" table shows file values as text');
    await click('[data-act="restore-yes"]');
    await b.waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).days[${JSON.stringify(today())}]`);
    eq(await b.js(probe), { img: 0, link: 0, meta: 0, ran: 0, charts: 5, strange: 0 }, 'R-05: after restoring the auditors\' file, no image, link or tag is inserted');
    eq((await saved()).days[today()].mastered, 0, 'R-05: and the saved value is a number');
    await open('#/grownups');
    eq(await b.js(probe), { img: 0, link: 0, meta: 0, ran: 0, charts: 5, strange: 0 }, 'R-05: nor on the next visit');
    const src = fs.readFileSync(path.join(ROOT, 'games/math-arcade/dashboard.js'), 'utf8');
    expect(!/html:|innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(src), 'R-05: dashboard.js builds everything through the DOM (no HTML strings at all)');
    eq(errorsFrom(from).filter((e) => !/Content Security Policy/.test(e)), [], 'R-05: no script errors');
  }

  // ==== R-13 / R-46 / R-36 / R-70 / R-43: the daily challenge ==============================================================
  {
    const from = b.errors.length;
    // R-46 (b): only looking at the challenge page does not turn the button to "Keep Going"
    await setData(blank());
    await open('#/');
    eq(await text('[data-act="daily"]'), 'Start Today\'s Challenge', 'R-46: a new learner is offered the challenge');
    await hash('#/daily');
    eq(await text('.choose h2'), 'Pick your game', 'R-46: (the challenge page was opened)');
    await b.js('history.back();'); await b.waitFor('document.querySelector(".home")');
    eq([await text('[data-act="daily"]'), (await text('.hero-note')).startsWith('About ')], ['Start Today\'s Challenge', true], 'R-46: after only visiting, home still says "Start Today\'s Challenge"');
    await hash('#/daily');
    await click('.choose .game-card[data-game="derby"]'); await b.waitFor('window.__arcadePlay');
    await open('#/');
    eq([await text('[data-act="daily"]'), await text('.hero-note')], ['Keep Going: Today\'s Challenge', `You are on question 1 of ${(await saved()).current.queue.length}.`], 'R-46: once a game is picked it says "Keep Going"');

    // R-46 (a): practice finished, Quick Check to come: the note says so (it used to say "question 28 of 28")
    let state = blank();
    state.profile.counters = { ...state.profile.counters, challenges: 4, challengeDays: 1, lastChallengeDay: today() };
    let s = nearlyDone(state, { left: 2 });
    await setData(state);
    await open('#/');
    eq([await text('[data-act="daily"]'), await text('.hero-note')], ['Keep Going: Today\'s Challenge', `Practice is done. Next: Quick Check question ${s.check.length - 1} of ${s.check.length}.`], 'R-46: with practice done, home names the Quick Check question (never "question 28 of 28")');
    expect(!/of 28\b|\b(\d+) of \1\./.test(await text('.hero-note')), 'R-46: no "n of n" count');
    // finish the check: the challenge is complete
    await click('[data-act="daily"]');
    await b.waitFor('document.querySelector(".quiz")');
    await finishCheck((id) => product(id));
    await b.waitFor('document.querySelector(".done[data-daily]")');
    let db = await saved();
    const doneId = db.current.id;
    eq([await text('.done h1'), db.current.done, db.sessions.length, db.profile.stars, db.profile.counters.challenges, (await text('.done-stars')).split(' · ')[0]], ['Challenge complete!', true, 1, 50, 5, '+50 ⭐ challenge bonus'], 'R-13: the challenge ends with its summary and the bonus');
    eq([db.profile.counters.challengeDays, !!db.profile.trophies['daily-5'], !!db.profile.trophies['daily-1']], [1, false, true], 'R-43: a fifth challenge on the same day is not "Five-Day Star"');
    // R-13: reload on the completion screen
    await open('#/daily');
    db = await saved();
    eq([await text('.done h1'), db.current.id, db.current.done, db.sessions.length, db.profile.stars, db.profile.counters.challenges], ['Challenge complete!', doneId, true, 1, 50, 5], 'R-13: reloading the completion screen shows it again: no new challenge, no second bonus');
    await click('.done a.btn-go'); await b.waitFor('document.querySelector(".home")');
    eq([await text('[data-act="daily"]'), await text('.hero-note')], ['Play a Bonus Challenge', 'Today\'s challenge is done. Great work!'], 'R-13: home says today\'s challenge is done');
    await b.js('history.back();'); await b.waitFor('document.querySelector(".done[data-daily]")');
    eq([await text('.done h1'), (await saved()).current.id], ['Challenge complete!', doneId], 'R-13: Back to the challenge address shows the done state');
    await b.js('history.forward();'); await b.waitFor('document.querySelector(".home")');
    eq(await text('[data-act="daily"]'), 'Play a Bonus Challenge', 'R-13: and home still says done');
    // a typed address does not start a bonus either; only the button does
    await hash('#/daily');
    eq((await saved()).current.id, doneId, 'R-13: typing the address does not replace the finished challenge');
    await hash('#/');
    await click('[data-act="daily"]');
    await b.waitFor('document.querySelector(".choose")');
    db = await saved();
    eq([await text('.choose h2'), db.current.id !== doneId, db.current.done, db.sessions.length], ['Pick your game', true, false, 1], 'R-13: "Play a Bonus Challenge" starts a new one');
    await b.js('history.back();'); await b.waitFor('document.querySelector(".home")');
    eq(await text('[data-act="daily"]'), 'Play a Bonus Challenge', 'R-46: a bonus challenge that was only looked at leaves home saying "done"');

    // R-43: the bonus is not paid for a Quick Check with nothing right; a challenge on a fifth different day earns the star
    state = blank();
    state.profile.counters = { ...state.profile.counters, challenges: 4, challengeDays: 4, lastChallengeDay: E.dayKey(Date.now() - DAY) };
    s = nearlyDone(state, { left: 3, checkAnswer: () => null });
    await setData(state);
    await open('#/daily');
    await b.waitFor('document.querySelector(".quiz")');
    await finishCheck(() => null);
    await b.waitFor('document.querySelector(".done[data-daily]")');
    db = await saved();
    eq([db.profile.stars, db.profile.starsEarned, db.current.bonus, db.sessions[0].check.correct, await b.js('return document.querySelector(".done").dataset.bonus;')], [0, 0, 0, 0, '0'], 'R-43: a Quick Check with nothing right pays no bonus stars');
    eq(await text('.done-stars'), 'No bonus stars this time. Get one Quick Check answer right to earn the bonus.' + (db.current.trophies.length ? ` · 🏆 ${db.current.trophies.join(', ')}` : ''), 'R-43: and says how to earn it');
    eq([db.profile.counters.challenges, db.profile.counters.challengeDays, !!db.profile.trophies['daily-5']], [5, 5, true], 'R-43: the challenge still counts, and a fifth different day earns "Five-Day Star"');
    expect(!(await text('.done')).includes('A perfect Quick Check'), 'R-43: it is not called a perfect check');
    await open('#/daily');
    eq([await text('.done-stars'), (await saved()).profile.stars], ['No bonus stars this time. Get one Quick Check answer right to earn the bonus.' + (db.current.trophies.length ? ` · 🏆 ${db.current.trophies.join(', ')}` : ''), 0], 'R-43: a reload shows the same and pays nothing');
    // one right answer earns it
    state = blank(); s = nearlyDone(state, { left: 1, checkAnswer: () => null });
    await setData(state);
    await open('#/daily'); await b.waitFor('document.querySelector(".quiz")');
    await finishCheck((id) => product(id));
    await b.waitFor('document.querySelector(".done[data-daily]")');
    eq([(await saved()).profile.stars, (await saved()).sessions[0].check.correct], [50, 1], 'R-43: one right Quick Check answer earns the +50');

    // R-70: a challenge with every first try missed does not end "right on track"
    state = blank(); s = nearlyDone(state, { left: 1, firstCorrect: 0, checkAnswer: () => null });
    await setData(state);
    await open('#/daily'); await b.waitFor('document.querySelector(".quiz")');
    await finishCheck(() => null);
    await b.waitFor('document.querySelector(".done[data-daily]")');
    const body = await text('.done');
    expect(!/on track/.test(body) && !/perfect/i.test(body), `R-70: no "right on track" after an all-wrong challenge (${await text('.done-plan')})`);
    eq([await b.js('return document.querySelector(".done").dataset.tough;'), await text('.done-plan')], ['true', 'That was a tough one, and you kept going. These facts will come back, and the coach will help you with them.'], 'R-70: it ends with a kind, true line');
    // and an ordinary good challenge still says where the plan stands
    state = blank(); s = nearlyDone(state, { left: 1 });
    await setData(state);
    await open('#/daily'); await b.waitFor('document.querySelector(".quiz")');
    await finishCheck((id) => product(id));
    await b.waitFor('document.querySelector(".done[data-daily]")');
    eq([await b.js('return document.querySelector(".done").dataset.tough;'), /^Day 1 of 14/.test(await text('.done-plan'))], ['false', true], 'R-70: a good challenge still shows the plan line');

    // R-36: a challenge left unfinished on an earlier day is closed with a session record
    state = blank();
    const y = Date.now() - DAY;
    s = E.buildSession(state, y, { size: 'short', seed: 3 });
    s.intros = { warmup: 1 }; s.pending = null; s.game = 'galaxy'; s.index = 5; s.activeMs = 61000;
    s.tally = { asked: 5, firstCorrect: 4, assisted: 1, incorrect: 1, checkCorrect: 0 };
    state.current = s; state.days[E.dayKey(y)] = { ...E.blankDay(), attempts: 5, firstCorrect: 4, independent: 4, assisted: 1, incorrect: 1 };
    await setData(state);
    await open('#/');
    db = await saved();
    eq([await text('[data-act="daily"]'), db.current, db.sessions.length], ['Start Today\'s Challenge', null, 1], 'R-36: yesterday\'s unfinished challenge is closed when the arcade opens');
    eq([db.sessions[0].type, db.sessions[0].day, db.sessions[0].unfinished, db.sessions[0].asked, db.sessions[0].firstCorrect, db.sessions[0].game, db.sessions[0].check, db.days[E.dayKey(y)].sessions], ['daily', E.dayKey(y), true, 5, 4, 'galaxy', null, 1], 'R-36: with a session record of what was answered, on its own day');
    eq([db.profile.stars, db.profile.counters.challenges], [0, 0], 'R-36: an unfinished challenge earns no bonus and is not counted as finished');
    await hash('#/grownups');
    eq(await b.js('return [...document.querySelectorAll(\'[data-table="sessions"] tbody tr\')].map((r) => r.children[1].textContent);'), ['Daily challenge (not finished)'], 'R-36: the session history shows it (it used to say "No sessions finished yet")');
    await hash('#/daily');
    eq([(await saved()).current.day, (await saved()).sessions.length], [today(), 1], 'R-36: and today\'s challenge is a new one');
    // the same when it stopped in the Quick Check, and straight from the challenge address
    state = blank(); s = nearlyDone(state, { left: 2, day: y, checkAnswer: (id) => product(id) });
    await setData(state);
    await open('#/daily');
    db = await saved();
    eq([db.sessions.length, db.sessions[0].unfinished, db.sessions[0].check && db.sessions[0].check.correct, db.sessions[0].check && db.sessions[0].check.total, db.current.day, db.current.id !== s.id], [1, true, s.check.length - 2, s.check.length, today(), true], 'R-36: a challenge that stopped in its Quick Check keeps the check answers given');
    // a challenge of an earlier day that was never begun leaves no record
    state = blank(); state.current = { ...E.buildSession(state, y, { size: 'short', seed: 3 }), intros: {}, pending: null };
    await setData(state);
    await open('#/');
    eq([(await saved()).current, (await saved()).sessions.length], [null, 0], 'R-36: one that was never begun leaves no row');

    // R-43: an answer copied from the coach earns stars, not a trophy
    await setData(blank());
    await open('#/play/derby?facts=6x7,2x2'); await asking();
    await tap(41); await go(); await b.waitFor('__arcadePlay.state().phase === "retry"', 10000);
    await tap(40); await go(); await b.waitFor('__arcadePlay.state().phase === "retry" && __arcadePlay.state().misses >= 2', 10000);
    await tap(42); await go(); await b.waitFor('__arcadePlay.state().answered >= 1', 10000);
    db = await saved();
    eq([db.facts['6x7'].assisted, db.facts['6x7'].independentCorrect, db.profile.counters.correct, !!db.profile.trophies['first-hit'], db.profile.stars > 0], [1, 0, 0, false, true], 'R-43: a copied answer earns a few stars but does not count toward First Hit or Century Club');
    await asking(); await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 2', 10000);
    db = await saved();
    eq([db.profile.counters.correct, !!db.profile.trophies['first-hit']], [1, true], 'R-43: the first answer given alone earns First Hit');
    // R-40 (rewards part): one fact named ten times in the address does not farm stars, streaks or trophies
    await setData(blank());
    await open(`#/play/derby?facts=${Array(10).fill('7x8').join(',')}`);
    for (let i = 0; i < 10; i++) { await asking(); const c = (await st()).count; await tap(56); await go(); await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c}`, 15000); }
    await b.waitFor('document.querySelector(\'[data-act="again"]\')', 15000);
    db = await saved();
    const paid = db.profile.starsEarned - (db.profile.counters.missions ? 15 : 0);
    eq([db.facts['7x8'].attempts, db.profile.counters.bestStreak, db.profile.counters.correct, paid, Object.keys(db.profile.trophies).filter((t) => t.startsWith('streak'))], [10, 1, 1, 10 + 9 * 2, []], 'R-40: 7x8 ten times is saved as ten answers, but pays 10 stars once and 2 for each repeat, with a streak of 1 and no streak trophy (it used to pay about 150 and "On Fire")');
    // ten different facts in a round still earn the full stars, the streak and its trophies
    await setData(blank());
    await open('#/play/derby?facts=2x2,2x3,2x4,2x5,2x6,2x7,2x8,2x9,3x3,3x4');
    for (let i = 0; i < 10; i++) { await asking(); const f = (await st()).fact, c = (await st()).count; await tap(product(f)); await go(); await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c}`, 15000); }
    await b.waitFor('document.querySelector(\'[data-act="again"]\')', 15000);
    db = await saved();
    eq([db.profile.counters.bestStreak, db.profile.counters.correct, !!db.profile.trophies['streak-5'], !!db.profile.trophies['streak-10'], db.profile.starsEarned >= 100], [10, 10, true, true, true], 'R-40: ten different facts still earn the streak, its trophies and full stars');
    eq(errorsFrom(from), [], 'daily challenge: no script errors');
  }

  // ==== R-16: the settings dialog is modal ==================================================================================
  {
    const from = b.errors.length;
    await setData(blank());
    await open('#/');
    await b.js('document.querySelector(\'[data-act="settings"]\').focus();');
    await key('Enter');
    await b.waitFor('document.querySelector(\'[data-dialog="settings"]\')');
    const where = () => b.js('const a = document.activeElement; return { inside: !!a.closest(\'[data-dialog="settings"]\'), what: a.dataset.act || a.name || a.tagName };');
    eq([await count('[data-dialog="settings"]'), (await where()).inside, await b.js('return document.getElementById("arcade").inert && document.querySelector(".ss-bar").inert && document.querySelector(".skip").inert;')], [1, true, true], 'R-16: the dialog opens with focus inside and the page behind it inert');
    eq(await b.js('const d = document.querySelector(\'[role="dialog"]\'); return [d.getAttribute("aria-modal"), document.getElementById(d.getAttribute("aria-labelledby")).textContent];'), ['true', 'Settings'], 'R-16: it is named for a screen reader');
    const stops = [];
    for (let i = 0; i < 14; i++) { await key('Tab'); const w = await where(); stops.push(w.what); eq(w.inside, true, `R-16: Tab ${i + 1} stays in the dialog (${w.what})`); }
    expect(stops.includes('close') && stops.filter((x) => x === 'close').length >= 2, 'R-16: Tab goes round inside the dialog (the Done button comes up again)');
    for (let i = 0; i < 8; i++) { await key('Tab', true); eq((await where()).inside, true, `R-16: Shift+Tab ${i + 1} stays in the dialog`); }
    // it cannot be opened twice: Enter never reaches the page behind, and a second request is ignored
    await b.js('document.querySelector(\'[data-act="settings"]\').click();');
    eq(await count('[data-dialog="settings"]'), 1, 'R-16: it cannot be opened twice');
    // Escape closes and focus returns to the gear
    await escape();
    await b.waitFor('!document.querySelector(\'[data-dialog="settings"]\')');
    eq([await b.js('return document.activeElement.dataset.act;'), await b.js('return document.getElementById("arcade").inert;')], ['settings', false], 'R-16: Escape closes it, focus returns to the gear and the page is live again');
    // Escape also works when focus has been moved out of the dialog by a script or a click on the dimmed page
    await click('[data-act="settings"]'); await b.waitFor('document.querySelector(\'[data-dialog="settings"]\')');
    await b.js('document.activeElement.blur();');
    await escape();
    await b.waitFor('!document.querySelector(\'[data-dialog="settings"]\')');
    eq(await b.js('return document.activeElement.dataset.act;'), 'settings', 'R-16: Escape closes it wherever focus is');
    // the Done button
    await click('[data-act="settings"]'); await b.waitFor('document.querySelector(\'[data-dialog="settings"]\')');
    await click('[data-dialog="settings"] input[name="pace"][value="arcade"]');
    await click('[data-dialog="settings"] [data-act="close"]');
    eq([await count('[data-dialog="settings"]'), (await saved()).settings.pace, await b.js('return document.activeElement.dataset.act;')], [0, 'arcade', 'settings'], 'R-16: Done closes it, the choice is saved, focus returns to the gear');
    // a route change closes it
    await click('[data-act="settings"]'); await b.waitFor('document.querySelector(\'[data-dialog="settings"]\')');
    await hash('#/rewards');
    eq([await count('[data-dialog="settings"]'), await count('.rewards'), await b.js('return document.getElementById("arcade").inert;')], [0, 1, false], 'R-16: changing the screen closes the dialog (it used to stay over the next screen)');
    await b.js('history.back();'); await b.waitFor('document.querySelector(".home")');
    await click('[data-act="settings"]'); await b.waitFor('document.querySelector(\'[data-dialog="settings"]\')');
    await b.js('history.forward();'); await b.waitFor('document.querySelector(".rewards")');
    eq(await count('[data-dialog="settings"]'), 0, 'R-16: and so does Back or Forward');
    eq(errorsFrom(from), [], 'R-16: no script errors');
  }

  // ==== R-17: the skip link ================================================================================================
  {
    const from = b.errors.length;
    await setData(blank());
    for (const h of ['#/rewards', '#/assess', '#/grownups', '#/']) {
      await open(h);
      const h1 = await text('#arcade h1') || await text('.topbar h1');
      // (each screen starts with focus on the main area; a keyboard user reaches the link from the top of the page)
      await b.js('document.querySelector("a.skip").focus();');
      eq(await b.js('return document.activeElement.className;'), 'skip', `R-17 ${h}: the skip link takes focus`);
      await key('Enter'); await b.wait(150);
      eq([await b.js('return location.hash;'), await b.js('return document.activeElement.id;'), await text('#arcade h1') || await text('.topbar h1')], [h, 'arcade', h1], `R-17 ${h}: it moves focus to the main area and leaves the screen and the address alone`);
    }
    await open('#/rewards'); await click('a.skip'); await b.wait(100);
    eq([await b.js('return location.hash;'), await count('.rewards'), await b.js('return document.activeElement.id;')], ['#/rewards', 1, 'arcade'], 'R-17: the same with a click or a tap');
    await b.js('location.hash = "#arcade";'); await b.wait(200);
    eq([await count('.rewards'), await count('.home')], [1, 0], 'R-17: an "#arcade" address never sends the learner Home');
    // in a game: Enter on the link is not swallowed, and is not taken as GO
    await open('#/play/derby?facts=7x8'); await asking();
    await tap(5);
    await b.js('document.querySelector("a.skip").focus();');
    await key('Enter'); await b.wait(200);
    const s = await st();
    eq([await b.js('return document.activeElement.id;'), await b.js('return location.hash;'), s.phase, s.answered, s.misses], ['arcade', '#/play/derby?facts=7x8', 'asking', 0, 0], 'R-17: in a game the skip link moves focus into the game and the half-typed answer is not sent');
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '6', code: 'Digit6', windowsVirtualKeyCode: 54, text: '6' }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '6', code: 'Digit6', windowsVirtualKeyCode: 54 });
    await key('Enter'); await b.waitFor('__arcadePlay.state().answered >= 1', 10000);
    eq((await saved()).facts['7x8'].independentCorrect, 1, 'R-17: and the keyboard then plays the game');
    eq(errorsFrom(from), [], 'R-17: no script errors');
  }

  // ==== R-26: start-up never waits for ever ================================================================================
  {
    await setData(blank());
    // the picture list never answers
    await flag('aa-manifest', 'hang');
    let from = b.errors.length;
    const t0 = Date.now();
    await open('#/', 8000);
    const took = Date.now() - t0;
    eq([await count('.home'), await count('#arcade .loading'), await count('.game-card span.game-pic svg'), await count('.game-card img')], [1, 0, 4, 0], 'R-26: with the picture list hung, home is drawn with the code-drawn pictures (four games)');
    expect(took < 7000, `R-26: within a few seconds (${took} ms; it used to wait for ever)`);
    await open('#/play/derby?facts=2x2', 8000); await asking();
    await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 1', 10000);
    eq((await saved()).facts['2x2'].independentCorrect, 1, 'R-26: and a game plays with drawn pictures');
    eq(errorsFrom(from), [], 'R-26: no script errors with a hung picture list');
    // a picture list of the wrong shape
    for (const shape of ['null', 'list', 'entry', 'empty', 'text']) {
      await away(); await flag('aa-manifest', shape);
      from = b.errors.length;
      await open('#/', 8000);
      eq([await count('.home'), await count('#arcade .loading')], [1, 0], `R-26: a malformed picture list (${shape}) does not stop the arcade`);
      await open('#/rewards', 8000);
      eq(await count('.shop-item'), 43, `R-26: (${shape}) the shop is drawn (31 items, and 12 for Basketball Shootout)`);
      eq(errorsFrom(from), [], `R-26: (${shape}) no script errors`);
    }
    await away(); await b.js('sessionStorage.clear();');
    // a module that cannot be loaded: the page says so instead of "Warming up" for ever
    await b.send('Network.setBlockedURLs', { urls: ['*scene-racers.js'] });
    for (const url of ['about:blank', page]) await b.send('Page.navigate', { url });
    await b.waitFor('document.querySelector(".boot-fail")', 14000);
    eq([await text('.boot-fail p'), await count('[data-act="boot-reload"]'), await b.js('return !!document.body?.dataset.ready;'), await b.js('return document.querySelector(".boot-fail").getAttribute("role");')], ['Math Arcade could not start. Check the internet connection, then try again.', 1, false, 'alert'], 'R-26: when a part of the arcade cannot be loaded, a plain message and "Try again" replace "Warming up"');
    await b.send('Network.setBlockedURLs', { urls: [] });
    await click('[data-act="boot-reload"]');
    await b.waitFor('document.body && document.body?.dataset.ready && document.querySelector(".home")', 10000);   // (the page is reloading: there may be no body for a moment)
    eq(await count('.boot-fail'), 0, 'R-26: "Try again" reloads, and the arcade starts');
    b.failures.length = 0;
  }

  // ==== R-31: only the three games are games; address text is not saved ====================================================
  {
    await setData(blank());
    const from = b.errors.length;
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'xyz', '']) {
      await open(`#/play/${name}`);
      await b.waitFor('document.querySelector(".home")', 5000);
      const db = await saved();
      eq([await b.js('return location.hash;'), await count('.home'), !!(await st()), db ? db.freeRun : null], ['#/', 1, false, null], `R-31: "#/play/${name}" goes Home, with no game and nothing saved`);
    }
    eq(errorsFrom(from), [], 'R-31: no script errors for names that are not games');
    const long = `#/play/derby?facts=7x8&junk=${'A'.repeat(20000)}`;
    await open(long); await asking();
    let db = await saved();
    eq([(await st()).fact, 'query' in db.freeRun, JSON.stringify(db.freeRun).length < 600], ['7x8', false, true], 'R-31: the address text is not stored with the round (20,000 characters used to be)');
    await open(`#/play/derby?junk=${'A'.repeat(20000)}&facts=6x6`); await asking();
    expect((await st()).fact !== undefined && JSON.stringify((await saved()).freeRun).length < 600, 'R-31: a fact list beyond the first 600 characters is not read, and nothing long is saved');
    await open('#/play/derby?facts=13x13,7x7'); await asking();
    eq((await st()).fact, '7x7', 'R-31: (facts named in the address still work)');
    eq(errorsFrom(from), [], 'R-31: no script errors');
  }

  // ==== R-33: storage full ==================================================================================================
  {
    const mine = progress(2);
    await setData(mine);
    const from = b.errors.length;
    await open('#/play/derby?facts=2x2,3x3,4x4'); await asking();
    eq([await count('.save-strip'), await b.js('return __arcade.saveState();')], [0, 'ok'], 'R-33: (saving works to begin with)');
    const good = await rawSaved();
    await b.js('window.__full = true;');
    await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 1', 10000);
    await b.waitFor('document.querySelector(".save-strip")');
    eq([await text('.save-strip'), await b.js('return document.querySelector(".save-strip").getAttribute("role");'), await b.js('return __arcade.saveState();'), await b.js('return __arcade.stale();'), await b.js('return document.body?.dataset.stale || "";')],
      ['Not saving: this device is out of room. Tell a grown-up.', 'status', 'full', false, ''], 'R-33: when storage fills up in a game, a warning shows at once, and the tab is not "another tab"');
    eq(await rawSaved(), good, 'R-33: the last good save is still there');
    expect(await b.js('const r = document.querySelector(".save-strip").getBoundingClientRect(); return r.height > 0 && r.height <= 32 && getComputedStyle(document.querySelector(".save-strip")).pointerEvents === "none";'), 'R-33: the warning is a thin strip that does not block the game');
    await hash('#/');
    eq([await b.js('return document.querySelector(".warn").dataset.save;'), /out of room/.test(await text('.warn')), /private mode/.test(await text('.warn'))], ['full', true, false], 'R-33: home gives the real reason (not "private mode")');
    await hash('#/grownups');
    eq([await b.js('return document.querySelector(".dash .warn").dataset.save;'), /out of room/.test(await text('.dash .warn'))], ['full', true], 'R-33: so does the grown-up page');
    // restore reports the failure and changes nothing
    const inPage = await b.js('return JSON.stringify(__arcade.data());');
    await chooseFile(write('fits-not.json', progress(4)));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await click('[data-act="restore-yes"]');
    await b.waitFor('document.querySelector(".restore-msg").textContent !== ""');
    eq([await text('.restore-msg'), await rawSaved(), await b.js('return JSON.stringify(__arcade.data());') === inPage], ['There is not enough room on this device to restore that backup. Nothing was changed.', good, true], 'R-33: a restore that cannot be saved is refused, with the reason, and nothing changes');
    // room comes back
    await b.js('window.__full = false; window.dispatchEvent(new Event("pagehide"));');
    await b.waitFor('!document.querySelector(".save-strip")');
    eq([await b.js('return __arcade.saveState();'), (await saved()).facts['2x2'].attempts >= 1], ['ok', true], 'R-33: when there is room again the progress is saved and the warning goes');
    // full from the start: erase still works, and the tab is never "another tab"
    await setData(mine); await flag('aa-full', '1');
    await open('#/grownups');
    eq([await b.js('return __arcade.stale();'), await b.js('return document.querySelector(".dash .warn").dataset.save;'), await text('[data-tile="seen"] b')], [false, 'full', String(E.seenCount(mine))], 'R-33: with storage full at start-up the progress is still read and shown');
    await click('[data-act="reset"]'); await click('[data-act="reset-yes"]'); await b.wait(200);
    eq([await rawSaved(), await text('[data-tile="seen"] b')], [null, '0'], 'R-33: "Erase all progress" works with storage full (it used to do nothing)');
    eq(errorsFrom(from), [], 'R-33: no script errors');
    // storage blocked is still its own message
    await setData(null);
  }

  // ==== R-45: the sound engine follows the settings after Erase and Restore ===============================================
  {
    const muted = blank(); muted.settings.muted = true; muted.settings.volume = 0.3;
    await setData(muted);
    await open('#/grownups');
    eq(await b.js('return [__arcade.audio().muted, __arcade.audio().volume];'), [true, 0.3], 'R-45: (sound is off to begin with)');
    await click('[data-act="reset"]'); await click('[data-act="reset-yes"]'); await b.wait(150);
    eq([await b.js('return [__arcade.audio().muted, __arcade.audio().volume];'), (await saved()).settings.muted], [[false, 0.7], false], 'R-45: after Erase the sound engine is on, as the settings say');
    await hash('#/play/derby?facts=2x2'); await asking();
    eq([await b.js('return document.querySelector(\'.icon-btn[aria-pressed]\').getAttribute("aria-pressed");'), await b.js('return __arcade.audio().muted;')], ['true', false], 'R-45: the sound button and the sound engine agree in the game');
    await hash('#/grownups');
    await chooseFile(write('muted.json', muted));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await click('[data-act="restore-yes"]'); await b.wait(200);
    eq([await b.js('return [__arcade.audio().muted, __arcade.audio().volume];'), (await saved()).settings.muted], [[true, 0.3], true], 'R-45: after Restore the sound engine follows the restored settings');
  }

  // ==== R-48: a new plan asks first and keeps what was covered ============================================================
  {
    const state = blank();
    state.plan = E.buildPlan(Date.now(), { seed: 4 });
    const answers = state.plan.parts[0].items.map((id) => ({ id, answer: product(id), ms: 900 }));
    state.assessments.push({ id: 'a100', at: Date.now() - 5000, kind: 'part', label: 'Full assessment, part 1', part: 0, ...E.scoreAssessment(answers), answered: 24, skipped: 0, unanswered: 0, seconds: 60, elapsedMs: 60000, limitSeconds: null, perMinute: 24 });
    state.plan.parts[0].assessmentId = 'a100';
    await setData(state);
    await open('#/assess');
    const cover = () => b.js('return document.querySelector("[data-coverage]").dataset.coverage;');
    eq([await cover(), await count('.parts li'), await count('.parts li.done')], ['24', 6, 1], 'R-48: (one part of six is finished: 24 of 144)');
    await b.js('document.querySelector(\'[data-act="plan-parts"]\').value = "12";');
    await click('[data-act="new-plan"]');
    eq([await count('[data-act="new-plan-yes"]'), await count('.parts li'), await cover(), (await saved()).plan.parts.length, await b.js('return document.activeElement.dataset.act;')], [1, 6, '24', 6, 'new-plan-no'], 'R-48: one tap on "Start a new plan" only asks; focus is on "Keep this plan"');
    await key('Enter');
    eq([await count('[data-act="new-plan-yes"]'), await count('.parts li'), await cover(), await b.js('return document.activeElement.dataset.act;')], [0, 6, '24', 'new-plan'], 'R-48: "Keep this plan" changes nothing');
    await b.js('document.querySelector(\'[data-act="plan-parts"]\').value = "12";');
    await click('[data-act="new-plan"]'); await click('[data-act="new-plan-yes"]');
    let db = await saved();
    eq([await count('.parts li'), await count('.parts li.done'), await cover(), db.plan.parts.length, db.plan.carried.length, db.assessments.length], [12, 0, '24', 12, 24, 1], 'R-48: the new plan keeps the 24 facts already covered (it used to say 0 of 144)');
    expect((await text('[data-coverage]')).includes('Finished: 24 of 144 facts (24 of them on an earlier plan)'), 'R-48: and says where they come from');
    // with nothing finished there is nothing to lose, so no question
    await setData(blank());
    await open('#/assess');
    await b.js('document.querySelector(\'[data-act="plan-parts"]\').value = "4";');
    await click('[data-act="new-plan"]');
    eq([await count('[data-act="new-plan-yes"]'), await count('.parts li')], [0, 4], 'R-48: a plan with nothing finished is replaced without a question');
    // the mastery plan on the grown-up page asks too
    const p = progress(3);
    await setData(p);
    await open('#/grownups');
    const start = (await saved()).goal.startDay;
    await click('[data-act="plan-restart"]');
    eq([await count('[data-act="plan-restart-yes"]'), (await saved()).goal.startDay], [1, start], 'R-48: "Start the plan again today" asks first');
    await click('[data-act="plan-restart-no"]');
    eq([await count('[data-act="plan-restart-yes"]'), (await saved()).goal.startDay, await b.js('return document.activeElement.dataset.act;')], [0, start, 'plan-restart'], 'R-48: and "Keep the plan as it is" keeps it');
    await click('[data-act="plan-restart"]'); await click('[data-act="plan-restart-yes"]');
    db = await saved();
    eq([db.goal.startDay, Object.keys(db.facts).length], [today(), Object.keys(p.facts).length], 'R-48: "Yes" restarts the plan today and keeps all progress');
  }

  // ==== R-49: the grown-up page on a phone ================================================================================
  {
    const p = progress(6);
    p.profile.nickname = 'Wwwwwwwwwwwwwwww';
    for (const [w, hgt] of [[360, 740], [390, 844], [320, 568]]) {
      await b.viewport(w, hgt, true);
      await setData(p);
      await open('#/grownups');
      await click('[data-fact="7x8"]');
      const m = await b.js(`const vw = document.documentElement.clientWidth;
        const out = (sel) => [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 1 || r.left < -1); }).map((el) => (el.dataset.act || el.className || el.tagName) + ':' + Math.round(el.getBoundingClientRect().right));
        const cells = [...document.querySelectorAll('.grid .cell')].map((c) => c.getBoundingClientRect());
        const g = document.querySelector('.grid-scroll');
        return { vw, page: document.documentElement.scrollWidth, body: document.body.scrollWidth, dash: document.querySelector('.dash').scrollWidth - document.querySelector('.dash').clientWidth,
          controls: out('.settings-grid button, .settings-grid select, .settings-grid input, .settings-grid label, .dash-head > *, .tile, .chart, .legend li, .fact-detail, .review-list li, .dash > p, .dash > h2'),
          boxes: out('.table-scroll'), cellMin: Math.min(...cells.map((c) => Math.min(c.width, c.height))), cellFont: parseFloat(getComputedStyle(document.querySelector('.grid .cell')).fontSize),
          grid: { role: g.getAttribute('role'), label: g.getAttribute('aria-label'), tab: g.tabIndex, scrolls: g.scrollWidth > g.clientWidth, style: getComputedStyle(g).overflowX },
          regions: [...document.querySelectorAll('.table-scroll')].every((r) => r.getAttribute('role') === 'region' && r.getAttribute('aria-label') && r.tabIndex === 0),
          loose: [...document.querySelectorAll('.dash table')].filter((t) => !t.closest('.table-scroll')).length };`);
      eq([m.page <= m.vw, m.body <= m.vw, m.dash <= 0], [true, true, true], `R-49 ${w}px: the page does not scroll sideways (page ${m.page}, screen ${m.vw})`);
      eq(m.controls, [], `R-49 ${w}px: no heading, tile, chart, label or button is cut off at the side`);
      eq([m.boxes, m.loose, m.regions], [[], 0, true], `R-49 ${w}px: every table sits in its own labelled, keyboard-reachable scroll region`);
      expect(m.cellMin >= 40 && m.cellFont >= 13, `R-49 ${w}px: grid cells are big enough to read and tap (${m.cellMin}px, ${m.cellFont}px text)`);
      eq(m.grid, { role: 'region', label: 'Mastery grid. Scroll sideways to see all of it.', tab: 0, scrolls: true, style: 'auto' }, `R-49 ${w}px: the mastery grid scrolls inside its own labelled region`);
      // a cell that is off to the side can be brought in and pressed
      await b.js('document.querySelector(\'[data-fact="12x12"]\').scrollIntoView({ block: "center", inline: "center" });');
      await b.clickAt('[data-fact="12x12"]');
      eq([await text('.fact-detail h3'), await b.js('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;')], ['12 × 12 = 144', true], `R-49 ${w}px: the last cell can be scrolled to and tapped`);
    }
    await b.viewport(1280, 800, false);
    await setData(p);
    await open('#/grownups');
    eq(await b.js('const g = document.querySelector(".grid-scroll"); return [g.scrollWidth <= g.clientWidth, document.documentElement.scrollWidth <= document.documentElement.clientWidth];'), [true, true], 'R-49: on a desktop nothing needs to scroll sideways');
  }

  // ==== R-57: the page title follows the screen; one main heading on every screen ==========================================
  {
    const state = progress(2);
    state.plan = E.buildPlan(Date.now(), { seed: 4 });
    const answers = state.plan.parts[0].items.map((id, i) => ({ id, answer: i ? product(id) : 0, ms: 900 }));
    state.assessments.push({ id: 'a100', at: Date.now() - 5000, kind: 'part', label: 'Full assessment, part 1', part: 0, ...E.scoreAssessment(answers), answered: 24, skipped: 0, unanswered: 0, seconds: 60, elapsedMs: 60000, limitSeconds: null, perMinute: 24 });
    state.plan.parts[0].assessmentId = 'a100';
    await setData(state);
    const T = (name) => (name ? `${name} · MathQuest Arcade · Transforming Youth, Inc.` : 'MathQuest Arcade · Transforming Youth, Inc.');
    const look = () => b.js('return [document.title, document.querySelectorAll("h1").length];');
    await open('#/');
    eq(await look(), [T(''), 1], 'R-57: Home');
    for (const [h, name] of [['#/rewards', 'Rewards'], ['#/assess', 'Show What You Know'], ['#/grownups', 'Grown-up Dashboard'], ['#/daily', 'Today\'s Challenge'], ['#/', '']]) { await hash(h); eq(await look(), [T(name), 1], `R-57: ${h} is titled "${name || 'Math Arcade'}" and has one h1`); }
    await hash('#/assess');
    await click('.parts li.done button');
    eq([...(await look()), await text('#arcade h1'), await text('.topbar-title')], [T('Results'), 1, 'Full assessment, part 1', 'Results'], 'R-57: the Results screen has one h1 (it had two)');
    eq(await b.js('const a = getComputedStyle(document.querySelector(".topbar-title")); return [a.fontSize >= "24px", a.color];'), [true, 'rgb(255, 255, 255)'], 'R-57: and its bar still looks like the other bars');
    await hash('#/play/galaxy?facts=2x2'); await asking();
    eq([await b.js('return document.title;'), await b.js('return document.activeElement !== document.body && document.getElementById("arcade").contains(document.activeElement);')], [T('Math Galaxy'), true], 'R-57: a game is titled by its name and focus is inside it (not on the page body)');
    await hash('#/assess'); await click('[data-act="part-1"]');
    await b.waitFor('document.querySelector(".quiz")');
    eq([...(await look()), await b.js('return document.getElementById("arcade").contains(document.activeElement);')], [T('Full assessment, part 2'), 1, true], 'R-57: a test is titled by its name');
    await click('.quiz [data-act="leave"]');
  }

  // ==== R-25: the shop shows small pictures ================================================================================
  {
    const rich = blank(); rich.profile.stars = 2000;
    await setData(rich);
    const from = b.errors.length, fails = b.failures.length;
    for (const [w, hgt] of [[390, 844], [1366, 768]]) {
      await b.viewport(w, hgt, w < 1024);
      const reqs = b.requests.length;
      await open('#/rewards');
      for (const y of [0.25, 0.5, 0.75, 1, 0]) { await b.js(`window.scrollTo(0, document.documentElement.scrollHeight * ${y});`); await b.wait(300); }
      await b.waitFor('[...document.querySelectorAll("img.swatch-art")].every((i) => i.complete)', 15000);
      const pics = await b.js('return [...document.querySelectorAll("img.swatch-art")].map((i) => ({ src: i.getAttribute("src").split("/").pop(), w: i.naturalWidth, h: i.naturalHeight }));');
      eq([pics.length, pics.every((p) => /^thumb-[a-z0-9-]+\.webp$/.test(p.src) && p.w === 160 && p.h === 112)], [32, true], `R-25 ${w}px: all 32 shop pictures are 160 x 112 thumbnails`);
      const art = [...new Set(b.requests.slice(reqs).filter((u) => u.includes('/math-arcade/art/')).map((u) => u.split('/').pop()))];
      eq(art.filter((n) => !n.startsWith('thumb-')), [], `R-25 ${w}px: no full-size game picture is downloaded for the shop`);
      const bytes = await b.js('return performance.getEntriesByType("resource").filter((r) => r.name.includes("/art/")).reduce((n, r) => n + (r.encodedBodySize || r.transferSize || 0), 0);');
      const onDisk = art.reduce((n, f) => n + fs.statSync(path.join(arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]), 'games/math-arcade/art', f)).size, 0);
      expect(art.length === 32 && onDisk < 150000, `R-25 ${w}px: the shop's pictures come to ${onDisk} bytes (it was over 5,000,000)`);
      console.log(`  R-25 ${w}x${hgt}: ${art.length} shop pictures, ${onDisk} bytes on disk, ${bytes} bytes as the browser measured`);
    }
    await b.viewport(1280, 800, false);
    // buying and using still work with the thumbnails, and the game shows the full picture
    await click('.shop-item[data-item="stadium-night"] button');
    eq([(await saved()).profile.equipped.stadium, await b.js('return document.querySelector(\'.shop-item[data-item="stadium-night"] img\').getAttribute("src").split("/").pop();')], ['stadium-night', 'thumb-derby-stadium-night.webp'], 'R-25: unlocking from the shop works as before');
    eq([b.failures.slice(fails).filter((f) => String(f).includes('/art/')), errorsFrom(from)], [[], []], 'R-25: no picture failed to load, no script errors');
  }

  // ==== Round 2 (independent verification) ================================================================================
  // ---- R-02 with a REAL second tab (window.open: its own top-level page, sharing storage), and ten turns of ping-pong
  {
    await setData(blank());
    const from = b.errors.length;
    await open('#/play/derby?facts=2x2');
    await asking();
    await tap(4); await go(); await b.waitFor('__arcadePlay.state().answered >= 1');
    // a click (a real user gesture) may open a tab; the second tab is reached again by its name after a reload
    const openTab = (url) => b.send('Runtime.evaluate', { expression: `window.__t2 = window.open(${JSON.stringify(url)}, 'arcade-tab-2'); !!window.__t2`, userGesture: true, returnByValue: true });
    const tab2 = (body) => b.js(`const w = window.__t2 && !window.__t2.closed ? window.__t2 : (window.__t2 = window.open('', 'arcade-tab-2')); ${body}`);
    const r = await openTab(page + '#/play/galaxy?facts=3x3');
    eq(r.result.result.value, true, 'R-02 real tab: a second tab opens');
    await b.waitFor('document.body?.dataset.stale === "true"', 10000);
    eq(await tab2('return w.top === w && w !== window && !w.frameElement;'), true, 'R-02 real tab: it is a top-level page of its own, not a frame');
    const stoppedHere = () => b.js('return { h1: document.querySelector("#arcade h1")?.textContent, game: !!window.__arcadePlay, flag: __arcade.stale() };');
    const stoppedThere = () => tab2('return w.__arcade ? { h1: w.document.querySelector("#arcade h1")?.textContent, game: !!w.__arcadePlay, flag: w.__arcade.stale() } : null;');
    const STOPPED = { h1: 'Math Arcade is open in another tab', game: false, flag: true };
    eq(await stoppedHere(), STOPPED, 'R-02 real tab: the first tab stops when the second opens');
    const facts = ['3x3', '4x4', '5x5', '6x6', '7x7', '8x8', '9x9', '2x3', '2x4', '2x5', '2x6'];
    const playThere = async (id) => {
      await b.waitFor(`(() => { const w = window.__t2; return w && w.__arcadePlay && w.__arcadePlay.state().phase === 'asking' && w.__arcadePlay.state().fact === ${JSON.stringify(id)}; })()`, 15000);
      await tab2(`for (const k of ${JSON.stringify([...String(product(id)), 'go'])}) w.document.querySelector('.pad [data-k="' + k + '"]').click();`);
      await b.waitFor(`(() => { const o = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); return o.facts[${JSON.stringify(id)}] && o.facts[${JSON.stringify(id)}].independentCorrect === 1; })()`, 8000);
    };
    await playThere('3x3');
    // ping-pong: "Play here instead" in turn, one answer each turn; nothing is ever lost, the other tab is always stopped
    for (let turn = 1; turn <= 10; turn++) {
      const id = facts[turn], here = turn % 2 === 1;
      if (here) {
        const before = await b.js('return performance.timeOrigin;');
        await b.clickAt('[data-act="use-here"]');
        await b.waitFor(`performance.timeOrigin !== ${before} && document.body?.dataset.ready && !!window.__arcade`, 10000);
        await b.waitFor(`(() => { const w = window.__t2 && !window.__t2.closed ? window.__t2 : (window.__t2 = window.open('', 'arcade-tab-2')); return w.__arcade && w.__arcade.stale(); })()`, 8000);
        eq([await b.js('return __arcade.stale();'), await stoppedThere()], [false, STOPPED], `R-02 real tab, turn ${turn}: this tab plays, the other one is stopped`);
        await hash(`#/play/derby?facts=${id}`); await asking();
        await tap(product(id)); await go();
        await b.waitFor(`(() => { const o = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); return o.facts[${JSON.stringify(id)}] && o.facts[${JSON.stringify(id)}].independentCorrect === 1; })()`, 8000);
      } else {
        await tab2('w.document.querySelector(\'[data-act="use-here"]\').click();');
        await b.waitFor('document.body?.dataset.stale === "true"', 10000);
        await b.waitFor('(() => { const w = window.__t2; return w && w.__arcade && !w.__arcade.stale() && w.document.body?.dataset.ready; })()', 10000);
        eq(await stoppedHere(), STOPPED, `R-02 real tab, turn ${turn}: the other tab took over, this one is stopped`);
        await tab2(`w.location.hash = '#/play/galaxy?facts=${id}';`);
        await playThere(id);
      }
      eq(Object.keys((await saved()).facts).sort(), ['2x2', ...facts.slice(0, turn + 1)].sort(), `R-02 real tab, turn ${turn}: every answer of both tabs is saved (${turn + 2} facts)`);
    }
    // the stopped tab leaving the page writes nothing over the owner's progress
    await tab2('w.location.hash = "#/rewards";'); await b.wait(400);   // the owner is on a menu screen: it is not saving
    const final = await rawSaved();
    await b.js('window.dispatchEvent(new Event("pagehide"));');
    eq(await rawSaved(), final, 'R-02 real tab: the stopped tab saves nothing when it is left');
    await tab2('w.close();');
    eq(errorsFrom(from), [], 'R-02 real tab: no script errors');
  }

  // ---- R-01: two usable files, then Replace: the SECOND file is restored, once; and V1-04: focus after a damaged file
  {
    const named = (days, nickname) => { const p = progress(days); p.profile.nickname = nickname; return p; };
    const mine = named(3, 'Mine'), one = named(4, 'First'), two = named(5, 'Second');
    await setData(mine);
    const from = b.errors.length;
    await open('#/grownups');
    await chooseFile(write('first.json', one));
    await b.waitFor('document.querySelector(\'[data-act="restore-yes"]\')');
    eq(await b.js('return [...document.querySelectorAll(".restore-table tbody tr")].at(-1).children[1].textContent;'), 'First', 'R-01 two files: the first file is shown');
    await chooseFile(write('second.json', two));
    await b.waitFor('[...document.querySelectorAll(".restore-table tbody tr")].at(-1)?.children[1].textContent === "Second"');
    eq([await count('[data-act="restore-yes"]'), (await saved()).profile.nickname], [1, 'Mine'], 'R-01 two files: one question, about the second file; nothing changed yet');
    await b.clickAt('[data-act="restore-yes"]');
    await b.waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).profile.nickname === 'Second'`, 5000);
    const db = await saved();
    eq([db.profile.nickname, Object.keys(db.facts).length, db.facts, db.sessions.length], ['Second', Object.keys(two.facts).length, two.facts, two.sessions.length], 'R-01 two files: Replace restores the second file, whole (nothing of the first)');
    eq(await b.js('return JSON.stringify(__arcade.data().facts) === JSON.stringify(JSON.parse(localStorage.getItem(' + JSON.stringify(KEY) + ')).facts);'), true, 'R-01 two files: the page and storage agree');
    // V1-04: a usable file (the question has focus), then a damaged one: the question goes, focus is not left on the page body
    await chooseFile(write('first.json', one));
    await b.waitFor('document.querySelector(\'[data-act="restore-yes"]\')');
    eq(await b.js('return document.activeElement.tagName;'), 'H3', 'V1-04: (the question has focus)');
    const before = await rawSaved();
    await chooseFile(write('broken.json', '{"schema":1,"facts":{'));
    await b.waitFor('document.querySelector(".restore-msg").dataset.kind === "error"');
    eq([await count('[data-act="restore-yes"]'), await b.js('const a = document.activeElement; return a.tagName + ":" + (a.dataset.act || "");'), await rawSaved() === before], [0, 'INPUT:restore', true], 'V1-04: after a damaged file replaces a pending question, focus is on the file chooser (not the page body) and nothing changed');
    eq(errorsFrom(from), [], 'R-01 two files / V1-04: no script errors');
  }

  // ---- V2-04 note: restoring a backup from the recovery screen: the grown-up page says at once that a copy is kept
  {
    await setData('this is not saved progress');
    await open('#/');
    await b.waitFor('document.querySelector(".recover")');
    await chooseFile(write('good.json', progress(2)));
    await b.waitFor('document.querySelector(\'[data-act="restore-yes"]\')');
    await b.clickAt('[data-act="restore-yes"]');
    await b.waitFor('document.querySelector(".home")');
    eq(await count('[data-notice="aside"]'), 1, 'V2-04: home says a copy of unreadable data is kept, with no reload');
    await hash('#/grownups');
    eq([await count('[data-notice="aside"]'), await count('[data-act="aside-file"]'), await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`)], [1, 1, 'this is not saved progress'], 'V2-04: the grown-up page shows the note and the "save the old data" button right after the restore');
    // a second unreadable save later: the first copy is still there
    await setData('a second unreadable save', { keep: true });
    await b.js(`localStorage.setItem(${JSON.stringify(ASIDE)}, 'this is not saved progress');`);
    await open('#/');
    await b.waitFor('document.querySelector(".recover")');
    const kept = await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`);
    eq([kept.startsWith('this is not saved progress'), kept.endsWith('a second unreadable save'), kept.length > 60], [true, true, true], 'V2-04: a second unreadable save does not replace the first copy (both are kept)');
  }

  // ---- V2-03: an address that is not a game does not trap the Back button; leftovers: ?facts= skips bad entries
  {
    await setData(blank());
    await open('#/');
    await hash('#/rewards');
    for (const bad of ['#/play/constructor', '#/play/pong']) {
      await b.js(`location.hash = ${JSON.stringify(bad)};`);
      await b.waitFor('location.hash === "#/" && !!document.querySelector(".home")', 5000);
      await b.js('history.back();');
      await b.waitFor('location.hash !== "#/"', 3000).catch(() => {});
      await b.wait(200);
      eq([await b.js('return location.hash;'), await count('.rewards')], ['#/rewards', 1], `V2-03: after ${bad} sends the learner home, Back goes to the screen before it (no loop)`);
    }
    // (In this long run the tab is at the browser's limit of 50 history entries, where the entry before can be the
    // blank page the test itself opened; run alone it is '#/'. Either way Back has gone on past the bad address.)
    const len = await b.js('return history.length;');
    await b.send('Runtime.evaluate', { expression: 'history.back()' }); await b.wait(500);
    const where = await b.js('return location.href;').catch((e) => `no page (${e.message})`);
    if (process.env.SS_DEBUG) console.log(`  V2-03 debug: third Back lands on ${where}, history length ${len}`);
    expect(where.endsWith('#/') || where === 'about:blank', `V2-03: and Back again goes on, past it (now at ${where}, history length ${len})`);
    await open('#/play/derby?facts=13x13,abc,7x7,,0x5,6x7'); await asking();
    eq([(await st()).fact, await b.js('return __arcade.data().freeRun.first;')], ['7x7', ['6x7']], 'leftover: ?facts=13x13,abc,7x7,,0x5,6x7 keeps the valid facts (7x7 then 6x7) and skips the rest');
    await open('#/play/derby?facts=abc'); await asking();
    expect(!!E.getFact((await st()).fact), 'leftover: a list with no valid fact is an ordinary round');
  }

  // ---- V3-01: the grown-up page says when new facts are being slowed; "right on track" is not said with 0 on the check
  {
    const held = blank(); held.settings.size = 'short';
    const t0 = Date.now() - 3600000;
    E.introOrder().slice(0, 20).forEach((id, i) => E.submit(held, id, { answer: product(id) + 1, now: t0 + i * 1000, ms: 2000 }));
    await setData(held);
    await open('#/grownups');
    eq([await count('.plan-hold'), await text('.plan-hold')], [1, 'New facts are slowed while 20 missed facts get extra practice. A few new facts are still added every few days. Missed facts are listed under "Facts needing review" below.'], 'V3-01: the dashboard says new facts are slowed, with the number');
    const few = blank(); few.settings.size = 'short';
    E.introOrder().slice(0, 12).forEach((id, i) => E.submit(few, id, { answer: product(id) + 1, now: t0 + i * 1000, ms: 2000 }));
    await setData(few);
    await open('#/grownups');
    eq(await count('.plan-hold'), 0, 'V3-01: at the limit (12 missed, short sessions) nothing is held and nothing is said');
    await setData(blank()); await open('#/grownups');
    eq(await count('.plan-hold'), 0, 'V3-01: a new learner sees no such note');
    // good practice, then nothing right on the Quick Check
    const st0 = blank(); nearlyDone(st0, { left: 1, checkAnswer: (id) => product(id) + 1 });
    await setData(st0);
    await open('#/daily');
    await b.waitFor('document.querySelector(".quiz")');
    await finishCheck((id) => product(id) + 1);
    await b.waitFor('document.querySelector("[data-daily=\\"done\\"]")');
    const line = await text('.done-plan');
    eq([await b.js('const d = document.querySelector(".done").dataset; return [d.tough, d.check, d.bonus];'), /on track/.test(line), line], [['false', 'none', '0'], false, 'You finished all the practice. The Quick Check was hard today. Those facts will come back, and the coach will help you with them.'], 'round 2: good practice with 0 right on the Quick Check does not end "right on track"');
    const st1 = blank(); nearlyDone(st1, { left: 1 });
    await setData(st1); await open('#/daily');
    await b.waitFor('document.querySelector(".quiz")');
    await finishCheck((id) => product(id));
    await b.waitFor('document.querySelector("[data-daily=\\"done\\"]")');
    eq([await b.js('return document.querySelector(".done").dataset.check;'), /^Day 1 of 14/.test(await text('.done-plan'))], ['some', true], 'round 2: a check with right answers still shows the plan line');
  }

  // ---- W2-09: the restore question on a 320 px phone: the comparison table is whole, the page does not grow sideways ---
  {
    const lookTable = () => b.js(`const t = document.querySelector('.restore-table'), box = t.closest('.table-scroll'), card = document.querySelector('.restore-confirm').getBoundingClientRect(), r = t.getBoundingClientRect();
      const cut = [...t.querySelectorAll('th, td')].filter((c) => { const q = c.getBoundingClientRect(); return q.right > innerWidth + 0.5 || q.left < -0.5 || c.scrollWidth > c.clientWidth + 1; }).map((c) => c.textContent);
      return { page: document.documentElement.scrollWidth, vw: innerWidth, table: Math.round(r.width), outsideCard: r.right > card.right + 0.5, wide: r.width > card.width + 0.5, cardW: Math.round(card.width), cut, box: !!box && [box.getAttribute('role'), box.tabIndex, !!box.getAttribute('aria-label'), getComputedStyle(box).overflowX], boxScrolls: !!box && box.scrollWidth > box.clientWidth + 1 };`);
    for (const [w, hgt] of [[320, 568], [360, 740]]) {
      await b.viewport(w, hgt, true);
      const here = progress(3); here.profile.nickname = 'Home tablet one';
      await setData(here); await open('#/grownups?tools');
      const there = progress(2); there.profile.nickname = 'Other star learner';
      await chooseFile(write(`w209-${w}.json`, JSON.stringify(there)));
      await b.waitFor('!document.querySelector(".restore-confirm").hidden');
      const t = await lookTable();
      eq([t.page <= t.vw + 1, t.outsideCard, t.wide, t.cut, t.boxScrolls], [true, false, false, [], false], `W2-09 ${w}px: the comparison table fits its card (${t.table} px), no cell is cut and the page is ${t.page} px wide (it was 325 at 320)`);
      eq(t.box, ['region', -1, true, 'auto'], `W2-09 ${w}px: the table sits in a labelled scroll box (not a Tab stop while nothing has to be scrolled)`);
      expect((await b.js('return [...document.querySelectorAll(".restore-table tbody tr")].map((r) => r.children[1].textContent).join("|");')).includes('Other'), `W2-09 ${w}px: (the file's values are shown)`);
    }
    // Edge: a nickname of 60 letters with no space cannot wrap: the box scrolls, the page still does not.
    await b.viewport(320, 568, true);
    const long = progress(2); long.profile.nickname = 'W'.repeat(60);
    await setData(progress(3)); await open('#/grownups?tools');
    await chooseFile(write('w209-long.json', JSON.stringify(long)));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    let t = await lookTable();
    eq([t.page <= t.vw + 1, t.boxScrolls, t.box[1]], [true, true, 0], `W2-09: a 60-letter nickname: the table scrolls in its own box (${t.table} px), which the keyboard can reach, and the page stays ${t.page} px wide`);
    // Negative: the round-2 rules (cells that cannot wrap, no box to scroll in) make the page wider than the phone again.
    const here2 = progress(3); here2.profile.nickname = 'Home tablet one';
    await setData(here2); await open('#/grownups?tools');
    const there2 = progress(2); there2.profile.nickname = 'Other star learner';
    await chooseFile(write('w209-neg.json', JSON.stringify(there2)));
    await b.waitFor('!document.querySelector(".restore-confirm").hidden');
    await b.js('const sh = new CSSStyleSheet(); sh.replaceSync(".restore-table { max-width: none !important; } .restore-table td, .restore-table tbody th { white-space: nowrap !important; } .restore-confirm .table-scroll { overflow: visible !important; }"); document.adoptedStyleSheets = [sh]; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
    t = await lookTable();
    expect(t.page > t.vw + 1 || t.outsideCard || t.wide, `W2-09 negative: with cells that cannot wrap and no scroll box the table is wider than its card again (table ${t.table} px, card ${t.cardW} px, page ${t.page} px), and the look sees it`);
    await b.js('document.adoptedStyleSheets = [];');
    await b.viewport(1280, 800, false);
  }

  // ---- W1-03: "Start fresh" when the device has no room to keep the unreadable text anywhere -------------------------
  // (0 and 5 characters free: less than the 11 the longer name of the aside entry needs, so it cannot even be moved.)
  {
    const RAW = 'this is not saved progress '.repeat(600);   // 16,200 characters: more than a fresh start needs
    // (the room switch is read when a page starts, so it is cleared on a page of its own before the data is replaced)
    const noSwitches = async () => { await away(); await b.js('sessionStorage.clear();'); };
    for (const free of ['0', '5']) {
      await noSwitches(); await setData(RAW); await flag('aa-free', free);
      await open('#/');
      eq([await text('#arcade h1'), await rawSaved(), await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`)], ['Saved progress could not be read', RAW, null], `W1-03 free ${free}: the recovery screen, and no room for a copy`);
      expect((await text('.recover')).includes('There was no room to keep a second copy'), `W1-03 free ${free}: the screen says no copy could be kept`);
      await click('[data-act="start-fresh"]'); await b.wait(150);
      eq([await rawSaved(), await count('.home'), await b.js('return document.body?.dataset.recover;'), await b.js('return !document.querySelector(".recover-ask").hidden;')], [RAW, 0, 'damaged', true], `W1-03 free ${free}: "Start fresh" changes nothing by itself: the unreadable text is still saved and a question is shown`);
      const ask = await b.js('const box = document.querySelector(".recover-ask"); return { text: box.textContent, first: box.querySelector("button").textContent, acts: [...box.querySelectorAll("button")].map((x) => x.dataset.act), focus: box.contains(document.activeElement), small: [...box.querySelectorAll("button")].filter((x) => x.getBoundingClientRect().height < 43.5).length, wide: document.documentElement.scrollWidth > innerWidth + 1 };');
      expect(/no room to keep a copy/i.test(ask.text) && /erased for good/.test(ask.text), `W1-03 free ${free}: the question says that no copy can be kept and that the data would be erased for good`);
      eq([ask.first, ask.acts, ask.focus, ask.small, ask.wide], ['Save the unreadable text as a file', ['aside-file-first', 'start-fresh-no-copy', 'start-fresh-cancel'], true, 0, false], `W1-03 free ${free}: saving the text as a file is offered first; focus is in the question`);
      // the file really holds the text
      await b.js(`window.__blobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { window.__blobs.push(blob); return make(blob); }; HTMLAnchorElement.prototype.click = function () { window.__file = this.download; };`);
      await click('[data-act="aside-file-first"]');
      eq([await b.js('return [window.__file, await window.__blobs[0].text()];'), /file/.test(await text('[data-said="file"]'))], [['math-arcade-old-data.txt', RAW], true], `W1-03 free ${free}: the file is the unreadable text, whole, and the screen says it was handed over`);
      // "Do not start fresh yet" closes the question and nothing has changed
      await click('[data-act="start-fresh-cancel"]');
      eq([await rawSaved(), await b.js('return document.querySelector(".recover-ask").hidden;'), await b.js('return document.activeElement?.dataset.act;')], [RAW, true, 'start-fresh'], `W1-03 free ${free}: declining leaves everything as it was, focus back on "Start fresh"`);
      await open('#/');
      eq([await text('#arcade h1'), await rawSaved()], ['Saved progress could not be read', RAW], `W1-03 free ${free}: after a reload the text is still there`);
      // the explicit confirmation starts fresh
      await click('[data-act="start-fresh"]'); await b.wait(100); await click('[data-act="start-fresh-no-copy"]');
      await b.waitFor('document.querySelector(".home")');
      const now = await rawSaved();
      eq([now !== RAW && JSON.parse(now).schema, await b.js('return document.body?.dataset.recover || "";')], [1, ''], `W1-03 free ${free}: after the explicit confirmation the arcade starts fresh`);
    }
    // Negative: with room to move the text aside there is no question, and the text is kept (V2-06 unchanged).
    await noSwitches(); await setData(RAW); await flag('aa-free', '60');
    await open('#/');
    await click('[data-act="start-fresh"]');
    await b.waitFor('document.querySelector(".home")');
    // (the device is still full, so the fresh start itself may not fit yet: the "not saving" strip says so; the text is safe)
    eq([await b.js(`return localStorage.getItem(${JSON.stringify(ASIDE)});`), (await rawSaved()) !== RAW, await count('.recover-ask')], [RAW, true, 0], 'W1-03 negative: 60 characters free: no question, the text is moved aside and kept');
    await noSwitches(); await setData(null);
  }

  console.log(`math-arcade-audit-data.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

