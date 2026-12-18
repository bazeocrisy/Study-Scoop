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
  coach() {
    const q = (s) => document.querySelector(s), card = q('.coach-card'), foot = q('.coach-foot'), out = { problems: [] };
    if (!card || q('.coach').hidden) return { problems: ['no coach'] };
    const cs = getComputedStyle(card), vis = this.box(card), footBox = this.box(foot);
    out.scrollable = card.scrollHeight > card.clientHeight + 1;
    out.scroll = [card.scrollHeight, card.clientHeight]; out.overflowY = cs.overflowY; out.tabIndex = card.tabIndex;
    out.cue = getComputedStyle(foot, '::before').opacity;
    if (!this.inView(card)) out.problems.push('card outside the viewport');
    if (!this.inside(card, this.box(q('.stage')))) out.problems.push('card outside the stage');
    for (const [name, el] of [['try line', q('.coach-try')], ['Hear', q('.coach-foot .btn')]]) {
      if (!this.inView(el) || !this.inside(el, vis)) out.problems.push(name + ' not visible');
      else if (!this.hit(el)) out.problems.push(name + ' covered');
    }
    // every part above the foot: visible now, or reachable by scrolling the card
    const parts = [...card.querySelectorAll('.coach-kind, .coach-head h2, .viz, .coach-steps li')];
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.top >= vis.t - 0.5 && r.bottom <= Math.min(foot.getBoundingClientRect().top, vis.b) + 0.5 && r.left >= vis.l - 0.5 && r.right <= vis.r + 0.5; };
    out.hiddenNow = parts.filter((el) => !seen(el)).length;
    const keep = card.scrollTop;
    for (const el of parts) {
      if (seen(el)) continue;
      const scrolls = out.scrollable && /auto|scroll/.test(cs.overflowY);
      if (scrolls) { const r = el.getBoundingClientRect(); card.scrollTop += r.bottom - foot.getBoundingClientRect().top + 2; if (!seen(el)) { card.scrollTop = keep; card.scrollTop += r.top - vis.t - 6; } }
      if (!scrolls || !seen(el)) out.problems.push((el.className.baseVal || el.className || el.tagName) + ' cannot be seen: ' + el.textContent.slice(0, 30));
      card.scrollTop = keep;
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
          // a keyboard user can scroll it: focus the card and press the Down arrow / Page Down
          const moved = await b.js('const card = document.querySelector(".coach-card"); card.scrollTop = 0; card.focus(); return document.activeElement === card;');
          expect(moved, `${name}: the card can be focused`);
          for (const k of ['ArrowDown', 'PageDown']) for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: k === 'PageDown' ? 34 : 40 });
          await b.waitFor('document.querySelector(".coach-card").scrollTop > 0', 3000);
          checks++;
          // at the end of the card the last step sits above the pinned foot and the cue is gone
          const end = await b.js('const card = document.querySelector(".coach-card"); card.scrollTop = card.scrollHeight; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const last = [...card.querySelectorAll(".coach-steps li")].pop().getBoundingClientRect(), foot = card.querySelector(".coach-foot"); const out = { above: last.bottom <= foot.getBoundingClientRect().top + 0.5, cue: getComputedStyle(foot, "::before").opacity }; card.scrollTop = 0; document.activeElement.blur(); return out;');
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

  // ---- R-14 + R-72: short viewports (small phones on their side, heavy zoom) ---------------------------------------
  for (const [w, h] of [[568, 320], [480, 320], [512, 384], [455, 256], [320, 256]]) {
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
    if (m.pageScrolls || h <= 300) {
      // the smallest screens: the card scrolls as a whole (nothing pinned); every part must still be reachable
      expect(c.problems.every((p) => /not visible|outside the viewport/.test(p)) && c.scroll[0] >= c.scroll[1], `${name}: coach parts are reachable by scrolling (${c.problems.join('; ') || 'all visible'})`);
      const reachable = await b.js('const card = document.querySelector(".coach-card"), hear = card.querySelector(".coach-foot .btn"); hear.scrollIntoView({ block: "nearest" }); const ok = __m.inView(hear) && __m.hit(hear); card.scrollTop = 0; scrollTo(0, 0); return ok;');
      expect(reachable, `${name}: Hear can be scrolled into view and pressed`);
    } else eq(c.problems, [], `${name}: coach usable`);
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
    await answer(); await b.waitFor('__arcadePlay.state().streak === 1', 5000);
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

  // ---- R-20: the focus ring shows on light and on dark screens ------------------------------------------------------
  await b.viewport(1024, 768, false);
  for (const [hash, name, bg] of [['#/rewards', 'rewards (white)', [255, 255, 255]], ['#/', 'home (dark)', [30, 27, 75]]]) {
    await open(hash);
    await b.key('Tab'); await b.key('Tab'); await b.key('Tab');
    const ring = await b.js(`const el = document.activeElement, c = getComputedStyle(el);
      const colors = [__m.rgba(c.outlineColor), ...[...c.boxShadow.matchAll(/rgba?\\([^)]+\\)/g)].map((m) => __m.rgba(m[0]))];
      return { tag: el.tagName, width: parseFloat(c.outlineWidth), style: c.outlineStyle, best: Math.max(...colors.map((x) => __m.ratio(x, ${JSON.stringify(bg)}))), colors: colors.length };`);
    expect(ring.tag !== 'BODY' && ring.style === 'solid' && ring.width >= 3, `${name}: the focused ${ring.tag} has a ring`);
    expect(ring.best >= 3, `${name}: a ring color stands out ${ring.best.toFixed(1)}:1 from the screen (yellow on white was 1.3)`);
    expect(ring.colors >= 2, `${name}: the ring has two colors`);
  }
  // inside the light quiz and on a white card (the coach's Hear button)
  await b.viewport(390, 844, true);
  await play('derby', '7x8'); await missTo(1);
  const hearRing = await b.js('const el = document.querySelector(".coach-foot .btn"); el.focus({ focusVisible: true }); const c = getComputedStyle(el); const cols = [__m.rgba(c.outlineColor), ...[...c.boxShadow.matchAll(/rgba?\\([^)]+\\)/g)].map((m) => __m.rgba(m[0]))]; return Math.max(...cols.map((x) => __m.ratio(x, [255, 255, 255])));');
  expect(hearRing >= 3, `focus on the white coach card: ${hearRing.toFixed(1)}:1`);
  await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);

  // ---- R-22: less motion is complete ---------------------------------------------------------------------------------
  // (a) the device setting: a toast leaves on time and nothing moves
  await b.media('', [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await play('derby', '7x8');
  eq((await st()).reduced, true, 'the device asks for less motion');
  let anim = await b.js('const t = document.querySelector(".toast"); t.innerHTML = "<span>Trophy</span>"; t.classList.add("pop"); const bn = document.querySelector(".banner"); bn.innerHTML = "<strong>HIT</strong>"; bn.classList.add("pop"); await new Promise((r) => setTimeout(r, 300)); return { toast: getComputedStyle(t).animationName, banner: getComputedStyle(bn).animationName, shown: getComputedStyle(t).opacity, move: getComputedStyle(bn).transform };');
  eq([anim.toast, anim.banner, anim.shown, anim.move], ['show-still', 'show-still', '1', 'none'], 'toast and banner appear without moving');
  await b.wait(2700);
  eq(await b.js('return getComputedStyle(document.querySelector(".toast")).opacity;'), '0', 'the toast is gone after its 2.6 seconds (it used to stay for the rest of the round)');
  eq(await b.js('return getComputedStyle(document.querySelector(".banner")).opacity;'), '0', 'and so is the banner');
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

  // ---- R-53: a toast shows above the coach ---------------------------------------------------------------------------
  for (const [w, h] of [[390, 844], [1366, 768], [844, 390]]) {
    await b.viewport(w, h, w < 1000);
    await play('galaxy', '7x8'); await missTo(1);
    const t = await b.js('const t = document.querySelector(".toast"); t.innerHTML = "<span>Trophy: First Hit</span>"; t.classList.add("pop"); await new Promise((r) => setTimeout(r, 500)); const span = t.querySelector("span"), stage = __m.box(document.querySelector(".stage")); return { z: Number(getComputedStyle(t).zIndex), coach: Number(getComputedStyle(document.querySelector(".coach")).zIndex), inStage: __m.inside(span, stage), seen: getComputedStyle(t).opacity, foot: __m.overlap(span, document.querySelector(".coach-foot")), steps: __m.overlap(span, document.querySelector(".coach-steps")) };');
    expect(t.z > t.coach, `${w}x${h}: the toast is stacked above the coach (${t.z} over ${t.coach}; it was behind)`);
    expect(t.inStage && Number(t.seen) > 0.9, `${w}x${h}: and is on screen`);
    eq([t.foot, t.steps], [false, false], `${w}x${h}: without covering the steps or the try-again line`);
    await answer(); await b.waitFor('__arcadePlay.state().phase !== "retry"', 5000);
  }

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

  // ---- R-63: home game cards are never blank white while their picture loads ----------------------------------------
  const cards = await b.js('return [...document.querySelectorAll(".game-card img.game-pic")].map((img) => { const c = getComputedStyle(img); return c.backgroundImage !== "none" || (c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "rgb(255, 255, 255)"); });');
  expect(cards.length === 3 && cards.every(Boolean), 'each game card picture has a colored placeholder behind it');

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
} finally {
  await b.close(); server.close();
}
console.log(`math-arcade-audit-visual.browser.js: ${checks} checks passed`);
