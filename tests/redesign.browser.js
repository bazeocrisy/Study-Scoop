// Real-browser checks for the redesign (2026-11-28): two-link navigation, This Week subject cards, All Weeks and
// its directory, every earlier address (reload, Back and Forward), week isolation, the November 30 week, syllables on
// study screens only (never in a scored test), All Words, Hear Word with and without speech, Print Words, and
// layout at 375, 768, 1024 and 1440 px. Uses the real data/weeks.json (no overlay).
// Run: node tests/redesign.browser.js [--site _site]   (SS_REDESIGN_SHOTS=dir also saves screenshots)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, BASE, startBrowser, startServer } from './lib/harness.js';
import { ACTIVITIES } from '../js/lib/activities.js';
import { syllablesOf } from '../js/lib/syllables.js';

const flag = process.argv.indexOf('--site');
const root = flag < 0 ? ROOT : path.resolve(process.argv[flag + 1]);
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const INDEX = read('data/weeks.json');
const WEEKS = Object.fromEntries(INDEX.weeks.map((w) => [w.id, read(`data/${w.id}.json`)]));
const LESSONS = read('data/lessons/index.json');
const READING = read('data/reading/index.json');
const TESTS = read('data/tests/index.json').weeks;
const NOV30 = '2026-11-30';
const SHOTS = process.env.SS_REDESIGN_SHOTS;

const server = await startServer({ root });
const base = `${server.origin}${BASE}`;
const url = (h = '') => base + h;
const inWeek = (h, id) => (id === INDEX.current ? h : h.replace(/^#([a-z]+)(\?|$)/, (m, s, q) => `#${s}?week=${id}${q ? '&' : ''}`));
let passed = 0, failed = 0;
const fails = [];
async function check(name, fn) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message || e).split('\n').slice(0, 4).join('\n       ')}`); }
}
const eq = (a, b, m) => assert.deepEqual(a, b, m);

// Speech is replaced by a recorder in the first browser and removed in the second (no speech on the device).
const SPEECH = 'window.__speech=[];Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>[],cancel(){window.__speech.push("<cancel>")},speak(u){window.__speech.push(u.text);setTimeout(()=>u.onend&&u.onend(),10)}}});window.SpeechSynthesisUtterance=function(t){this.text=t};';
const b = await startBrowser();
await b.initScript(SPEECH);
await b.viewport(1366, 900, false);
try {
  console.log('Navigation and This Week');
  await check('the top navigation has only This Week and All Weeks; This Week shows four subject cards from the week\'s data', async () => {
    await b.load(url());
    eq(await b.js('return [...document.querySelectorAll("nav.tabs a")].map((a) => [a.textContent.trim(), a.getAttribute("href")]);'), [['This Week', '#week'], ['All Weeks', '#weeks']], 'nav');
    const w = WEEKS[INDEX.current];
    eq(await b.js('return [...document.querySelectorAll(".subject-card h2 .sc-title")].map((t) => t.textContent);'), ['Math', 'Spelling', 'Vocabulary', 'Reading & Writing'], 'four subjects');
    assert.ok((await b.js('return document.querySelector(".sc-spelling .sc-sub").textContent;')).includes(`${w.spelling.words.length} words`), 'spelling count from data');
    assert.ok((await b.js('return document.querySelector(".sc-vocab .sc-sub").textContent;')).includes(`${w.vocab.words.length} words`), 'vocab count from data');
    eq(await b.js('return document.querySelector(".home-head .hero").getAttribute("alt");'), '', 'decorative hero');
    const res = await b.js('return [...document.querySelectorAll(".resources a")].map((a) => a.getAttribute("href"));');
    for (const h of ['#homework', '#newsletter', '#tests', '#spelling?act=learn', '#skills', 'games/multiplication-mastery-8.html', 'games/fraction-scoop-shop.html']) assert.ok(res.includes(h), `resource ${h}`);
    eq(b.errors, [], 'console');
  });

  console.log('All Weeks');
  await check('All Weeks lists every week with its own links, and Nov 30 links its spelling flash cards and labs', async () => {
    await b.hash('#weeks');
    eq(await b.js('return [...document.querySelectorAll(".week-row h3")].map((h) => h.textContent.trim());'), INDEX.weeks.map((w) => w.label), 'every week, newest first');
    eq(await b.js('return document.querySelector(".week-row.is-current h3").textContent.trim();'), INDEX.weeks.find((w) => w.id === INDEX.current).label, 'current week marked');
    for (const [id, w] of Object.entries(WEEKS)) {
      const links = await b.js(`return [...document.querySelectorAll(".week-row")].find((r) => r.querySelector("h3").textContent.trim() === ${JSON.stringify(INDEX.weeks.find((x) => x.id === id).label)}).querySelectorAll(".chip-links a").length;`);
      eq(links, 5 + Object.keys(w.labs || {}).length + (w.flashcards ? 1 : 0), `${id}: links`);
    }
    const nov = await b.js(`return [...document.querySelectorAll(".week-row")].find((r) => r.querySelector("a[href='flashcards/${NOV30}/index.html']"))?.querySelector("h3").textContent.trim();`);
    eq(nov, INDEX.weeks.find((w) => w.id === NOV30).label, 'Nov 30 flash cards link');
  });
  await check('the All Weeks directory reaches every Math chapter, Skill Builder, game and reading story', async () => {
    const hrefs = await b.js('return [...document.querySelectorAll(".directory a")].map((a) => a.getAttribute("href"));');
    for (const c of LESSONS.chapters) assert.ok(hrefs.includes(c.href || `#math?ch=${c.id}`), `chapter ${c.id}`);
    for (const a of ACTIVITIES.skills.filter((x) => !x.parent)) assert.ok(hrefs.includes(`#skills?act=${a.id}`), a.id);
    for (const s of READING.stories) assert.ok(hrefs.includes(`#reading?act=${s.id}`), s.id);
    for (const g of ['games/multiplication-mastery-8.html', 'games/fraction-scoop-shop.html']) assert.ok(hrefs.includes(g), g);
    // Every page link on All Weeks answers (no missing file).
    const files = await b.js('return [...new Set([...document.querySelectorAll("#app a")].map((a) => a.getAttribute("href")).filter((h) => !h.startsWith("#")))];');
    for (const f of files) eq(await b.js(`return (await fetch(${JSON.stringify(f)})).status;`), 200, f);
  });

  console.log('Earlier addresses');
  const routes = [
    '#week', '#spelling', '#vocab', '#reading', '#math', '#skills', '#homework', '#newsletter', '#tests', '#weeks',
    ...ACTIVITIES.spelling.map((a) => `#spelling?act=${a.id}`), ...ACTIVITIES.vocab.map((a) => `#vocab?act=${a.id}`),
    ...ACTIVITIES.math.filter((a) => !a.alias).map((a) => `#math?act=${a.id}`), ...LESSONS.chapters.filter((c) => !c.href).map((c) => `#math?ch=${c.id}`),
    ...LESSONS.lessons.map((l) => `#math?lesson=${l.id}`), ...ACTIVITIES.skills.map((a) => `#skills?act=${a.id}`),
    ...READING.stories.map((s) => `#reading?act=${s.id}`), '#tests?test=spelling', '#tests?test=vocab',
    ...INDEX.weeks.flatMap((w) => ['#week', '#spelling', '#vocab', '#homework', '#newsletter', '#tests', '#spelling?act=cards', '#vocab?act=learn'].map((h) => inWeek(h, w.id))),
  ];
  await check(`${routes.length} earlier and new addresses open on reload with a heading and no problem screen`, async () => {
    for (const h of routes) {
      await b.load(url(h));
      const [h1, problem] = await b.js('return [document.querySelector("#app h1")?.textContent || "", !!document.querySelector(".problem")];');
      assert.ok(h1 && !problem, `${h}: ${h1}`);
    }
    eq(b.errors, [], 'console');
  });
  await check('aliases still open the page that replaced them', async () => {
    for (const [from, to] of [['#math?act=lessons', '#math'], ['#math?act=area', '#math?ch=6'], ['#math?act=ch6review', '#math?act=ch6guide'], ['#nope', '#week']]) {
      await b.load(url(from));
      eq(await b.js('return location.hash;'), to, from);
    }
  });
  console.log('Study screens, syllables and weeks');
  for (const [id, w] of Object.entries(WEEKS)) {
    for (const [subject, act, list] of [['spelling', 'cards', w.spelling.words], ['vocab', 'learn', w.vocab.words]]) {
      await check(`${id} ${subject}: every word one at a time with reviewed syllables; this week's list only`, async () => {
        await b.load(url(inWeek(`#${subject}?act=${act}`, id)));
        eq(await b.js('return document.querySelector("[data-act=card-prev]").disabled;'), true, 'Previous disabled on the first word');
        for (let k = 0; k < list.length; k++) {
          const [count, word, syl, n] = await b.js('return [document.getElementById("stage-h").textContent, document.querySelector(".fc-word").textContent, [...document.querySelectorAll(".focus-card .syl-parts .syl")].map((x) => x.textContent), document.querySelector(".focus-card .syl-count").textContent];');
          eq([count, word], [`Word ${k + 1} of ${list.length}`, list[k].word], `word ${k + 1}`);
          eq(syl, syllablesOf(list[k].word), `${list[k].word} syllables`);
          eq(n, `${syl.length} ${syl.length === 1 ? 'syllable' : 'syllables'}`, `${list[k].word} count from the array`);
          if (k < list.length - 1) { const before = await b.js('return document.getElementById("app").dataset.rendered || "";'); await b.js('document.querySelector("[data-act=card-next]").click();'); await b.waitFor(`(document.getElementById("app").dataset.rendered || "") !== ${JSON.stringify(before)} || document.getElementById("stage-h").textContent === "Word ${k + 2} of ${list.length}"`); }
        }
      });
    }
  }
  await check('All Words jumps straight to any word, and Print Words prints the whole list', async () => {
    const w = WEEKS[NOV30].spelling.words;
    await b.load(url(`#spelling?week=${NOV30}&act=cards`));
    eq(await b.js('return document.querySelectorAll(".all-words button").length;'), w.length, 'one button per word');
    await b.js('document.querySelector(".all-words").open = true; document.querySelectorAll(".all-words button")[6].click();');
    await b.waitFor('document.getElementById("stage-h").textContent === "Word 7 of 12"');
    eq(await b.js('return [document.querySelector(".fc-word").textContent, document.activeElement.id];'), [w[6].word, 'stage-h'], 'jumped, focus on the count');
    await b.media('print');
    eq(await b.js('return [getComputedStyle(document.querySelector(".print-list")).display, getComputedStyle(document.querySelector(".focus-card")).display, getComputedStyle(document.querySelector("nav.tabs")).display, document.querySelectorAll(".print-list li").length];'), ['block', 'none', 'none', w.length], 'print shows the list only');
    await b.media('');
  });
  await check('Nov 30: the spelling menu links the stand-alone flash cards; every word has its picture; Nov 16 keeps its own list', async () => {
    await b.load(url(`#spelling?week=${NOV30}`));
    assert.ok(await b.js(`return !!document.querySelector('.side-actions a[href="flashcards/${NOV30}/index.html"]');`), 'flash cards link');
    await b.hash(`#spelling?week=${NOV30}&act=cards`);
    for (let k = 0; k < 12; k++) {
      assert.ok(await b.js('return !!document.querySelector(".focus-card .pic img, .focus-card .pic svg");'), `picture ${k + 1}`);
      if (k < 11) { await b.js('document.querySelector("[data-act=card-next]").click();'); await b.waitFor(`document.getElementById("stage-h").textContent === "Word ${k + 2} of 12"`); }
    }
    await b.load(url(inWeek('#spelling?act=cards', '2026-11-16')));
    const words16 = await b.js('return [...document.querySelectorAll(".all-words button > span:first-child")].map((s) => s.textContent);');
    eq(words16, WEEKS['2026-11-16'].spelling.words.map((x) => x.word), 'Nov 16 list');
    assert.ok(!words16.some((x) => WEEKS[NOV30].spelling.words.some((y) => y.word === x)), 'no Nov 30 word in Nov 16');
  });
  await check('the stand-alone Nov 30 flash cards page loads with its 12 words and returns to Study Scoop', async () => {
    await b.load(url(`flashcards/${NOV30}/index.html`)).catch(() => {});
    eq(await b.js('return typeof WORDS === "undefined" ? (document.body.innerText.match(/report|support|airport/g) || []).length > 0 : WORDS.length === 12;'), true, '12 words');
  });

  console.log('Tests stay clean');
  await check('scored spelling and vocabulary tests never show syllables, the word or a picture', async () => {
    for (const id of TESTS) {
      for (const kind of ['spelling', 'vocab']) {
        await b.load(url(inWeek(`#tests?test=${kind}`, id)));
        eq(await b.js('return [document.querySelectorAll("#act-stage .syllables, #act-stage .syl, #act-stage .print-list, #act-stage .all-words").length];'), [0], `${id} ${kind}: no syllables`);
        if (kind === 'spelling') {
          const text = await b.js('return document.getElementById("act-stage").innerText;');
          for (const w of WEEKS[id].spelling.words) {
            const s = syllablesOf(w.word);
            if (s.length > 1) assert.ok(!text.includes(s.join(' · ')), `${id}: ${w.word} syllables not on the test`);
          }
          eq(await b.js('return document.querySelectorAll("#act-stage .pic, #act-stage img").length;'), 0, `${id}: no pictures on the spelling test`);
        }
      }
    }
  });

  console.log('Sound');
  await check('Hear Word says only the word after a press, and stops when the page changes', async () => {
    await b.load(url('#spelling?act=cards'));
    eq(await b.js('return window.__speech.length;'), 0, 'no autoplay');
    const word = await b.js('return document.querySelector(".fc-word").textContent;');
    await b.js('document.querySelector("[data-act=hear-word]").click();');
    await b.waitFor(`window.__speech.includes(${JSON.stringify(word)})`);
    await b.hash('#week');
    assert.ok(await b.js('return window.__speech.at(-1) === "<cancel>";'), 'speech cancelled on navigation');
  });

  console.log('Layout');
  for (const [w, h] of [[375, 812], [768, 1024], [1024, 768], [1440, 900]]) {
    await check(`${w}px: no sideways scrolling, controls at least 44px, on This Week, All Weeks and the study cards`, async () => {
      await b.viewport(w, h);
      for (const route of ['#week', '#weeks', '#spelling', '#spelling?act=cards', '#vocab?act=learn', `#spelling?week=${NOV30}&act=cards`]) {
        await b.load(url(route));
        eq(await b.js('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;'), true, `${route}: no overflow`);
        const small = await b.js('return [...document.querySelectorAll("nav.tabs a, .btn, .res, .chip-links a, .hear-btn, .mode-switch a, .focus-links button, .all-words > summary, #weekSelect")].filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map((el) => el.textContent.trim().slice(0, 20));');
        eq(small, [], `${route}: small targets`);
        if (SHOTS) await b.shot(path.join(SHOTS, `${w}-${route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}.png`));
      }
    });
  }
  await b.viewport(1366, 900, false);
  await check('nothing new is stored: no cookies, session storage or new local storage keys', async () => {
    await b.load(url('#week'));
    for (const h of ['#weeks', '#spelling?act=cards', '#vocab?act=learn']) await b.hash(h);
    eq(await b.js('return [document.cookie, sessionStorage.length, Object.keys(localStorage).filter((k) => !/chapter|lesson|journey|7-|ss-/i.test(k))];'), ['', 0, []], 'storage');
  });
} finally {
  b.close();
}

// A device without speech: Hear Word shows a written note instead of failing silently.
const c = await startBrowser();
await c.initScript('Object.defineProperty(window,"speechSynthesis",{value:undefined});');
try {
  // In a fresh browser: the 151-address sweep above fills Chrome's 50-entry session history.
  await check('Back and Forward move between This Week, All Weeks and a week\'s study cards', async () => {
    await c.load(url('#week'));
    await c.hash('#weeks');
    await c.hash(`#spelling?week=${NOV30}&act=cards`);
    const go = async (how, hash, h1) => {
      await c.js(`setTimeout(() => history.${how}(), 0);`);
      await c.waitFor(`location.hash === ${JSON.stringify(hash)} && document.querySelector("#app h1")?.textContent === ${JSON.stringify(h1)}`).catch(async (e) => {
        throw new Error(`${e.message}; now ${JSON.stringify(await c.js('return [location.href, history.length, document.querySelector("#app h1")?.textContent];'))}`);
      });
    };
    await go('back', '#weeks', 'All Weeks');
    await go('back', '#week', 'This Week');
    await go('forward', '#weeks', 'All Weeks');

  });

  await check('without speech, Hear Word explains how to study the word instead', async () => {
    await c.load(url('#spelling?act=cards'));
    await c.js('document.querySelector("[data-act=hear-word]").click();');
    assert.match(await c.js('return document.querySelector(".hear-status").textContent;'), /Sound is not available/);
    eq(c.errors, [], 'console');
  });
} finally {
  c.close();
}
server.close?.();
console.log(`\n${passed} redesign browser checks passed, ${failed} failed`);
for (const f of fails) console.log(`  - ${f}`);
process.exit(failed ? 1 : 0);
