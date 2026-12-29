// Math Arcade internal audit, engine corrections in a real browser: the coach's voice never says the answer the card
// hides (R-08, R-38), 5 × b is counted by 5s (R-39), one fact repeated in one sitting earns no mixed-practice credit and
// no review-level jumps (R-40), no black patch on any Racers track (R-15), a picture list of any shape still starts the
// arcade (R-26), and a picture that failed is asked for once more (R-63). SS_SHOTS=<folder> saves screenshots.
// SS_ONLY=R-15 (or a list: R-08,R-40) runs only those parts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';

const arg = process.argv.indexOf('--site');
const SITE = arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]);
const server = await startServer({ root: SITE });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const SHOTS = process.env.SS_SHOTS;
const shot = async (name, settle = 400) => { if (SHOTS) { await b.wait(settle); await b.shot(path.join(SHOTS, `arcade-audit-engine-${name}.png`)); } };
const KEY = 'studyscoop-math-arcade-v1';
const temps = [];
const ONLY = (process.env.SS_ONLY || '').split(',').filter(Boolean);
const part = (id) => !ONLY.length || ONLY.includes(id);

// A recording stand-in for the browser voice, so narration can be checked without sound.
await b.initScript(`(() => {
  const log = []; window.__speech = log;
  const synth = { speaking: false, getVoices: () => [{ name: 'Test US', lang: 'en-US', voiceURI: 'test-us', localService: true }],
    speak(u) { log.push({ t: 'speak', text: u.text }); setTimeout(() => u.onend && u.onend(), 5); }, cancel() { log.push({ t: 'cancel' }); }, addEventListener() {} };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
})();`);

const pageOf = (origin) => origin + BASE + 'games/math-arcade.html';
const openAt = async (origin, hash = '') => {
  for (const url of ['about:blank', pageOf(origin) + hash]) await b.send('Page.navigate', { url });
  await b.waitFor('document.body && document.body.dataset.ready', 10000);
};
const open = (hash = '') => openAt(server.origin, hash);
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
const saved = () => b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}));`);
const seed = async (fn) => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const wipe = async () => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js('localStorage.clear(); sessionStorage.clear();');
};
const tap = (digits) => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('.pad [data-k="' + d + '"]').click();`);
const go = () => b.js('document.querySelector(\'.pad [data-k="go"]\').click();');
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
const numbers = (text) => (String(text).match(/\d+/g) || []).map(Number);
const spoken = () => b.js('return window.__speech.filter((x) => x.t === "speak").map((x) => x.text);');
const coach = () => b.js(`const c = document.querySelector('.coach-card'); if (!c) return null;
  return { title: c.querySelector('h2').textContent, steps: [...c.querySelectorAll('.coach-steps li')].map((li) => li.textContent), turn: c.querySelector('.coach-try').textContent,
    reveal: document.querySelector('.coach-card').closest('[data-reveal]')?.dataset.reveal || '' };`);
/** Miss the fact on screen once (a wrong answer), and return the coach card and everything the voice said after the miss. */
async function miss(answer, n = 1) {
  const before = (await spoken()).length;
  await tap(answer); await go();
  await b.waitFor(`__arcadePlay.state().phase === 'retry' && __arcadePlay.state().misses >= ${n}`, 10000);
  await b.wait(150);
  return { card: await coach(), said: (await spoken()).slice(before) };
}
/** A copy of the served arcade in a temporary folder, so one file can be changed or taken away. */
function copySite() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-arcade-audit-'));
  temps.push(dir);
  fs.mkdirSync(path.join(dir, 'games'), { recursive: true });
  fs.cpSync(path.join(SITE, 'games', 'math-arcade.html'), path.join(dir, 'games', 'math-arcade.html'));
  fs.cpSync(path.join(SITE, 'games', 'math-arcade'), path.join(dir, 'games', 'math-arcade'), { recursive: true });
  if (fs.existsSync(path.join(SITE, 'images', 'cone.svg'))) { fs.mkdirSync(path.join(dir, 'images')); fs.cpSync(path.join(SITE, 'images', 'cone.svg'), path.join(dir, 'images', 'cone.svg')); }
  return dir;
}

try {
  await b.viewport(1366, 768, false);
  await open('#/'); await wipe();

  // ---- R-08: the voice stops where the card stops -------------------------------------------------------------------
  if (part('R-08')) {
    await open('#/play/derby?facts=8x5,5x8,1x7,7x8'); await asking();
    eq((await st()).fact, '8x5', 'the named fact is asked first');
    const m = await miss(41);
    eq(m.card.steps, ['Count by 5s, 8 times:', '5, 10, 15, 20, 25, 30, 35, ?'], 'R-08: the card stops one short for 8 × 5');
    expect(m.card.turn.includes('8 × 5 = ?'), 'R-08: the answer is hidden on the card');
    expect(m.said.length >= 1, 'R-08: the coach speaks after a miss');
    for (const t of m.said) expect(!numbers(t).includes(40), `R-08: the voice does not say 40 on a first miss ("${t}")`);
    expect(m.said.some((t) => /5, 10, 15, 20, 25, 30, 35\. What comes next\?/.test(t)), 'R-08: the voice counts to 35 and asks what comes next');
    // "Hear it" repeats the same, still without the answer.
    const before = (await spoken()).length;
    await b.js('document.querySelector(".coach-foot .btn").click();'); await b.wait(150);
    const again = (await spoken()).slice(before);
    expect(again.length >= 1 && again.every((t) => !numbers(t).includes(40)), 'R-08: "Hear it" does not say the answer either');
    await shot('8x5-first-miss');
    await tap(40); await go(); await asking();

    // ---- R-39: 5 × 8 is counted by 5s, eight times ----
    eq((await st()).fact, '5x8', 'next: 5 × 8');
    const n = await miss(41);
    eq(n.card.title, 'Skip count by 5', 'R-39: 5 × 8 is coached by counting by 5s');
    eq(n.card.steps, ['5 × 8 is the same as 8 × 5.', 'Count by 5s, 8 times:', '5, 10, 15, 20, 25, 30, 35, ?'], 'R-39: the turnaround, then 5s, eight times');
    for (const t of n.said) expect(!numbers(t).includes(40), `R-08: the voice does not say 40 for 5 × 8 ("${t}")`);
    await shot('5x8-first-miss');
    await tap(40); await go(); await asking();

    // ---- R-38: times one ----
    eq((await st()).fact, '1x7', 'next: 1 × 7');
    const one = await miss(8);
    expect(one.card.steps.join(' ').includes('1 × 7 = ?') && !/number: 7|is just 7|= 7/.test(one.card.steps.join(' ')), `R-38: the first hint for 1 × 7 asks, it does not tell (${JSON.stringify(one.card.steps)})`);
    for (const t of one.said) expect(!/is just 7|equals 7|is 7\b/.test(t) && /\?$/.test(t.trim()), `R-38: the voice ends in a question ("${t}")`);
    await shot('1x7-first-miss');
    const two = await miss(8, 2);
    expect(two.card.steps.every((t) => !/^\d+ = \d+$/.test(t) && !/^\d+$/.test(t) && !/1 time:/.test(t)), `R-38: no "7 = 7" or bare "7" on the second miss (${JSON.stringify(two.card.steps)})`);
    expect(two.card.steps.some((t) => /= 7/.test(t)), 'R-38: the second miss shows the answer in a full line');
    await shot('1x7-second-miss');
    const three = await miss(8, 3);
    expect(three.card.steps.every((t) => !/^\d+ = \d+$/.test(t) && !/^\d+$/.test(t)), `R-38: nor on the third (${JSON.stringify(three.card.steps)})`);
    await shot('1x7-third-miss');
    await tap(7); await go(); await asking();
    eq(b.errors, [], 'no script errors while coaching');
  }

  // ---- R-40: one fact, ten times, in one sitting ------------------------------------------------------------------------
  if (part('R-40')) {
    await wipe();
    await open('#/play/racers?facts=' + Array(10).fill('7x8').join(',')); await asking();
    for (let i = 0; i < 10; i++) {
      expect((await st()).fact === '7x8', `R-40: question ${i + 1} is 7 × 8`);
      const c = (await st()).count;
      await tap(56); await go();
      await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c} && __arcadePlay.state().phase === 'asking'`, 20000);
    }
    await b.waitFor('!window.__arcadePlay', 20000).catch(() => {});
    const r = (await saved()).facts['7x8'];
    eq([r.attempts, r.independentCorrect, r.streak], [10, 10, 10], 'R-40: all ten answers are recorded');
    eq([r.mixedCorrect, r.runMixed], [0, 0], 'R-40: none of them counts as mixed practice');
    eq(r.level, 2, 'R-40: the review level rose once (known on sight), not to the 14-day level');
    expect(r.nextReview - Date.now() < 2.1 * 86400000, 'R-40: next review in 2 days, not 14');
    eq(r.mastered, false, 'not mastered in one day');
    eq(r.history.map((e) => e[4]), Array(10).fill(0), 'R-40: every history row is marked not mixed');
    // Two different named facts: the second one is among other facts.
    await wipe();
    await open('#/play/racers?facts=6x7,9x4'); await asking();
    for (const [id, ans] of [['6x7', 42], ['9x4', 36]]) {
      expect((await st()).fact === id, `asked ${id}`);
      const c = (await st()).count; await tap(ans); await go();
      await b.waitFor(`__arcadePlay.state().count > ${c} && __arcadePlay.state().phase === 'asking'`, 20000);
    }
    // the third question is chosen by the engine: a different fact, so it is mixed practice
    const third = (await st()).fact, f = third.split('x').map(Number); const c3 = (await st()).count;
    await tap(f[0] * f[1]); await go();
    await b.waitFor(`__arcadePlay.state().count > ${c3} && __arcadePlay.state().phase === 'asking'`, 20000);
    const d = (await saved()).facts;
    eq([d['6x7'].mixedCorrect, d['9x4'].mixedCorrect, d[third].mixedCorrect], [0, 1, 1], 'R-40: a fact asked after a different fact earns mixed-practice credit; a named fact asked first does not');
  }

  // ---- R-15: every Racers background strip, the whole repeat, has no black or empty patch -----------------------------------
  if (part('R-15')) {
    await open('#/');
    // Read the actual track geometry from the scene in this served build. The redesigned artwork uses full-width panoramas.
    const tracks = await b.js("return (await import('./math-arcade/scene-racers.js')).TRACKS;");
    eq(Object.keys(tracks).sort(), ['track-city', 'track-desert', 'track-meadow', 'track-rainbow'], 'R-15: all four tracks are checked');
    const manifest = JSON.parse(fs.readFileSync(path.join(SITE, 'games', 'math-arcade', 'asset-manifest.json'), 'utf8'));
    for (const [key, T] of Object.entries(tracks)) {
      const name = key.replace('track-', '');
      const image = manifest.assets.find(x => x.id === 'racers-bg-' + name);
      expect(image?.status === 'installed' && T.period === image.width && T.ground === image.height, `R-15: ${name}: full panorama geometry matches the installed artwork`);
      const r = await b.js(`
        const art = await import('./math-arcade/assets.js'); await art.loadManifest();
        const id = 'racers-bg-${name}'; art.want(id);
        for (let i = 0; i < 300 && !art.has(id); i++) await new Promise((r) => setTimeout(r, 50));
        if (!art.has(id)) return { error: 'picture not loaded' };
        const T = ${JSON.stringify(T)}, wid = T.period - 160, W = wid * (T.once ? 2 : 1), HH = 900;
        // Two repeats side by side: everything the road scrolls past, and the join between repeats.
        const c = document.createElement('canvas'); c.width = W * 2; c.height = HH;
        const g = c.getContext('2d', { willReadFrequently: true });
        art.drawStrip(g, id, { period: T.period, scale: 1, offset: 0, once: T.once || null }, { x0: 0, x1: W * 2, y0: 0 });
        const d = g.getImageData(0, 0, W * 2, HH).data, at = (x, y) => (y * W * 2 + x) * 4;
        let H = 0; for (let y = HH - 1; y >= 0 && !H; y--) for (let x = 0; x < W; x += 16) if (d[at(x, y) + 3]) { H = y + 1; break; }
        let black = 0, clear = 0, run = 0, longest = 0, nan = 0;
        for (let y = 0; y < H; y++) { run = 0; for (let x = 0; x < W * 2; x++) { const i = at(x, y);
          if (d[i + 3] < 255) clear++;
          if (!Number.isFinite(d[i] + d[i + 1] + d[i + 2])) nan++;
          if (d[i + 3] === 255 && d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) { black++; run++; if (run > longest) longest = run; } else run = 0; } }
        let disc = null;
        if (T.once) {
          const [ox, oy, rr] = T.once;
          const px = (x, y) => { const i = at(((x % (W * 2)) + W * 2) % (W * 2), y); return (d[i] + d[i + 1] + d[i + 2]) / 3; };
          const inside = (cx) => { let s = 0, n = 0; for (let y = oy - rr; y <= oy + rr; y += 2) for (let x = cx - rr; x <= cx + rr; x += 2) if (Math.hypot(x - cx, y - oy) <= rr * 0.75) { s += px(x, y); n++; } return s / n; };
          const beside = (cx) => { let s = 0, n = 0; for (let y = oy - rr; y <= oy + rr; y += 4) for (const x of [cx - rr - 30, cx + rr + 30]) { s += px(x, y); n++; } return s / n; };
          disc = { kept: Math.round(inside(ox)), keptSky: Math.round(beside(ox)), erased: Math.round(inside(wid + ox)), erasedSky: Math.round(beside(wid + ox)) };
        }
        return { W, H, black, longest, clear, nan, disc };`);
      expect(!r.error && r.H === T.ground, `R-15: the entire ${name} strip was drawn (${JSON.stringify(r)})`);
      eq([r.clear, r.nan], [0, 0], `R-15: ${name}: no empty or broken pixels anywhere in the strip`);
      expect(r.longest < 12, `R-15: ${name}: no run of pure-black pixels (longest ${r.longest}, ${r.black} in all)`);
      if (r.disc) {
        expect(Math.abs(r.disc.erased - r.disc.erasedSky) <= 25, `R-15: ${name}: where the second sun or moon was, the sky now matches the sky beside it (${JSON.stringify(r.disc)})`);
        expect(r.disc.kept - r.disc.keptSky >= 15, `R-15: ${name}: the first sun or moon is still there (${JSON.stringify(r.disc)})`);
      }
    }
    // And in the game itself: Midnight City at 1366 x 768, where the patch showed at the start of every race.
    await seed((db) => { if (!db.profile.owned.includes('track-city')) db.profile.owned.push('track-city'); db.profile.equipped.track = 'track-city'; db.freeRun = null; });
    await open('#/play/racers?facts=7x8,6x7'); await asking(); await b.wait(1800);
    const sky = await b.js(`const c = document.querySelector('.stage-canvas'), g = c.getContext('2d'); const hh = Math.round(c.height * 0.45), d = g.getImageData(0, 0, c.width, hh).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0 && d[i + 3] === 255) n++; return { black: n, w: c.width, h: c.height };`);
    eq((await saved()).profile.equipped.track, 'track-city', 'Midnight City is the track in use');
    expect(sky.black < 200, `R-15: no black patch in the Midnight City sky in play (${sky.black} pure-black pixels of ${sky.w} x ${sky.h})`);
    await shot('racers-city');
    eq(b.errors, [], 'no script errors on the tracks');
  }

  // ---- R-26: a picture list of any wrong shape still starts the arcade, with drawn pictures -------------------------
  if (part('R-26')) {
    const dir = copySite(), manifest = path.join(dir, 'games', 'math-arcade', 'asset-manifest.json');
    const odd = await startServer({ root: dir });
    try {
      for (const [label, body] of [['an empty object', '{}'], ['a bare list', '[]'], ['assets: null', '{"assets":null}'], ['assets not a list', '{"assets":{"a":1}}'],
        ['entries that are not pictures', '{"assets":[null,7,"x",{},{"id":"coach","status":"installed"},{"file":"art/coach.png","status":"installed"}]}'], ['not JSON', '<!doctype html><p>oops']]) {
        fs.writeFileSync(manifest, body);
        const errs = b.errors.length;
        await openAt(odd.origin, '#/');
        expect(await b.js('return !!document.querySelector(".home") && !document.querySelector(".boot-fail");'), `R-26: the home screen opens with ${label} as the picture list`);
        await openAt(odd.origin, '#/play/derby?facts=6x6'); await asking();
        await tap(36); await go();
        await b.waitFor('__arcadePlay.state().answered >= 1', 9000);
        expect(true, `R-26: a game can be played with ${label}`);
        eq(b.errors.slice(errs), [], `R-26: no script error with ${label}`);
      }
    } finally { odd.close(); }
  }

  // ---- R-63: a picture that failed is asked for once more, later, and only once ---------------------------------------------
  if (part('R-63')) {
    const dir = copySite(), artDir = path.join(dir, 'games', 'math-arcade', 'art');
    const back = path.join(dir, 'coach.keep');
    fs.renameSync(path.join(artDir, 'coach.png'), back);          // comes back before the second try
    fs.rmSync(path.join(artDir, 'card-derby.webp'));              // never comes back
    const flaky = await startServer({ root: dir });
    try {
      await openAt(flaky.origin, '#/grownups');
      const asked = (file) => b.requests.filter((u) => u.startsWith(flaky.origin) && u.split('?')[0].endsWith(`/art/${file}`)).length;
      const base = { coach: asked('coach.png'), card: asked('card-derby.webp') };
      const run = (code) => b.js(`const art = await import('./math-arcade/assets.js'); await art.loadManifest(); const idle = async () => { for (let i = 0; i < 200 && art.loading(); i++) await new Promise((r) => setTimeout(r, 25)); }; ${code}`);
      const first = await run('art.want("coach"); art.want("card-derby"); await idle(); return { has: [art.has("coach"), art.has("card-derby")], url: [art.url("coach"), art.url("card-derby")], wait: art.RETRY_AFTER_MS };');
      eq([first.has, first.url], [[false, false], ['', '']], 'two pictures failed to load');
      eq([asked('coach.png') - base.coach, asked('card-derby.webp') - base.card], [1, 1], 'each was asked for once');
      expect(first.wait >= 1000 && first.wait <= 10000, `the wait before another try is a few seconds (${first.wait} ms)`);
      await run('art.has("coach"); art.has("card-derby"); await idle(); return 0;');
      eq([asked('coach.png') - base.coach, asked('card-derby.webp') - base.card], [1, 1], 'R-63: not asked for again straight away');
      fs.renameSync(back, path.join(artDir, 'coach.png'));
      await b.wait(first.wait + 300);
      const second = await run('art.has("coach"); art.has("card-derby"); await idle(); return { has: [art.has("coach"), art.has("card-derby")], url: [art.url("coach") !== "", art.url("card-derby")] };');
      eq([asked('coach.png') - base.coach, asked('card-derby.webp') - base.card], [2, 2], 'R-63: after the wait, the next use asks once more');
      eq(second.has, [true, false], 'R-63: the picture that is back is used; the other is still drawn by the game');
      eq(second.url, [true, ''], 'R-63: and its address is given out again');
      await b.wait(first.wait + 300);
      const third = await run('art.has("card-derby"); art.want("card-derby"); await idle(); return art.has("card-derby");');
      eq([third, asked('card-derby.webp') - base.card], [false, 2], 'R-63: a picture that failed twice is not asked for a third time');
    } finally { flaky.close(); }
  }
  console.log(`math-arcade-audit-engine.browser: ${checks} checks passed`);
} finally {
  b.close(); server.close();
  for (const dir of temps) fs.rmSync(dir, { recursive: true, force: true });
}
