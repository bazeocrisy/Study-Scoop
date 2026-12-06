// Projects section and the Georgia Habitat Project page (D52) in real headless Chrome.
// Run: node tests/projects.browser.js [--site <built folder>] [--private]   (--private: the folder holds the private preview assets)
// SS_PROJECT_SHOTS=<folder> also saves screenshots at TV, desktop, tablet and phone sizes.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';

const arg = process.argv.indexOf('--site');
const PRIVATE = process.argv.includes('--private');
const SHOTS = process.env.SS_PROJECT_SHOTS;
const server = await startServer({ root: arg < 0 ? ROOT : path.resolve(process.argv[arg + 1]) });
const b = await startBrowser();
let checks = 0;
const ok = (v, label) => { assert.ok(v, label); checks++; };
const eq = (a, e, label) => { assert.deepEqual(a, e, label); checks++; };
const site = (h = '') => server.origin + BASE + h;
const PAGE = site('games/project-georgia-habitat.html');
const STORE = 'studyscoop-project-georgia-habitat-v1';
const SIZES = [['tv-1080p', 1920, 1080, false], ['tv-720p', 1280, 720, false], ['desktop', 1366, 768, false], ['tablet', 768, 1024, true], ['phone', 390, 844, true], ['phone-small', 360, 740, true]];
const overflow = () => b.js('return document.documentElement.scrollWidth > document.documentElement.clientWidth;');
const state = () => b.js(`return JSON.parse(localStorage.getItem(${JSON.stringify(STORE)}) || 'null');`);
const heading = () => b.js('return document.querySelector("#app h1")?.textContent.trim();');
const click = async (sel) => { await b.js(`document.querySelector(${JSON.stringify(sel)}).click();`); };
const after = async (fn) => { const r = await b.js('return document.getElementById("app").dataset.ready;'); await fn(); await b.waitFor(`document.getElementById("app").dataset.ready !== ${JSON.stringify(r)}`); };
// Checks every job, then the reviewer box, then presses Complete Step, like the team would.
async function finishStep() {
  const n = await b.js('return document.querySelectorAll("[data-task]").length;');
  for (let k = 0; k < n; k++) await b.js(`const c = document.querySelector('[data-task="${k}"]'); if (!c.checked) c.click();`);
  await b.js('const r = document.getElementById("rev"); if (!r.checked) r.click();');
  await after(() => click('#complete'));
}

try {
  // ---------- the Projects section in the app ----------
  await b.viewport(1366, 768, false);
  await b.load(site('#projects'));
  eq(await heading(), 'Projects', 'Projects page heading');
  eq(await b.js('return document.querySelector("nav.tabs a[aria-current=page]").dataset.tab;'), 'projects', 'Projects tab is marked');
  eq(await b.js('return [...document.querySelectorAll(".project-card")].map((a) => [a.getAttribute("href"), a.querySelector(".pj-title").textContent]);'),
    [['games/project-georgia-habitat.html', 'Georgia Habitat Project']], 'one project card, linking to its page');
  ok(!(await b.js('return document.body.innerText;')).includes('You are looking at'), 'projects do not show the earlier-week notice');
  await b.load(site('#projects?week=2026-10-12'));
  ok(!(await b.js('return !!document.querySelector(".notice");')), 'an earlier week still shows the same projects without a notice');
  for (const [name, w, h, m] of SIZES) {
    await b.viewport(w, h, m); await b.load(site('#projects'));
    await b.js('await document.fonts.ready;');
    ok(!(await overflow()), `Projects page fits ${name}`);
    ok(await b.js('const t = document.querySelector(".tabs a[data-tab=projects]").getBoundingClientRect(), n = document.querySelector(".tabs").getBoundingClientRect(); return t.width >= 44 && t.height >= 44 && t.left >= n.left && t.right <= n.right;'), `Projects tab is a full target inside the navigation at ${name}`);
    if (SHOTS) await b.shot(path.join(SHOTS, `projects-${name}.png`));
  }
  await b.viewport(1366, 768, false);
  await b.load(site('#projects'));
  await click('.project-card');
  await b.waitFor('location.pathname.endsWith("/games/project-georgia-habitat.html") && document.querySelector("#app h1")');
  ok(true, 'the card opens the project page');

  // ---------- landing ----------
  await b.js(`localStorage.removeItem(${JSON.stringify(STORE)});`);
  await b.load(PAGE);
  eq(await heading(), 'Georgia Habitat Project', 'project title');
  const land = await b.js('return document.body.innerText;');
  for (const t of ['Blue Ridge Mountains Diorama', 'Wed, Dec 9 · 8:30 AM', 'Chris II', 'Gabriella', 'Project Owner', 'Project Reviewer & Team Leader', 'How it is graded', 'Start the project'])
    ok(land.includes(t), `landing shows "${t}"`);
  const rub = await b.js('return document.querySelector(".rub").textContent;');
  for (const t of ['Science content', 'Presentation', 'Oral presentation', 'Turned in on time']) ok(rub.includes(t), `rubric has "${t}"`);
  eq(await b.js('return [...document.querySelectorAll(".rub tbody .pts")].map((c) => +c.textContent).concat(+document.querySelector(".rub tfoot .pts").textContent);'), [20, 15, 10, 5, 50], 'rubric points add to 50');
  eq(await b.js('return [...document.querySelectorAll("#app .thumbs [data-res]")].map((x) => x.dataset.res);'), ['front', 'back', 'packet', 'reference'], 'four picture resources on the landing');
  ok(await b.js('return document.querySelector(".ss-home").getAttribute("href") === "../index.html#week" && document.querySelector("a.home").getAttribute("href") === "../index.html#projects";'), 'Home and Projects links');

  // ---------- one step at a time, checklist and reviewer gate ----------
  await after(() => click('#startBtn'));
  eq(await b.js('return document.querySelector(".step-h .num").textContent;'), 'Step 1', 'Start opens Step 1');
  eq(await b.js('return document.querySelectorAll(".step").length;'), 1, 'only one step on screen');
  ok(await b.js('return document.getElementById("complete").disabled && document.getElementById("rev").disabled;'), 'Complete and review are locked at first');
  eq(await b.js('return [...document.querySelectorAll(".rail button")].map((x) => x.disabled);'), [false, ...Array(14).fill(true)], 'later steps are locked');
  await b.js('document.querySelector("[data-task=\\"0\\"]").click(); document.querySelector("[data-task=\\"1\\"]").click();');
  ok(await b.js('return document.getElementById("rev").disabled && document.getElementById("complete").disabled;'), 'an incomplete checklist keeps the review and Complete locked');
  ok((await b.js('return document.getElementById("status").textContent;')).includes('2 of 3 jobs ✓'), 'status counts the jobs');
  await b.js('document.querySelector("[data-task=\\"2\\"]").click();');
  ok(await b.js('return !document.getElementById("rev").disabled && document.getElementById("complete").disabled;'), 'all jobs checked: review opens, Complete still waits for the reviewer');
  await b.js('document.getElementById("complete").click();');
  eq(await b.js('return document.querySelector(".step-h .num").textContent;'), 'Step 1', 'Complete without the review does nothing');
  await b.js('document.getElementById("rev").click();');
  ok(await b.js('return !document.getElementById("complete").disabled;'), 'reviewer confirmation unlocks Complete');
  await b.js('document.querySelector("[data-task=\\"0\\"]").click(); document.querySelector("[data-task=\\"0\\"]").click();');
  ok(await b.js('return !document.getElementById("rev").checked && document.getElementById("complete").disabled;'), 'changing a job clears the review');
  await b.js('document.getElementById("rev").click();');
  await after(() => click('#complete'));
  eq(await b.js('return document.querySelector(".step-h .num").textContent;'), 'Step 2', 'Complete moves to Step 2');
  eq(await b.js('return document.activeElement.id;'), 'stepH', 'focus moves to the new step heading');

  // ---------- refresh restores ----------
  await b.js('document.querySelector("[data-task=\\"1\\"]").click();');
  await b.load(PAGE);
  eq(await b.js('return [document.querySelector(".step-h .num")?.textContent, [...document.querySelectorAll("[data-task]")].map((c) => c.checked)];'), ['Step 2', [false, true, false, false]], 'refresh restores the step and its checks');

  // ---------- back navigation and reopening ----------
  await after(() => click('[data-go="0"]'));
  ok(await b.js('return document.querySelector(".step-h .num").textContent === "Step 1" && !!document.querySelector("[data-next]");'), 'Back shows the finished Step 1 with a Go to Step 2 button');
  await b.js('document.querySelector("[data-task=\\"2\\"]").click();');
  await b.waitFor('!document.querySelector("[data-next]")');
  ok(await b.js('return document.querySelector(".rail button[data-go=\\"1\\"]").disabled;'), 'unchecking a job reopens Step 1 and locks Step 2');
  eq((await state()).checks['1'], [1], 'Step 2 keeps its checks while locked');
  await finishStep();
  eq(await b.js('return document.querySelector(".step-h .num").textContent;'), 'Step 2', 'finishing Step 1 again returns to Step 2');

  // ---------- keyboard and TV remote ----------
  await b.js('document.querySelector("[data-task=\\"0\\"]").focus();');
  await b.key('Enter');
  ok(await b.js('return document.querySelector("[data-task=\\"0\\"]").checked;'), 'Enter (TV remote OK) checks a job');
  await b.key(' ');
  ok(await b.js('return !document.querySelector("[data-task=\\"0\\"]").checked;'), 'Space unchecks a job');
  ok(await b.js('const el = document.querySelector("[data-task=\\"0\\"]"); el.focus(); const o = getComputedStyle(el).outlineWidth; return parseFloat(o) >= 4;'), 'focus ring is large');

  // ---------- all 15 steps in sequence, drying breaks never advance on their own ----------
  const breaks = [];
  for (let i = 2; i <= 15; i++) {
    eq(await b.js('return document.querySelector(".step-h .num")?.textContent;'), `Step ${i}`, `Step ${i} opens in order`);
    await finishStep();
    if (await b.js('return document.querySelector("#app h1").textContent === "Drying break";')) {
      breaks.push(i);
      await b.wait(1200);
      eq(await heading(), 'Drying break', `the break after Step ${i} waits for the team`);
      await after(() => click(`[data-go="${i}"]`));
    }
  }
  eq(breaks, [4, 6, 7, 8, 11], 'drying breaks after painting, plaster, glue and clouds');
  eq(await heading(), 'Project checklist complete!', 'finish screen');
  const fin = await b.js('return document.body.innerText;');
  ok(fin.includes('Your teacher gives the grade') && (await b.js('return document.querySelector(".rub").textContent;')).includes('Total (a test grade)') && /15 of 15 steps finished/.test(fin), 'finish shows the 50-point rubric without claiming a grade');
  ok(!/\b\d+\s*\/\s*50\b|you (got|earned|scored)/i.test(fin), 'no score is claimed');
  await b.load(PAGE);
  eq(await heading(), 'Project checklist complete!', 'refresh keeps the finish screen');
  await after(() => click('[data-home]'));
  ok(await b.js('return document.querySelector("#startBtn").textContent.includes("finished checklist");'), 'project home offers the finished checklist');

  // ---------- reset needs confirmation ----------
  await click('[data-reset]');
  ok(await b.js('return document.getElementById("confirm").open && document.activeElement.id === "cNo";'), 'reset asks first, with Keep focused');
  await b.js('document.getElementById("cNo").click();');
  eq(Object.keys((await state()).done).length, 15, 'Keep my progress keeps everything');
  await b.js('document.querySelector("[data-reset]").click();');
  await after(() => click('#cYes'));
  eq([(await state()).view, Object.keys((await state()).done).length], ['home', 0], 'Yes erases the progress');

  // ---------- step 14 practice timer ----------
  await b.js(`localStorage.setItem(${JSON.stringify(STORE)}, JSON.stringify({v:1,view:'step',i:13,checks:{},reviewed:{},done:Object.fromEntries([...Array(13)].map((_,k)=>[k,true]))}));`);
  await b.load(PAGE);
  await b.js('document.getElementById("tStart").click();');
  await b.wait(1300);
  await b.js('document.getElementById("tStop").click();');
  ok(/^0:0[12]$/.test(await b.js('return document.getElementById("tShow").textContent;')), 'practice timer counts');
  // A saved state that points at a locked step falls back to the first open step.
  await b.js(`localStorage.setItem(${JSON.stringify(STORE)}, JSON.stringify({v:1,view:'step',i:9,checks:{},reviewed:{},done:{0:true}}));`);
  await b.load(PAGE);
  eq(await b.js('return document.querySelector(".step-h .num").textContent;'), 'Step 2', 'a locked saved step is not opened');

  // ---------- resources: full screen, zoom, pages, print ----------
  await b.js(`localStorage.removeItem(${JSON.stringify(STORE)});`);
  await b.load(PAGE);
  await b.js('document.querySelector("#app [data-res=packet]").click();');
  ok(await b.js('return document.getElementById("viewer").open;'), 'the packet opens full screen');
  {
    await b.waitFor('document.querySelector("#vBody img")?.complete');
    eq(await b.js('return document.getElementById("vPage").textContent;'), 'Page 1 of 10', 'the original packet has 10 pages');
    await b.js('document.getElementById("vNext").click();');
    eq(await b.js('return document.getElementById("vPage").textContent;'), 'Page 2 of 10', 'next page');
    await b.js('document.getElementById("vZoom").click();');
    ok(await b.js('return document.getElementById("vBody").classList.contains("zoomed") && document.getElementById("vZoom").getAttribute("aria-pressed") === "true";'), 'zoom in');
    ok(await b.js('return /teacher-packet\\.pdf$/.test(document.getElementById("vPdf").getAttribute("href"));'), 'the original PDF opens from the viewer');
    await b.js('window.__printed = 0; window.print = () => { window.__printed++; };');
    await b.js('document.getElementById("vPrint").click();');
    await b.waitFor('window.__printed === 1');
    ok(true, 'Print prints the page shown');
    await b.media('print');
    ok(await b.js('document.body.classList.add("print-viewer"); const r = getComputedStyle(document.querySelector(".top")).display === "none" && getComputedStyle(document.getElementById("vBody").querySelector("img")).display !== "none"; document.body.classList.remove("print-viewer"); return r;'), 'print shows only the resource');
    await b.media('');
    // Every private picture loads.
    const all = await b.js(`const list = [...Array(10)].flatMap((_, k) => ['packet', 'reference'].map((x) => 'projects/georgia-habitat/' + x + '-' + String(k + 1).padStart(2, '0') + '.webp')).concat(['projects/georgia-habitat/front.webp', 'projects/georgia-habitat/back.webp']);
      const res = await Promise.all(list.map((u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth > 500); i.onerror = () => r(false); i.src = u; })));
      return res.filter(Boolean).length;`);
    eq(all, 22, 'all 22 packet and guide pictures load');
    await b.js('document.getElementById("vClose").click();');
    ok(await b.waitFor('document.activeElement?.dataset?.res === "packet"'), 'closing returns focus to the button');
    await after(() => click('#startBtn'));
    ok(await b.waitFor('document.querySelector(".hero-pic img")?.complete && document.querySelector(".hero-pic img").naturalWidth > 0'), 'each step shows its picture');
    const team = await b.js('return document.getElementById("team").textContent;');
    const body = await b.js('return document.body.innerText;');
    ok(/Chris II/.test(team) && /Gabriella/.test(team) && !/Christopher|Bazemore/.test(body), 'team first names in the header, no full name');
  }

  // ---------- layouts at TV, desktop, tablet and phone sizes ----------
  const VIEWS = [['landing', null], ['step-01', { view: 'step', i: 0, done: 0 }], ['step-03-adult', { view: 'step', i: 2, done: 2 }], ['step-13-facts', { view: 'step', i: 12, done: 12 }], ['step-14-talk', { view: 'step', i: 13, done: 13 }], ['break-04', { view: 'break', i: 3, done: 4 }], ['finish', { view: 'finish', i: 14, done: 15 }]];
  const fit = {};
  for (const [name, w, h, m] of SIZES) {
    await b.viewport(w, h, m);
    for (const [v, st] of VIEWS) {
      const saved = st ? { v: 1, view: st.view, i: st.i, checks: {}, reviewed: {}, done: Object.fromEntries([...Array(st.done)].map((_, k) => [k, true])) } : null;
      await b.js(saved ? `localStorage.setItem(${JSON.stringify(STORE)}, ${JSON.stringify(JSON.stringify(saved))});` : `localStorage.removeItem(${JSON.stringify(STORE)});`);
      await b.load(PAGE);
      await b.js('await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));');
      ok(!(await overflow()), `${v} has no sideways scrolling at ${name}`);
      const small = await b.js(`return [...document.querySelectorAll("button:not([hidden]), a.btn, a.ss-home, a.home, label")].filter((e) => e.offsetParent).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.right > innerWidth + 1; }).map((e) => { const r = e.getBoundingClientRect(); return e.textContent.trim().slice(0, 20) + " h" + Math.round(r.height) + " r" + Math.round(r.right) + " w" + innerWidth; });`);
      eq(small, [], `${v} targets are at least 44px and on screen at ${name}`);
      if (v === 'step-01') fit[name] = await b.js('const r = document.getElementById("complete").getBoundingClientRect(); return r.bottom <= innerHeight;');
      if (SHOTS) await b.shot(path.join(SHOTS, `${name}-${v}.png`));
    }
    if (SHOTS) {
      await b.js(`localStorage.removeItem(${JSON.stringify(STORE)});`);
      await b.load(PAGE);
      await b.js('document.querySelector("#app [data-res=front]").click();');
      await b.waitFor('document.querySelector("#vBody img")?.complete');
      await b.wait(150);
      await b.shot(path.join(SHOTS, `${name}-viewer-front.png`));
    }
  }
  console.log('Complete button on the first screen:', JSON.stringify(fit));
  ok(fit['tv-1080p'] && fit['tv-720p'], 'on a 16:9 TV the Step 1 checklist, review and Complete button fit on one screen');

  eq(b.errors, [], 'no browser errors');
  eq(server.missing.filter((u) => !u.endsWith('.pdf')), [], 'no missing files');
  console.log(`${checks} project browser checks passed${PRIVATE ? ' (private preview build)' : ''}`);
} finally { b.close(); server.close(); }
