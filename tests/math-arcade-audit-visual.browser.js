// Math Arcade audit corrections (visual engineer) in a real browser. Every check measures the thing: boxes inside the
// viewport, computed contrast, pixels of the canvas. Synthetic data only, fresh browser profile.
// SS_SHOTS=<folder> saves screenshots. `--site _site` runs against a built site.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';

const arg = process.argv.indexOf('--site');
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser(); let checks = 0;
const expect = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const SHOTS = process.env.SS_SHOTS;
const shot = async (name, settle = 300) => { if (SHOTS) { await b.wait(settle); await b.shot(path.join(SHOTS, `visual-${name}.png`)); } };
const page = server.origin + BASE + 'games/math-arcade.html';
const KEY = 'studyscoop-math-arcade-v1';

const open = async (hash = '') => {
  for (const url of ['about:blank', page + hash]) await b.send('Page.navigate', { url });
  await b.waitFor('document.body && document.body.dataset.ready', 10000);
};
const st = () => b.js('return window.__arcadePlay ? __arcadePlay.state() : null;');
/** Change the saved data from a page of this site that is not running the arcade. */
const seed = async (fn) => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js(`const db = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})); (${fn})(db); localStorage.setItem(${JSON.stringify(KEY)}, JSON.stringify(db));`);
};
const equip = (items) => seed(`(db) => { const eq = ${JSON.stringify(items)}; Object.assign(db.profile.equipped, eq); for (const v of Object.values(eq)) if (!db.profile.owned.includes(v)) db.profile.owned.push(v); db.freeRun = null; }`);
const product = (id) => { const [x, y] = id.split('x').map(Number); return x * y; };
const tap = (digits) => b.js(`for (const d of ${JSON.stringify(String(digits))}) document.querySelector('.pad [data-k="' + d + '"]').click();`);
const go = () => b.js('document.querySelector(\'.pad [data-k="go"]\').click();');
const text = (sel) => b.js(`const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null;`);
const click = (sel) => b.js(`document.querySelector(${JSON.stringify(sel)}).click();`);
const asking = (t = 15000) => b.waitFor('window.__arcadePlay && __arcadePlay.state().phase === "asking"', t);
const play = async (game, facts) => { await open(`#/play/${game}${facts ? `?facts=${facts}` : ''}`); await b.waitFor('window.__arcadePlay && ["asking", "retry"].includes(__arcadePlay.state().phase)', 15000); };
/** Miss the question on screen until the coach has been shown `n` times in all. */
const missTo = async (n) => {
  for (;;) {
    const s = await st();
    if (s.misses >= n && s.phase === 'retry') return;
    const wrong = product(s.fact) === 1 ? 2 : 1;
    await tap(wrong); await go();
    await b.waitFor(`__arcadePlay.state().misses >= ${s.misses + 1} && __arcadePlay.state().phase === 'retry'`, 10000);
  }
};
const answer = async () => { const s = await st(); await tap(product(s.fact)); await go(); };
const insets = (i) => b.send('Emulation.setSafeAreaInsetsOverride', { insets: i });
/** Open the assessment quiz from the assessment screen: the test in progress if there is one, else the first part not done. */
const startQuiz = async () => { await b.js('(document.querySelector(\'[data-act="resume"]\') || document.querySelector(\'[data-act^="part-"]:not(:disabled)\')).click();'); await b.waitFor('document.querySelector(".quiz .pad .key")'); };
/** A brand-new learner: nothing saved at all. */
const fresh = async () => {
  for (const url of ['about:blank', server.origin + BASE + 'games/math-arcade/asset-manifest.json']) await b.send('Page.navigate', { url });
  await b.waitFor('document.readyState === "complete" && location.pathname.endsWith(".json")');
  await b.js('localStorage.clear();');
};
/** Put rules into the page for a negative test (the old CSS back), and take them out again. */
const withCss = async (css) => b.js(`const s = new CSSStyleSheet(); s.replaceSync(${JSON.stringify(css)}); document.adoptedStyleSheets = [s]; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`);
const noCss = () => b.js('document.adoptedStyleSheets = []; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
/** The pixels of a part of the screen, as the browser painted them (a real screenshot), kept in the page under `name`. */
const grab = async (name, clip) => {
  const r = await b.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
  await b.js(`const img = await createImageBitmap(new Blob([Uint8Array.from(atob('${r.result.data}'), (c) => c.charCodeAt(0))], { type: 'image/png' })); const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); (window.__px || (window.__px = {}))[${JSON.stringify(name)}] = g.getImageData(0, 0, img.width, img.height);`);
};
/** The focusable controls on the screen (inside the open dialog, if there is one): one of each kind. */
const FOCUSABLES = `(() => { const vis = (el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; for (let p = el; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || p.inert) return false;
    // A closed disclosure can report a nonzero layout box for its hidden descendants. Only its first summary is visible.
    if (p.tagName === 'DETAILS' && !p.open) { const summary = [...p.children].find(x => x.tagName === 'SUMMARY'); if (!summary?.contains(el)) return false; }
  } return true; };
  const top = document.querySelector('.overlay:not([hidden])'), seen = new Set(), out = [];
  for (const el of document.querySelectorAll('a[href], button, input, select, summary, [tabindex="0"]')) { if (el.disabled || !vis(el) || el.classList.contains('skip') || (top && !top.contains(el)) || (window.__only && !el.matches(window.__only))) continue;
    const kind = el.tagName + '.' + [...el.classList].filter((c) => !/^(st-|is-|on$|met$|key-\\d|game-(derby|galaxy|racers))/.test(c)).join('.') + (el.type && el.tagName === 'INPUT' ? ':' + el.type : '') + (el.classList.contains('cell') ? (el.classList.contains('is-fluent') ? '+automatic' : '') + (el.getAttribute('aria-pressed') === 'true' ? '+selected' : '') : '') + '@' + (el.closest('.coach-card, .card, .dash, .rewards, .assess, .hud, .dock, .quiz, .hero, .home-links, .ss-bar, .topbar, .choose') || document.body).className.split(' ')[0];
    if (seen.has(kind)) continue; seen.add(kind); out.push(el); }
  window.__kinds = [...seen];
  window.__els = out; return out.map((el) => (el.tagName.toLowerCase() + '.' + el.className + (el.getAttribute('aria-pressed') === 'true' ? '[selected]' : '') + ' "' + (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 18) + '"')); })()`;
/**
 * The focus ring of control number `i`, measured from two screenshots (without and with keyboard focus). On each side
 * of the control it counts the pixels that focus changed by at least 3:1: a yellow ring on a white card changes them by
 * only 1.3:1 and counts for nothing; a ring with a dark band, or yellow on a dark screen, counts.
 */
const ringOf = async (i) => {
  const box = await b.js(`const el = __els[${i}]; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); el.scrollIntoView({ block: 'center', inline: 'center' }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const r = el.getBoundingClientRect(), P = 12, x = Math.max(0, Math.floor(r.left - P)), y = Math.max(0, Math.floor(r.top - P)); return { x, y, sx: scrollX, sy: scrollY, width: Math.min(innerWidth, Math.ceil(r.right + P)) - x, height: Math.min(innerHeight, Math.ceil(r.bottom + P)) - y, r: [r.left - x, r.top - y, r.right - x, r.bottom - y] };`);
  const clip = { x: box.x + box.sx, y: box.y + box.sy, width: box.width, height: box.height };   // a screenshot clip is in page coordinates
  await grab('off', clip);
  const shown = await b.js(`const el = __els[${i}]; el.focus({ focusVisible: true, preventScroll: true }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return document.activeElement === el && el.matches(':focus-visible');`);
  await grab('on', clip);
  const sides = await b.js(`const A = __px.off, B = __px.on, [l, t, r, bt] = ${JSON.stringify(box.r)}, W = A.width, H = A.height;
    const at = (I, x, y) => { const k = (Math.round(y) * W + Math.round(x)) * 4; return [I.data[k], I.data[k + 1], I.data[k + 2]]; };
    // Both bands of the ring are required (W2-01): along the line, a run of 2 px or more of the ring's yellow that focus
    // put there, with a dark run of 2 px or more touching it (the ring's own dark band, or the control's dark edge or a
    // dark screen beside it). A ring of one colour (yellow only on white, or dark only) does not count.
    const yellow = (p) => Math.abs(p[0] - 253) < 45 && Math.abs(p[1] - 224) < 45 && p[2] < 150, darkPx = (p) => __m.lum(p) < 0.05;
    const probe = (x0, y0, dx, dy) => { let n = 0, room = 0; const line = [];
      for (let d = -10; d <= 9; d++) { const x = x0 - dx * d, y = y0 - dy * d; if (x < 0 || y < 0 || x > W - 1 || y > H - 1) continue; if (d < 0) room++; const a = at(A, x, y), c = at(B, x, y); if (__m.ratio(a, c) >= 3) n++; line.push(yellow(c) && !yellow(a) ? 'Y' : darkPx(c) ? 'D' : '.'); }
      return [n, room, /DD.?YY|YY.?DD/.test(line.join('')), line.join('')]; };
    // three lines across each edge (a quarter, the middle, three quarters): the best one counts, so a neighbour that
    // touches the control at one point does not hide the ring from the measurement
    const best = (pts, dx, dy) => pts.map(([x, y]) => probe(x, y, dx, dy)).sort((a, c) => (c[2] - a[2]) || (c[0] - a[0]))[0];
    const xs = [0.25, 0.5, 0.75].map((f) => l + (r - l) * f), ys = [0.25, 0.5, 0.75].map((f) => t + (bt - t) * f);
    return { top: best(xs.map((x) => [x, t]), 0, -1), bottom: best(xs.map((x) => [x, bt - 1]), 0, 1), left: best(ys.map((y) => [l, y]), -1, 0), right: best(ys.map((y) => [r - 1, y]), 1, 0) };`);
  await b.js('if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();');
  // a side counts when it has at least 2 px that changed 3:1 (or it lies at the very edge of the screen: no room to draw)
  const weak = Object.entries(sides).filter(([, [n, room, both]]) => (n < 2 || !both) && room >= 6).map(([side, [n, , both, line]]) => `${side}: ${n} px${both ? '' : `, not two bands [${line}]`}`);
  return { shown, sides, weak, measured: Object.values(sides).filter(([, room]) => room >= 6).length };
};
/** Every kind of focusable control on the screen that is showing: which ones have a ring that cannot be seen? */
const ringsOnScreen = async (screen, only = null) => {
  await b.key('Tab');   // the keyboard is in use, so focus is shown
  const names = await b.js(`window.__only = ${JSON.stringify(only)}; return ${FOCUSABLES};`), bad = [];
  let sidesMeasured = 0;
  for (let i = 0; i < names.length; i++) { const r = await ringOf(i); sidesMeasured += r.measured; if (!r.shown || r.weak.length || r.measured < 2) bad.push(`${names[i]} (${r.shown ? r.weak.join(', ') || 'not measurable' : 'no keyboard focus'})`); }
  return { screen, count: names.length, bad, names, sidesMeasured, kinds: await b.js('return window.__kinds || [];') };
};
/** Draw calls for the Derby pictures, as the canvas received them: where the batter and the pitcher were really painted. */
await b.initScript(`(() => { const P = CanvasRenderingContext2D.prototype, orig = P.drawImage; window.__draws = null;
  P.drawImage = function (src, ...a) { if (window.__draws && this.canvas.classList.contains('stage-canvas')) { const who = /derby-(pitcher|batter|stadium)/.exec(src.currentSrc || src.src || ''); if (who) { const m = this.getTransform(), full = a.length === 8;
    window.__draws.push({ who: who[1], src, sx: full ? a[0] : 0, sy: full ? a[1] : 0, sw: full ? a[2] : src.naturalWidth, sh: full ? a[3] : src.naturalHeight, dx: full ? a[4] : a[0], dy: full ? a[5] : a[1], dw: full ? a[6] : a.length > 2 ? a[2] : src.naturalWidth, dh: full ? a[7] : a.length > 2 ? a[3] : src.naturalHeight, m: [m.a, m.d, m.e, m.f] }); } } return orig.call(this, src, ...a); };
  /** For \`ms\`, every painted frame: the box (CSS px inside the stage) around the solid pixels of each picture. */
  window.__actors = async (ms) => { window.__draws = []; await new Promise((r) => setTimeout(r, ms)); const draws = window.__draws; window.__draws = null;
    const cv = document.querySelector('.stage-canvas'), cr = cv.getBoundingClientRect(), k = cr.width / cv.width, cache = new Map(), out = {};
    for (const d of draws) { const key = d.who + ':' + d.sx; let bb = cache.get(key);
      if (!bb) { const c = document.createElement('canvas'); c.width = d.sw; c.height = d.sh; const g = c.getContext('2d'); orig.call(g, d.src, d.sx, d.sy, d.sw, d.sh, 0, 0, d.sw, d.sh); const p = g.getImageData(0, 0, d.sw, d.sh).data; let x0 = d.sw, x1 = -1, y0 = d.sh, y1 = -1;
        for (let y = 0; y < d.sh; y++) for (let x = 0; x < d.sw; x++) if (p[(y * d.sw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        bb = [x0 / d.sw, y0 / d.sh, (x1 + 1) / d.sw, (y1 + 1) / d.sh]; cache.set(key, bb); }
      const X = (u) => (d.m[0] * (d.dx + u * d.dw) + d.m[2]) * k, Y = (v) => (d.m[1] * (d.dy + v * d.dh) + d.m[3]) * k, o = out[d.who] || (out[d.who] = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity, n: 0 });
      o.l = Math.min(o.l, X(bb[0])); o.t = Math.min(o.t, Y(bb[1])); o.r = Math.max(o.r, X(bb[2])); o.b = Math.max(o.b, Y(bb[3])); o.n++; }
    const sr = document.querySelector('.stage').getBoundingClientRect(); out.stage = { w: sr.width, h: sr.height, canvas: [cr.left - sr.left, cr.top - sr.top, cr.width, cr.height] }; return out; }; })();`);

// Geometry helpers that run in the page.
await b.initScript(`window.__m = {
  box(el) { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; },
  inView(el, pad = 0) { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= -0.5 - pad && r.top >= -0.5 - pad && r.right <= innerWidth + 0.5 + pad && r.bottom <= innerHeight + 0.5 + pad; },
  inside(el, box) { const r = el.getBoundingClientRect(); return r.left >= box.l - 0.5 && r.right <= box.r + 0.5 && r.top >= box.t - 0.5 && r.bottom <= box.b + 0.5; },
  hit(el) { const r = el.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && (at === el || el.contains(at)); },
  overlap(a, c) { const x = a.getBoundingClientRect(), y = c.getBoundingClientRect(); return x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5; },
  lum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); },
  ratio(a, c) { const x = this.lum(a), y = this.lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
  rgba(s) { const m = /rgba?\\(([^)]+)\\)/.exec(s); if (!m) return [0, 0, 0, 0]; const p = m[1].split(/[,/ ]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; },
  over(top, under) { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)); },
  /** What the coach looks like to a child: is every part on screen, or reachable by scrolling the card? */
  async coach() {
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const q = (s) => document.querySelector(s), card = q('.coach-card'), foot = q('.coach-foot'), out = { problems: [] };
    if (!card || q('.coach').hidden) return { problems: ['no coach'] };
    const cs = getComputedStyle(card), vis = this.box(card), footBox = this.box(foot);
    out.scrollable = card.scrollHeight > card.clientHeight + 1;
    out.scroll = [card.scrollHeight, card.clientHeight]; out.overflowY = cs.overflowY; out.tabIndex = card.tabIndex;
    const cueOn = getComputedStyle(foot, '::before').display !== 'none' ? [foot, '::before'] : [card, '::after'];
    out.cue = getComputedStyle(...cueOn).opacity; out.pinned = getComputedStyle(foot).position === 'sticky';
    const cueH = () => (cueOn[0] === foot && getComputedStyle(foot, '::before').position === 'absolute' && Number(getComputedStyle(foot, '::before').opacity) > 0.05 ? parseFloat(getComputedStyle(foot, '::before').height) || 0 : 0);
    if (!this.inView(card)) out.problems.push('card outside the viewport');
    if (!this.inside(card, this.box(q('.stage')))) out.problems.push('card outside the stage');
    for (const [name, el] of [['try line', q('.coach-try')], ['Hear', q('.coach-foot .btn')]]) {
      if (!this.inView(el) || !this.inside(el, vis)) out.problems.push(name + ' not visible');
      else if (!this.hit(el)) out.problems.push(name + ' covered');
    }
    // every part above the foot: visible now, or reachable by scrolling the card
    const parts = [...card.querySelectorAll('.coach-kind, .coach-head h2, .viz, .coach-steps li')];
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.top >= vis.t - 0.5 && r.bottom <= Math.min(foot.getBoundingClientRect().top - cueH(), vis.b) + 0.5 && r.left >= vis.l - 0.5 && r.right <= vis.r + 0.5; };
    out.hiddenNow = parts.filter((el) => !seen(el)).length;
    const keep = card.scrollTop;
    for (const el of parts) {
      if (seen(el)) continue;
      const scrolls = out.scrollable && /auto|scroll/.test(cs.overflowY);
      // (the "More" strip follows the scroll position one frame later, so each look waits for the next frames)
      if (scrolls) { const r = el.getBoundingClientRect(); card.scrollTop += r.bottom - foot.getBoundingClientRect().top + cueH() + 2; await frames(); if (!seen(el)) { card.scrollTop = card.scrollHeight; await frames(); } if (!seen(el)) { card.scrollTop = keep; card.scrollTop += r.top - vis.t - 6; await frames(); } }
      if (!scrolls || !seen(el)) out.problems.push((el.className.baseVal || el.className || el.tagName) + ' cannot be seen: ' + el.textContent.slice(0, 30));
      card.scrollTop = keep; await frames();
    }
    return out;
  },
  /** The number pad and the equation while the coach is up. */
  desk() {
    const q = (s) => document.querySelector(s), problems = [];
    const keys = [...document.querySelectorAll('.pad .key')];
    for (const k of keys) { const r = k.getBoundingClientRect(); if (!this.inView(k)) problems.push('key ' + k.dataset.k + ' off screen'); if (r.width < 43.5 || r.height < 43.5) problems.push('key ' + k.dataset.k + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height)); if (!this.hit(k)) problems.push('key ' + k.dataset.k + ' covered'); }
    const line = q('.q-line');
    if (!this.inView(line)) problems.push('equation off screen');
    if (!this.hit(q('.q-ans'))) problems.push('answer box covered');
    for (const [name, sel] of [['coach', '.coach-card'], ['pad', '.pad'], ['hear button', '.hear'], ['score bar', '.hud'], ['toast', '.toast span']]) { const el = q(sel); if (el && el.getBoundingClientRect().width && this.overlap(line, el)) problems.push(name + ' overlaps the equation'); }
    if (q('.dock').getBoundingClientRect().height > innerHeight + 0.5) problems.push('dock taller than the screen');
    if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page scrolls sideways');
    return problems;
  },
};`);
const coachReport = () => b.js('return __m.coach();');
const deskReport = () => b.js('return __m.desk();');

try {
  await b.viewport(390, 844);
  await open('');
  await b.waitFor('window.__arcade', 10000);

  // ---- R-04 (P1): the coach is fully usable on small phones --------------------------------------------------------
  // 6x5 has the shortest coach card and 9x3 the tallest first-miss card (measured over all 144 facts at 320 x 568);
  // 12x12 has the tallest second-miss card (twelve skip-count hops with the answer shown).
  const PHONES = [[320, 568], [360, 560], [375, 553], [360, 612], [390, 844], [844, 390]];
  const FACTS = ['6x5', '9x3', '12x12'];
  let scrolled = 0, fitted = 0;
  for (const [w, h] of PHONES) {
    await b.viewport(w, h, true);
    for (const fact of FACTS) {
      await play('derby', fact);
      for (const miss of [1, 2]) {
        await missTo(miss);
        await b.wait(120);
        const name = `${w}x${h} ${fact} miss ${miss}`;
        const c = await coachReport();
        eq(c.problems, [], `${name}: every step, the try-again line and Hear are on screen or reachable inside the card`);
        eq(await deskReport(), [], `${name}: the number pad is whole, on screen and usable; nothing overlaps the equation`);
        if (SHOTS && (fact !== '6x5' || w === 320)) await shot(`coach-${w}x${h}-${fact}-miss${miss}`, 100);
        if (c.hiddenNow > 0) {
          scrolled++;
          expect(c.scrollable && c.scroll[0] > c.scroll[1] && /auto|scroll/.test(c.overflowY), `${name}: the card is measurably scrollable (${c.scroll}, overflow-y ${c.overflowY})`);
          eq(c.tabIndex, 0, `${name}: the scrolling card takes keyboard focus`);
          eq(Number(c.cue), 1, `${name}: the "More" cue shows while part of the card is below`);
          // V1-06: the cue is a solid strip across the top of the pinned foot, so it never lies over part of a step
          const cue = await b.js('const foot = document.querySelector(".coach-foot"), c = getComputedStyle(foot, "::before"), f = foot.getBoundingClientRect(); return { wide: parseFloat(c.width) + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) >= f.width - 1, solid: __m.rgba(c.backgroundColor)[3] === 1, onFoot: c.position === "absolute" && (c.bottom === "100%" || Math.abs(parseFloat(c.bottom) - foot.clientHeight) < 1.5) };');
          eq(cue, { wide: true, solid: true, onFoot: true }, `${name}: the cue is a full-width solid strip on the foot, not a pill over the text`);
          // a keyboard user can scroll it: focus the card and press the Down arrow / Page Down
          const moved = await b.js('const card = document.querySelector(".coach-card"); card.scrollTop = 0; card.focus(); return document.activeElement === card;');
          expect(moved, `${name}: the card can be focused`);
          for (const k of ['ArrowDown', 'PageDown']) for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: k === 'PageDown' ? 34 : 40 });
          await b.waitFor('document.querySelector(".coach-card").scrollTop > 0', 3000);
          checks++;
          // at the end of the card the last step sits above the pinned foot and the cue is gone
          const end = await b.js('const card = document.querySelector(".coach-card"); const foot = card.querySelector(".coach-foot"); for (let i = 0; i < 40; i++) { card.scrollTop = card.scrollHeight; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (card.scrollTop >= card.scrollHeight - card.clientHeight - 1 && getComputedStyle(foot, "::before").opacity === "0") break; } const last = [...card.querySelectorAll(".coach-steps li")].pop().getBoundingClientRect(); const out = { above: last.bottom <= foot.getBoundingClientRect().top + 0.5, cue: getComputedStyle(foot, "::before").opacity }; card.scrollTop = 0; document.activeElement.blur(); return out;');
          expect(end.above, `${name}: scrolled to the end, the last step is above the pinned foot`);
          eq(Number(end.cue), 0, `${name}: and the "More" cue is gone`);
        } else {
          fitted++;
          if (!c.scrollable) eq(Number(c.cue), 0, `${name}: no "More" cue when the card does not scroll`);
        }
        if (miss === 2) {
          const f = await b.js('return __arcadePlay.state().fact;');
          expect((await text('.coach-try')).endsWith(`= ${product(f)}`), `${name}: after the second miss the answer to type is in the pinned line`);
        }
      }
      // the keypad really works from here: the helped answer is accepted
      await answer();
      await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
      eq(await b.js('return document.querySelector(".coach").hidden;'), true, `${w}x${h} ${fact}: typing the answer on the folded pad finishes the coaching`);
    }
  }
  expect(scrolled > 0 && fitted > 0, `both paths were exercised (card scrolls in ${scrolled} cases, fits in ${fitted})`);

  // Negative test: the checks above are real. With the old coach rules back (a card boxed into the stage with no pinned
  // foot, and the full-size pad), the same measurement reports the defect at 320 x 568.
  await b.viewport(320, 568, true);
  await play('derby', '9x3');
  await missTo(2);
  const OLD = '.play[data-phase="retry"] .pad { grid-template-columns: repeat(3, 1fr) !important; } .play[data-phase="retry"] .key { min-height: 50px !important; } .coach-foot { position: static !important; } .coach-card { overflow: hidden !important; }';
  await b.js(`const s = new CSSStyleSheet(); s.replaceSync(${JSON.stringify(OLD)}); document.adoptedStyleSheets = [s]; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));`);
  const broken = await coachReport();
  expect(broken.problems.some((p) => /try line|Hear/.test(p)), `negative: with the old layout the check fails (${broken.problems.slice(0, 3).join('; ')})`);
  expect(broken.problems.some((p) => /cannot be seen/.test(p)), 'negative: and it sees that a clipped step cannot be reached');
  await b.js('document.adoptedStyleSheets = []; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
  eq((await coachReport()).problems, [], 'negative: without the old rules the same screen passes');
  // Edge: a third miss tells the child to type the answer they see: it is on screen.
  await missTo(3);
  eq(await text('.coach-kind'), 'You can do this. Type the answer you see.', 'third miss message');
  eq((await coachReport()).problems, [], 'third miss at 320 x 568: the answer line is visible');
  expect(await b.js('return __m.inView(document.querySelector(".coach-try")) && /= 27$/.test(document.querySelector(".coach-try").textContent);'), 'the answer the child is told to type is on screen');
  // Edge: coaching that was interrupted comes back as the coach at once (no miss animation first): still usable.
  await play('derby', '9x3');
  eq((await st()).phase, 'retry', 'the open coaching resumes');
  eq((await coachReport()).problems, [], 'resumed coach at 320 x 568');
  eq(await deskReport(), [], 'resumed coach: pad and equation');
  // Edge: turning the phone while the coach is up.
  await b.viewport(568, 320, true); await b.wait(250);
  eq((await coachReport()).problems, [], 'rotated to 568 x 320 during coaching');
  eq(await deskReport(), [], 'rotated: pad and equation');
  await b.viewport(320, 568, true); await b.wait(250);
  eq((await coachReport()).problems, [], 'and back upright');
  await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  // Edge: a tablet at 200% zoom (384 x 512) and the other two games.
  for (const [w, h, game] of [[384, 512, 'galaxy'], [375, 553, 'racers'], [320, 568, 'galaxy']]) {
    await b.viewport(w, h, true);
    await play(game, '9x6');
    for (const miss of [1, 2]) {
      await missTo(miss); await b.wait(120);
      eq((await coachReport()).problems, [], `${game} ${w}x${h} miss ${miss}: coach usable`);
      eq(await deskReport(), [], `${game} ${w}x${h} miss ${miss}: pad and equation`);
    }
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }
  // Larger screens keep working: tablet and laptop.
  for (const [w, h] of [[768, 1024], [1366, 768]]) {
    await b.viewport(w, h, w < 1000);
    await play('derby', '9x3');
    for (const miss of [1, 2]) {
      await missTo(miss); await b.wait(120);
      const c = await coachReport();
      eq(c.problems, [], `${w}x${h} miss ${miss}: coach usable`);
      eq(c.hiddenNow, 0, `${w}x${h} miss ${miss}: the whole card fits without scrolling`);
      eq(await deskReport(), [], `${w}x${h} miss ${miss}: pad and equation`);
    }
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }

  // ---- R-24: coach pictures are large enough to count on a phone ---------------------------------------------------
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await b.viewport(w, h, true);
    for (const fact of ['7x8', '6x12']) {
      await play('derby', fact);
      for (const miss of [1, 2]) {
        await missTo(miss); await b.wait(100);
        const v = await b.js('const svg = document.querySelector(".coach .viz"), r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width; return { w: r.width, card: document.querySelector(".coach-card").clientWidth, text: Math.min(...[...svg.querySelectorAll("text")].map((t) => Number(t.getAttribute("font-size")) * k)), dot: Math.min(...[...svg.querySelectorAll("circle")].map((c) => c.getBoundingClientRect().width), 99), kind: document.querySelector(".coach").dataset.strategy };');
        expect(v.text >= 11.5, `${w}px ${fact} miss ${miss} (${v.kind}): picture labels are ${v.text.toFixed(1)} px (were 6 to 10)`);
        expect(v.dot >= 8, `${w}px ${fact} miss ${miss} (${v.kind}): dots are ${v.dot.toFixed(1)} px across`);
        expect(v.w >= 150 || v.w >= v.card * 0.6, `${w}px ${fact} miss ${miss}: the picture is ${Math.round(v.w)} px wide in a ${v.card} px card (was about 75 px)`);
      }
      await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    }
  }

  // V1-05: the same bar on phones held sideways and at zoom-like sizes, for the largest pictures (12 x 12, 9 x 12 and
  // the 12 x 11 turnaround), through every strategy the coach shows. The product is never in the picture before the reveal.
  const picture = () => b.js(`const svg = document.querySelector(".coach .viz"), r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width, texts = [...svg.querySelectorAll("text")];
    return { w: r.width, h: r.height, text: Math.min(...texts.map((t) => Number(t.getAttribute("font-size")) * k)), dot: Math.min(...[...svg.querySelectorAll("circle")].map((c) => c.getBoundingClientRect().width), 99),
      cut: texts.filter((t) => { const q = t.getBoundingClientRect(); const y = Number(t.getAttribute("y")); return q.left < r.left - 0.5 || q.right > r.right + 0.5 || y < Number(t.getAttribute("font-size")) * 0.7 || y > svg.viewBox.baseVal.height - 4; }).map((t) => t.textContent),
      words: texts.map((t) => t.textContent), label: svg.getAttribute("aria-label"), kind: document.querySelector(".coach").dataset.strategy, reveal: document.querySelector(".coach").dataset.reveal };`);
  // W2-02: at first view the whole picture is on screen: inside the card, above the pinned foot and its "More below"
  // strip, and nothing lies over it (five points of the picture are hit-tested). A partly hidden array counts wrong.
  const whole = () => b.js(`const svg = document.querySelector(".coach .viz"), r = svg.getBoundingClientRect(), card = document.querySelector(".coach-card"), foot = card.querySelector(".coach-foot"), cr = card.getBoundingClientRect(), cue = getComputedStyle(foot, "::before");
    const strip = cue.display !== "none" && cue.position === "absolute" && Number(cue.opacity) > 0.05 ? parseFloat(cue.height) || 0 : 0;
    const end = getComputedStyle(foot).position === "sticky" ? foot.getBoundingClientRect().top - strip : Math.min(cr.bottom, innerHeight);
    const covered = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [r.left + r.width / 2, r.bottom - 2], [r.left + r.width / 2, r.top + r.height / 2]].filter(([x, y]) => { const e = document.elementFromPoint(x, y); return !(e && (e === svg || svg.contains(e) || e.classList.contains("coach-viz") || e.classList.contains("coach-body") || e === card)); }).length;
    return { hidden: Math.max(0, Math.round(r.bottom - end), Math.round(cr.top - r.top), Math.round(-r.top), Math.round(r.right - innerWidth), Math.round(-r.left)), covered, scrollTop: card.scrollTop, h: Math.round(r.height) };`);
  const kinds = new Set();
  for (const [w, h] of [[320, 568], [360, 740], [390, 844]]) {
    await b.viewport(w, h, true);
    for (const [fact, misses] of [['12x12', 3], ['9x12', 1], ['11x11', 1]]) {
      await play('derby', fact);
      for (let miss = 1; miss <= misses; miss++) {
        await missTo(miss); await b.wait(100);
        const v = await picture(), see = await whole(), name = `${w}x${h} ${fact} miss ${miss} (${v.kind})`;
        eq([see.hidden, see.covered, see.scrollTop], [0, 0, 0], `${name}: the whole picture is on screen at first view, with nothing over it (W2-02)`);
        expect(v.text >= 11.5 && v.dot >= 8, `${name}: fitted whole, its labels are ${v.text.toFixed(1)} px and its dots ${v.dot.toFixed(1)} px`);
      }
      await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    }
  }
  for (const [w, h] of [[667, 375], [568, 320], [640, 360], [683, 384], [844, 390]]) {
    await b.viewport(w, h, true);
    for (const [fact, misses] of [['12x12', 2], ['9x12', 4], ['12x11', 2]]) {
      await play('derby', fact);
      for (let miss = 1; miss <= misses; miss++) {
        await missTo(miss); await b.wait(100);
        const v = await picture(), name = `${w}x${h} ${fact} miss ${miss} (${v.kind})`;
        kinds.add(v.kind);
        expect(v.text >= 11.5, `${name}: picture labels are ${v.text.toFixed(1)} px (they were 8.8 to 10.4 on a phone on its side)`);
        expect(v.dot >= 8, `${name}: dots are ${v.dot.toFixed(1)} px across (they were 5.8 to 7.2)`);
        eq(v.cut, [], `${name}: no label is cut off`);
        const see = await whole();
        eq([see.hidden, see.covered, see.scrollTop], [0, 0, 0], `${name}: the whole picture is on screen at first view, with nothing over it (W2-02; at 568 x 320 and 844 x 390 up to 62 px were under the foot)`);
        if (v.reveal !== 'true') expect(!v.words.some((t) => new RegExp(`(^|\\D)${product(fact)}(\\D|$)`).test(t)) && !new RegExp(`(^|\\D)${product(fact)}(\\D|$)`).test(v.label), `${name}: the product ${product(fact)} is not in the picture before the reveal (${v.words.join(' | ')})`);
        if (SHOTS && w !== 640 && w !== 683) await shot(`landscape-${w}x${h}-${fact}-miss${miss}`, 100);
      }
      await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    }
  }
  expect(['distributive', 'skip', 'known', 'array', 'commutative'].every((k) => kinds.has(k)), `every kind of picture was measured on its side (${[...kinds]})`);
  // Negative: with the old height limit back (120 px), the same measurement reports the small labels.
  await b.viewport(667, 375, true); await play('derby', '12x12'); await missTo(1);
  await withCss('.viz { max-height: 120px !important; }');
  expect((await picture()).dot < 8.5, 'negative: a 120 px limit makes the 12 x 12 dots smaller again, and the measurement sees it');
  await noCss(); await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  // Negative (W2-02): with a picture height fixed by a rule again, whatever the room (as in round 2), the same look reports the
  // hidden rows at 568 x 320; and turning the phone refits the picture (whole again at the new size).
  await b.viewport(568, 320, true); await play('derby', '12x12'); await missTo(1); await b.wait(100);
  eq((await whole()).hidden, 0, '568x320 12x12: whole before the negative test');
  await withCss('.viz { max-height: 200px !important; }');
  expect((await whole()).hidden >= 10, `negative: a picture given a fixed height whatever the room (200 px) is partly under the foot again (${(await whole()).hidden} px), and the look sees it`);
  await noCss();
  await b.viewport(320, 568, true); await b.wait(250);
  eq([(await whole()).hidden, (await whole()).covered], [0, 0], 'turned upright with the coach up: the picture is fitted again and whole');
  await b.viewport(568, 320, true); await b.wait(250);
  eq([(await whole()).hidden, (await whole()).covered], [0, 0], 'turned back on its side: whole again');
  // X-01: no band between two layouts. Phones on their side from 700 to 819 px wide (720x360 ... 800x360), and every
  // screen under 380 px high, show the picture across the card: labels at least 11.5 px, dots at least 8 px, whole, nothing
  // over it. First the five sizes of the finding, each opened fresh; then a sweep of landscape sizes around every edge of
  // the rule (699/700, 819/820, 379/380), with the coach up while the window changes (the picture is fitted again each time).
  const bar = async (name) => { const v = await picture(), see = await whole(), out = [];
    if (!(v.text >= 11.5)) out.push(`labels ${v.text.toFixed(1)} px`); if (!(v.dot >= 8)) out.push(`dots ${v.dot.toFixed(1)} px`); if (v.cut.length) out.push(`cut labels ${v.cut}`);
    if (see.hidden || see.covered || see.scrollTop) out.push(`hidden ${see.hidden} covered ${see.covered} scrolled ${see.scrollTop}`);
    return out.map((x) => `${name}: ${x}`); };
  for (const [w, h] of [[720, 360], [740, 360], [760, 360], [780, 360], [800, 360]]) {
    await b.viewport(w, h, true);
    for (const [fact, misses] of [['12x12', 2], ['9x12', 1]]) {
      await play('derby', fact);
      for (let miss = 1; miss <= misses; miss++) { await missTo(miss); await b.wait(100); eq(await bar(`${fact} miss ${miss}`), [], `X-01 ${w}x${h} ${fact} miss ${miss}: labels at least 11.5 px, dots at least 8 px, the whole picture on screen with nothing over it (labels were 9.5 to 11.2 px, dots 6.6 to 7.7)`); }
      await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    }
  }
  const SWEEP = [];
  for (const h of [320, 360, 390, 412]) for (const w of [560, 640, 700, 740, 780, 820, 860, 900]) SWEEP.push([w, h]);
  SWEEP.push([699, 360], [819, 360], [819, 412], [820, 379], [820, 380], [900, 379], [900, 380]);
  const sweepBad = Object.fromEntries(SWEEP.map(([w, h]) => [`${w}x${h}`, []]));
  for (const [fact, misses] of [['12x12', 3], ['9x12', 2], ['12x11', 2], ['11x11', 1]]) {
    await b.viewport(740, 360, true); await play('derby', fact);
    for (let miss = 1; miss <= misses; miss++) {
      await missTo(miss); await b.wait(100);
      for (const [w, h] of SWEEP) { await b.viewport(w, h, true); await b.wait(140); sweepBad[`${w}x${h}`].push(...await bar(`${fact} miss ${miss}`)); }
    }
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }
  for (const [size, bad] of Object.entries(sweepBad)) eq(bad, [], `X-01 sweep ${size}: 12x12, 9x12, 12x11 and 11x11 through their misses (8 cards): labels, dots and wholeness hold`);
  // Negative: with the picture beside the steps again at 740 x 360 (the rule before), the labels and dots are small again.
  await b.viewport(740, 360, true); await play('derby', '12x12'); await missTo(3); await b.wait(100);
  eq(await bar('12x12'), [], '740x360 12x12 (third miss: the array): fine before the negative test');
  await withCss('.coach-body { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) !important; }');
  await b.viewport(741, 360, true); await b.wait(250);   // (a change of room, so the game fits the picture again)
  expect((await bar('12x12')).some((x) => /labels|dots/.test(x)), `X-01 negative: two columns at 740 x 360 make the labels or dots too small again, and the look sees it (${await bar('12x12')})`);
  await noCss(); await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  // X-02: half of a split screen (390 x 420): the page scrolls there, and with the coach up the pad is below the fold.
  // A scroll that starts on the coach card (it fills the screen) must move the page on, so the pad can be reached.
  const padSeen = () => b.js('return [...document.querySelectorAll(".pad .key")].filter((k) => __m.inView(k) && __m.hit(k)).length;');
  const wheelOnCard = async (n) => { const [x, y] = await b.js('const r = document.querySelector(".coach-card").getBoundingClientRect(); return [r.left + r.width / 2, Math.max(r.top, 0) + 80];'); for (let i = 0; i < n; i++) { await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 160 }); await b.wait(220); } };
  for (const [w, h] of [[390, 420], [320, 256]]) {
    await b.viewport(w, h, true); await play('derby', '12x12'); await missTo(1); await b.wait(150);
    eq([(await whole()).hidden, (await whole()).covered], [0, 0], `X-02 ${w}x${h}: the picture is whole at first view (as before)`);
    await wheelOnCard(4);
    eq([await padSeen(), await b.js('return scrollY > 0;')], [12, true], `X-02 ${w}x${h}: scrolling on the coach card moves the page on until all 12 keys are on screen and can be pressed`);
    if (w === 390) {
      await b.js('scrollTo(0, 0); document.querySelector(".coach-card").scrollTop = 0;'); await withCss('.coach-card { overscroll-behavior: contain !important; }');
      await wheelOnCard(4);
      expect((await padSeen()) < 12 && (await b.js('return scrollY;')) === 0, 'X-02 negative: when the card keeps the scroll to itself the page does not move and the pad stays below the fold, and the look sees it');
      await noCss(); await wheelOnCard(4);
      eq(await padSeen(), 12, 'X-02: and with the rule back the pad is reached again');
    }
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    expect(await b.js('return !!window.__arcadePlay;'), `X-02 ${w}x${h}: the answer typed on the pad is taken`);
  }
  // (back to where the checks below start: 568 x 320 with the coach up for 12 x 12)
  await b.viewport(568, 320, true); await play('derby', '12x12'); await missTo(1); await b.wait(100);
  // W2-03: "More below" does not depend on a scroll-driven animation: a class set by the game carries it.
  const cueNow = () => b.js('const card = document.querySelector(".coach-card"), foot = card.querySelector(".coach-foot"), c = getComputedStyle(foot, "::before"); return { more: card.classList.contains("has-more"), opacity: c.opacity, animation: c.animationName, timeline: c.animationTimeline || "auto", left: card.scrollHeight - card.clientHeight - card.scrollTop };');
  let cue = await cueNow();
  expect(cue.left > 4 && cue.more && cue.opacity === '1', `568x320: steps are below the fold and "More" shows (${JSON.stringify(cue)})`);
  eq([cue.animation, cue.timeline], ['none', 'auto'], 'the cue uses no animation and no scroll timeline: it shows in a browser without scroll-driven animations');
  eq(await b.js('let n = 0; const walk = (rules) => { for (const r of rules) { if (r.cssRules) walk(r.cssRules); if (r.style && !["", "auto"].includes(r.style.animationTimeline || "")) n++; if (r instanceof CSSSupportsRule && /animation-timeline/.test(r.conditionText)) n++; } }; for (const sh of document.styleSheets) walk(sh.cssRules); return n;'), 0, 'no rule of the arcade needs animation-timeline');
  await b.js('const card = document.querySelector(".coach-card"); card.scrollTop = card.scrollHeight; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
  cue = await cueNow();
  eq([cue.more, cue.opacity], [false, '0'], 'scrolled to the end of the card: "More" goes');
  await b.js('const card = document.querySelector(".coach-card"); card.scrollTop = 0; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
  expect((await cueNow()).more, 'scrolled back up: "More" is back');
  await b.viewport(1024, 768); await b.wait(250);
  cue = await cueNow();
  eq([cue.left <= 4, cue.more, cue.opacity], [true, false, '0'], 'on a screen where the whole card fits there is no "More" (the class follows the size)');
  await b.viewport(568, 320, true); await b.wait(250);
  await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);

  // V3-04 + V3-06: 1 x n and n x 1. Singular words ("1 group", "1 row") and a turnaround label that is never cut off.
  for (const [w, h] of [[320, 568], [390, 844], [844, 390]]) {
    await b.viewport(w, h, true);
    for (const fact of ['1x7', '7x1', '1x12']) {
      await play('derby', fact);
      for (const miss of [1, 2, 3]) {
        await missTo(miss); await b.wait(100);
        const v = await picture(), name = `${w}x${h} ${fact} miss ${miss} (${v.kind})`;
        eq(v.cut, [], `${name}: every label is whole inside the picture (the revealed "7 × 1 = 7" was cut off)`);
        expect(!/\b1 (equal )?(groups|rows|hops)\b/.test(v.label + ' ' + v.words.join(' ')), `${name}: singular words (${v.label})`);
        if (v.kind === 'commutative' && miss >= 2) expect(v.words.some((t) => t.endsWith(`= ${product(fact)}`)), `${name}: the revealed turnaround shows the answer in full (${v.words.join(' | ')})`);
      }
      await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
    }
  }

  // ---- R-14 + R-72: short viewports (small phones on their side, heavy zoom) ---------------------------------------
  for (const [w, h] of [[568, 320], [480, 320], [512, 384], [455, 256], [320, 256], [400, 480], [320, 480], [360, 480], [439, 300]]) {
    await b.viewport(w, h, true);
    await play('derby', '12x12');
    const name = `${w}x${h}`;
    const m = await b.js(`const q = (s) => document.querySelector(s), box = (s) => __m.box(q(s)); const doc = document.documentElement;
      const keys = [...document.querySelectorAll('.pad .key')];
      const pageScrolls = doc.scrollHeight > innerHeight + 1 && /auto|scroll|visible/.test(getComputedStyle(document.body).overflowY);
      const reach = []; for (const k of keys) { if (!__m.inView(k)) { if (!pageScrolls) { reach.push(k.dataset.k); continue; } k.scrollIntoView({ block: 'nearest' }); if (!__m.inView(k)) reach.push(k.dataset.k); } }
      const small = keys.filter((k) => k.getBoundingClientRect().width < 43.5 || k.getBoundingClientRect().height < 43.5).map((k) => k.dataset.k);
      q('.q-line').scrollIntoView({ block: 'nearest' }); const eqSeen = __m.inView(q('.q-line'));
      scrollTo(0, 0);
      return { stage: box('.stage'), dock: box('.dock'), hud: box('.hud'), pageScrolls, reach, small, eqSeen, sideways: doc.scrollWidth > innerWidth + 1, canvas: __arcadePlay.state().canvas };`);
    expect(m.stage.h >= 150 && m.stage.w >= 200, `${name}: the scene keeps a useful size (${Math.round(m.stage.w)} x ${Math.round(m.stage.h)}; it was 0 to 25 px tall)`);
    expect(m.dock.h <= h, `${name}: the dock (${Math.round(m.dock.h)} px) is never taller than the screen`);
    eq(m.reach, [], `${name}: every key is on screen or reachable by scrolling the page`);
    eq(m.small, [], `${name}: every key is at least 44 px`);
    expect(m.eqSeen, `${name}: the equation can be seen`);
    eq(m.sideways, false, `${name}: no sideways scrolling`);
    if (!m.pageScrolls) expect(m.stage.b <= h + 0.5 && m.dock.b <= h + 0.5 && m.hud.t >= 0, `${name}: everything fits on the screen`);
    await shot(`short-${name}-ask`);
    await missTo(1); await b.wait(150);
    const c = await coachReport();
    const cardH = await b.js('return document.querySelector(".coach-card").getBoundingClientRect().height;');
    expect(cardH >= 150, `${name}: the coach card is ${Math.round(cardH)} px tall (it was 16 to 24 px)`);
    if (m.pageScrolls) {
      // the page itself scrolls here: bring the foot of the card onto the screen, then everything must hold as elsewhere
      await b.js('document.querySelector(".coach-foot").scrollIntoView({ block: "end" }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));');
      const low = await coachReport();
      eq(low.problems.filter((p) => !/outside the viewport/.test(p)), [], `${name}: with the page scrolled to the card's foot, the try line and Hear are pinned in view and every step is reachable`);
      eq(low.pinned, true, `${name}: the foot is pinned (V4-01)`);
      if (low.hiddenNow > 0) eq(Number(low.cue), 1, `${name}: steps are hidden, so the "More" cue shows`);
      await b.js('scrollTo(0, 0);');
    } else if (h <= 300) {
      // 455 x 256: the card is under 200 px high, so the foot scrolls with the steps; the cue (stuck to the card's
      // bottom edge) must show, and Hear and the try line must come into view by scrolling the card
      expect(c.problems.every((p) => /not visible/.test(p)) && c.scroll[0] > c.scroll[1], `${name}: coach parts are reachable by scrolling the card (${c.problems.join('; ') || 'all visible'})`);
      eq(Number(c.cue), 1, `${name}: with the foot scrolled away, the "More" cue shows (V4-01: there was none)`);
      const low = await b.js('const card = document.querySelector(".coach-card"), hear = card.querySelector(".coach-foot .btn"), line = card.querySelector(".coach-try"); for (let i = 0; i < 40; i++) { card.scrollTop = card.scrollHeight; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (getComputedStyle(card, "::after").opacity === "0") break; } const out = { hear: __m.inView(hear) && __m.hit(hear), line: __m.inView(line), cue: getComputedStyle(card, "::after").opacity }; card.scrollTop = 0; return out;');
      eq(low, { hear: true, line: true, cue: '0' }, `${name}: at the end of the card Hear and the try line are in view and the cue is gone`);
    } else {
      eq(c.problems, [], `${name}: coach usable, the try line and Hear pinned in view`);
      eq(c.pinned, true, `${name}: the foot is pinned`);
      if (c.hiddenNow > 0) eq(Number(c.cue), 1, `${name}: steps are hidden, so the "More" cue shows`);
    }
    await shot(`short-${name}-coach`);
    // answering with the keyboard works at every size (a zoomed laptop has one)
    for (const d of '144') for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: d, code: `Digit${d}`, windowsVirtualKeyCode: 48 + Number(d), text: type === 'keyDown' ? d : undefined });
    for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000); checks++;
  }

  // ---- R-54: score chips never wrap or shift; labels at least 14 px -------------------------------------------------
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [844, 390], [768, 1024], [1366, 768]]) {
    await b.viewport(w, h, w < 1000);
    const sizes = [];
    for (const stars of [0, 9999]) {
      await seed(`(db) => { db.profile.stars = ${stars}; db.freeRun = null; }`);
      await play('galaxy', '2x2');
      sizes.push(await b.js(`const hud = __m.box(document.querySelector('.hud')), chips = [...document.querySelectorAll('.chip')], wrap = __m.box(document.querySelector('.chips'));
        const rows = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top))).size;
        return { hud: Math.round(hud.h), stageTop: Math.round(document.querySelector('.stage').getBoundingClientRect().top), rows,
          clipped: chips.filter((c) => c.getBoundingClientRect().right > wrap.r + 0.5 || c.getBoundingClientRect().left < wrap.l - 0.5 || c.scrollWidth > c.clientWidth + 1).length,
          label: Math.min(...[...document.querySelectorAll('.chip small:not(.sr-only)')].map((s) => parseFloat(getComputedStyle(s).fontSize))) };`));
    }
    const [zero, many] = sizes;
    eq([many.hud, many.stageTop, many.rows], [zero.hud, zero.stageTop, zero.rows], `${w}x${h}: the score bar is the same height with 0 and with 9999 stars (${zero.hud} px, ${zero.rows} row(s))`);
    expect(zero.rows <= 2, `${w}x${h}: at most two rows of chips (were three at 320 px)`);
    eq([zero.clipped, many.clipped], [0, 0], `${w}x${h}: no chip is cut off, even with 9999 stars`);
    expect(zero.label >= 14, `${w}x${h}: chip labels are ${zero.label} px (were 12 to 13)`);
    // the bar also keeps its height when a streak and the score grow during play
    await answer(); await b.waitFor('__arcadePlay.state().count >= 2 && __arcadePlay.state().phase === "asking"', 9000);
    eq(await b.js('return Math.round(document.querySelector(".hud").getBoundingClientRect().height);'), many.hud, `${w}x${h}: and after a correct answer`);
  }
  await seed('(db) => { db.profile.stars = 40; db.freeRun = null; }');

  // ---- R-55: targets at least 44 px on the play screen --------------------------------------------------------------
  for (const [w, h] of [[844, 390], [667, 375], [568, 320], [390, 844], [320, 568]]) {
    await b.viewport(w, h, true);
    await play('derby', '7x8');
    const small = await b.js('return [...document.querySelectorAll(".hud .icon-btn, .hear, .pad .key")].filter((el) => getComputedStyle(el).display !== "none").map((el) => [el.getAttribute("aria-label"), Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)]).filter((x) => x[1] < 44 || x[2] < 44);');
    eq(small, [], `${w}x${h}: Pause, Sound, Hear and every key are at least 44 px`);
    await missTo(1);
    const hear = await b.js('const r = document.querySelector(".coach-foot .btn").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)];');
    expect(hear[0] >= 44 && hear[1] >= 44, `${w}x${h}: the coach's Hear button is ${hear}`);
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }

  // ---- R-62: the pause card fits a phone on its side without scrolling ----------------------------------------------
  for (const [w, h] of [[844, 390], [667, 375], [568, 320]]) {
    await b.viewport(w, h, true);
    await play('derby', '7x8');
    await click('.hud .icon-btn[aria-label="Pause"]');
    await b.waitFor('document.querySelector(".pause-card")');
    const p = await b.js('const o = document.querySelector(".overlay"); return { fits: o.scrollHeight <= o.clientHeight + 1, all: [...document.querySelectorAll(".pause-card button, .pause-card input")].every((el) => __m.inView(el) && __m.hit(el)), card: __m.inView(document.querySelector(".pause-card")) };');
    eq(p, { fits: true, all: true, card: true }, `${w}x${h}: the pause card and all its controls are on screen with nothing to scroll`);
    await shot(`pause-${w}x${h}`);
    await click('.pause-card .btn-go');
  }

  // ---- R-23: notched phones ------------------------------------------------------------------------------------------
  await b.viewport(844, 390, true);
  await insets({ top: 0, left: 47, right: 47, bottom: 21 });
  await play('derby', '7x8');
  let s = await b.js('const r = (q) => document.querySelector(q).getBoundingClientRect(); return { pause: r(".hud .icon-btn").left, go: r(".key-go").right, goBottom: r(".key-go").bottom, part: r(".part-label").left };');
  expect(s.pause >= 47, `landscape, 47 px side insets: Pause starts at ${s.pause} (was 8, under the notch)`);
  expect(s.go <= 844 - 47, `the GO key ends at ${s.go} (inside the right inset)`);
  expect(s.goBottom <= 390 - 21, `and above the home bar (${s.goBottom})`);
  expect(s.part >= 47, 'the part label clears the notch');
  await missTo(1);
  expect(await b.js('return document.querySelector(".coach-card").getBoundingClientRect().left >= 47;'), 'the coach card clears the notch');
  await click('.hud .icon-btn[aria-label="Pause"]'); await b.waitFor('document.querySelector(".pause-card")');
  expect(await b.js('const r = document.querySelector(".pause-card").getBoundingClientRect(); return r.left >= 47 && r.right <= 844 - 47 && r.bottom <= 390 - 21;'), 'the pause card stays inside the safe area');
  await click('.pause-card .btn-go'); await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  await open('#/');
  expect(await b.js('const r = document.querySelector(".hero").getBoundingClientRect(); return r.left >= 47 && r.right <= 844 - 47;'), 'home on its side: the hero is inside the side insets');
  expect(await b.js('return [...document.querySelectorAll(".ss-bar a")].every((a) => a.getBoundingClientRect().left >= 47 && a.getBoundingClientRect().right <= 844 - 47);'), 'and so are the top bar links');
  await b.viewport(390, 844, true);
  await insets({ top: 47, left: 0, right: 0, bottom: 34 });
  await open('#/');
  expect(await b.js('return document.querySelector(".ss-bar a").getBoundingClientRect().top >= 47;'), 'upright with a 47 px top inset: the top bar starts below it');
  await open('#/assess');
  await click('[data-act="part-0"]'); await b.waitFor('document.querySelector(".quiz")');
  expect(await b.js('return document.querySelector(".quiz-head .btn").getBoundingClientRect().top >= 47;'), 'the quiz bar starts below the top inset (was 12)');
  await b.viewport(844, 390, true); await insets({ top: 0, left: 47, right: 47, bottom: 21 }); await b.wait(200);
  expect(await b.js('return [...document.querySelectorAll(".quiz-head .btn, .quiz .pad .key")].every((el) => el.getBoundingClientRect().left >= 47 && el.getBoundingClientRect().right <= 844 - 47);'), 'quiz on its side: the bar and the keys are inside the side insets');
  await click('.quiz-head .btn');
  await insets({});

  // ---- R-19: contrast at least 4.5:1 --------------------------------------------------------------------------------
  await b.viewport(390, 844, true);
  for (const size of [[390, 844], [1366, 768]]) {
    await b.viewport(size[0], size[1], size[0] < 1000);
    await open('#/');
    const hero = await b.js(`const out = {};
      for (const [name, sel, plate] of [['kicker', '.hero-kicker', '.hero-kicker'], ['note', '.hero-note', '.hero-note'], ['plan', '.hero-plan', '.hero-plan'], ['meter', '.meter span', '.meter span']]) {
        const el = document.querySelector(sel); if (!el) { out[name] = null; continue; }
        const fg = __m.rgba(getComputedStyle(el).color), bg = __m.rgba(getComputedStyle(document.querySelector(plate)).backgroundColor);
        // the plate is see-through: take the worst picture behind it (pure white and pure black)
        out[name] = Math.min(__m.ratio(fg, __m.over(bg, [255, 255, 255])), __m.ratio(fg, __m.over(bg, [0, 0, 0])));
      } return out;`);
    for (const [name, r] of Object.entries(hero)) if (r !== null) expect(r >= 4.5, `${size[0]} px home: hero ${name} is at least ${r.toFixed(2)}:1 over any picture (was about 3:1)`);
    expect(hero.kicker !== null && hero.note !== null && hero.meter !== null, 'the hero kicker, note and meter label were measured');
  }
  await open('#/rewards');
  const rew = await b.js(`const small = document.querySelector('.btn-small.btn-go'), locked = document.querySelector('.trophies li:not(.got)'), desc = locked.querySelector('span:last-child');
    let opacity = 1; for (let el = desc; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
    const fg = __m.rgba(getComputedStyle(desc).color), bgEl = __m.rgba(getComputedStyle(locked).backgroundColor), bg = bgEl[3] ? bgEl : [255, 255, 255, 1];
    return { small: small ? __m.ratio(__m.rgba(getComputedStyle(small).color), __m.rgba(getComputedStyle(small).backgroundColor)) : null, trophy: __m.ratio(__m.over([fg[0], fg[1], fg[2], opacity], bg), bg), opacity };`);
  if (rew.small !== null) expect(rew.small >= 4.5, `small green button text ${rew.small.toFixed(2)}:1 (was 3.30)`);
  expect(rew.trophy >= 4.5, `locked trophy text ${rew.trophy.toFixed(2)}:1 at opacity ${rew.opacity} (was 4.03)`);
  // the rule itself, wherever a small green button appears (shop prices, assessment Start, Keep going)
  const green = await b.js('const el = document.createElement("button"); el.className = "btn btn-small btn-go"; el.textContent = "150"; document.body.append(el); const c = getComputedStyle(el), r = __m.ratio(__m.rgba(c.color), __m.rgba(c.backgroundColor)); el.remove(); return r;');
  expect(green >= 4.5, `small green button rule: ${green.toFixed(2)}:1`);

  // ---- R-20 + V4-02: the focus ring, measured from rendered pixels on every kind of control of every screen -------
  // Two screenshots per control (without and with keyboard focus). On every side, focus must change at least 2 px by
  // 3:1 or more. The button's own drop edge is in both screenshots, so it can no longer be mistaken for the ring.
  const ringScreens = [];
  const rings = async (screen) => { const r = await ringsOnScreen(screen); ringScreens.push(r); eq(r.bad, [], `${screen}: the focus ring is visible on all four sides of each of its ${r.count} kinds of control`); expect(r.count > 0 && r.sidesMeasured >= r.count * 2, `${screen}: controls were measured (${r.count})`); return r; };
  await seed('(db) => { db.current = null; db.freeRun = null; db.profile.stars = 400; }');
  // two facts answered quickly and alone four times each (real play): the dashboard marks them "automatic"
  await b.viewport(1024, 768, false); await play('derby', '2x2,2x3,2x2,2x3,2x2,2x3,2x2,2x3');
  for (let i = 0; i < 8; i++) { const c0 = (await st()).count; await answer(); if (i < 7) await b.waitFor(`__arcadePlay.state().count > ${c0} && __arcadePlay.state().phase === 'asking'`, 15000); else await b.wait(600); }
  for (const [w, h] of [[1024, 768], [390, 844]]) {
    await b.viewport(w, h, w < 1000);
    await open('#/');
    expect(await b.js('const d = document.querySelector(".exact-practice"), select = d.querySelector("select"); select.focus(); return !d.open && document.activeElement !== select;'), `home ${w}: a collapsed individual-fact selector cannot receive focus`);
    await rings(`home ${w}`);
    await open('#/facts');
    await rings(`fact picker ${w}`);
    // Open the new disclosure and explicitly measure its native select, fact buttons and clear button.
    await click('.exact-practice summary'); await b.waitFor('document.querySelector(".exact-practice").open');
    await click('.exact-grid .practice-chip'); await b.waitFor('document.querySelector(".chosen-facts button")');
    const exact = await ringsOnScreen(`individual facts ${w}`, '.exact-practice select, .exact-grid button, .chosen-facts button');
    eq(exact.bad, [], `individual facts ${w}: the expanded controls have visible keyboard focus rings`);
    expect(exact.names.some(n => n.startsWith('select.')) && exact.names.some(n => n.includes('practice-chip')) && exact.names.some(n => n.includes('Clear individual')), `individual facts ${w}: select, chips and clear were measured`);
    await click('.chosen-facts button'); await click('.exact-practice summary');
    await click('[data-act="settings"]'); await b.waitFor('document.querySelector(".overlay:not([hidden]) input")'); await rings(`settings ${w}`);
    await open('#/rewards'); const shop = await rings(`rewards ${w}`);
    expect(shop.names.some((n) => /btn-small/.test(n)), 'the shop price buttons (white card) were among the controls measured');
    await open('#/assess'); await rings(`assessment ${w}`);
    await startQuiz(); await rings(`quiz ${w}`);
    await click('.quiz-head .btn');
    await open('#/grownups?tools');
    // W2-01: grid cells in each of their states: plain, automatic (dashed mark), selected, and automatic + selected
    await click('.grid td .cell.is-fluent'); await b.waitFor('document.querySelector(".grid td .cell.is-fluent[aria-pressed=\\"true\\"]")');
    const dashRings = await rings(`dashboard ${w}`);
    expect(['+automatic@', '+automatic+selected@'].every((k) => dashRings.kinds.some((n) => n.includes(k))) && dashRings.kinds.some((n) => /\.cell@/.test(n)), `dashboard ${w}: plain, automatic and automatic + selected cells were measured (${dashRings.kinds.filter((n) => /cell/.test(n))})`);
    await click('.grid td .cell:not(.is-fluent)'); await b.waitFor('document.querySelector(".grid td .cell:not(.is-fluent)[aria-pressed=\\"true\\"]")');
    const cellRings = await rings(`dashboard ${w}, another cell selected`, '.grid td .cell');
    expect(cellRings.kinds.some((n) => /\.cell\+selected@/.test(n)), `dashboard ${w}: a selected cell that is not automatic was measured (${cellRings.kinds})`);
    await open('#/daily'); await b.waitFor('document.querySelector(".choose .game-card")', 5000); await rings(`daily game chooser ${w}`);
    await click('.choose .game-card[data-game="derby"]'); await b.waitFor('document.querySelector(".intro-card .btn-go")', 8000); await rings(`daily intro ${w}`);
    await seed('(db) => { db.current = null; db.freeRun = null; }');
    await play('derby', '7x8'); await rings(`play ${w}`);
    await missTo(1); const coachRings = await rings(`coach ${w}`);
    expect(coachRings.names.some((n) => /coach-card/.test(n)) && coachRings.names.some((n) => /Hear/.test(n)), 'the coach card and its Hear button were measured');
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000); await asking();
    await click('.hud .icon-btn[aria-label="Pause"]'); await b.waitFor('document.querySelector(".pause-card")'); await rings(`pause ${w}`);
    await click('.pause-card .btn-go');
  }
  expect(ringScreens.reduce((n, r) => n + r.count, 0) >= 60, `kinds of control measured in all: ${ringScreens.reduce((n, r) => n + r.count, 0)}`);
  // Negative: the round-1 state (a button's own shadow replaces the ring's dark bands) is caught on a white screen...
  await b.viewport(1024, 768, false); await open('#/rewards');
  await withCss('.btn:focus-visible { box-shadow: 0 5px 0 #0f172a !important; } .btn-small:focus-visible { box-shadow: 0 3px 0 #166534 !important; }');
  const yellowOnly = await ringsOnScreen('rewards, old rule');
  expect(yellowOnly.bad.some((n) => /btn/.test(n)), `negative: a yellow-only ring on a white card fails the measurement (${yellowOnly.bad.slice(0, 2).join('; ')})`);
  // ...and a ring of dark only (W2-01: what automatic and selected grid cells had) fails as well...
  await withCss(':focus-visible { outline: 4px solid #0f172a !important; outline-offset: 1px !important; }');
  const darkOnly = await ringsOnScreen('rewards, dark-only ring');
  expect(darkOnly.bad.length >= darkOnly.count - 1 && darkOnly.bad.some((n) => /not two bands/.test(n)), `negative: a dark-only ring fails: both bands are required (${darkOnly.bad.slice(0, 1)})`);
  // ...and so is no ring at all; with the rules gone the same screen passes again.
  await withCss(':focus-visible { outline: none !important; box-shadow: none !important; }');
  const none = await ringsOnScreen('rewards, no ring');
  eq(none.bad.length, none.count, 'negative: with no ring every control fails');
  await noCss();
  eq((await ringsOnScreen('rewards')).bad, [], 'negative: without the injected rules the same screen passes');
  // Edge: on a dark screen the yellow band alone carries the ring; it is still there with forced dark surroundings.
  await open('#/'); await b.key('Tab');
  const dark = await b.js('const el = document.querySelector(".ss-bar a"); el.focus({ focusVisible: true }); const c = getComputedStyle(el); return { w: parseFloat(c.outlineWidth), style: c.outlineStyle, yellow: __m.ratio(__m.rgba(c.outlineColor), [30, 27, 75]) };');
  expect(dark.style === 'solid' && dark.w >= 3 && dark.yellow >= 3, `dark top bar: a ${dark.w} px yellow ring at ${dark.yellow.toFixed(1)}:1`);

  // ---- R-22: less motion is complete ---------------------------------------------------------------------------------
  // (a) the device setting: a toast leaves on time and nothing moves
  await b.media('', [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await play('derby', '7x8');
  eq((await st()).reduced, true, 'the device asks for less motion');
  // a real trophy, earned by a brand-new learner's first right answer (nothing is put into the page by the test)
  await fresh(); await play('derby', '3x4,7x8');
  eq((await st()).reduced, true, 'still less motion for the new learner');
  await answer();
  await b.waitFor('document.querySelector(".toast.pop span") && getComputedStyle(document.querySelector(".toast")).opacity === "1"', 6000);
  const t0 = Date.now();
  expect(/Trophy/.test(await text('.toast span')), `a real trophy toast is showing (${await text('.toast span')})`);
  let anim = await b.js('const t = document.querySelector(".toast"), bn = document.querySelector(".banner"); const moves = []; for (let i = 0; i < 6; i++) { moves.push(getComputedStyle(t).transform + "/" + getComputedStyle(t).opacity); await new Promise((r) => setTimeout(r, 90)); } return { toast: getComputedStyle(t).animationName, banner: getComputedStyle(bn).animationName, moves: [...new Set(moves)] };');
  eq([anim.toast, anim.banner, anim.moves], ['show-still', 'show-still', ['none/1']], 'the earned toast and the banner appear without moving');
  await b.waitFor('getComputedStyle(document.querySelector(".toast")).opacity === "0"', 4000);
  expect(Date.now() - t0 < 3300, `the toast is gone after its 2.6 seconds (${Date.now() - t0} ms after it was first seen; it used to stay for the rest of the round)`);
  await b.waitFor('getComputedStyle(document.querySelector(".banner")).opacity === "0"', 3000); checks++;
  // (b) the arcade's own "Less motion" setting on a device that asks for nothing
  await b.media('', [{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await seed('(db) => { db.settings.motion = "on"; db.freeRun = null; }');
  await play('derby', '7x8');
  eq([(await st()).reduced, await b.js('return document.querySelector(".play").dataset.reduced;')], [true, 'true'], 'the in-app setting marks the play screen');
  await answer();
  await b.waitFor('document.querySelector(".banner").classList.contains("pop")', 3000);
  anim = await b.js('const bn = document.querySelector(".banner"), c = getComputedStyle(bn); return [c.animationName, c.transform];');
  eq(anim, ['show-still', 'none'], 'in-app less motion: the banner no longer scales or slides (it ran the pop animation before)');
  // (c) full motion chosen in the arcade wins over the device setting, as before
  await b.media('', [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await seed('(db) => { db.settings.motion = "off"; db.freeRun = null; }');
  await play('derby', '7x8');
  await answer();
  await b.waitFor('document.querySelector(".banner").classList.contains("pop")', 3000);
  eq(await b.js('return getComputedStyle(document.querySelector(".banner")).animationName;'), 'pop', 'full motion chosen in the arcade keeps the lively banner');
  await b.media('', []);
  await seed('(db) => { db.settings.motion = "auto"; db.freeRun = null; }');

  // ---- R-53 + V4-03: an earned toast while the coach is up: on top, and not on the coach's words -------------------
  // A new learner's first right answer earns "First Hit"; the next question is missed at once, so the trophy toast and
  // the coach are on screen together. Nothing is injected.
  for (const [w, h] of [[390, 844], [320, 568], [844, 390], [568, 320], [1366, 768]]) {
    await b.viewport(w, h, w < 1000);
    await fresh(); await play('galaxy', '3x4,7x8,6x7');
    await answer();
    await b.waitFor('__arcadePlay.state().count >= 2 && __arcadePlay.state().phase === "asking"', 9000);
    await tap(1); await go();
    let t = null;
    for (let i = 0; i < 50 && !t; i++) {
      const r = await b.js(`const t = document.querySelector('.toast'), sp = t.querySelector('span'); if (!sp || __arcadePlay.state().phase !== 'retry' || Number(getComputedStyle(t).opacity) < 0.9) return null;
        const over = (sel) => [...document.querySelectorAll(sel)].filter((el) => el.getBoundingClientRect().width && __m.overlap(sp, el)).map((el) => el.className.baseVal || el.className || el.tagName);
        const r = sp.getBoundingClientRect(), stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { text: sp.textContent, inView: __m.inView(sp), words: over('.coach-kind, .coach-head h2, .coach-face, .viz, .coach-steps li, .coach-foot'), card: over('.coach-card'), controls: over('.hud .icon-btn, .pad .key, .hear, .q-line'),
          onTop: !stack.some((el) => el.closest && el.closest('.coach')) || stack.indexOf(sp) < stack.findIndex((el) => el.closest && el.closest('.coach')), z: [Number(getComputedStyle(t).zIndex), Number(getComputedStyle(document.querySelector('.coach')).zIndex)] };`);
      if (r) t = r; else await b.wait(60);
    }
    expect(t, `${w}x${h}: the earned trophy toast and the coach were on screen together`);
    expect(/Trophy/.test(t.text) && t.inView && t.onTop && t.z[0] > t.z[1], `${w}x${h}: the toast "${t.text}" is on screen and on top (it was behind the coach)`);
    eq(t.words, [], `${w}x${h}: it covers none of the coach's words, picture, steps or foot (V4-03: it lay over the first line)`);
    eq(t.card, [], `${w}x${h}: it does not touch the coach card at all`);
    eq(t.controls, [], `${w}x${h}: nor Pause, Sound, the question or a key`);
    await shot(`toast-coach-${w}x${h}`, 0);
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }
  // Negative: with the round-1 rule back (the toast at the top of the stage), the same look reports the covered line.
  await b.viewport(320, 568, true); await play('galaxy', '7x8'); await missTo(1);
  await withCss('.play[data-phase="retry"] .toast { position: absolute !important; top: 6px !important; left: 0 !important; right: 0 !important; opacity: 1 !important; }');
  expect(await b.js('const t = document.querySelector(".toast"); if (!t.querySelector("span")) t.append(Object.assign(document.createElement("span"), { textContent: "Trophy: First Hit" })); return __m.overlap(t.querySelector("span"), document.querySelector(".coach-card"));'), 'negative: the old place for the toast is on the coach card at 320 x 568');
  await noCss(); await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);

  // ---- R-51: each game uses its own words ----------------------------------------------------------------------------
  await b.viewport(390, 844, true);
  for (const [game, nice] of [['derby', 'Nice swing at it.'], ['galaxy', 'Nice shot.'], ['racers', 'Nice try.']]) {
    await play(game, '7x8'); await missTo(1);
    const kind = await text('.coach-kind');
    expect(kind.startsWith(nice), `${game}: the coach says "${nice}" (said: ${kind})`);
    if (game !== 'derby') expect(!/swing|ball|bat\b|home run/i.test(await text('.coach-card')), `${game}: no baseball words in the coach`);
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }
  for (const [game, start] of [['galaxy', 'Blast off!'], ['racers', 'Start your engine!'], ['derby', 'Play ball!']]) {
    await seed('(db) => { db.current = null; db.freeRun = null; }');
    await open('#/daily');
    await b.waitFor(`document.querySelector('.choose .game-card[data-game="${game}"]')`, 5000);
    await click(`.choose .game-card[data-game="${game}"]`);
    await b.waitFor('document.querySelector(".intro-card .btn-go")', 8000);
    eq(await text('.intro-card .btn-go'), start, `${game}: the first button of the daily challenge`);
  }
  await seed('(db) => { db.current = null; db.freeRun = null; }');

  // ---- R-52: a plain zero in the reading font ------------------------------------------------------------------------
  await open('#/');
  const zero = await b.js(`await document.fonts.load('700 80px "Arcade Digits"', '0'); await document.fonts.load('400 80px "Arcade Digits"', '0'); await document.fonts.load('80px "Atkinson Hyperlegible"', '0');
    const ink = (font) => { const c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d'); g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('0', 60, 95);
      const m = g.measureText('0'), cy = Math.round(95 - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); let n = 0; const d = g.getImageData(54, cy - 6, 12, 12).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; };
    const body = getComputedStyle(document.body).fontFamily;
    return { body, own: ink('700 80px ' + body), light: ink('400 80px ' + body), slashed: ink('700 80px "Atkinson Hyperlegible"'), loaded: document.fonts.check('700 80px "Arcade Digits"', '0') };`);
  expect(zero.loaded && /^"?Arcade Digits/.test(zero.body), `the reading font takes its digits from the plain-zero face (${zero.body.slice(0, 50)})`);
  expect(zero.slashed > 0, 'control: the reading font alone draws a slash through the middle of 0');
  eq([zero.own, zero.light], [0, 0], 'the 0 a child sees has an empty middle, bold and regular');

  // ---- R-63: visible game chooser cards are never blank white while their picture loads -----------------------------
  await open('#/games');
  const cards = await b.js('return [...document.querySelectorAll(".game-card img.game-pic")].map((img) => { const c = getComputedStyle(img); return c.backgroundImage !== "none" || (c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "rgb(255, 255, 255)"); });');
  expect(cards.length === 4 && cards.every(Boolean), 'each game card picture has a colored placeholder behind it');

  // ---- R-58: a "YOU" tag on the learner's car; R-50: the banner never covers the fact sign ---------------------------
  for (const [w, h] of [[390, 844], [768, 1024], [844, 390], [1366, 768]]) {
    await b.viewport(w, h, w < 1000);
    await play('racers', '2x2,3x3');
    await b.waitFor('__arcadePlay.state().scene.art.car', 10000); await b.wait(1800);
    const px = `const s = __arcadePlay.state(), c = document.querySelector('.stage-canvas'), v = s.view, k = c.width / (v.x1 - v.x0 - 4);
      const at = (x, y) => { const d = c.getContext('2d').getImageData(Math.round((x - v.x0 - 2) * k), Math.round(c.height - (900 - y) * k), 1, 1).data; return [d[0], d[1], d[2]]; };`;
    const you = await b.js(`${px} const [x, y] = s.scene.you; return { left: at(x - 46, y), right: at(x + 46, y), inView: x - 58 > v.x0 && x + 58 < v.x1 };`);
    const yellow = (p) => p[0] > 220 && p[1] > 190 && p[2] < 130;
    expect(you.inView && yellow(you.left) && yellow(you.right), `${w}x${h}: the yellow YOU tag is drawn over the learner's car (${JSON.stringify(you)})`);
    eq(!!(await st()).scene.sign, true, `${w}x${h}: the fact sign is up while the question is asked`);
    await shot(`racers-you-${w}x${h}`, 0);
    await answer();
    await b.waitFor('document.querySelector(".banner").classList.contains("pop") && getComputedStyle(document.querySelector(".banner")).opacity > 0.5', 3000);
    eq((await st()).scene.sign, null, `${w}x${h}: the sign is down while the banner celebrates`);
    // pixels: where the sign was, there is no yellow sign under the banner now
    const sign = await b.js(`${px} const narrow = v.x1 - 2 < 1500, sx = narrow ? v.x1 - 2 - 215 : 1270, sy = narrow ? 300 : 190; return [at(sx - 150, sy - 55), at(sx + 150, sy + 55), at(sx - 150, sy + 55)];`);
    expect(!sign.some(yellow), `${w}x${h}: no sign pixels where the banner is (${JSON.stringify(sign)})`);
    await shot(`racers-banner-${w}x${h}`, 0);
  }

  // ---- R-28: a Racers free-play round ends with a finished race, and the end screen is truthful ---------------------
  await b.viewport(390, 844, true);
  for (const [missEvery, label] of [[3, 'three helped answers'], [1, 'every question missed once']]) {
    await seed('(db) => { db.freeRun = null; }');
    await play('racers');
    let n = 0, lastBanner = '', overAt = [];
    while (await st()) {
      const z = await st(), c = z.count; n++;
      if (missEvery === 1 || n % missEvery === 0) await missTo(1);
      await answer();
      await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().scene.over || __arcadePlay.state().count > ${c}`, 15000);
      const now = await st();
      if (now && now.scene.over) { overAt.push(n); lastBanner = await text('.banner strong'); }
      await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c} && ['asking', 'retry'].includes(__arcadePlay.state().phase)`, 15000);
    }
    eq(n, 10, `${label}: ten questions`);
    eq(overAt, [10], `${label}: the race ends on the last question of the round, not before and not never`);
    const tiles = await b.js('return Object.fromEntries([...document.querySelectorAll(".done .tile")].map((t) => [t.querySelector("small").textContent, t.querySelector("b").textContent]));');
    const won = lastBanner === 'YOU WIN THE RACE!';
    eq(tiles.Wins, won ? '1' : '0', `${label}: Wins on the end screen matches the race (${lastBanner})`);
    if (won) eq(tiles.Place, '1st', `${label}: first place and a win go together`);
    else eq(`${tiles.Place.toUpperCase()} PLACE!`, lastBanner, `${label}: the place on the end screen is the place the banner announced`);
    expect(!(tiles.Place === '1st' && tiles.Wins === '0'), `${label}: never "Place 1st, Wins 0"`);
    if (missEvery === 3) { eq(won, true, 'three helped answers still win the race'); eq((await b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).profile.counters;`)).wins >= 1, true, 'and the win is counted for the trophies'); }
    else eq(won, false, 'missing every question does not win');
    await shot(`racers-end-${missEvery}`);
  }

  // ---- V4-05 + V2-05: the dashboard on phones: tables scroll in their own box, numbers and words are never split ----
  // A history is made first: a few answers (one helped) and a finished assessment part, so every table has rows.
  await b.viewport(390, 844, true);
  await seed('(db) => { db.current = null; db.freeRun = null; }');
  await play('derby', '12x12,9x12,7x8,10x10');
  for (let i = 0; i < 4; i++) { const c = (await st()).count; if (i === 1) await missTo(1); await answer(); await b.waitFor(`!window.__arcadePlay || __arcadePlay.state().count > ${c} && __arcadePlay.state().phase === "asking"`, 15000); }
  /** Words (runs without a space) that the browser broke over two lines, per table; and how each table sits in its box. */
  const TABLES = `(() => { const out = { split: [], tables: [], side: document.documentElement.scrollWidth - innerWidth };
    for (const t of document.querySelectorAll('.dash table')) { const box = t.closest('.table-scroll'), name = t.dataset.table || t.className, w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (n.parentElement.closest('.sr-only')) continue; for (const m of n.nodeValue.matchAll(/\\S+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const tops = new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))); if (tops.size > 1) out.split.push(name + ': ' + m[0]); } }
      const cs = box ? getComputedStyle(box) : null;
      out.tables.push({ name, table: Math.round(t.getBoundingClientRect().width), box: box ? box.clientWidth : null, scrolls: !!box && /auto|scroll/.test(cs.overflowX), over: !!box && box.scrollWidth > box.clientWidth + 1, focus: box ? box.tabIndex : null, role: box ? box.getAttribute('role') : null, label: box ? box.getAttribute('aria-label') : null, inPage: !box || (box.getBoundingClientRect().left >= -0.5 && box.getBoundingClientRect().right <= innerWidth + 0.5) }); }
    return out; })()`;
  let wideTables = 0;
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [414, 896], [768, 1024]]) {
    await b.viewport(w, h, true);
    await open('#/grownups');
    await click('.cell[data-fact="12x12"], .grid td:last-child .cell').catch(() => {});
    const d = await b.js(`return ${TABLES};`);
    eq(d.split, [], `${w} px dashboard: no number or word in a table is split over two lines ("144" read "14 / 4", "Practiced" read "Prac / tice / d")`);
    eq(d.side <= 1, true, `${w} px dashboard: the page itself does not scroll sideways (${d.side})`);
    expect(d.tables.length >= 4 && ['plan', 'days'].every((n) => d.tables.some((t) => t.name === n)), `${w} px dashboard: the plan and day-by-day tables are there (${d.tables.map((t) => t.name)})`);
    for (const t of d.tables.filter((t) => t.box !== null)) {
      expect(t.inPage, `${w} px ${t.name}: the box is inside the page`);
      if (t.over) { wideTables++; expect(t.scrolls && t.focus === 0 && t.role === 'region' && /Scroll sideways/.test(t.label), `${w} px ${t.name}: a table wider than the screen (${t.table} in ${t.box} px) scrolls inside a labelled box that takes keyboard focus`); }
    }
    expect(d.tables.every((t) => t.box !== null || t.table <= w), `${w} px dashboard: every table wider than the page is in a scrolling box`);
    if (w <= 414) {
      // the plan table really scrolls: by script and with the keyboard
      const moved = await b.js('const box = document.querySelector(\'[data-table="plan"]\').closest(".table-scroll"); box.scrollIntoView({ block: "center" }); box.scrollLeft = 9999; const far = box.scrollLeft; box.scrollLeft = 0; box.focus(); return { far, focused: document.activeElement === box, last: (() => { box.scrollLeft = 9999; const c = [...box.querySelectorAll("thead th")].pop().getBoundingClientRect(), q = box.getBoundingClientRect(); box.scrollLeft = 0; return c.right <= q.right + 1; })() };');
      expect(moved.far > 50 && moved.focused && moved.last, `${w} px: the plan table scrolls sideways to its last column (${moved.far} px) and takes focus`);
      for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
      await b.waitFor('document.querySelector(\'[data-table="plan"]\').closest(".table-scroll").scrollLeft > 0', 3000); checks++;
      // V2-05: row labels 10, 11 and 12 of the mastery grid stay on one line, as tall as the others
      const rows = await b.js('return [...document.querySelectorAll(".grid tbody th")].map((th) => { const r = document.createRange(); r.selectNodeContents(th); return [th.textContent.trim(), new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size, Math.round(th.getBoundingClientRect().height)]; });');
      eq(rows.filter((r) => r[1] !== 1).map((r) => r[0]), [], `${w} px: every row label of the mastery grid is on one line (10, 11 and 12 used to wrap)`);
      eq(new Set(rows.map((r) => r[2])).size, 1, `${w} px: all twelve rows are the same height (${[...new Set(rows.map((r) => r[2]))]})`);
      eq(rows.length, 12, 'twelve row labels');
    }
    await shot(`dash-${w}`, 100);
  }
  expect(wideTables >= 8, `tables wider than the phone were met and checked (${wideTables})`);
  // Negative: with the round-1 rule back (break anywhere, inside tables too) the same measurement reports split numbers.
  await b.viewport(320, 568, true); await open('#/grownups');
  await withCss('.dash table { overflow-wrap: anywhere !important; } .table td, .table tbody th, .grid th, .grid td { white-space: normal !important; }');
  const squeezed = await b.js(`return ${TABLES};`);
  expect(squeezed.split.length > 5 && squeezed.split.some((x) => /\d/.test(x)), `negative: the squeezed tables are caught (${squeezed.split.slice(0, 4).join(', ')} ...)`);
  await noCss();
  eq((await b.js(`return ${TABLES};`)).split, [], 'negative: without the old rule nothing is split');

  // ---- R-55 beyond the play screen: touch targets of at least 44 px on every screen ---------------------------------
  // A control's target is its own box, or for a checkbox, radio button or slider the label that holds it (a tap on
  // the label works the control: that is checked with a real tap below).
  const SMALL = `(() => { const vis = (el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; for (let p = el; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; };
    const top = document.querySelector('.overlay:not([hidden])'), out = []; let n = 0;
    for (const el of document.querySelectorAll('a[href], button, input, select, summary')) { if (el.disabled || !vis(el) || el.closest('.sr-only, .skip') || (top && !top.contains(el))) continue; n++;
      const lab = el.tagName === 'INPUT' && el.closest('label'), r = (lab || el).getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) out.push((el.className || el.tagName) + ' "' + (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 16) + '" ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    return { n, small: [...new Set(out)] }; })()`;
  let targets = 0;
  const targetsOk = async (screen) => { const r = await b.js(`return ${SMALL};`); targets += r.n; eq(r.small, [], `${screen}: every control is a target of at least 44 x 44 px (${r.n} controls)`); };
  // (for the result screen, W2-08: one part of the full assessment is finished first, every question "I don't know yet")
  await open('#/assess'); await startQuiz();
  for (let i = 0; i < 200; i++) { if (await b.js('const k = document.querySelector(".quiz [data-act=\\"skip\\"]"); if (!k) return true; k.click(); return false;')) break; await b.wait(230); }
  await b.waitFor('!document.querySelector(".quiz")', 5000);
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [768, 1024]]) {
    await b.viewport(w, h, true);
    for (const [hash, name] of [['#/', 'home'], ['#/rewards', 'rewards'], ['#/assess', 'assessment'], ['#/grownups?tools', 'dashboard'], ['#/daily', 'daily chooser']]) { await open(hash); await b.wait(150); await targetsOk(`${w}x${h} ${name}`); }
    await open('#/grownups'); await click('.grid td .cell'); await b.wait(100); await targetsOk(`${w}x${h} dashboard with a fact open`);
    await open('#/'); await click('[data-act="settings"]'); await b.waitFor('document.querySelector(".overlay:not([hidden]) input")'); await targetsOk(`${w}x${h} settings`);
    await open('#/assess'); await startQuiz(); await targetsOk(`${w}x${h} quiz`); await click('.quiz-head .btn');
    // W2-08: the result screen of a finished part, closed and with "All 24 answers" open (its summary was 26 px high)
    await open('#/assess');
    expect(await b.js('const btn = [...document.querySelectorAll(".assess button")].find((x) => x.textContent.trim() === "See results"); if (btn) btn.click(); return !!btn;'), `${w}x${h}: a finished part offers "See results"`);
    await b.waitFor('document.querySelector(".result details > summary")');
    await targetsOk(`${w}x${h} assessment result`);
    const sum = await b.js('const el = document.querySelector(".result details > summary"), r = el.getBoundingClientRect(); el.click(); return { h: Math.round(r.height), w: Math.round(r.width), text: el.textContent, marker: getComputedStyle(el).display };');
    expect(sum.h >= 44 && /^All \d+ answers$/.test(sum.text) && sum.marker === 'list-item', `${w}x${h}: "${sum.text}" is ${sum.h} px high (was 26) and keeps its open/close arrow`);
    expect(await b.js('return document.querySelector(".result details").open;'), `${w}x${h}: a click on it opens the list`);
    await targetsOk(`${w}x${h} assessment result, all answers open`);
    await seed('(db) => { db.current = null; db.freeRun = null; }');
    await play('derby', '7x8'); await click('.hud .icon-btn[aria-label="Pause"]'); await b.waitFor('document.querySelector(".pause-card")'); await targetsOk(`${w}x${h} pause card`);
    // a real tap at the far end of a checkbox's label (well away from the 26 px box) switches it
    const cb = await b.js('const lab = document.querySelector(".pause-card label.toggle"), r = lab.getBoundingClientRect(), box = lab.querySelector("input"); return { x: Math.min(r.right - 12, box.getBoundingClientRect().right + 90), y: r.top + 4, was: box.checked };');
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cb.x, y: cb.y }] }); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await b.waitFor(`document.querySelector(".pause-card label.toggle input").checked === ${!cb.was}`, 3000); checks++;
    await b.js('document.querySelector(".pause-card label.toggle input").click();');
    await click('.pause-card .btn-go');
  }
  expect(targets > 800, `controls measured for size: ${targets}`);
  // the named leftovers of round 1, each by itself: fact links, the plan select, the volume slider, grid cells on a phone
  await b.viewport(390, 844, true); await open('#/grownups');
  const named = await b.js('const hgt = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : null; }; return { link: hgt(".review-list .linkish"), cell: hgt(".grid td .cell"), cellW: Math.round(document.querySelector(".grid td .cell").getBoundingClientRect().width), select: hgt(".dash select") };');
  expect((named.link === null || named.link >= 44) && named.cell >= 44 && named.cellW >= 44 && named.select >= 44, `dashboard at 390 px: fact links ${named.link} px (were 22), grid cells ${named.cellW} x ${named.cell} (were 40), selects ${named.select}`);
  await open('#/assess');
  const sel = await b.js('const el = document.querySelector(".assess select"); return el ? Math.round(el.getBoundingClientRect().height) : null;');
  expect(sel === null || sel >= 44, `the assessment plan select is ${sel} px high (was 26)`);
  // Negative (W2-08): the result summary at its old size is caught by the same measurement.
  await open('#/assess'); await b.js('[...document.querySelectorAll(".assess button")].find((x) => x.textContent.trim() === "See results").click();'); await b.waitFor('document.querySelector(".result details > summary")');
  await withCss('.result details > summary { min-height: 0 !important; padding: 0 !important; line-height: normal !important; }');
  expect((await b.js(`return ${SMALL};`)).small.some((x) => /All \d+ answers/.test(x)), 'negative: a 26 px "All answers" summary is reported');
  await noCss();
  // Negative: the old sizes are caught by the same measurement.
  await open('#/grownups');
  await withCss('.grid-scroll .cell { width: 40px !important; height: 40px !important; } .linkish { min-height: 0 !important; display: inline !important; } select { min-height: 0 !important; }');
  expect((await b.js(`return ${SMALL};`)).small.some((x) => /cell/.test(x)), 'negative: 40 px grid cells are reported');
  await noCss();

  // ---- V4-07: the "not saving" strip never covers a control ----------------------------------------------------------
  const FULL = `const orig = Storage.prototype.setItem; window.__fill = true; Storage.prototype.setItem = function (k, v) { if (window.__fill && String(k).startsWith(${JSON.stringify(KEY)})) throw new DOMException('full', 'QuotaExceededError'); return orig.call(this, k, v); };`;
  const UNDER = `(() => { const strip = document.querySelector('.save-strip'); if (!strip) return null; const s = strip.getBoundingClientRect(), top = document.querySelector('.overlay:not([hidden])');
    const under = [...document.querySelectorAll('a[href], button, input, select, .chip, .q-line, .card, h1, h2')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height && !el.classList.contains('skip') && r.top < s.bottom - 0.5 && r.bottom > s.top + 0.5; }).map((el) => (el.className || el.tagName) + ' ' + (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 14));
    return { h: Math.round(s.height), top: s.top, whole: strip.scrollHeight <= strip.clientHeight + 1 && strip.scrollWidth <= strip.clientWidth + 1, under, text: strip.textContent, side: document.documentElement.scrollWidth - innerWidth }; })()`;
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [844, 390], [1366, 768], [320, 256]]) {
    await b.viewport(w, h, w < 1000);
    await seed('(db) => { db.current = null; db.freeRun = null; }');
    await play('derby', '7x8,6x7');
    const before = await b.js('return Math.round(document.querySelector(".hud").getBoundingClientRect().top);');
    await b.js(FULL);
    await answer();
    await b.waitFor('document.querySelector(".save-strip")', 9000);
    await b.waitFor('__arcadePlay.state().count >= 2 && __arcadePlay.state().phase === "asking"', 12000);
    let u = await b.js(`return ${UNDER};`);
    eq(u.under, [], `${w}x${h} play: the strip covers no control, chip or question (it covered Pause, Sound and the first row of chips)`);
    expect(u.whole && u.top === 0 && /Not saving/.test(u.text), `${w}x${h} play: the whole message is readable in the strip (${u.h} px)`);
    const lay = await b.js('const q = (s) => document.querySelector(s).getBoundingClientRect(); return { hud: q(".hud").top, dock: q(".dock").bottom, strip: q(".save-strip").bottom, scrolls: document.documentElement.scrollHeight > innerHeight + 1, keys: [...document.querySelectorAll(".pad .key")].every((k) => __m.inView(k) && __m.hit(k)), pause: __m.hit(document.querySelector(".hud .icon-btn")) };');
    expect(lay.hud >= lay.strip - 0.5 && lay.pause, `${w}x${h} play: the score bar starts below the strip (${lay.hud} after ${lay.strip}; before the strip it started at ${before}) and Pause can be pressed`);
    if (!lay.scrolls) expect(lay.dock <= h + 0.5 && lay.keys, `${w}x${h} play: the number pad is still whole and on screen`);
    eq(u.side <= 1, true, `${w}x${h} play: no sideways scrolling`);
    await shot(`strip-play-${w}x${h}`, 0);
    await missTo(1);
    u = await b.js(`return ${UNDER};`);
    eq(u.under, [], `${w}x${h} coach: the strip covers nothing`);
    if (!lay.scrolls) eq((await coachReport()).problems, [], `${w}x${h} coach under the strip: still usable`);
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000); await asking();
    await click('.hud .icon-btn[aria-label="Pause"]'); await b.waitFor('document.querySelector(".pause-card")');
    u = await b.js(`return ${UNDER};`);
    eq(u.under, [], `${w}x${h} pause: the strip does not cover the pause card or its buttons`);
    await click('.pause-card .btn-go');
    await b.js('location.hash = "#/";'); await b.waitFor('document.querySelector(".hero")', 5000); await b.js('scrollTo(0, 0);');
    u = await b.js(`return ${UNDER};`);
    expect(u && u.under.length === 0, `${w}x${h} home: the strip covers no link ("Math" and "Study Scoop Home" were under it): ${u && u.under}`);
    // Edge: when saving works again the strip goes and the screens start at the top again
    await b.js('window.__fill = false;');
    await b.js('location.hash = "#/play/derby?facts=7x8";'); await b.waitFor('window.__arcadePlay && ["asking", "retry"].includes(__arcadePlay.state().phase)', 15000);
    await answer();
    await b.waitFor('!document.querySelector(".save-strip")', 9000);
    eq(await b.js('return Math.round(document.querySelector(".hud").getBoundingClientRect().top);'), before, `${w}x${h}: with room again the strip is gone and the score bar is back at the top`);
  }
  // Negative: the round-1 strip (laid over the screen, pushing nothing) is caught.
  await b.viewport(320, 568, true); await play('derby', '7x8,6x7'); await b.js(FULL); await answer(); await b.waitFor('document.querySelector(".save-strip")', 9000);
  await withCss('body { padding-top: 0 !important; } .play { top: 0 !important; } .save-strip { height: auto !important; display: block !important; }');
  expect((await b.js(`return ${UNDER};`)).under.length > 0, 'negative: a strip laid over the score bar is reported');
  await noCss(); await b.js('window.__fill = false;');
  // W2-04: nothing about the strip depends on `:has()`: a class and a measured height on the body carry it, and the
  // strip is as high as its text (two lines at 320 px are never clipped).
  eq(await b.js('let n = 0; const walk = (rules) => { for (const r of rules) { if (r.cssRules) walk(r.cssRules); if (r.selectorText && /:has\\(/.test(r.selectorText)) n++; } }; for (const sh of document.styleSheets) walk(sh.cssRules); return n;'), 0, 'W2-04: no rule of the arcade uses :has()');
  for (const [w, h] of [[320, 568], [360, 740], [421, 800], [844, 390]]) {
    await b.viewport(w, h, true); await seed('(db) => { db.current = null; db.freeRun = null; }');
    await play('derby', '7x8,6x7'); await b.js(FULL); await answer(); await b.waitFor('document.querySelector(".save-strip")', 9000); await b.wait(150);
    const sp = await b.js('const s = document.querySelector(".save-strip"), r = s.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(s); const tr = range.getBoundingClientRect(); return { cls: document.body.classList.contains("has-strip"), varH: getComputedStyle(document.body).getPropertyValue("--strip-h").trim(), h: r.height, textTop: tr.top, textBottom: tr.bottom, lines: Math.round(tr.height / parseFloat(getComputedStyle(s).lineHeight)), pad: parseFloat(getComputedStyle(document.body).paddingTop), hud: document.querySelector(".hud").getBoundingClientRect().top, clipped: s.scrollHeight > s.clientHeight + 1 || getComputedStyle(s).overflow === "hidden" && tr.bottom > r.bottom };');
    eq([sp.cls, sp.varH, sp.clipped, sp.textTop >= 0 && sp.textBottom <= sp.h + 0.5], [true, `${Math.ceil(sp.h)}px`, false, true], `W2-04 ${w}x${h}: the body carries has-strip and the strip's measured height (${sp.varH}); all ${sp.lines} line(s) of the message are inside the strip`);
    expect(sp.hud >= sp.h - 0.5 && Math.abs(sp.pad - Math.ceil(sp.h)) <= 1, `W2-04 ${w}x${h}: the screen starts under the strip (score bar at ${sp.hud}, strip ${sp.h} px)`);
    if (w === 320) expect(sp.lines >= 2, 'W2-04: at 320 px the message takes two lines (the case that was clipped without :has())');
    await b.waitFor('__arcadePlay.state().count >= 2 && __arcadePlay.state().phase === "asking"', 12000);
    await b.js('window.__fill = false;'); await answer(); await b.waitFor('!document.querySelector(".save-strip")', 9000);
    eq(await b.js('return [document.body.classList.contains("has-strip"), getComputedStyle(document.body).getPropertyValue("--strip-h").trim(), parseFloat(getComputedStyle(document.body).paddingTop)];'), [false, '', 0], `W2-04 ${w}x${h}: with room again the class and the height are taken off`);
  }
  // W2-05: 455 x 256 with the strip: every key is whole (the bottom row was cut by 7 px); 320 x 256: the timed round's
  // "Ready?" card is not under the strip.
  await b.viewport(455, 256, true); await seed('(db) => { db.current = null; db.freeRun = null; }');
  await play('derby', '7x8,6x7');
  eq(await deskReport(), [], '455x256 without the strip: the desk is whole (as before)');
  await b.js(FULL); await answer(); await b.waitFor('document.querySelector(".save-strip")', 9000);
  await b.waitFor('__arcadePlay.state().count >= 2 && __arcadePlay.state().phase === "asking"', 12000);
  eq(await deskReport(), [], 'W2-05 455x256 with the strip: every key is whole, on screen and at least 44 px; the equation is clear');
  eq((await b.js(`return ${UNDER};`)).under, [], 'W2-05 455x256: and the strip covers nothing');
  await shot('strip-455x256', 0);
  // Negative: without the short-screen rules for the strip the bottom row is cut again.
  await withCss('body.has-strip .hud { padding-top: 4px !important; padding-bottom: 4px !important; } body.has-strip .dock { padding-top: 4px !important; padding-bottom: 4px !important; gap: 4px !important; align-content: center !important; } body.has-strip .pad { gap: 6px !important; } body.has-strip .q-line { font-size: 26px !important; }');
  expect((await deskReport()).some((p) => /off screen/.test(p)), 'W2-05 negative: with the ordinary dock under the strip the bottom keys are off screen, and the look sees it');
  await noCss(); await b.js('window.__fill = false;');
  await b.viewport(320, 256, true); await fresh(); await open('#/assess');
  await b.js(FULL); await click('[data-act="fluency"]'); await b.waitFor('document.querySelector(\'[data-act="start-clock"]\')'); await b.waitFor('document.querySelector(".save-strip")', 9000); await b.wait(150);
  const gateLook = () => b.js('const s = document.querySelector(".save-strip").getBoundingClientRect(), ov = document.querySelector(".quiz .overlay"), h2 = ov.querySelector("h2").getBoundingClientRect(), btn = ov.querySelector("button"); ov.scrollTop = 0; const top = ov.querySelector("h2").getBoundingClientRect().top; ov.scrollTop = ov.scrollHeight; const b2 = btn.getBoundingClientRect(); const out = { strip: s.bottom, headTop: top, btnBottom: b2.bottom, vh: innerHeight }; ov.scrollTop = 0; return out;');
  // As the child first sees it (round 3 verification: focus on the button had scrolled the layer by 49 px, so the heading
  // was at 27..58 with the strip at 0..40): nothing is scrolled, and the whole card is between the strip and the bottom.
  const gateSeen = () => b.js('const s = document.querySelector(".save-strip").getBoundingClientRect(), ov = document.querySelector(".quiz .overlay"), btn = ov.querySelector("button"); btn.blur(); btn.focus(); const h2 = ov.querySelector("h2").getBoundingClientRect(), c = ov.querySelector(".card").getBoundingClientRect(), b2 = btn.getBoundingClientRect(); return { scrolled: ov.scrollTop, headBelowStrip: h2.top >= s.bottom - 0.5, cardWhole: c.top >= s.bottom - 0.5 && c.bottom <= innerHeight + 0.5, button: [Math.round(b2.width) >= 44, Math.round(b2.height) >= 44, b2.bottom <= innerHeight + 0.5], focus: document.activeElement === btn };');
  eq(await gateSeen(), { scrolled: 0, headBelowStrip: true, cardWhole: true, button: [true, true, true], focus: true }, 'W2-05 320x256 with the strip: "Ready?" starts below the strip as first seen, with focus on its button, and the whole card is on screen');
  await withCss('.quiz .overlay { padding: 16px !important; } .quiz .overlay .card { padding: 16px !important; } .quiz .overlay .card h2 { font-size: 28px !important; line-height: 1.1 !important; margin: 0 0 18px !important; } .quiz .overlay .card p { margin: 0 0 18px !important; line-height: 1.5 !important; } .quiz .overlay .btn-huge { min-height: 84px !important; padding: 14px 34px !important; }');
  const gateOld = await gateSeen();
  expect(gateOld.scrolled > 0 && !gateOld.headBelowStrip, `W2-05 negative: with the big card again, focus scrolls the heading under the strip (scrolled ${gateOld.scrolled}), and the look sees it`);
  await noCss();
  eq(await gateSeen(), { scrolled: 0, headBelowStrip: true, cardWhole: true, button: [true, true, true], focus: true }, 'W2-05 320x256: and with the rules back the card is whole again');
  await b.viewport(455, 256, true); await b.wait(150);
  eq(await gateSeen(), { scrolled: 0, headBelowStrip: true, cardWhole: true, button: [true, true, true], focus: true }, 'W2-05 455x256 with the strip: the same on the other very short screen');
  await b.viewport(320, 256, true); await b.wait(150);
  const gl = await gateLook();
  expect(gl.headTop >= gl.strip - 0.5, `W2-05 320x256: "Ready?" starts below the strip (${Math.round(gl.headTop)} after ${Math.round(gl.strip)})`);
  expect(gl.btnBottom <= gl.vh + 0.5, 'W2-05 320x256: and "Start the clock" can be scrolled into view inside the card\'s layer');
  await b.js('window.__fill = false;');

  // ---- V4-04: digits in running text are no bolder than the words around them ----------------------------------------
  await b.viewport(390, 844, true); await open('#/');
  const weight = await b.js(`const body = getComputedStyle(document.body).fontFamily;
    for (const f of ['400 80px ' + body, '700 80px ' + body, '400 80px "Atkinson Hyperlegible"', '500 80px Fredoka']) await document.fonts.load(f, '0123456789');
    const ink = (font, s) => { const c = document.createElement('canvas'); c.width = 640; c.height = 160; const g = c.getContext('2d'); g.font = font; g.fillText(s, 10, 120); const d = g.getImageData(0, 0, 640, 160).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++; return n; };
    // the reading font's own digits (without the slashed zero) are the weight the words have
    return { digits: ink('400 80px ' + body, '123456789'), words: ink('400 80px "Atkinson Hyperlegible"', '123456789'), old: ink('500 80px Fredoka', '123456789'), note: getComputedStyle(document.querySelector('.hero-note')).fontWeight };`);
  expect(weight.digits / weight.words <= 1.15 && weight.digits / weight.words >= 0.85, `regular digits carry ${(weight.digits / weight.words).toFixed(2)} times the ink of the reading font's own (Fredoka 500 carried ${(weight.old / weight.words).toFixed(2)} times: "About 15 to 20 minutes" looked bold)`);
  expect(weight.old / weight.words > 1.25, 'control: the measurement does see that the round-1 digit face is heavier');
  eq(weight.note, '400', 'the sentence measured ("About 15 to 20 minutes") is regular weight');

  // ---- R-59 + R-61: Derby framing on phones and the bat in the hands -------------------------------------------------
  for (const stadium of ['sandlot', 'city', 'night', 'dome']) {
    await equip({ stadium: `stadium-${stadium}` });
    for (const [w, h] of [[360, 740], [390, 844]]) {
      await b.viewport(w, h, true);
      await play('derby', '7x8');
      await b.waitFor('__arcadePlay.state().scene.look.stadium && __arcadePlay.state().scene.look.pitcher && __arcadePlay.state().scene.look.sheet', 10000);
      await b.wait(300);
      const f = await b.js('const s = __arcadePlay.state(); return { x0: s.view.x0 + 2, x1: s.view.x1 - 2, players: s.scene.players, plate: s.scene.field.px, gap: -s.view.y0 };');
      const room = [f.players[0] - f.x0, f.x1 - f.players[1]];
      expect(room[0] >= 15 && room[1] >= 15, `${stadium} ${w}px: the batter (${Math.round(room[0])} units of room) and the pitcher (${Math.round(room[1])}) are inside the view`);
      expect(Math.abs(room[0] - room[1]) <= 3, `${stadium} ${w}px: the view is centered on them (${room.map(Math.round)})`);
      expect(f.plate - 60 >= f.x0 && f.plate + 60 <= f.x1, `${stadium} ${w}px: the plate is in view`);
      // A rendered fact (the check above compares the view with a span from the same formula, so it cannot fail alone): the
      // draw calls the canvas received for 2.5 s (a whole wind-up and pitch), reduced to the box around the solid
      // pixels of the batter and of the pitcher, in CSS px of the visible stage.
      const a = await b.js('return __actors(2500);');
      expect(a.batter && a.pitcher && a.batter.n > 20 && a.pitcher.n > 20, `${stadium} ${w}px: the batter and the pitcher were painted (${a.batter?.n}, ${a.pitcher?.n} draws)`);
      eq(a.stage.canvas.map(Math.round), [0, 0, Math.round(a.stage.w), Math.round(a.stage.h)], `${stadium} ${w}px: the canvas fills the visible stage`);
      for (const who of ['batter', 'pitcher']) {
        const p = a[who];
        expect(p.l >= 2 && p.r <= a.stage.w - 2 && p.t >= 2 && p.b <= a.stage.h - 2, `${stadium} ${w}px: every solid pixel of the ${who} is inside the visible stage, through the whole pitch (${[p.l, p.t, p.r, p.b].map(Math.round)} in ${Math.round(a.stage.w)} x ${Math.round(a.stage.h)})`);
        expect(p.r - p.l >= 40 && p.b - p.t >= 60, `${stadium} ${w}px: the ${who} is large enough to see (${Math.round(p.r - p.l)} x ${Math.round(p.b - p.t)} px)`);
      }
      expect(a.batter.r < a.pitcher.l, `${stadium} ${w}px: the batter stands left of the pitcher`);
      // control: the same measurement does see a picture that reaches past the edges (the stadium is wider than a phone)
      expect(a.stadium.l < 0 || a.stadium.r > a.stage.w, `${stadium} ${w}px: control: the stadium picture is measured reaching past the screen (${Math.round(a.stadium.l)} to ${Math.round(a.stadium.r)})`);
      await shot(`derby-${stadium}-${w}`, 1500);
    }
  }
  await equip({ stadium: 'stadium-sandlot' });
  await b.viewport(1366, 768, false);
  for (const jersey of ['blue', 'green', 'gold', 'red']) {
    await equip({ jersey: `jersey-${jersey}`, bat: 'bat-wood' });
    await play('derby', '7x8');
    await b.waitFor('__arcadePlay.state().scene.look.sheet && __arcadePlay.state().scene.art.bat', 10000);
    await b.wait(1700);
    await b.js('__arcadePlay.pose(1)'); await b.wait(250);
    // Along the bat, just past the hands, the handle (red grip tape) must be drawn on top: not the jersey, not the grass.
    const grip = await b.js(`const s = __arcadePlay.state(), c = document.querySelector('.stage-canvas'), v = s.view, k = c.width / (v.x1 - v.x0 - 4), bat = s.scene.batGrip;
      const at = (x, y) => { const d = c.getContext('2d').getImageData(Math.round((x - v.x0 - 2) * k), Math.round(c.height - (900 - y) * k), 1, 1).data; return [d[0], d[1], d[2]]; };
      return { frame: s.scene.frame, behind: bat.behind, tape: [26, 40, 54].map((d) => at(bat.x + Math.cos(bat.a) * d, bat.y + Math.sin(bat.a) * d)) };`);
    const tape = (p) => p[0] > 130 && p[1] < 110 && p[2] < 110;
    eq(grip.frame, 1, `${jersey}: swing frame 2 of 4`);
    expect(grip.tape.filter(tape).length >= 2, `${jersey}: the bat handle is in the hands (pixels along the handle: ${JSON.stringify(grip.tape)})`);
    await shot(`swing2-${jersey}`, 0);
    await b.js('__arcadePlay.pose(null)');
  }
  await equip({ jersey: 'jersey-blue' });

  // ---- W2-06: a three-line toast at 320 px ends above the coach card ----------------------------------------------
  // The real toast: this browser has no voice, so "Hear it" on the coach card says so in a toast (three lines at 320 px).
  const toastLook = () => b.js(`const s = document.querySelector('.toast span'); if (!s) return null; const r = s.getBoundingClientRect(), box = (q) => document.querySelector(q).getBoundingClientRect(), c = box('.coach-card'), over = (q) => { const x = box(q); return r.left < x.right - 0.5 && x.left < r.right - 0.5 && r.top < x.bottom - 0.5 && x.top < r.bottom - 0.5; };
    return { text: s.textContent, lines: Math.round((r.height - 2 * parseFloat(getComputedStyle(s).borderTopWidth) - 2 * parseFloat(getComputedStyle(s).paddingTop)) / parseFloat(getComputedStyle(s).lineHeight)), bottom: Math.round(r.bottom), top: Math.round(r.top), cardTop: Math.round(c.top), overCard: over('.coach-card'), overKind: over('.coach-kind'), overPause: over('.hud .icon-btn'), font: parseFloat(getComputedStyle(s).fontSize), shown: Number(getComputedStyle(document.querySelector('.toast')).opacity) > 0.9 };`);
  for (const [w, h] of [[320, 568], [455, 256], [360, 740]]) {
    await b.viewport(w, h, true); await fresh(); await play('racers', '7x8,6x7'); await missTo(1); await b.wait(300);
    await click('.coach-foot .btn'); await b.wait(400);
    const t = await toastLook();
    eq([t && t.text, t && t.shown], ['This device has no voice. The words are on the screen.', true], `${w}x${h}: the no-voice toast is showing (a real one)`);
    if (w === 320) expect(t.lines >= 3, `320 px: it takes three lines (${t.lines}), the hard case`);
    eq([t.overCard, t.overKind, t.overPause, t.top >= 0, t.font >= 14], [false, false, false, true, true], `${w}x${h}: the toast (${t.lines} lines, y ${t.top}..${t.bottom}) ends above the coach card (top ${t.cardTop}) and keeps clear of Pause; its text is ${t.font} px (W2-06)`);
    if (w === 320) {
      // Negative: the round-2 size (17 px, 4 px padding, 3 px border) reaches the coach's first line again.
      await withCss('.play[data-phase="retry"] .toast { top: 6px !important; } .play[data-phase="retry"] .toast span { font-size: 17px !important; line-height: 1.15 !important; padding: 4px 14px !important; border-width: 3px !important; }');
      expect((await toastLook()).overCard, 'negative: at the old size the three-line toast lies over the coach card, and the look sees it');
      await noCss();
    }
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }

  // ---- W2-07: in the assessment and the timed round the question, the answer box and the whole pad are on screen ----
  // together, with no scrolling: small phones upright, and phones on their side (the pad beside the question).
  const quizLook = () => b.js(`const q = (s) => document.querySelector(s), out = [];
    for (const [n, el] of [['question', q('.quiz .q-fact')], ['answer box', q('.quiz .q-ans')], ['question count', q('.quiz-count')], ['I do not know yet', q('.quiz [data-act="skip"]')], ['Save and leave', q('.quiz [data-act="leave"]')], ...[...document.querySelectorAll('.quiz .pad .key')].map((k) => ['key ' + k.dataset.k, k])]) {
      const r = el.getBoundingClientRect();
      if (!__m.inView(el)) out.push(n + ' is off screen (bottom ' + Math.round(r.bottom) + ' of ' + innerHeight + ')'); else if (!__m.hit(el)) out.push(n + ' is covered');
      if (/key|know|leave/.test(n) && (r.width < 43.5 || r.height < 43.5)) out.push(n + ' is ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
    if (document.querySelectorAll('.quiz .pad .key').length !== 12) out.push('not 12 keys');
    if (__m.overlap(q('.quiz .pad'), q('.quiz-card'))) out.push('pad over the question');
    if (q('.quiz').scrollHeight > q('.quiz').clientHeight + 1) out.push('the quiz has to be scrolled by ' + (q('.quiz').scrollHeight - q('.quiz').clientHeight) + ' px');
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
    return out;`);
  const openQuiz = async (kind) => {
    await fresh(); await open('#/assess');
    if (kind === 'timed') { await click('[data-act="fluency"]'); await b.waitFor('document.querySelector(\'[data-act="start-clock"]\')'); await click('[data-act="start-clock"]'); await b.waitFor('window.__arcadeQuiz && __arcadeQuiz.state().running'); }
    else if (kind === 'check') {   // the daily challenge's Quick Check: the same component, reached by its own road
      await open('#/daily'); await b.wait(200); await seed('(db) => { db.current.index = db.current.queue.length; db.current.game = "derby"; }');
      await open('#/daily'); await b.waitFor('document.querySelector(\'[data-act="start-check"]\')', 8000); await click('[data-act="start-check"]'); await b.waitFor('document.querySelector(".quiz .pad .key")');
    }
    else await startQuiz();
    await b.wait(120);
  };
  // X-04: the compact layout (46 px keys) only where the roomy one does not fit; a phone with room keeps 60 px keys.
  const quizKind = () => b.js('const q = document.querySelector(".quiz"), k = q.querySelector(".pad .key").getBoundingClientRect(); return { tight: q.classList.contains("is-tight"), key: Math.round(k.height), q: Math.round(parseFloat(getComputedStyle(q.querySelector(".q-line")).fontSize)) };');
  const ROOMY = { '320x568': false, '360x640': false, '360x740': true, '390x844': true, '540x720': true, '560x780': true };
  for (const [w, h] of [[320, 568], [360, 640], [360, 740], [390, 844], [540, 720], [560, 780], [568, 320], [667, 375], [844, 390]]) {
    await b.viewport(w, h, true);
    for (const kind of ['part', 'timed', 'check']) {
      await openQuiz(kind);
      const qk = await quizKind(), roomy = ROOMY[`${w}x${h}`];
      if (roomy === true) expect(!qk.tight && qk.key >= 60 && qk.q >= 48, `${w}x${h} ${kind}: there is room, so the keys are 60 px and the question is big (X-04; got ${JSON.stringify(qk)})`);
      else if (roomy === false) expect(qk.tight && qk.key >= 46 && qk.key < 60, `${w}x${h} ${kind}: no room for the roomy layout, so the compact one is used (${JSON.stringify(qk)})`);
      else expect(!qk.tight && qk.key >= 44, `${w}x${h} ${kind}: a phone on its side has its own layout (${JSON.stringify(qk)})`);
      eq(await quizLook(), [], `${w}x${h} ${kind}: question, answer box and all 12 keys are on screen at once, nothing to scroll (W2-07)`);
      await b.js('for (const k of "144") document.querySelector(\'.quiz .pad [data-k="\' + k + \'"]\').click();');
      eq(await quizLook(), [], `${w}x${h} ${kind}: the same with the longest answer (144) typed`);
      eq(await text('.quiz .q-ans'), '144', `${w}x${h} ${kind}: the pad types into the answer box`);
      if (w === 320 || w === 568) await shot(`quiz-${kind}-${w}x${h}`, 100);
    }
  }
  // X-04 negative and edge: the compact layout at 360 x 740 (as round 3 had it) is what the check above would report;
  // and the choice follows the room: the same quiz goes compact when the screen gets shorter and roomy again after.
  await b.viewport(360, 740, true); await openQuiz('part');
  await b.js('document.querySelector(".quiz").classList.add("is-tight");');
  eq((await quizKind()).key, 46, 'X-04 negative: with the compact rule on at 360 x 740 the keys are 46 px, and the look sees it');
  await b.viewport(360, 640, true); await b.wait(200);
  eq([(await quizKind()).tight, await quizLook()], [true, []], 'X-04: made shorter (360 x 640) the same quiz turns compact and everything is on screen');
  await b.viewport(360, 740, true); await b.wait(200);
  eq([(await quizKind()).tight, (await quizKind()).key >= 60, await quizLook()], [false, true, []], 'X-04: and back at 360 x 740 it is roomy again');
  // X-03: with the "not saving" strip the quiz still shows everything below the strip, nothing cut, nothing to scroll.
  const underStrip = () => b.js('const s = document.querySelector(".save-strip"); if (!s) return ["no strip"]; const bottom = s.getBoundingClientRect().bottom; return [...document.querySelectorAll(".quiz .quiz-head > *, .quiz .quiz-rule, .quiz .quiz-count, .quiz .quiz-card, .quiz .pad .key, .quiz [data-act=skip]")].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().top < bottom - 0.5).map((e) => e.className || e.tagName);');
  for (const [w, h, kind] of [[320, 568, 'part'], [320, 568, 'timed'], [360, 640, 'part'], [360, 740, 'timed'], [390, 844, 'part'], [568, 320, 'timed'], [844, 390, 'part']]) {
    await b.viewport(w, h, true); await openQuiz(kind);
    await b.js(FULL);
    const [fx, fy] = (await b.js('return document.querySelector(".quiz").dataset.fact;')).split('x').map(Number);
    await b.js(`for (const k of ${JSON.stringify(String(fx * fy))}) document.querySelector('.quiz .pad [data-k="' + k + '"]').click(); document.querySelector('.quiz .pad [data-k="go"]').click();`);
    await b.waitFor('document.querySelector(".save-strip")', 9000); await b.wait(250);
    await b.js('for (const k of "144") document.querySelector(\'.quiz .pad [data-k="\' + k + \'"]\').click();');
    eq([await quizLook(), await underStrip()], [[], []], `${w}x${h} ${kind} with the "not saving" strip: everything is on screen under the strip, nothing cut, nothing to scroll (X-03)`);
    if (w === 320 && kind === 'part') {
      await shot('quiz-strip-320x568', 100);
      await withCss('body.has-strip .is-tight { gap: 6px !important; padding-top: 12px !important; }');
      expect((await quizLook()).some((p) => /scrolled|off screen/.test(p)), 'X-03 negative: without the tighter gaps under the strip the quiz at 320 x 568 scrolls again, and the look sees it');
      await noCss();
    }
    if (w === 360 && h === 740) expect((await quizKind()).tight, 'X-03/X-04 360x740: the strip takes the room away, so the compact layout is used there');
    await b.js('window.__fill = false;');
  }
  // Negative: with the compact rules taken out (the old single scrolling column), the same look reports the hidden keys.
  await b.viewport(568, 320, true); await openQuiz('timed');
  await withCss('.quiz { display: grid !important; grid-template-columns: none !important; grid-template-rows: auto auto auto 1fr auto auto !important; gap: 10px !important; } .quiz > * { grid-column: auto !important; grid-row: auto !important; } .quiz .pad { grid-template-columns: repeat(3, minmax(72px, 110px)) !important; } .quiz .key { min-height: 60px !important; } .quiz .q-line { font-size: 48px !important; }');
  expect((await quizLook()).some((p) => /key go is off screen/.test(p)), 'negative: the old one-column quiz puts GO below the fold on a phone on its side, and the look sees it');
  await noCss();
  eq(await quizLook(), [], 'and with the rules back everything is on screen again');
  // Edge: larger screens keep the roomy layout: big keys, the pad under the question.
  await b.viewport(768, 1024); await openQuiz('part');
  expect(await b.js('const k = document.querySelector(".quiz .pad .key").getBoundingClientRect(), c = document.querySelector(".quiz-card").getBoundingClientRect(); return k.height >= 60 && k.top > c.bottom;'), 'a tablet keeps 60 px keys under the question');
  eq((await quizLook()).filter((p) => !/scrolled/.test(p)), [], 'tablet: everything on screen');
} finally {
  await b.close(); server.close();
}
console.log(`math-arcade-audit-visual.browser.js: ${checks} checks passed`);

