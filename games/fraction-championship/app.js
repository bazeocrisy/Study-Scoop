// Fraction Championship: screens and flow. Plain DOM built with createElement and text nodes only.
import * as M from './math.js';
import * as V from './voice.js';
import * as S from './store.js';
import * as B from './butterfly.js';
import { butterflySVG, barsSVG, missingSVG, placeholderSVG, s as sv } from './diagrams.js';

const main = document.getElementById('main');
const sheetRoot = document.getElementById('sheet-root');

/* ---------- tiny DOM helpers ---------- */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
/** Text with [[n/d]] tokens: stacked fractions on screen, words for screen readers. */
function rich(str) {
  const frag = document.createDocumentFragment();
  // A fraction keeps the punctuation right after it on the same line ("4/6." never wraps before the period).
  String(str).split(/(\[\[\d+\/\d+\]\][.,?!:;]?)/).forEach((part) => {
    const m = /^\[\[(\d+)\/(\d+)\]\]([.,?!:;]?)$/.exec(part);
    if (m) {
      const f = { n: +m[1], d: +m[2] };
      const fr = el('span', { class: 'fr', role: 'img', 'aria-label': M.fractionWords(f) }, el('span', { 'aria-hidden': 'true' }, m[1]), el('span', { 'aria-hidden': 'true' }, m[2]));
      frag.append(m[3] ? el('span', { class: 'nowrap' }, fr, m[3]) : fr);
    } else if (part) frag.append(part);
  });
  return frag;
}
/** The same text written for the ear. */
function speakable(str) {
  return String(str)
    .replace(/\[\[(\d+)\/(\d+)\]\]/g, (_, n, d) => M.fractionWords({ n: +n, d: +d }))
    .replace(/(\d+)\/(\d+)/g, (_, n, d) => M.fractionWords({ n: +n, d: +d }))
    .replace(/\s×\s/g, ' times ').replace(/\s=\s/g, ' equals ')
    .replace(/\s>\s/g, ' is greater than ').replace(/\s<\s/g, ' is less than ')
    .replace(/☐/g, ' blank ').replace(/\s+/g, ' ').trim();
}
const coachSays = (text) => V.say(speakable(text));
const icon = {
  play: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M7 4l13 8-13 8z', fill: 'currentColor' })),
  pause: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M6 4h4v16H6zM14 4h4v16h-4z', fill: 'currentColor' })),
  replay: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z', fill: 'currentColor' })),
  sound: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 9h4l5-4v14l-5-4H4zM16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })),
  mute: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 9h4l5-4v14l-5-4H4zM16 9l6 6M22 9l-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })),
  arrow: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 12h14M13 6l6 6-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6 })),
  trophy: () => sv('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, sv('path', { d: 'M14 6h20v10a10 10 0 0 1-20 0zM14 10H7a7 7 0 0 0 7 9M34 10h7a7 7 0 0 1-7 9M24 26v8M16 42h16l-2-8H18z', fill: 'none', stroke: '#F4C65B', 'stroke-width': 3, 'stroke-linejoin': 'round' })),
};

/* ---------- artwork (placeholders until approved art arrives) ---------- */
let ASSETS = {};
async function loadAssets() {
  try {
    const r = await fetch('fraction-championship/asset-manifest.json', { cache: 'no-store' });
    const j = await r.json();
    for (const a of j.assets) ASSETS[a.id] = a;
  } catch { ASSETS = {}; }
}
function art(id, ratio) {
  const a = ASSETS[id];
  const fig = el('figure', { class: `art ratio-${ratio.replace(':', '-')}`, 'data-asset': id });
  if (a && a.status === 'approved') {
    const img = el('img', { src: 'fraction-championship/' + a.file, alt: a.alt || '', width: a.width, height: a.height, loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { fig.replaceChildren(placeholderSVG(id, ratio), el('figcaption', { class: 'ph-tag' }, `${id} • artwork missing`)); });
    fig.append(img);
  } else fig.append(placeholderSVG(id, ratio), el('figcaption', { class: 'ph-tag' }, `${id} • artwork pending`));
  return fig;
}

/* ---------- curriculum map ---------- */
const SECTIONS = [
  { id: 'S1', no: 1, title: 'Math Vocabulary', blurb: 'All 13 test words, from numerator to number line.' },
  { id: 'S2', no: 2, title: 'Understanding Fractions', blurb: 'Equal parts of a whole, on bars and number lines.' },
  { id: 'S3', no: 3, title: 'Equivalent Fractions', blurb: 'Different names for the same amount.' },
  { id: 'S4', no: 4, title: 'Missing Numbers', blurb: 'Find the missing top or bottom number.' },
  { id: 'S5', no: 5, title: 'Same Denominator', blurb: 'Same-size pieces: count them.' },
  { id: 'S6', no: 6, title: 'Same Numerator', blurb: 'Same number of pieces: compare their size.' },
  { id: 'S7', no: 7, title: 'Butterfly Method', blurb: 'The teacher’s cheat code when nothing matches.', live: true },
  { id: 'S8', no: 8, title: 'Mixed Comparisons', blurb: 'Pick the right tool, then compare.' },
  { id: 'S9', no: 9, title: 'Word Problems', blurb: 'Fractions of same-size wholes in real stories.' },
];
const TEACH_REQUIRED = ['ex1', 'ex2', 'ex3'];

function status(id) {
  const sec = S.load().sections[id];
  if (!sec) return { teach: false, practice: false, first: null, mastered: false, fixes: 0, started: false };
  const practiceDone = M.S7_PRACTICE.every((q) => ['independent', 'assisted'].includes(sec.practice.log[q.id]?.result));
  return {
    teach: TEACH_REQUIRED.every((x) => sec.teach.seen?.[x]), practice: practiceDone, first: sec.test.first, mastered: !!(sec.test.first && sec.test.mastered),
    fixes: sec.test.first ? Object.values(sec.test.review).filter((r) => !r.mastered).length : 0, started: true,
  };
}
function nextPhase(id) {
  const st = status(id);
  if (!st.teach) return 'teach';
  if (!st.practice) return 'practice';
  if (!st.first) return 'test';
  return 'results';
}
const nickname = () => (S.load().nickname || '').trim();

/* ---------- voice dock ---------- */
const dock = document.getElementById('voice');
function drawDock() {
  const st = V.state();
  if (!st.supported) { dock.replaceChildren(el('span', { class: 'vnote' }, 'Voice is not available in this browser. Every word is on the screen.')); return; }
  if (!st.started) {
    dock.replaceChildren(el('button', { class: 'vbtn start', type: 'button', onclick: () => { V.start(); if (lastLine) coachSays(lastLine); } }, icon.sound(), 'Turn on Coach’s voice'));
    return;
  }
  const rate = el('select', { class: 'vsel', 'aria-label': 'Speaking speed', onchange: (e) => V.setRate(e.target.value) },
    ...[['0.8', 'Slower'], ['0.95', 'Normal'], ['1.1', 'Faster']].map(([v, t]) => el('option', { value: v, selected: Math.abs(st.rate - v) < 0.01 || null }, t)));
  const voices = V.voices();
  const pickVoice = voices.length > 1 ? el('select', { class: 'vsel', 'aria-label': 'Coach’s voice', onchange: (e) => V.setVoice(e.target.value) },
    ...voices.map((v) => el('option', { value: v.voiceURI, selected: v.voiceURI === st.voiceURI || null }, v.name.replace(/^(Microsoft|Google)\s*/, '').slice(0, 24)))) : null;
  dock.replaceChildren(
    el('button', { class: 'vbtn', type: 'button', 'aria-label': st.paused ? 'Resume' : 'Pause', title: st.paused ? 'Resume' : 'Pause', onclick: () => V.togglePause(), disabled: st.muted || null }, st.paused ? icon.play() : icon.pause()),
    el('button', { class: 'vbtn', type: 'button', 'aria-label': 'Say it again', title: 'Say it again', onclick: () => { if (lastLine) coachSays(lastLine); }, disabled: st.muted || null }, icon.replay()),
    el('button', { class: 'vbtn', type: 'button', 'aria-pressed': String(st.muted), 'aria-label': 'Mute Coach', title: st.muted ? 'Sound off' : 'Sound on', onclick: () => { V.setMuted(!st.muted); if (st.muted && lastLine) coachSays(lastLine); } }, st.muted ? icon.mute() : icon.sound()),
    rate, pickVoice);
}
let lastLine = '';
let lastDockKey = '';
V.onChange((st) => { const k = [st.started, st.muted, st.paused, st.rate, st.voiceURI, V.voices().length].join('|'); if (k !== lastDockKey) { lastDockKey = k; drawDock(); } });
/** Show and say a coach line. */
function speak(text) { lastLine = text; coachSays(text); }

/* ---------- page frame ---------- */
function show(...kids) {
  closeSheet(true);
  main.replaceChildren(...kids, footer());
  window.scrollTo(0, 0);
  const h = main.querySelector('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}
function footer() {
  return el('footer', { class: 'foot' }, el('div', { class: 'wrap' },
    S.persistent ? 'Progress is saved only in this browser. Nothing is sent anywhere.' : 'This browser is not letting the page save progress, so it will be kept only until you close this page.',
    ' ', el('a', { href: '#/parent' }, 'Grown-up report'), ' · ', el('a', { href: '#/print/butterfly' }, 'Printable butterfly sheet')));
}
function pennant(no) {
  return sv('svg', { viewBox: '0 0 92 64', class: 'pennant', 'aria-hidden': 'true' },
    sv('path', { d: 'M4 4 L88 32 L4 60 Z', fill: '#F4C65B' }), sv('path', { d: 'M4 4 V60', stroke: '#132B47', 'stroke-width': 6 }),
    sv('text', { x: 34, y: 42, 'font-size': 30, 'font-weight': 800, fill: '#132B47', 'text-anchor': 'middle', 'font-family': 'Barlow Condensed, sans-serif' }, no));
}

/* ---------- HOME ---------- */
function home() {
  document.title = 'Fraction Championship · Study Scoop';
  const name = nickname();
  const input = el('input', { id: 'nick', type: 'text', maxlength: 16, autocomplete: 'off', value: name, placeholder: 'Your name' });
  input.addEventListener('change', () => { S.load().nickname = input.value.replace(/[^\p{L}\p{N} '\-]/gu, '').slice(0, 16); S.save(); home(); });
  const hero = el('section', { class: 'hero on-dark', 'aria-labelledby': 'hero-h' },
    el('div', { class: 'hero-copy' },
      el('span', { class: 'testday' }, 'Topic 8 test · Monday, December 14'),
      el('p', { class: 'eyebrow' }, name ? `${name}’s road to Monday` : 'Road to Monday'),
      el('h1', { id: 'hero-h' }, 'Fraction', el('span', { class: 'gold' }, 'Championship')),
      el('p', { class: 'lede' }, 'Equivalent fractions and comparing fractions, one inning at a time, with Coach Scoop.'),
      el('p', { class: 'motto' }, 'Don’t just memorize it. Master it.'),
      el('div', { class: 'actions' },
        el('a', { class: 'btn gold', href: '#/play' }, 'Play ball', icon.arrow()),
        el('a', { class: 'btn ghost', href: '#/dugout' }, 'See all innings')),
      el('label', { class: 'player', for: 'nick' }, 'Who’s up to bat? (kept on this device only)', input)),
    el('div', { class: 'hero-art' }, art('championship-hero', '16:9')));
  show(hero, scoreboard(), howItWorks());
  speak(`Welcome${name ? ', ' + name : ''}! I'm Coach Scoop. Press Play ball and we'll get ready for Monday's fraction test together.`);
}
function scoreboard() {
  const cells = SECTIONS.map((x) => {
    const st = status(x.id);
    const v = st.mastered ? '✓' : x.live ? (st.first ? '…' : st.started ? '•' : '–') : '·';
    return { x, st, v };
  });
  const firsts = cells.map(({ x, st }) => (st.first ? String(st.first.score) : x.live ? '–' : '·'));
  const mastered = cells.filter((c) => c.st.mastered).length;
  const g = el('div', { class: 'sb-grid', role: 'table', 'aria-label': 'Scoreboard: innings 1 to 9 and the final' },
    el('div', { class: 'h lbl', role: 'columnheader' }, 'Inning'), ...SECTIONS.map((x) => el('div', { class: 'h', role: 'columnheader' }, x.no)), el('div', { class: 'h final', role: 'columnheader' }, 'Final'),
    el('div', { class: 'lbl', role: 'rowheader' }, 'Mastered'),
    ...cells.map(({ x, st, v }) => x.live
      ? el('a', { class: 'c ' + (st.mastered ? 'done' : st.started ? 'part' : ''), href: `#/${x.id.toLowerCase()}`, role: 'cell', 'aria-label': `Inning ${x.no}, ${x.title}: ${st.mastered ? 'mastered' : st.started ? 'in progress' : 'not started'}` }, v)
      : el('div', { class: 'c', role: 'cell', 'aria-label': `Inning ${x.no}: opens after review` }, v)),
    el('div', { class: 'c final', role: 'cell', 'aria-label': 'Final: unlocks after all nine innings are mastered' }, lockGlyph()),
    el('div', { class: 'lbl', role: 'rowheader' }, 'First try'),
    ...firsts.map((f, i) => el('div', { class: 'c' + (f !== '·' && f !== '–' ? ' part' : ''), role: 'cell', 'aria-label': `Inning ${i + 1} first try: ${f === '·' || f === '–' ? 'none yet' : f + ' of 10'}` }, f)),
    el('div', { class: 'c final', role: 'cell' }, '–'));
  return el('section', { class: 'scoreboard on-dark', 'aria-label': 'Scoreboard' }, el('div', { class: 'wrap' },
    el('p', { class: 'sb-cap' }, el('b', {}, `${mastered} of 9 innings mastered`), el('span', {}, 'First try = questions right out of 10 the first time. It never changes.')), g));
}
function lockGlyph() {
  return sv('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' }, sv('rect', { x: 5, y: 11, width: 14, height: 10, fill: 'none', stroke: '#F4C65B', 'stroke-width': 2.4 }), sv('path', { d: 'M8 11V8a4 4 0 0 1 8 0v3', fill: 'none', stroke: '#F4C65B', 'stroke-width': 2.4 }));
}
function howItWorks() {
  const col = (n, t, p) => el('div', { class: 'col' }, el('div', { class: 'num' }, n), el('h3', {}, t), el('p', {}, p));
  return el('section', { class: 'how', 'aria-labelledby': 'how-h' }, el('div', { class: 'wrap how-grid' },
    el('div', {}, el('p', { class: 'eyebrow' }, 'Every inning'), el('h2', { id: 'how-h' }, 'Learn it. Practice it. Prove it.')),
    col('01', 'Teach', 'Coach Scoop shows each idea with exact pictures and asks you one small question at a time.'),
    col('02', 'Practice', 'Ten problems. Stuck? Press the ? and Coach works through that exact problem with you.'),
    col('03', 'Mastery test', 'Ten new problems on your own. Fix any misses, then prove it on a fresh one.')));
}

/* ---------- DUGOUT ---------- */
function diamondMap() {
  const W = 520, H = 470, home = [260, 420], first = [440, 250], second = [260, 80], third = [80, 250];
  const path = [home, first, second, third, home];
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = path.slice(1).reduce((s, p, i) => s + segLen(path[i], p), 0);
  const at = (t) => { let d = t * total; for (let i = 0; i < 4; i++) { const L = segLen(path[i], path[i + 1]); if (d <= L) { const k = d / L; return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]; } d -= L; } return home; };
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diamond', role: 'group', 'aria-label': 'Season map: nine innings around the bases, the championship on the mound' },
    sv('defs', {}, sv('pattern', { id: 'mow', width: 36, height: 36, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, sv('rect', { width: 18, height: 36, fill: '#1C5842' }), sv('rect', { x: 18, width: 18, height: 36, fill: '#174D39' }))),
    sv('path', { d: `M260 460 L10 210 A 300 300 0 0 1 510 210 Z`, fill: 'url(#mow)' }),
    sv('path', { d: 'M260 440 L460 250 L260 60 L60 250 Z', fill: '#B98A55' }),
    sv('path', { d: 'M260 400 L400 250 L260 110 L120 250 Z', fill: 'url(#mow)' }),
    sv('path', { d: 'M260 420 L440 250 L260 80 L80 250 Z', fill: 'none', stroke: '#FFF8E8', 'stroke-width': 4 }),
    sv('circle', { cx: 260, cy: 250, r: 40, fill: '#B98A55' }));
  const fin = sv('a', { href: '#/dugout', 'aria-label': 'Championship: 50 questions, unlocks after all nine innings' },
    sv('circle', { cx: 260, cy: 250, r: 30, fill: '#132B47', stroke: '#F4C65B', 'stroke-width': 3 }),
    sv('path', { d: 'M248 236h24v10a12 12 0 0 1-24 0zM260 258v6M252 268h16', fill: 'none', stroke: '#F4C65B', 'stroke-width': 3 }));
  svg.append(fin);
  SECTIONS.forEach((x, i) => {
    const [cx, cy] = at((i + 1) / 10), st = status(x.id);
    const fill = st.mastered ? '#F4C65B' : x.live ? '#FFF8E8' : '#2B4B3D';
    const g = sv(x.live ? 'a' : 'g', x.live ? { href: `#/${x.id.toLowerCase()}`, 'aria-label': `Inning ${x.no}: ${x.title}` } : { 'aria-label': `Inning ${x.no}: ${x.title}, opens after review`, role: 'img' },
      sv('rect', { x: cx - 19, y: cy - 19, width: 38, height: 38, transform: `rotate(45 ${cx} ${cy})`, fill, stroke: x.live ? '#132B47' : '#FFF8E8', 'stroke-width': x.live ? 4 : 2, 'stroke-opacity': x.live ? 1 : 0.5, class: 'stop-ring' }),
      sv('text', { x: cx, y: cy + 9, 'font-size': 26, 'font-weight': 800, 'text-anchor': 'middle', fill: x.live || st.mastered ? '#132B47' : '#FFF8E8', 'fill-opacity': x.live ? 1 : 0.7, 'font-family': 'Barlow Condensed, sans-serif' }, x.no));
    svg.append(g);
  });
  return el('div', { class: 'diamond-wrap' }, svg,
    el('div', { class: 'diamond-legend' }, el('span', {}, el('i', { style: 'background:#FFF8E8' }), 'Ready'), el('span', {}, el('i', { style: 'background:#F4C65B' }), 'Mastered'), el('span', {}, el('i', { style: 'background:#2B4B3D' }), 'Opens after review')));
}
function dugout() {
  document.title = 'All innings · Fraction Championship';
  const list = el('ol', { class: 'innings' }, ...SECTIONS.map((x) => {
    const st = status(x.id);
    if (!x.live) return el('li', { class: 'inning later' }, el('div', { class: 'no', 'aria-hidden': 'true' }, x.no),
      el('div', {}, el('h3', {}, el('span', { class: 'sr' }, `Inning ${x.no}: `), x.title), el('div', { class: 'meta' }, x.blurb), el('span', { class: 'state' }, 'Opens after the Butterfly review')));
    const label = st.mastered ? 'Mastered' : st.first ? `Fix ${st.fixes} to master` : st.started ? 'In progress' : 'Ready';
    return el('li', { class: 'inning live' }, el('div', { class: 'no', 'aria-hidden': 'true' }, x.no),
      el('div', {}, el('h3', {}, el('span', { class: 'sr' }, `Inning ${x.no}: `), x.title), el('div', { class: 'meta' }, x.blurb), el('span', { class: 'state ' + (st.mastered ? 'done' : 'go') }, label)),
      el('a', { class: 'btn small go', href: `#/${x.id.toLowerCase()}` }, st.mastered ? 'Review' : st.started ? 'Keep going' : 'Start', icon.arrow()));
  }));
  const final = el('div', { class: 'final-row on-dark' }, icon.trophy(), el('div', {}, el('h3', {}, 'The Championship'), el('div', { class: 'meta' }, '50 mixed questions, on your own. Unlocks when all nine innings are mastered.')), el('span', { class: 'tag', style: 'color:#F4C65B' }, 'Locked'));
  show(el('section', { class: 'page-head on-dark' }, el('div', { class: 'wrap' }, el('p', { class: 'eyebrow' }, 'The dugout'), el('div', { class: 'row' }, el('h1', {}, 'Nine innings to Monday'), el('a', { class: 'btn gold', href: '#/play' }, 'Play ball: next step', icon.arrow())),
    el('p', {}, 'Pick any inning, or press Play ball and Coach will take you to the next step. This review build has Inning 7, the Butterfly Method, ready to play.'))),
  el('div', { class: 'wrap dugout' }, diamondMap(), el('div', {}, list, final)));
  speak('This is the dugout. Inning seven, the Butterfly Method, is ready. Pick it, or press Play ball.');
}

/* ---------- SECTION FRAME ---------- */
function secHead(x, phase) {
  const st = status(x.id);
  const ph = (key, label, done) => el('a', { class: 'phase', href: `#/${x.id.toLowerCase()}/${key}`, 'aria-current': phase === key ? 'page' : null }, el('span', { class: 'base' + (done ? ' done' : '') }), label, done ? el('span', { class: 'sr' }, ' (done)') : null);
  return el('section', { class: 'sec-head on-dark' }, el('div', { class: 'wrap' }, pennant(x.no),
    el('div', {}, el('p', { class: 'eyebrow' }, `Inning ${x.no} of 9`), el('h1', {}, x.title)),
    el('nav', { class: 'phases', 'aria-label': 'Inning steps' }, ph('teach', 'Teach', st.teach), ph('practice', 'Practice', st.practice), ph('test', 'Mastery test', st.mastered))));
}
const S7 = SECTIONS[6];
function coachCol(asset = 'coach-teaching') {
  return el('aside', { class: 'coach-col', 'aria-label': 'Coach Scoop' }, art(asset, '1:1'), el('div', { class: 'coach-name' }, 'Coach Scoop'));
}

/* ---------- step runner (Teach and the ? tutor) ---------- */
/**
 * Runs tutor steps one at a time in `host`. Each step asks one thing and waits. Wrong answers get a reason
 * and a stronger cue each time (picture, then demonstration, then the model to copy), never a bare "try again".
 */
function runSteps(host, steps, { label, onDone, doneLabel = 'Done', intro } = {}) {
  const st = {};
  let i = 0;
  function draw() {
    const step = steps[i];
    let tries = 0;
    const dots = el('span', { class: 'steps-dots', 'aria-label': `Step ${i + 1} of ${steps.length}` }, ...steps.map((_, k) => el('i', { class: k < i ? 'on' : k === i ? 'now' : '' })));
    const sayBox = el('div', { class: 'say', 'aria-live': 'polite' }, el('div', {}, el('span', { class: 'who' }, 'Coach Scoop'), rich(i === 0 && intro ? intro + ' ' + step.coach : step.coach)));
    const visual = el('div', { class: 'visual' }, step.visual ? step.visual(st) : null);
    const fb = el('div', { 'aria-live': 'polite' });
    const nextBtn = el('button', { class: 'btn gold', type: 'button', onclick: () => { if (i < steps.length - 1) { i++; draw(); } else onDone?.(); } }, i < steps.length - 1 ? 'Next' : doneLabel, icon.arrow());
    const foot = el('div', { class: 'actions-row' });
    const body = el('div', { class: 'board-body' }, sayBox, visual);
    if (step.ask) {
      const answer = (v) => {
        if (String(v).trim() === '') return;
        if (String(v).trim() === String(step.ask.answer)) {
          const msg = step.done ? step.done(st) : 'Yes!';
          const lead = /^(Yes|Right)\b/.test(msg) ? '' : 'Yes! ';
          fb.replaceChildren(el('p', { class: 'fb ok' }, lead ? el('b', {}, lead) : null, rich(msg)));
          if (step.visual) visual.replaceChildren(step.visual(st));
          lock(); foot.replaceChildren(el('span', { class: 'grow' }), nextBtn); nextBtn.focus();
          speak(lead + msg);
        } else {
          tries++;
          const w = step.wrong ? step.wrong(v, tries) : { coach: 'Look at the picture again.' };
          fb.replaceChildren(el('p', { class: 'fb notyet' }, el('b', {}, 'Not yet. '), rich(w.coach)));
          if (w.visual) visual.replaceChildren(w.visual(st));
          speak('Not yet. ' + w.coach);
        }
      };
      const { input, lock } = askInput(step.ask, answer);
      const hint = el('button', { class: 'help', type: 'button', 'aria-label': 'Help with this step', onclick: () => {
        const h = step.hint ? step.hint(st) : step.ask.type === 'number' && step.wrong ? step.wrong(-1, Math.max(2, tries + 1)) : { coach: 'Look at the numbers with rings around them in the picture, then answer: ' + step.coach };
        fb.replaceChildren(el('p', { class: 'fb info' }, el('b', {}, 'Coach’s tip: '), rich(h.coach)));
        if (h.visual) visual.replaceChildren(h.visual(st));
        speak(h.coach);
      } }, '?');
      body.append(input, fb);
      foot.append(el('span', { class: 'help-wrap' }, hint, 'Help with this step'));
    } else { body.append(fb); foot.append(el('span', { class: 'grow' }), nextBtn); }
    body.append(foot);
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, label || 'Let’s work it out'), dots), body));
    speak(i === 0 && intro ? intro + ' ' + step.coach : step.coach);
  }
  draw();
}
/** Choice buttons or a number box. Calls `onAnswer(value)`; returns { input, lock }. */
function askInput(ask, onAnswer, { pick = false } = {}) {
  if (ask.type === 'number') {
    const id = 'n' + Math.random().toString(36).slice(2, 8);
    const box = el('input', { id, type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', maxlength: 3, 'aria-label': 'Your answer' });
    const go = el('button', { class: 'btn', type: 'button', onclick: () => onAnswer(box.value) }, pick ? 'Save answer' : 'Check');
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') onAnswer(box.value); });
    box.addEventListener('input', () => { box.value = box.value.replace(/\D/g, '').slice(0, 3); });
    setTimeout(() => box.focus({ preventScroll: true }), 30);
    return { input: el('div', { class: 'numrow' }, el('label', { for: id }, 'Your answer:'), box, go), lock: () => { box.disabled = true; go.disabled = true; }, box };
  }
  const sym = ask.options.every((o) => o.sub);
  const btns = ask.options.map((o) => el('button', { class: 'choice', type: 'button', 'aria-pressed': 'false', 'data-v': o.v, onclick: () => { btns.forEach((b) => b.setAttribute('aria-pressed', String(b === bEl(o.v)))); onAnswer(o.v); } },
    sym ? [el('span', { class: 'big', 'aria-hidden': 'true' }, o.label), el('span', { class: 'sub' }, o.sub)] : rich(o.label)));
  const bEl = (v) => btns.find((b) => b.dataset.v === v);
  return { input: el('div', { class: 'choices' + (sym ? ' sym' : ''), role: 'group', 'aria-label': 'Choices' }, ...btns), lock: () => btns.forEach((b) => { b.disabled = true; }), btns };
}

/* ---------- TEACH ---------- */
function teach() {
  const sec = S.section('S7');
  sec.teach.seen = sec.teach.seen || {};
  let cur = Math.min(sec.teach.step || 0, B.TEACH.length - 1);
  document.title = 'Teach · Butterfly Method · Fraction Championship';
  const tabs = el('div', { class: 'ex-tabs', role: 'tablist', 'aria-label': 'Worked examples' });
  const host = el('div');
  function draw() {
    tabs.replaceChildren(...B.TEACH.map((ex, k) => el('button', { class: 'ex-tab', type: 'button', role: 'tab', 'aria-current': String(k === cur), 'aria-selected': String(k === cur), onclick: () => { cur = k; sec.teach.step = k; S.save(); draw(); } },
      k === 0 ? 'Start' : `Example ${k}`, el('span', { class: 'sr' }, `: ${ex.title}`), sec.teach.seen[ex.id] ? el('span', { class: 'ck', 'aria-label': 'done' }, '✓') : null)));
    const ex = B.TEACH[cur];
    runSteps(host, ex.steps, { label: cur === 0 ? 'Warm-up' : `Example ${cur}: ${ex.title}`, doneLabel: cur < B.TEACH.length - 1 ? 'Next example' : 'Go to practice',
      onDone: () => {
        sec.teach.seen[ex.id] = true; S.save();
        if (cur < B.TEACH.length - 1) { cur++; sec.teach.step = cur; S.save(); draw(); window.scrollTo(0, 0); }
        else location.hash = '#/s7/practice';
      } });
  }
  show(secHead(S7, 'teach'), el('div', { class: 'wrap stage' }, coachCol(), el('div', {}, tabs, host)));
  draw();
}

/* ---------- ? TUTOR SHEET ---------- */
let sheetOpen = null;
function openSheet(q, { onClose, reason, trigger } = {}) {
  const prevFocus = trigger || document.activeElement;
  const P = B.prompt(q);
  const host = el('div');
  const close = () => { closeSheet(); prevFocus?.focus?.(); onClose?.(); };
  const scrim = el('div', { class: 'sheet-scrim', onclick: close });
  const panel = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-h' },
    el('div', { class: 'sheet-head' }, el('h2', { id: 'sheet-h', class: 'grow' }, 'Coach Scoop: let’s solve it'), el('button', { class: 'btn small gold', type: 'button', onclick: close }, 'Back to my question')),
    el('div', { class: 'sheet-body' }, el('div', { class: 'your-q' }, el('b', {}, 'Your question:'), rich(P.text)), host));
  sheetRoot.replaceChildren(scrim, panel);
  sheetOpen = { close };
  document.body.style.overflow = 'hidden';
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { const f = [...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href]')]; if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  runSteps(host, B.tutorFor(q), { label: 'Step by step', doneLabel: 'Back to my question', intro: reason, onDone: close });
  panel.querySelector('.sheet-head button').focus();
}
function closeSheet(silent) {
  if (!sheetOpen) return;
  sheetOpen = null; sheetRoot.replaceChildren(); document.body.style.overflow = '';
  if (!silent) V.stop();
}

/* ---------- PRACTICE ---------- */
function practice() {
  const sec = S.section('S7');
  const pr = sec.practice;
  if (!pr.run) { pr.run = M.S7_PRACTICE.map((q) => ({ ...q })); pr.idx = 0; S.save(); }
  document.title = 'Practice · Butterfly Method · Fraction Championship';
  const host = el('div');
  show(secHead(S7, 'practice'), el('div', { class: 'wrap stage' }, coachCol(), host));
  drawItem();

  function drawItem() {
    if (pr.idx >= pr.run.length) return summary();
    const q = pr.run[pr.idx], P = B.prompt(q);
    const log = pr.log[q.id] || (pr.log[q.id] = { result: null, helpOpens: 0, tries: 0 });
    const isFresh = !!q.fresh;
    let answered = log.result === 'independent' || log.result === 'assisted';
    const origCount = M.S7_PRACTICE.length;
    const num = isFresh ? 'Fresh one' : `Problem ${M.S7_PRACTICE.findIndex((x) => x.id === q.id) + 1} of ${origCount}`;
    const fb = el('div', { 'aria-live': 'polite' });
    const foot = el('div', { class: 'actions-row' });
    const nextBtn = el('button', { class: 'btn gold', type: 'button', onclick: () => { pr.idx++; S.save(); drawItem(); host.scrollIntoView?.({ block: 'start' }); } }, 'Next', icon.arrow());
    const helpBtn = el('button', { class: 'help', type: 'button', 'aria-label': 'Help: Coach works through this problem with you', onclick: () => {
      log.helpOpens++; S.save();
      openSheet(q, { trigger: helpBtn, onClose: () => { helpNote.replaceChildren(el('span', {}, 'Now answer it yourself.')); speak('Now you answer the question.'); } });
    } }, '?');
    const helpNote = el('span', {}, isFresh && !answered ? 'On your own first. Help opens after you answer.' : 'Stuck? Press ? for step-by-step help.');
    const helpWrap = el('span', { class: 'help-wrap' }, isFresh && !answered ? null : helpBtn, helpNote);
    const check = (v) => {
      if (answered || String(v).trim() === '') return;
      log.tries++;
      if (B.isCorrect(q, v)) {
        answered = true;
        const indep = log.tries === 1 && log.helpOpens === 0;
        log.result = indep ? 'independent' : 'assisted';
        lock();
        let msg, tag;
        if (indep) { msg = isFresh ? 'That one was all you. Independent!' : 'Right on the first try, on your own!'; tag = el('span', { class: 'tag indep' }, 'On your own'); }
        else {
          tag = el('span', { class: 'tag assist' }, 'With help');
          const fresh = freshFor(q);
          if (fresh) { pr.run.splice(pr.idx + 1, 0, fresh); msg = 'You got it with help. Next comes a fresh one like it, so you can do it on your own.'; }
          else msg = 'You got it with help.';
        }
        S.save();
        fb.replaceChildren(el('p', { class: 'fb ok' }, el('b', {}, 'Yes! '), tag, ' ', rich(msg)));
        if (q.kind === 'compare' || q.kind === 'greater' || q.kind === 'shortcut') { const p = M.butterfly(q.L, q.R); vis.replaceChildren(butterflySVG(q.L, q.R, { left: p.left, right: p.right, symbol: M.symbolFor(q.L, q.R) })); }
        if (isFresh) helpWrap.replaceChildren(helpBtn, el('span', {}, 'Want to see how? Press ?'));
        foot.replaceChildren(helpWrap, el('span', { class: 'grow' }), nextBtn); nextBtn.focus();
        speak('Yes! ' + msg);
      } else {
        log.result = 'missed'; S.save();
        const why = B.feedback(q, v);
        fb.replaceChildren(el('p', { class: 'fb notyet' }, el('b', {}, 'Not yet. '), rich(why), ' ', el('span', {}, 'Try again, or press ? and we’ll do it together.')));
        if (isFresh) helpWrap.replaceChildren(helpBtn, el('span', {}, 'Press ? for step-by-step help.'));
        speak('Not yet. ' + why + ' Try again, or press the question mark and we will do it together.');
      }
    };
    const { input, lock } = askInput(P.input, check);
    const vis = el('div', { class: 'visual' }, P.visual());
    foot.append(helpWrap);
    host.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'board-top' }, el('span', {}, 'Practice'), el('span', { class: 'count' }, num), isFresh ? el('span', { class: 'tag fresh', style: 'color:#F4C65B' }, 'Your turn') : null),
      el('div', { class: 'board-body' }, el('p', { class: 'question', id: 'q-text' }, rich(P.text)), vis, input, fb, foot)));
    if (answered) { lock(); fb.replaceChildren(el('p', { class: 'fb info' }, 'You already finished this one.')); foot.replaceChildren(helpWrap, el('span', { class: 'grow' }), nextBtn); }
    speak((isFresh ? 'Your turn, on your own. ' : '') + P.text);
  }
  function freshFor(q) {
    const origin = q.id.split('~')[0];
    const count = pr.run.filter((x) => x.id.startsWith(origin + '~')).length;
    if (count >= 3) return null;
    return M.freshLike({ ...q, id: origin }, hash(origin) + count * 7919 + 17, [...M.S7_PRACTICE, ...M.S7_TEST, ...pr.run]);
  }
  function summary() {
    const orig = M.S7_PRACTICE.map((q) => pr.log[q.id]?.result);
    const indep = orig.filter((r) => r === 'independent').length;
    const fresh = pr.run.filter((q) => q.fresh);
    const freshIndep = fresh.filter((q) => pr.log[q.id]?.result === 'independent').length;
    const helps = Object.values(pr.log).reduce((s, l) => s + l.helpOpens, 0);
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, 'Practice complete')),
      el('div', { class: 'board-body' },
        el('div', { class: 'result-band' }, el('div', {}, el('div', { class: 'k' }, 'On your own, first try'), el('div', { class: 'v' }, indep, el('small', {}, ` / ${orig.length}`))),
          el('div', {}, el('div', { class: 'k' }, 'Fresh ones on your own'), el('div', { class: 'v' }, freshIndep, el('small', {}, ` / ${fresh.length}`))),
          el('div', {}, el('div', { class: 'k' }, 'Times you used ?'), el('div', { class: 'v' }, helps))),
        el('p', {}, 'Practice is where we learn, so help is a good thing here. The mastery test is next: ten new problems, on your own.'),
        el('div', { class: 'actions-row' }, el('button', { class: 'btn ghost', type: 'button', onclick: () => { pr.run = null; pr.log = {}; pr.idx = 0; S.save(); practice(); } }, 'Practice again'), el('span', { class: 'grow' }),
          el('a', { class: 'btn gold', href: '#/s7/test' }, 'Take the mastery test', icon.arrow())))));
    speak(`Practice complete. You did ${indep} of ${orig.length} on your own on the first try. Next is the mastery test.`);
  }
}
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ---------- MASTERY TEST ---------- */
function test() {
  const sec = S.section('S7');
  if (sec.test.first) { location.replace('#/s7/results'); return; }
  if (!sec.test.draft) { sec.test.draft = { answers: {}, idx: 0 }; S.save(); }
  const d = sec.test.draft, items = M.S7_TEST;
  document.title = 'Mastery test · Butterfly Method · Fraction Championship';
  const host = el('div');
  show(secHead(S7, 'test'), el('div', { class: 'wrap stage solo' }, host));
  draw();
  function draw() {
    const q = items[d.idx], P = B.prompt(q), n = d.idx + 1, cur = d.answers[q.id];
    const bases = el('div', { class: 'bases', role: 'group', 'aria-label': 'Questions' }, ...items.map((x, k) => el('button', { type: 'button', class: d.answers[x.id] != null ? 'filled' : '', 'aria-current': String(k === d.idx), 'aria-label': `Question ${k + 1}${d.answers[x.id] != null ? ', answered' : ''}`, onclick: () => { d.idx = k; S.save(); draw(); } }, el('span'))));
    const save = (v) => { if (String(v).trim() === '') return; d.answers[q.id] = String(v).trim(); S.save(); saved.textContent = 'Saved.'; bases.children[d.idx].classList.add('filled'); };
    const saved = el('span', { class: 'neutral-note', 'aria-live': 'polite' });
    const { input, btns, box } = askInput(P.input, save, { pick: true });
    if (cur != null) { if (btns) btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === cur))); if (box) box.value = cur; }
    const blanks = items.filter((x) => d.answers[x.id] == null).map((x) => items.indexOf(x) + 1);
    const last = d.idx === items.length - 1;
    const submit = el('button', { class: 'btn gold', type: 'button', onclick: () => {
      const b = items.filter((x) => d.answers[x.id] == null).map((x) => items.indexOf(x) + 1);
      if (b.length) { guard.replaceChildren(el('p', { class: 'notice warn' }, `Answer every question before you turn it in. Still blank: ${b.map((k) => 'question ' + k).join(', ')}.`)); return; }
      S.recordFirstAttempt(sec, items, d.answers, B.isCorrect);
      location.hash = '#/s7/results';
    } }, 'Turn in my test');
    const guard = el('div', { 'aria-live': 'polite' });
    host.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'board-top' }, el('span', {}, 'Mastery test · on your own'), el('span', { class: 'count' }, `Question ${n} of ${items.length}`)),
      el('div', { class: 'board-body' },
        el('div', { class: 'test-head' }, bases, el('button', { class: 'btn small ghost', type: 'button', onclick: () => V.say(B.neutralSpeech(q, n)) }, icon.replay(), 'Read it to me')),
        el('p', { class: 'question' }, rich(P.text)), el('div', { class: 'visual' }, P.visual()), input, saved,
        el('div', { class: 'actions-row' },
          el('button', { class: 'btn ghost', type: 'button', disabled: d.idx === 0 || null, onclick: () => { d.idx--; S.save(); draw(); } }, 'Back'),
          el('span', { class: 'grow neutral-note' }, `No help on the test. Take your time; there is no timer. ${blanks.length ? blanks.length + ' left to answer.' : 'All answered.'}`),
          last ? submit : el('button', { class: 'btn', type: 'button', onclick: () => { d.idx++; S.save(); draw(); } }, 'Next', icon.arrow())),
        guard)));
    // Test mode: read the question and choices only. Never a hint.
    lastLine = '';
    V.say(B.neutralSpeech(q, n));
  }
}

/* ---------- RESULTS + FIX IT ---------- */
function results() {
  const sec = S.section('S7');
  if (!sec.test.first) { location.replace('#/s7/test'); return; }
  const f = sec.test.first;
  const rev = sec.test.review;
  const fixed = Object.values(rev).filter((r) => r.mastered).length;
  const masteredCount = f.score + fixed;
  document.title = 'Results · Butterfly Method · Fraction Championship';
  const all = masteredCount === f.of;
  const list = el('ol', { class: 'fixlist' }, ...f.missed.map((id) => {
    const q = M.S7_TEST.find((x) => x.id === id), r = rev[id];
    const stage = r.mastered ? 'Mastered on a fresh question, on your own.' : { fresh: 'Step 3 of 3: a fresh one on your own.', retry: 'Step 2 of 3: try your question again.' }[r.phase] || 'Step 1 of 3: learn it with Coach.';
    return el('li', {}, el('div', {}, el('div', { class: 'q' }, rich(B.prompt(q).text)), el('div', { class: 'st' }, r.mastered ? el('span', { class: 'tag indep' }, 'Mastered') : null, ' ', stage)),
      r.mastered ? el('span') : el('a', { class: 'btn small gold', href: `#/s7/fix/${id}` }, 'Fix it', icon.arrow()));
  }));
  show(secHead(S7, 'test'), el('div', { class: 'wrap stage' }, coachCol(all ? 'coach-encouraging' : 'coach-teaching'), el('div', {},
    el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, 'Mastery test results')),
      el('div', { class: 'board-body' },
        el('div', { class: 'result-band' },
          el('div', {}, el('div', { class: 'k' }, 'First try (kept for good)'), el('div', { class: 'v' }, f.score, el('small', {}, ` / ${f.of}`))),
          el('div', {}, el('div', { class: 'k' }, 'Mastered now'), el('div', { class: 'v' }, masteredCount, el('small', {}, ` / ${f.of}`))),
          el('div', {}, el('div', { class: 'k' }, 'Inning 7'), el('div', { class: 'v', style: 'font-size:34px;padding-top:12px' }, all ? 'Mastered' : `${f.of - masteredCount} to fix`))),
        all ? el('div', {}, art('championship-celebration', '16:9'), el('p', { class: 'question', style: 'margin-top:14px' }, 'Inning 7 mastered! You can compare fractions with the Butterfly Method on your own.'))
          : el('p', {}, 'Every miss is a chance to learn. For each one: learn it with Coach, try it again, then prove it on a fresh one on your own.'),
        f.missed.length ? list : null,
        el('div', { class: 'actions-row' }, el('a', { class: 'btn ghost', href: '#/dugout' }, 'Back to the dugout'), el('span', { class: 'grow' }), el('a', { class: 'btn', href: '#/s7/teach' }, 'Review the lesson')))))));
  speak(all ? `Inning seven mastered! First try, ${f.score} out of ${f.of}.` : `First try: ${f.score} out of ${f.of}. Let's fix the ${f.of - masteredCount} you missed, one at a time.`);
}

function fix(id) {
  const sec = S.section('S7');
  const r = sec.test.review[id];
  const orig = M.S7_TEST.find((x) => x.id === id);
  if (!sec.test.first || !r || !orig) { location.replace('#/s7/results'); return; }
  if (r.mastered) { location.replace('#/s7/results'); return; }
  document.title = 'Fix it · Butterfly Method · Fraction Championship';
  const host = el('div');
  const n = sec.test.first.missed.indexOf(id) + 1;
  show(secHead(S7, 'test'), el('div', { class: 'wrap stage' }, coachCol(), host));
  const target = () => (r.fresh.length && !r.fresh[r.fresh.length - 1].correct ? r.fresh[r.fresh.length - 1].q : orig);
  const go = (phase) => { r.phase = phase; S.save(); ({ learn: reteach, retry, fresh: freshCheck })[phase](); };
  go(r.phase || 'learn');

  function reteach() {
    const q = target();
    const theirs = q === orig ? sec.test.first.answers[id] : r.fresh[r.fresh.length - 1].answer;
    const shown = displayAnswer(q, theirs);
    const intro = `You answered ${shown}. ${B.feedback(q, theirs)} Let's go step by step.`;
    const box = el('div');
    host.replaceChildren(el('p', { class: 'eyebrow' }, `Fix ${n} · Step 1 of 3 · Learn it`), el('p', { class: 'question' }, rich(B.prompt(q).text)), box);
    const nextPhase = r.retry === true ? 'fresh' : 'retry';
    runSteps(box, B.tutorFor(q), { label: 'Learn it with Coach', intro, doneLabel: nextPhase === 'retry' ? 'Try my question again' : 'Get a fresh one', onDone: () => go(nextPhase) });
  }
  function retry() {
    oneQuestion(orig, `Fix ${n} · Step 2 of 3 · Try your question again`, 'Same question, on your own.', (v, ok) => {
      r.retry = ok; S.save();
      return ok ? { msg: 'Yes! Now prove it on a fresh one.', next: () => go('fresh'), label: 'Get a fresh one' } : { msg: B.feedback(orig, v), next: () => go('learn'), label: 'Learn it again with Coach' };
    });
  }
  function freshCheck() {
    const avoid = [...M.S7_PRACTICE, ...M.S7_TEST, ...(sec.practice.run || []), ...r.fresh.map((x) => x.q)];
    const q = M.freshLike(orig, hash(id) + r.fresh.length * 104729 + 3, avoid);
    oneQuestion(q, `Fix ${n} · Step 3 of 3 · A fresh one`, 'New numbers, on your own. No help on this one.', (v, ok) => {
      r.fresh.push({ q, answer: String(v), correct: ok });
      if (ok) { r.mastered = true; S.updateMastery(sec); }
      S.save();
      return ok ? { msg: 'All you! That one is mastered.', next: () => { location.hash = '#/s7/results'; }, label: 'Back to results' }
        : { msg: B.feedback(q, v) + ' Let’s learn from this one, then try another.', next: () => go('learn'), label: 'Learn it with Coach' };
    });
  }
  function oneQuestion(q, eyebrow, note, judge) {
    const P = B.prompt(q), fb = el('div', { 'aria-live': 'polite' }), foot = el('div', { class: 'actions-row' }, el('span', { class: 'neutral-note' }, note));
    let done = false;
    const { input, lock } = askInput(P.input, (v) => {
      if (done || String(v).trim() === '') return;
      done = true; lock();
      const ok = B.isCorrect(q, v), res = judge(v, ok);
      fb.replaceChildren(el('p', { class: 'fb ' + (ok ? 'ok' : 'notyet') }, el('b', {}, ok ? 'Yes! ' : 'Not yet. '), rich(res.msg)));
      const go = el('button', { class: 'btn gold', type: 'button', onclick: res.next }, res.label, icon.arrow());
      foot.replaceChildren(el('span', { class: 'grow' }), go); go.focus();
      speak((ok ? 'Yes! ' : 'Not yet. ') + res.msg);
    });
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, eyebrow)),
      el('div', { class: 'board-body' }, el('p', { class: 'question' }, rich(P.text)), el('div', { class: 'visual' }, P.visual()), input, fb, foot)));
    speak(note + ' ' + P.text);
  }
}
function displayAnswer(q, v) {
  if (v == null) return 'nothing';
  const P = B.prompt(q);
  if (P.input.type === 'number') return String(v);
  const o = P.input.options.find((x) => x.v === v);
  return o ? (o.sub ? `"${o.label}" (${o.sub})` : `"${o.label}"`) : String(v);
}

/* ---------- PARENT REPORT ---------- */
function parent(demo = false) {
  document.title = 'Grown-up report · Fraction Championship';
  const data = demo ? demoData() : S.load();
  const sec = data.sections.S7;
  const row = (x) => {
    if (!x.live) return el('tr', {}, el('td', {}, `${x.no}. ${x.title}`), el('td', { colspan: 5 }, 'Built after the Butterfly review is approved.'));
    if (!sec) return el('tr', {}, el('td', {}, `${x.no}. ${x.title}`), el('td', { colspan: 5 }, 'Not started yet.'));
    const logs = Object.entries(sec.practice.log);
    const origs = logs.filter(([k]) => !k.includes('~'));
    const indep = origs.filter(([, l]) => l.result === 'independent').length, assisted = origs.filter(([, l]) => l.result === 'assisted').length;
    const helps = logs.reduce((s, [, l]) => s + (l.helpOpens || 0), 0);
    const freshs = logs.filter(([k]) => k.includes('~')), freshInd = freshs.filter(([, l]) => l.result === 'independent').length;
    const f = sec.test.first;
    const pend = f ? Object.entries(sec.test.review).filter(([, r]) => !r.mastered).map(([k]) => k.replace('S7-', '')) : [];
    const fixedFresh = f ? Object.values(sec.test.review).filter((r) => r.mastered).length : 0;
    return el('tr', {}, el('td', {}, `${x.no}. ${x.title}`),
      el('td', {}, TEACH_REQUIRED.filter((k) => sec.teach.seen?.[k]).length + ' of 3 examples'),
      el('td', {}, `${indep} on own · ${assisted} with help · ${helps} ? opened · fresh checks ${freshInd}/${freshs.length}`),
      el('td', {}, f ? `${f.score} / ${f.of} (${f.at.slice(0, 10)})` : 'Not taken'),
      el('td', {}, f ? `${f.score + fixedFresh} / ${f.of}${sec.test.mastered ? ' · mastered' : ''}` : '–'),
      el('td', {}, pend.length ? pend.join(', ') : f ? 'None' : '–'));
  };
  let confirmReset = false;
  const resetBtn = el('button', { class: 'btn ghost small', type: 'button', onclick: () => {
    if (!confirmReset) { confirmReset = true; resetBtn.textContent = 'Press again to erase all progress'; resetMsg.textContent = 'This erases first-try scores too. It cannot be undone.'; return; }
    S.reset(); parent();
  } }, 'Reset all progress');
  const resetMsg = el('span', { class: 'neutral-note', 'aria-live': 'polite' });
  show(el('section', { class: 'page-head on-dark' }, el('div', { class: 'wrap' }, el('p', { class: 'eyebrow' }, 'For grown-ups'), el('h1', {}, 'Progress report'),
    el('p', {}, 'Scores are for practice and coaching. They do not predict a school grade.'))),
  el('div', { class: 'wrap', style: 'padding:28px 0 56px' },
    demo ? el('p', {}, el('span', { class: 'demo-flag' }, 'Demo: sample data, not your child’s progress')) : null,
    !S.persistent && !demo ? el('p', { class: 'notice warn' }, 'This browser is blocking saved progress (private mode or a school setting). Progress lasts only until this page is closed.') : null,
    el('div', { style: 'overflow-x:auto' }, el('table', { class: 'report' },
      el('thead', {}, el('tr', {}, ...['Inning', 'Teach', 'Practice', 'First try (kept)', 'Mastery now', 'Still to fix'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, ...SECTIONS.map(row)))),
    el('p', {}, el('b', {}, 'Championship (50 questions): '), 'unlocks after all nine innings are mastered.'),
    el('p', { class: 'neutral-note' }, '“On own” = right on the first try with no ? help. “With help” = right after a hint, a second try or the ? lesson; each of those is followed by a fresh problem to do alone. Test misses are mastered only by a fresh question answered without help.'),
    el('div', { class: 'actions-row no-print' },
      demo ? el('a', { class: 'btn', href: '#/parent' }, 'Show real progress') : el('a', { class: 'btn ghost small', href: '#/parent/demo' }, 'Show a demo report'),
      el('button', { class: 'btn ghost small', type: 'button', onclick: () => window.print() }, 'Print report'),
      el('a', { class: 'btn ghost small', href: '#/print/butterfly' }, 'Printable butterfly sheet'),
      el('span', { class: 'grow' }), demo ? null : resetBtn, resetMsg)));
  lastLine = '';
}
function demoData() {
  return { sections: { S7: { teach: { seen: { ex1: true, ex2: true, ex3: true } },
    practice: { log: { 'S7-P01': { result: 'independent', helpOpens: 0 }, 'S7-P02': { result: 'assisted', helpOpens: 1 }, 'S7-P02~1': { result: 'independent', helpOpens: 0 }, 'S7-P03': { result: 'independent', helpOpens: 0 } } },
    test: { first: { score: 8, of: 10, at: '2026-12-13T10:00:00Z' }, review: { 'S7-T04': { mastered: true }, 'S7-T09': { mastered: false } }, mastered: false } } } };
}

/* ---------- PRINT: butterfly sheet (+ separate key) ---------- */
const PRINT_PAIRS = [[2, 5, 1, 3], [3, 4, 5, 7], [5, 6, 7, 9], [2, 3, 4, 6], [1, 4, 2, 9], [3, 8, 2, 5], [4, 5, 7, 10], [2, 7, 1, 4]];
function printSheet(key = false) {
  document.title = (key ? 'Answer key' : 'Butterfly sheet') + ' · Fraction Championship';
  const F = (n, d) => M.frac(n, d);
  const pairs = PRINT_PAIRS.map(([a, b, c, d]) => [F(a, b), F(c, d)]);
  const page1 = el('section', { class: 'print-sheet' }, el('p', { class: 'eyebrow' }, 'Fraction Championship · Topic 8'), el('h1', {}, 'The Butterfly Method'),
    el('p', {}, 'Use it when NEITHER the numerators NOR the denominators are the same. Same bottoms: count the pieces. Same tops: compare the piece size.'),
    el('ol', {}, el('li', {}, 'Multiply up the left wing: left top × right bottom. Write it ABOVE the left fraction.'), el('li', {}, 'Multiply up the right wing: right top × left bottom. Write it ABOVE the right fraction.'), el('li', {}, 'Compare the two numbers. The fractions get the same symbol: >, < or =.')),
    el('div', { class: 'visual' }, butterflySVG(F(4, 6), F(3, 7), { left: 28, right: 18, symbol: '>' })),
    el('p', {}, 'Why it works: 28 and 18 count pieces of the same size. 4/6 = 28/42 and 3/7 = 18/42.'),
    el('div', { class: 'bf-row' }, butterflySVG(F(2, 4), F(3, 6), { left: 12, right: 12, symbol: '=' }), butterflySVG(F(3, 4), F(7, 9), { left: 27, right: 28, symbol: '<' })),
    el('p', {}, 'Watch out: 3/4 is missing 1 piece and 7/9 is missing 2, but 3/4 is the smaller fraction. Missing pieces can be different sizes, so do not just count them.'),
    el('p', { class: 'pg' }, 'Page 1 of 2'));
  const page2 = el('section', { class: 'print-sheet' }, el('h1', {}, key ? 'Answer key: Butterfly practice' : 'Butterfly practice'),
    el('p', {}, key ? 'Wing numbers and the symbol for each pair.' : 'Write each wing number in the space above its fraction, then write >, < or = in the box. Use the back of the page to multiply.'),
    el('div', { class: 'bf-row' }, ...pairs.map(([L, R]) => { const p = M.butterfly(L, R); return el('div', {}, key ? butterflySVG(L, R, { left: p.left, right: p.right, symbol: M.symbolFor(L, R) }) : butterflySVG(L, R, { hi: 'both' })); })),
    el('p', { class: 'pg' }, 'Page 2 of 2'));
  show(el('div', { class: 'wrap no-print', style: 'padding:20px 0' }, el('div', { class: 'actions-row' }, el('button', { class: 'btn gold', type: 'button', onclick: () => window.print() }, 'Print'),
    key ? el('a', { class: 'btn ghost', href: '#/print/butterfly' }, 'Student sheet') : el('a', { class: 'btn ghost', href: '#/print/butterfly-key' }, 'Answer key (print separately)'), el('a', { class: 'btn ghost', href: '#/parent' }, 'Back to report'))),
  page1, page2);
  lastLine = '';
}

/* ---------- router ---------- */
function route() {
  V.stop();
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b, c] = h.split('/');
  if (!a) return home();
  if (a === 'dugout') return dugout();
  if (a === 'play') { location.replace(`#/s7/${nextPhase('S7')}`); return; }
  if (a === 's7') {
    if (!b) { location.replace(`#/s7/${nextPhase('S7')}`); return; }
    if (b === 'teach') return teach();
    if (b === 'practice') return practice();
    if (b === 'test') return test();
    if (b === 'results') return results();
    if (b === 'fix' && c) return fix(c);
  }
  if (a === 'parent') return parent(b === 'demo');
  if (a === 'print') return printSheet(b === 'butterfly-key');
  return home();
}
window.addEventListener('hashchange', route);
drawDock();
S.load();
loadAssets().then(route);
