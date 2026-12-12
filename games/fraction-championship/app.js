// Fraction Championship: screens and flow for all nine innings and the Championship.
// Plain DOM built with createElement and text nodes only. Every question kind comes from sections.js.
import * as M from './math.js';
import * as V from './voice.js';
import * as S from './store.js';
import * as Q from './sections.js';
import { el, rich, speakable, icon } from './dom.js';
import { numberLineSVG, NL, placeholderSVG, s as sv } from './diagrams.js';
import { PRINTS, renderPrint } from './print.js';

const main = document.getElementById('main');
const sheetRoot = document.getElementById('sheet-root');
const { SECTIONS, FINALSEC } = Q;
const slug = (x) => (x.final ? 'final' : x.id.toLowerCase());
const innLabel = (x) => (x.final ? 'Championship' : `Inning ${x.no}`);
// `safe`: the same line without the nickname, scores or progress, for voices that may run online (voice.js).
const coachSays = (text, safe) => V.say(speakable(text), safe === undefined ? {} : { safe: speakable(safe) });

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

/* ---------- progress ---------- */
function status(x) {
  const sec = S.load().sections[x.id];
  if (!sec) return { teach: false, practice: false, first: null, mastered: false, fixes: 0, started: false };
  const practice = x.final || x.practice.every((q) => ['independent', 'assisted'].includes(sec.practice.log[q.id]?.result));
  const teach = x.final || Q.requiredTeach(x).every((k) => sec.teach.seen?.[k]);
  return { teach, practice, first: sec.test.first, mastered: !!(sec.test.first && sec.test.mastered),
    fixes: sec.test.first ? Object.values(sec.test.review).filter((r) => !r.mastered).length : 0, started: true, draft: !!sec.test.draft };
}
const finalUnlocked = () => SECTIONS.every((x) => status(x).mastered);
function nextPhase(x) {
  const st = status(x);
  if (!st.teach) return 'teach';
  if (!st.practice) return 'practice';
  if (!st.first) return 'test';
  return 'results';
}
/** Play ball: the next unfinished step, inning by inning, then the Championship. */
function nextStep() {
  const x = SECTIONS.find((s) => !status(s).mastered);
  if (x) return `#/${slug(x)}/${nextPhase(x)}`;
  return status(FINALSEC).first ? '#/final/results' : '#/final/test';
}
const nickname = () => (S.load().nickname || '').trim();

/* ---------- voice dock ---------- */
const dock = document.getElementById('voice');
function drawDock() {
  const st = V.state();
  if (!st.supported) { dock.replaceChildren(el('span', { class: 'vnote' }, 'Voice is not available in this browser. Every word is on the screen.')); return; }
  if (!st.started) {
    dock.replaceChildren(el('button', { class: 'vbtn start', type: 'button', onclick: () => { V.start(); if (lastLine) coachSays(lastLine, lastSafe); } }, icon.sound(), 'Turn on Coach’s voice'));
    return;
  }
  const rate = el('select', { class: 'vsel', 'aria-label': 'Speaking speed', onchange: (e) => V.setRate(e.target.value) },
    ...[['0.8', 'Slower'], ['0.95', 'Normal'], ['1.1', 'Faster']].map(([v, t]) => el('option', { value: v, selected: Math.abs(st.rate - v) < 0.01 || null }, t)));
  const voices = V.voices();
  const pickVoice = voices.length > 1 ? el('select', { class: 'vsel', 'aria-label': 'Coach’s voice', onchange: (e) => V.setVoice(e.target.value) },
    ...voices.map((v) => el('option', { value: v.voiceURI, selected: v.voiceURI === st.voiceURI || null }, v.name.replace(/^(Microsoft|Google)\s*/, '').slice(0, 24) + (v.localService ? '' : ' (online)')))) : null;
  dock.replaceChildren(
    el('button', { class: 'vbtn', type: 'button', 'aria-label': st.paused ? 'Resume' : 'Pause', title: st.paused ? 'Resume' : 'Pause', onclick: () => V.togglePause(), disabled: st.muted || null }, st.paused ? icon.play() : icon.pause()),
    el('button', { class: 'vbtn', type: 'button', 'aria-label': 'Say it again', title: 'Say it again', onclick: () => { if (lastLine) coachSays(lastLine, lastSafe); }, disabled: st.muted || null }, icon.replay()),
    el('button', { class: 'vbtn', type: 'button', 'aria-pressed': String(st.muted), 'aria-label': 'Mute Coach', title: st.muted ? 'Sound off' : 'Sound on', onclick: () => { V.setMuted(!st.muted); if (st.muted && lastLine) coachSays(lastLine, lastSafe); } }, st.muted ? icon.mute() : icon.sound()),
    rate, ...(pickVoice ? [pickVoice] : []));
}
let lastLine = '', lastSafe;
let lastDockKey = '';
V.onChange((st) => { const k = [st.started, st.muted, st.paused, st.rate, st.voiceURI, V.voices().length].join('|'); if (k !== lastDockKey) { lastDockKey = k; drawDock(); } });
/** Show and say a coach line. */
function speak(text, safe) { lastLine = text; lastSafe = safe; coachSays(text, safe); }

/* ---------- page frame ---------- */
function show(...kids) {
  closeSheet(true);
  main.replaceChildren(...kids, footer());
  main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter');
  window.scrollTo(0, 0);
  const h = main.querySelector('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}
function footer() {
  return el('footer', { class: 'foot' }, el('div', { class: 'wrap' },
    S.persistent ? 'Progress is saved only in this browser, and this page sends it nowhere. Coach Scoop speaks with your browser’s own voices; some of those run online, so they are given only lesson text, never the nickname or scores.' : 'This browser is not letting the page save progress, so it will be kept only until you close this page.',
    ' ', el('a', { href: '#/parent' }, 'Grown-up report'), ' · ', el('a', { href: '#/print' }, 'Printables')));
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
  const anyStarted = SECTIONS.some((x) => status(x).started);
  const hero = el('section', { class: 'hero on-dark', 'aria-labelledby': 'hero-h' },
    el('div', { class: 'hero-copy' },
      el('span', { class: 'testday' }, 'Topic 8 test · Monday, December 14'),
      el('p', { class: 'eyebrow' }, name ? `${name}’s road to Monday` : 'Road to Monday'),
      el('h1', { id: 'hero-h' }, 'Fraction', el('span', { class: 'gold' }, 'Championship')),
      el('p', { class: 'lede' }, 'Equivalent fractions and comparing fractions, one inning at a time, with Coach Scoop.'),
      el('p', { class: 'motto' }, 'Don’t just memorize it. Master it.'),
      el('div', { class: 'actions' },
        el('a', { class: 'btn gold', href: '#/play' }, anyStarted ? 'Play ball: next step' : 'Play ball', icon.arrow()),
        el('a', { class: 'btn ghost', href: '#/dugout' }, 'See all innings')),
      el('label', { class: 'player', for: 'nick' }, 'Who’s up to bat? (kept on this device only)', input)),
    el('div', { class: 'hero-art' }, art('championship-hero', '16:9')));
  show(hero, scoreboard(), howItWorks());
  speak(`Welcome${name ? ', ' + name : ''}! I'm Coach Scoop. Press Play ball and we'll get ready for Monday's fraction test together.`,
    'Welcome! I\'m Coach Scoop. Press Play ball and we\'ll get ready for Monday\'s fraction test together.');
}
function scoreboard() {
  const cells = SECTIONS.map((x) => ({ x, st: status(x) }));
  const fin = status(FINALSEC), unlocked = finalUnlocked();
  const mastered = cells.filter((c) => c.st.mastered).length;
  const g = el('div', { class: 'sb-grid', role: 'table', 'aria-label': 'Scoreboard: innings 1 to 9 and the Championship' },
    el('div', { class: 'h lbl', role: 'columnheader' }, 'Inning'), ...SECTIONS.map((x) => el('div', { class: 'h', role: 'columnheader' }, x.no)), el('div', { class: 'h final', role: 'columnheader' }, 'Final'),
    el('div', { class: 'lbl', role: 'rowheader' }, 'Mastered'),
    ...cells.map(({ x, st }) => el('a', { class: 'c ' + (st.mastered ? 'done' : st.started ? 'part' : ''), href: `#/${slug(x)}`, role: 'cell', 'aria-label': `Inning ${x.no}, ${x.title}: ${st.mastered ? 'mastered' : st.started ? 'in progress' : 'not started'}` }, st.mastered ? '✓' : st.first ? '…' : st.started ? '•' : '–')),
    unlocked ? el('a', { class: 'c final ' + (fin.mastered ? 'done' : ''), href: '#/final', role: 'cell', 'aria-label': `Championship: ${fin.mastered ? 'mastered' : fin.first ? 'taken' : 'unlocked'}` }, fin.mastered ? '✓' : fin.first ? '…' : '▶')
      : el('div', { class: 'c final', role: 'cell', 'aria-label': 'Championship: unlocks after all nine innings are mastered' }, icon.lock()),
    el('div', { class: 'lbl', role: 'rowheader' }, 'First try'),
    ...cells.map(({ x, st }) => el('div', { class: 'c' + (st.first ? ' part' : ''), role: 'cell', 'aria-label': `Inning ${x.no} first try: ${st.first ? `${st.first.score} of ${st.first.of}` : 'none yet'}` }, st.first ? String(st.first.score) : '–')),
    el('div', { class: 'c final', role: 'cell', 'aria-label': `Championship first try: ${fin.first ? `${fin.first.score} of 50` : 'none yet'}` }, fin.first ? String(fin.first.score) : '–'));
  return el('section', { class: 'scoreboard on-dark', 'aria-label': 'Scoreboard' }, el('div', { class: 'wrap' },
    el('p', { class: 'sb-cap' }, el('b', {}, `${mastered} of 9 innings mastered`), el('span', {}, 'First try = questions right the first time on each mastery test (10 each, 13 for vocabulary, 50 for the final). It never changes.')), g));
}
function howItWorks() {
  const col = (n, t, p) => el('div', { class: 'col' }, el('div', { class: 'num' }, n), el('h3', {}, t), el('p', {}, p));
  return el('section', { class: 'how', 'aria-labelledby': 'how-h' }, el('div', { class: 'wrap how-grid' },
    el('div', {}, el('p', { class: 'eyebrow' }, 'Every inning'), el('h2', { id: 'how-h' }, 'Learn it. Practice it. Prove it.')),
    col('01', 'Teach', 'Coach Scoop shows each idea with exact pictures and asks you one small question at a time.'),
    col('02', 'Practice', 'Ten problems. Stuck? Press the ? and Coach works through that exact problem with you.'),
    col('03', 'Mastery test', 'New problems on your own. Fix any misses, then prove it on a fresh one. Nine innings unlock the 50-question Championship.')));
}

/* ---------- DUGOUT ---------- */
function diamondMap() {
  const W = 520, H = 470, home = [260, 420], first = [440, 250], second = [260, 80], third = [80, 250];
  const path = [home, first, second, third, home];
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = path.slice(1).reduce((s, p, i) => s + segLen(path[i], p), 0);
  const at = (t) => { let d = t * total; for (let i = 0; i < 4; i++) { const L = segLen(path[i], path[i + 1]); if (d <= L) { const k = d / L; return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]; } d -= L; } return home; };
  const unlocked = finalUnlocked();
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diamond', role: 'group', 'aria-label': 'Season map: nine innings around the bases, the Championship on the mound' },
    sv('defs', {}, sv('pattern', { id: 'mow', width: 36, height: 36, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, sv('rect', { width: 18, height: 36, fill: '#1C5842' }), sv('rect', { x: 18, width: 18, height: 36, fill: '#174D39' }))),
    sv('path', { d: `M260 460 L10 210 A 300 300 0 0 1 510 210 Z`, fill: 'url(#mow)' }),
    sv('path', { d: 'M260 440 L460 250 L260 60 L60 250 Z', fill: '#B98A55' }),
    sv('path', { d: 'M260 400 L400 250 L260 110 L120 250 Z', fill: 'url(#mow)' }),
    sv('path', { d: 'M260 420 L440 250 L260 80 L80 250 Z', fill: 'none', stroke: '#FFF8E8', 'stroke-width': 4 }),
    sv('circle', { cx: 260, cy: 250, r: 40, fill: '#B98A55' }));
  // The run so far: a gold path through every mastered inning.
  const masteredCount = SECTIONS.findIndex((x) => !status(x).mastered);
  const upto = masteredCount === -1 ? 9 : masteredCount;
  if (upto > 0) { const pts = [home, ...SECTIONS.slice(0, upto).map((_, i) => at((i + 1) / 10))]; svg.append(sv('path', { d: 'M' + pts.map((p) => p.join(' ')).join(' L'), fill: 'none', stroke: '#F4C65B', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'run-path' })); }
  svg.append(sv('a', { href: '#/final', 'aria-label': unlocked ? 'Championship: 50 questions, unlocked' : 'Championship: 50 questions, unlocks after all nine innings' },
    sv('circle', { cx: 260, cy: 250, r: 30, fill: unlocked ? '#F4C65B' : '#132B47', stroke: '#F4C65B', 'stroke-width': 3 }),
    sv('path', { d: 'M248 236h24v10a12 12 0 0 1-24 0zM260 258v6M252 268h16', fill: 'none', stroke: unlocked ? '#132B47' : '#F4C65B', 'stroke-width': 3 })));
  SECTIONS.forEach((x, i) => {
    const [cx, cy] = at((i + 1) / 10), st = status(x);
    const fill = st.mastered ? '#F4C65B' : '#FFF8E8';
    svg.append(sv('a', { href: `#/${slug(x)}`, 'aria-label': `Inning ${x.no}: ${x.title}${st.mastered ? ', mastered' : ''}` },
      sv('rect', { x: cx - 19, y: cy - 19, width: 38, height: 38, transform: `rotate(45 ${cx} ${cy})`, fill, stroke: '#132B47', 'stroke-width': 4, class: 'stop-ring' }),
      sv('text', { x: cx, y: cy + 9, 'font-size': 26, 'font-weight': 800, 'text-anchor': 'middle', fill: '#132B47', 'font-family': 'Barlow Condensed, sans-serif' }, x.no)));
  });
  return el('div', { class: 'diamond-wrap' }, svg,
    el('div', { class: 'diamond-legend' }, el('span', {}, el('i', { style: 'background:#FFF8E8' }), 'To play'), el('span', {}, el('i', { style: 'background:#F4C65B' }), 'Mastered'), el('span', {}, el('i', { style: 'background:#132B47;border:2px solid #F4C65B' }), 'Championship')));
}
function dugout() {
  document.title = 'All innings · Fraction Championship';
  const list = el('ol', { class: 'innings' }, ...SECTIONS.map((x) => {
    const st = status(x);
    const label = st.mastered ? 'Mastered' : st.first ? `Fix ${st.fixes} to master` : st.started ? 'In progress' : 'Ready';
    return el('li', { class: 'inning live' + (st.mastered ? ' mastered' : '') }, el('div', { class: 'no', 'aria-hidden': 'true' }, x.no),
      el('div', {}, el('h3', {}, el('span', { class: 'sr' }, `Inning ${x.no}: `), x.title), el('div', { class: 'meta' }, x.blurb), el('span', { class: 'state ' + (st.mastered ? 'done' : 'go') }, label)),
      el('a', { class: 'btn small go', href: `#/${slug(x)}`, 'aria-label': `${st.mastered ? 'Review' : st.started ? 'Keep going' : 'Start'}: inning ${x.no}, ${x.title}` }, st.mastered ? 'Review' : st.started ? 'Keep going' : 'Start', icon.arrow()));
  }));
  const unlocked = finalUnlocked(), fin = status(FINALSEC);
  const left = SECTIONS.filter((x) => !status(x).mastered).length;
  const final = el('div', { class: 'final-row on-dark' }, icon.trophy(), el('div', {}, el('h3', {}, 'The Championship'),
    el('div', { class: 'meta' }, unlocked ? '50 mixed questions, on your own. No help until you turn it in.' : `50 mixed questions, on your own. Unlocks when all nine innings are mastered (${left} to go).`)),
    unlocked ? el('a', { class: 'btn small gold', href: '#/final' }, fin.first ? 'See results' : 'Play the final', icon.arrow()) : el('span', { class: 'tag', style: 'color:#F4C65B' }, 'Locked'));
  show(el('section', { class: 'page-head on-dark' }, el('div', { class: 'wrap' }, el('p', { class: 'eyebrow' }, 'The dugout'), el('div', { class: 'row' }, el('h1', {}, 'Nine innings to Monday'), el('a', { class: 'btn gold', href: '#/play' }, 'Play ball: next step', icon.arrow())),
    el('p', {}, 'Pick any inning, or press Play ball and Coach will take you to the next step. Master all nine to unlock the Championship.'))),
  el('div', { class: 'wrap dugout' }, diamondMap(), el('div', {}, list, final)));
  speak('This is the dugout. Pick any inning, or press Play ball and I will take you to your next step.');
}

/* ---------- SECTION FRAME ---------- */
function secHead(x, phase) {
  if (x.final) return el('section', { class: 'sec-head on-dark final-head' }, el('div', { class: 'wrap' }, el('div', { class: 'trophy-mark' }, icon.trophy()),
    el('div', {}, el('p', { class: 'eyebrow' }, 'After nine innings'), el('h1', {}, 'The Championship')),
    el('p', { class: 'final-note' }, '50 mixed questions · on your own · no timer')));
  const st = status(x);
  const ph = (key, label, done) => el('a', { class: 'phase', href: `#/${slug(x)}/${key}`, 'aria-current': phase === key ? 'page' : null }, el('span', { class: 'base' + (done ? ' done' : '') }), label, done ? el('span', { class: 'sr' }, ' (done)') : null);
  return el('section', { class: 'sec-head on-dark' }, el('div', { class: 'wrap' }, pennant(x.no),
    el('div', {}, el('p', { class: 'eyebrow' }, `Inning ${x.no} of 9`), el('h1', {}, x.title)),
    el('nav', { class: 'phases', 'aria-label': 'Inning steps' }, ph('teach', 'Teach', st.teach), ph('practice', 'Practice', st.practice), ph('test', 'Mastery test', st.mastered))));
}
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
    const line = i === 0 && intro ? intro + ' ' + step.coach : step.coach;
    const sayBox = el('div', { class: 'say', 'aria-live': 'polite' }, el('div', {}, el('span', { class: 'who' }, 'Coach Scoop'), rich(line)));
    const pic = step.visual ? step.visual(st) : null;
    const visual = el('div', { class: 'visual' }, pic);
    const fb = el('div', { 'aria-live': 'polite' });
    const nextBtn = el('button', { class: 'btn gold', type: 'button', onclick: () => { if (i < steps.length - 1) { i++; draw(); } else onDone?.(); } }, i < steps.length - 1 ? 'Next' : doneLabel, icon.arrow());
    const foot = el('div', { class: 'actions-row' });
    const body = el('div', { class: 'board-body' }, sayBox, pic ? visual : null);
    if (step.ask) {
      const answer = (v) => {
        if (String(v).trim() === '') return;
        if (String(v).trim() === String(step.ask.answer)) {
          const msg = step.done ? step.done(st) : 'Yes!';
          const lead = /^(Yes|Right)\b/.test(msg) ? '' : 'Yes! ';
          fb.replaceChildren(el('p', { class: 'fb ok' }, lead ? el('b', {}, lead) : null, rich(msg)));
          if (step.visual) { const p2 = step.visual(st); if (p2) { visual.replaceChildren(p2); if (!visual.isConnected) sayBox.after(visual); } }
          lock(); foot.replaceChildren(el('span', { class: 'grow' }), nextBtn); nextBtn.focus();
          speak(lead + msg);
        } else {
          tries++;
          const w = step.wrong ? step.wrong(v, tries) : { coach: 'Look at the picture again.' };
          fb.replaceChildren(el('p', { class: 'fb notyet' }, el('b', {}, 'Not yet. '), rich(w.coach)));
          if (w.visual) { visual.replaceChildren(w.visual(st)); if (!visual.isConnected) sayBox.after(visual); }
          speak('Not yet. ' + w.coach);
        }
      };
      const { input, lock } = askInput(step.ask, answer);
      const hint = el('button', { class: 'help', type: 'button', 'aria-label': 'Help with this step', onclick: () => {
        const h = step.hint ? step.hint(st) : step.ask.type === 'number' && step.wrong ? step.wrong(-1, Math.max(2, tries + 1)) : { coach: 'Read my question again slowly and look at the picture. ' + step.coach };
        fb.replaceChildren(el('p', { class: 'fb info' }, el('b', {}, 'Coach’s tip: '), rich(h.coach)));
        if (h.visual) { visual.replaceChildren(h.visual(st)); if (!visual.isConnected) sayBox.after(visual); }
        speak(h.coach);
      } }, '?');
      body.append(input, fb);
      foot.append(el('span', { class: 'help-wrap' }, hint, 'Help with this step'));
    } else { body.append(fb); foot.append(el('span', { class: 'grow' }), nextBtn); }
    body.append(foot);
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, label || 'Let’s work it out'), dots), body));
    speak(line);
  }
  draw();
}

/* ---------- answer inputs ---------- */
const uid = () => 'n' + Math.random().toString(36).slice(2, 8);
/** Choice buttons, a number box, a two-box fraction, tap-to-shade parts or a number-line tick. Returns { input, lock, set }. */
function askInput(ask, onAnswer, { pick = false } = {}) {
  const goLabel = pick ? 'Save answer' : 'Check';
  if (ask.type === 'number') {
    const id = uid();
    const box = el('input', { id, type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', maxlength: 3, 'aria-label': 'Your answer' });
    const go = el('button', { class: 'btn', type: 'button', onclick: () => onAnswer(box.value) }, goLabel);
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') onAnswer(box.value); });
    box.addEventListener('input', () => { box.value = box.value.replace(/\D/g, '').slice(0, 3); });
    setTimeout(() => box.focus({ preventScroll: true }), 30);
    return { input: el('div', { class: 'numrow' }, el('label', { for: id }, 'Your answer:'), box, go), lock: () => { box.disabled = true; go.disabled = true; }, set: (v) => { box.value = v; } };
  }
  if (ask.type === 'fraction') {
    const a = uid(), b = uid();
    const top = el('input', { id: a, type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', maxlength: 2, 'aria-label': 'Top number (numerator)' });
    const bot = el('input', { id: b, type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', maxlength: 2, 'aria-label': 'Bottom number (denominator)' });
    const value = () => (top.value && bot.value ? `${top.value}/${bot.value}` : '');
    const go = el('button', { class: 'btn', type: 'button', onclick: () => { if (!value()) { (top.value ? bot : top).focus(); return; } onAnswer(value()); } }, goLabel);
    for (const x of [top, bot]) x.addEventListener('input', () => { x.value = x.value.replace(/\D/g, '').slice(0, 2); });
    top.addEventListener('keydown', (e) => { if (e.key === 'Enter') bot.focus(); });
    bot.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    setTimeout(() => top.focus({ preventScroll: true }), 30);
    return { input: el('div', { class: 'numrow fracrow' }, el('span', { class: 'lbl' }, 'Your fraction:'), el('span', { class: 'frac-in' }, top, el('span', { class: 'frac-bar', 'aria-hidden': 'true' }), bot),
      el('span', { class: 'frac-help', 'aria-hidden': 'true' }, el('span', {}, 'top'), el('span', {}, 'bottom')), go),
    lock: () => { top.disabled = bot.disabled = go.disabled = true; }, set: (v) => { const m = /^(\d+)\/(\d+)$/.exec(v || ''); if (m) { top.value = m[1]; bot.value = m[2]; } } };
  }
  if (ask.type === 'shade') {
    const n = ask.parts;
    const parts = Array.from({ length: n }, (_, k) => el('button', { type: 'button', class: 'part', 'aria-pressed': 'false', 'aria-label': `Part ${k + 1} of ${n}`, onclick: () => { parts[k].setAttribute('aria-pressed', String(parts[k].getAttribute('aria-pressed') !== 'true')); count.textContent = `${shaded()} shaded`; } }));
    const shaded = () => parts.filter((p) => p.getAttribute('aria-pressed') === 'true').length;
    const count = el('span', { class: 'shade-count', 'aria-live': 'polite' }, '0 shaded');
    const go = el('button', { class: 'btn', type: 'button', onclick: () => { if (!shaded()) { count.textContent = 'Tap the parts to shade them first.'; return; } onAnswer(String(shaded())); } }, goLabel);
    return { input: el('div', { class: 'shade-wrap' }, el('div', { class: 'shade-bar', role: 'group', 'aria-label': `A bar with ${n} equal parts. Tap parts to shade them.` }, ...parts), el('div', { class: 'numrow' }, count, go)),
      lock: () => { parts.forEach((p) => { p.disabled = true; }); go.disabled = true; }, set: (v) => { parts.forEach((p, k) => p.setAttribute('aria-pressed', String(k < +v))); count.textContent = `${shaded()} shaded`; } };
  }
  if (ask.type === 'tick') {
    const d = ask.d;
    const wrap = el('div', { class: 'tick-wrap' }, numberLineSVG(d, {}));
    const ticks = Array.from({ length: d + 1 }, (_, k) => el('button', { type: 'button', class: 'tick', 'aria-pressed': 'false', style: `left:${((NL.x0 + ((NL.x1 - NL.x0) * k) / d) / NL.W) * 100}%`,
      'aria-label': k === 0 ? 'The tick at 0' : k === d ? 'The tick at 1' : `Tick ${k} after 0`, onclick: () => { ticks.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k))); onAnswer(String(k)); } }));
    wrap.append(...ticks);
    return { input: el('div', { class: 'tick-outer', role: 'group', 'aria-label': 'Number line: tap a tick mark' }, wrap), lock: () => ticks.forEach((b) => { b.disabled = true; }), set: (v) => ticks.forEach((b, j) => b.setAttribute('aria-pressed', String(String(j) === String(v)))) };
  }
  const sym = ask.options.every((o) => o.sub);
  const btns = ask.options.map((o) => el('button', { class: 'choice', type: 'button', 'aria-pressed': 'false', 'data-v': o.v, onclick: () => { btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(o.v)))); onAnswer(o.v); } },
    sym ? [el('span', { class: 'big', 'aria-hidden': 'true' }, o.label), el('span', { class: 'sub' }, o.sub)] : rich(o.label)));
  return { input: el('div', { class: 'choices' + (sym ? ' sym' : '') + (ask.long ? ' long' : ''), role: 'group', 'aria-label': 'Choices' }, ...btns), lock: () => btns.forEach((b) => { b.disabled = true; }),
    set: (v) => btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))) };
}
/** What the student answered, in words they will recognize. */
function displayAnswer(q, v) {
  if (v == null || v === '') return 'nothing';
  const P = Q.prompt(q), type = P.input.type;
  if (type === 'number') return String(v);
  if (type === 'fraction') return /^\d+\/\d+$/.test(v) ? `[[${v}]]` : String(v);
  if (type === 'shade') return `${v} ${+v === 1 ? 'part' : 'parts'} shaded`;
  if (type === 'tick') return +v === 0 ? 'the tick at 0' : `the tick ${v} jumps from 0`;
  const o = P.input.options.find((x) => String(x.v) === String(v));
  return o ? (o.sub ? `"${o.label}" (${o.sub})` : `“${o.label}”`) : String(v);
}
/** Test-mode speech: the question and the choices, nothing more. */
function neutralSpeech(q, n) {
  const P = Q.prompt(q);
  let s = `Question ${n}. ` + P.text.replace('Which symbol goes in the box?', 'Which symbol goes between them?').replace('☐', 'and');
  if (P.input.type === 'choice') s += ' Choices: ' + P.input.options.map((o) => (o.sub || o.label)).join('; ') + '.';
  return speakable(s);
}

/* ---------- TEACH ---------- */
function teach(x) {
  const sec = S.section(x.id);
  sec.teach.seen = sec.teach.seen || {};
  let cur = Math.min(sec.teach.step || 0, x.teach.length - 1);
  document.title = `Teach · ${x.title} · Fraction Championship`;
  const tabs = el('div', { class: 'ex-tabs', role: 'tablist', 'aria-label': 'Lesson parts' });
  const host = el('div');
  function draw() {
    tabs.replaceChildren(...x.teach.map((ex, k) => el('button', { class: 'ex-tab', type: 'button', role: 'tab', 'aria-current': String(k === cur), 'aria-selected': String(k === cur), onclick: () => { cur = k; sec.teach.step = k; S.save(); draw(); } },
      k === 0 ? 'Start' : `Example ${k}`, el('span', { class: 'sr' }, `: ${ex.title}`), sec.teach.seen[ex.id] ? el('span', { class: 'ck', 'aria-label': 'done' }, '✓') : null)));
    const ex = x.teach[cur];
    runSteps(host, ex.steps, { label: cur === 0 ? 'Warm-up' : `Example ${cur}: ${ex.title}`, doneLabel: cur < x.teach.length - 1 ? 'Next example' : 'Go to practice',
      onDone: () => {
        sec.teach.seen[ex.id] = true; S.save();
        if (cur < x.teach.length - 1) { cur++; sec.teach.step = cur; S.save(); draw(); window.scrollTo(0, 0); }
        else location.hash = `#/${slug(x)}/practice`;
      } });
  }
  show(secHead(x, 'teach'), el('div', { class: 'wrap stage' }, coachCol(), el('div', {}, tabs, host)));
  draw();
}

/* ---------- ? TUTOR SHEET ---------- */
let sheetOpen = null;
function openSheet(q, { onClose, reason, trigger } = {}) {
  const prevFocus = trigger || document.activeElement;
  const P = Q.prompt(q);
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
  runSteps(host, Q.tutorFor(q), { label: 'Step by step', doneLabel: 'Back to my question', intro: reason, onDone: close });
  panel.querySelector('.sheet-head button').focus();
}
function closeSheet(silent) {
  if (!sheetOpen) return;
  sheetOpen = null; sheetRoot.replaceChildren(); document.body.style.overflow = '';
  if (!silent) V.stop();
}

/* ---------- PRACTICE ---------- */
function practice(x) {
  const sec = S.section(x.id);
  const pr = sec.practice;
  if (!pr.run) { pr.run = x.practice.map((q) => ({ ...q })); pr.idx = 0; S.save(); }
  document.title = `Practice · ${x.title} · Fraction Championship`;
  const host = el('div');
  show(secHead(x, 'practice'), el('div', { class: 'wrap stage' }, coachCol(), host));
  drawItem();

  function drawItem() {
    if (pr.idx >= pr.run.length) return summary();
    const q = pr.run[pr.idx], P = Q.prompt(q), K = Q.KIND[q.kind];
    const log = pr.log[q.id] || (pr.log[q.id] = { result: null, helpOpens: 0, tries: 0 });
    const isFresh = !!q.fresh;
    let answered = log.result === 'independent' || log.result === 'assisted';
    const num = isFresh ? 'Fresh one' : `Problem ${x.practice.findIndex((y) => y.id === q.id) + 1} of ${x.practice.length}`;
    const fb = el('div', { 'aria-live': 'polite' });
    const foot = el('div', { class: 'actions-row' });
    const nextBtn = el('button', { class: 'btn gold', type: 'button', onclick: () => { pr.idx++; S.save(); drawItem(); host.scrollIntoView?.({ block: 'start' }); } }, 'Next', icon.arrow());
    const helpBtn = el('button', { class: 'help', type: 'button', 'aria-label': 'Help: Coach works through this problem with you', onclick: () => {
      log.helpOpens++; S.save();
      openSheet(q, { trigger: helpBtn, onClose: () => { if (!answered) { helpNote.replaceChildren(el('span', {}, 'Now answer it yourself.')); speak('Now you answer the question.'); } } });
    } }, '?');
    const helpNote = el('span', {}, isFresh && !answered ? 'On your own first. Help opens after you answer.' : 'Stuck? Press ? for step-by-step help.');
    const helpWrap = el('span', { class: 'help-wrap' }, isFresh && !answered ? null : helpBtn, helpNote);
    const check = (v) => {
      if (answered || String(v).trim() === '') return;
      log.tries++;
      if (Q.isCorrect(q, v)) {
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
        if (K.accepts && String(v).trim() !== Q.answerOf(q)) msg += ` Your answer names the same amount as [[${Q.answerOf(q)}]], so it counts.`;
        S.save();
        fb.replaceChildren(el('p', { class: 'fb ok' }, el('b', {}, 'Yes! '), tag, ' ', rich(msg)));
        if (K.solved) { const pic = K.solved(q); if (pic) { vis.replaceChildren(pic); if (!vis.isConnected) qText.after(vis); } }
        if (isFresh) helpWrap.replaceChildren(helpBtn, el('span', {}, 'Want to see how? Press ?'));
        foot.replaceChildren(helpWrap, el('span', { class: 'grow' }), nextBtn); nextBtn.focus();
        speak('Yes! ' + msg);
      } else {
        log.result = 'missed'; S.save();
        const why = Q.feedback(q, v);
        fb.replaceChildren(el('p', { class: 'fb notyet' }, el('b', {}, 'Not yet. '), rich(why), ' ', el('span', {}, 'Try again, or press ? and we’ll do it together.')));
        if (isFresh) helpWrap.replaceChildren(helpBtn, el('span', {}, 'Press ? for step-by-step help.'));
        speak('Not yet. ' + why + ' Try again, or press the question mark and we will do it together.');
      }
    };
    const { input, lock } = askInput(P.input, check);
    const pic = P.visual ? P.visual() : null;
    const vis = el('div', { class: 'visual' }, pic);
    const qText = el('p', { class: 'question', id: 'q-text' }, rich(P.text));
    foot.append(helpWrap);
    host.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'board-top' }, el('span', {}, 'Practice'), el('span', { class: 'count' }, num), isFresh ? el('span', { class: 'tag fresh', style: 'color:#F4C65B' }, 'Your turn') : null),
      el('div', { class: 'board-body' }, qText, pic ? vis : null, input, fb, foot)));
    if (answered) { lock(); fb.replaceChildren(el('p', { class: 'fb info' }, 'You already finished this one.')); foot.replaceChildren(helpWrap, el('span', { class: 'grow' }), nextBtn); }
    speak((isFresh ? 'Your turn, on your own. ' : '') + P.text);
  }
  function freshFor(q) {
    const origin = q.id.split('~')[0];
    const count = pr.run.filter((y) => y.id.startsWith(origin + '~')).length;
    if (count >= 3) return null;
    try { return Q.freshLike({ ...q, id: origin, fresh: undefined }, hash(origin) + count * 7919 + 17, [...x.practice, ...x.test, ...pr.run]); } catch { return null; }
  }
  function summary() {
    const orig = x.practice.map((q) => pr.log[q.id]?.result);
    const indep = orig.filter((r) => r === 'independent').length;
    const fresh = pr.run.filter((q) => q.fresh);
    const freshIndep = fresh.filter((q) => pr.log[q.id]?.result === 'independent').length;
    const helps = Object.values(pr.log).reduce((s, l) => s + l.helpOpens, 0);
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, 'Practice complete')),
      el('div', { class: 'board-body' },
        el('div', { class: 'result-band' }, el('div', {}, el('div', { class: 'k' }, 'On your own, first try'), el('div', { class: 'v' }, indep, el('small', {}, ` / ${orig.length}`))),
          el('div', {}, el('div', { class: 'k' }, 'Fresh ones on your own'), el('div', { class: 'v' }, freshIndep, el('small', {}, ` / ${fresh.length}`))),
          el('div', {}, el('div', { class: 'k' }, 'Times you used ?'), el('div', { class: 'v' }, helps))),
        el('p', {}, `Practice is where we learn, so help is a good thing here. The mastery test is next: ${x.test.length} new problems, on your own.`),
        el('div', { class: 'actions-row' }, el('button', { class: 'btn ghost', type: 'button', onclick: () => { pr.run = null; pr.log = {}; pr.idx = 0; S.save(); practice(x); } }, 'Practice again'), el('span', { class: 'grow' }),
          el('a', { class: 'btn gold', href: `#/${slug(x)}/test` }, 'Take the mastery test', icon.arrow())))));
    speak(`Practice complete. You did ${indep} of ${orig.length} on your own on the first try. Next is the mastery test.`, 'Practice complete. Next is the mastery test.');
  }
}
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ---------- MASTERY TEST (and the Championship) ---------- */
function test(x, { preview = false } = {}) {
  const sec = preview ? null : S.section(x.id);
  if (sec?.test.first) { location.replace(`#/${slug(x)}/results`); return; }
  if (x.final && !preview && !finalUnlocked()) { location.replace('#/final'); return; }
  if (sec && !sec.test.draft) { sec.test.draft = { answers: {}, idx: 0 }; S.save(); }
  const d = preview ? { answers: {}, idx: 0 } : sec.test.draft, items = x.test;
  const persist = () => { if (!preview) S.save(); };
  document.title = `${preview ? 'Preview · ' : ''}${x.final ? 'Championship' : 'Mastery test · ' + x.title} · Fraction Championship`;
  const host = el('div');
  show(secHead(x, 'test'), el('div', { class: 'wrap stage solo' }, preview ? el('p', { class: 'demo-flag preview-flag' }, 'Grown-up preview: unscored. Nothing is saved, and it does not count as the Championship.') : null, host));
  draw();
  function draw() {
    const q = items[d.idx], P = Q.prompt(q), n = d.idx + 1, cur = d.answers[q.id];
    const bases = el('div', { class: 'bases' + (items.length > 20 ? ' many' : ''), role: 'group', 'aria-label': 'Questions' }, ...items.map((y, k) => el('button', { type: 'button', class: d.answers[y.id] != null ? 'filled' : '', 'aria-current': String(k === d.idx), 'aria-label': `Question ${k + 1}${d.answers[y.id] != null ? ', answered' : ''}`, onclick: () => { d.idx = k; persist(); draw(); } }, el('span'))));
    const save = (v) => { if (String(v).trim() === '') return; d.answers[q.id] = String(v).trim(); persist(); saved.textContent = 'Saved.'; bases.children[d.idx].classList.add('filled'); left.textContent = leftText(); };
    const saved = el('span', { class: 'neutral-note', 'aria-live': 'polite' });
    const { input, set } = askInput(P.input, save, { pick: true });
    if (cur != null) set(cur);
    const leftText = () => { const b = items.filter((y) => d.answers[y.id] == null).length; return `No help on the test. Take your time; there is no timer. ${b ? b + ' left to answer.' : 'All answered.'}`; };
    const left = el('span', { class: 'grow neutral-note' }, leftText());
    const last = d.idx === items.length - 1;
    const submit = el('button', { class: 'btn gold', type: 'button', onclick: () => {
      const b = items.filter((y) => d.answers[y.id] == null).map((y) => items.indexOf(y) + 1);
      if (b.length) { guard.replaceChildren(el('p', { class: 'notice warn' }, `Answer every question before you turn it in. Still blank: ${b.slice(0, 12).map((k) => 'question ' + k).join(', ')}${b.length > 12 ? ` and ${b.length - 12} more` : ''}.`)); return; }
      if (preview) { host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, 'Preview finished')), el('div', { class: 'board-body' }, el('p', { class: 'question' }, 'Preview finished. Nothing was scored or saved.'), el('a', { class: 'btn', href: '#/parent' }, 'Back to the report')))); return; }
      S.recordFirstAttempt(sec, items, d.answers, Q.isCorrect);
      location.hash = `#/${slug(x)}/results`;
    } }, x.final ? 'Turn in the Championship' : 'Turn in my test');
    const guard = el('div', { 'aria-live': 'polite' });
    const pic = P.visual ? P.visual() : null;
    host.replaceChildren(el('div', { class: 'board' },
      el('div', { class: 'board-top' }, el('span', {}, x.final ? 'Championship · on your own' : 'Mastery test · on your own'), el('span', { class: 'count' }, `Question ${n} of ${items.length}`)),
      el('div', { class: 'board-body' },
        el('div', { class: 'test-head' }, bases, el('button', { class: 'btn small ghost', type: 'button', onclick: () => V.say(neutralSpeech(q, n)) }, icon.replay(), 'Read it to me')),
        el('p', { class: 'question' }, rich(P.text)), pic ? el('div', { class: 'visual' }, pic) : null, input, saved,
        el('div', { class: 'actions-row' },
          el('button', { class: 'btn ghost', type: 'button', disabled: d.idx === 0 || null, onclick: () => { d.idx--; persist(); draw(); } }, 'Back'),
          left,
          last ? submit : el('button', { class: 'btn', type: 'button', onclick: () => { d.idx++; persist(); draw(); } }, 'Next', icon.arrow())),
        guard)));
    // Test mode: read the question and choices only. Never a hint.
    lastLine = '';
    V.say(neutralSpeech(q, n));
  }
}

/* ---------- RESULTS + FIX IT ---------- */
function results(x) {
  const sec = S.section(x.id);
  if (!sec.test.first) { location.replace(`#/${slug(x)}/test`); return; }
  const f = sec.test.first, rev = sec.test.review;
  const fixed = Object.values(rev).filter((r) => r.mastered).length;
  const masteredCount = f.score + fixed;
  document.title = `Results · ${x.title} · Fraction Championship`;
  const all = masteredCount === f.of;
  const list = el('ol', { class: 'fixlist' }, ...f.missed.map((id) => {
    const q = x.test.find((y) => y.id === id), r = rev[id];
    const stage = r.mastered ? 'Mastered on a fresh question, on your own.' : { fresh: 'Step 3 of 3: a fresh one on your own.', retry: 'Step 2 of 3: try your question again.' }[r.phase] || 'Step 1 of 3: learn it with Coach.';
    return el('li', {}, el('div', {}, el('div', { class: 'q' }, el('span', { class: 'qn' }, `Question ${x.test.indexOf(q) + 1}. `), rich(Q.prompt(q).text)), el('div', { class: 'st' }, r.mastered ? el('span', { class: 'tag indep' }, 'Mastered') : null, ' ', stage)),
      r.mastered ? el('span') : el('a', { class: 'btn small gold', href: `#/${slug(x)}/fix/${id}` }, 'Fix it', icon.arrow()));
  }));
  const bySection = x.final ? SECTIONS.map((s) => { const its = x.test.filter((q) => q.section === s.id); return { s, n: its.length, right: its.filter((q) => !f.missed.includes(q.id)).length }; }) : null;
  const nextInning = !x.final && all ? SECTIONS.find((s) => !status(s).mastered) : null;
  show(secHead(x, 'test'), el('div', { class: 'wrap stage' }, coachCol(all ? 'coach-encouraging' : 'coach-teaching'), el('div', {},
    el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, x.final ? 'Championship results' : 'Mastery test results')),
      el('div', { class: 'board-body' },
        el('div', { class: 'result-band' },
          el('div', {}, el('div', { class: 'k' }, 'First try (kept for good)'), el('div', { class: 'v' }, f.score, el('small', {}, ` / ${f.of}`))),
          el('div', {}, el('div', { class: 'k' }, 'Mastered now'), el('div', { class: 'v' }, masteredCount, el('small', {}, ` / ${f.of}`))),
          el('div', {}, el('div', { class: 'k' }, innLabel(x)), el('div', { class: 'v', style: 'font-size:34px;padding-top:12px' }, all ? (x.final ? 'Champion' : 'Mastered') : `${f.of - masteredCount} to fix`))),
        bySection ? el('div', { class: 'linescore', role: 'table', 'aria-label': 'Championship first try by inning' },
          el('div', { role: 'row', class: 'ls-row h' }, el('span', { role: 'columnheader' }, 'Inning'), ...bySection.map(({ s }) => el('span', { role: 'columnheader' }, s.no))),
          el('div', { role: 'row', class: 'ls-row' }, el('span', { role: 'rowheader' }, 'Right'), ...bySection.map(({ s, n, right }) => el('span', { role: 'cell', class: right === n ? 'all' : '', 'aria-label': `Inning ${s.no}: ${right} of ${n}` }, `${right}/${n}`)))) : null,
        all ? el('div', {}, art('championship-celebration', '16:9'), el('p', { class: 'question', style: 'margin-top:14px' }, x.final ? 'Champion! Every Championship question is mastered. You are ready for Monday.' : `${innLabel(x)} mastered! ${nextInning ? `Next up: Inning ${nextInning.no}, ${nextInning.title}.` : finalUnlocked() ? 'All nine innings are mastered. The Championship is unlocked!' : ''}`))
          : el('p', {}, 'Every miss is a chance to learn. For each one: learn it with Coach, try it again, then prove it on a fresh one on your own.'),
        f.missed.length ? list : null,
        el('div', { class: 'actions-row' }, el('a', { class: 'btn ghost', href: '#/dugout' }, 'Back to the dugout'), el('span', { class: 'grow' }),
          nextInning ? el('a', { class: 'btn gold', href: `#/${slug(nextInning)}` }, `Inning ${nextInning.no}`, icon.arrow()) : !x.final && all && finalUnlocked() ? el('a', { class: 'btn gold', href: '#/final' }, 'To the Championship', icon.arrow()) : null,
          x.final ? null : el('a', { class: 'btn', href: `#/${slug(x)}/teach` }, 'Review the lesson')))))));
  speak(all ? `${x.final ? 'Championship' : 'Inning ' + x.no} mastered! First try, ${f.score} out of ${f.of}.` : `First try: ${f.score} out of ${f.of}. Let's fix the ${f.of - masteredCount} you missed, one at a time.`,
    all ? `${x.final ? 'Championship' : 'Inning ' + x.no} mastered!` : 'Let\'s fix the ones you missed, one at a time.');
}

function fix(x, id) {
  const sec = S.section(x.id);
  const r = sec.test.review[id];
  const orig = x.test.find((y) => y.id === id);
  if (!sec.test.first || !r || !orig || r.mastered) { location.replace(`#/${slug(x)}/results`); return; }
  document.title = `Fix it · ${x.title} · Fraction Championship`;
  const host = el('div');
  const n = x.test.indexOf(orig) + 1;
  show(secHead(x, 'test'), el('div', { class: 'wrap stage' }, coachCol(), host));
  const target = () => (r.fresh.length && !r.fresh[r.fresh.length - 1].correct ? r.fresh[r.fresh.length - 1].q : orig);
  const go = (phase) => { r.phase = phase; S.save(); ({ learn: reteach, retry, fresh: freshCheck })[phase](); };
  go(r.phase || 'learn');

  function reteach() {
    const q = target();
    const theirs = q === orig ? sec.test.first.answers[id] : r.fresh[r.fresh.length - 1].answer;
    const intro = `You answered ${displayAnswer(q, theirs)}. ${Q.feedback(q, theirs)} Let's go step by step.`;
    const box = el('div');
    const P = Q.prompt(q);
    host.replaceChildren(el('p', { class: 'eyebrow' }, `Question ${n} · Step 1 of 3 · Learn it`), el('p', { class: 'question' }, rich(P.text)), P.visual ? el('div', { class: 'visual small' }, P.visual()) : null, box);
    const nextPhase = r.retry === true ? 'fresh' : 'retry';
    runSteps(box, Q.tutorFor(q), { label: 'Learn it with Coach', intro, doneLabel: nextPhase === 'retry' ? 'Try my question again' : 'Get a fresh one', onDone: () => go(nextPhase) });
  }
  function retry() {
    oneQuestion(orig, `Question ${n} · Step 2 of 3 · Try your question again`, 'Same question, on your own.', (v, ok) => {
      r.retry = ok; S.save();
      return ok ? { msg: 'Yes! Now prove it on a fresh one.', next: () => go('fresh'), label: 'Get a fresh one' } : { msg: Q.feedback(orig, v), next: () => go('learn'), label: 'Learn it again with Coach' };
    });
  }
  function freshCheck() {
    const others = x.final ? SECTIONS.flatMap((s) => [...s.practice, ...s.test]) : [...x.practice];
    const avoid = [...others, ...x.test, ...(sec.practice.run || []), ...r.fresh.map((y) => y.q)];
    let q;
    try { q = Q.freshLike({ ...orig, id }, hash(id) + r.fresh.length * 104729 + 3, avoid); } catch { q = Q.freshLike({ ...orig, id }, hash(id) + r.fresh.length * 104729 + 3, []); }
    oneQuestion(q, `Question ${n} · Step 3 of 3 · A fresh one`, 'New numbers, on your own. No help on this one.', (v, ok) => {
      r.fresh.push({ q, answer: String(v), correct: ok });
      if (ok) { r.mastered = true; S.updateMastery(sec); }
      S.save();
      return ok ? { msg: 'All you! That one is mastered.', next: () => { location.hash = `#/${slug(x)}/results`; }, label: 'Back to results' }
        : { msg: Q.feedback(q, v) + ' Let’s learn from this one, then try another.', next: () => go('learn'), label: 'Learn it with Coach' };
    });
  }
  function oneQuestion(q, eyebrow, note, judge) {
    const P = Q.prompt(q), fb = el('div', { 'aria-live': 'polite' }), foot = el('div', { class: 'actions-row' }, el('span', { class: 'neutral-note' }, note));
    let done = false;
    const { input, lock } = askInput(P.input, (v) => {
      if (done || String(v).trim() === '') return;
      done = true; lock();
      const ok = Q.isCorrect(q, v), res = judge(v, ok);
      fb.replaceChildren(el('p', { class: 'fb ' + (ok ? 'ok' : 'notyet') }, el('b', {}, ok ? 'Yes! ' : 'Not yet. '), rich(res.msg)));
      const goBtn = el('button', { class: 'btn gold', type: 'button', onclick: res.next }, res.label, icon.arrow());
      foot.replaceChildren(el('span', { class: 'grow' }), goBtn); goBtn.focus();
      speak((ok ? 'Yes! ' : 'Not yet. ') + res.msg);
    });
    const pic = P.visual ? P.visual() : null;
    host.replaceChildren(el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, eyebrow)),
      el('div', { class: 'board-body' }, el('p', { class: 'question' }, rich(P.text)), pic ? el('div', { class: 'visual' }, pic) : null, input, fb, foot)));
    speak(note + ' ' + P.text);
  }
}

/* ---------- CHAMPIONSHIP gate ---------- */
function finalHome() {
  const st = status(FINALSEC);
  if (st.first) { location.replace('#/final/results'); return; }
  if (finalUnlocked()) { location.replace('#/final/test'); return; }
  document.title = 'Championship · Fraction Championship';
  const left = SECTIONS.filter((x) => !status(x).mastered);
  show(secHead(FINALSEC), el('div', { class: 'wrap stage solo' }, el('div', { class: 'board' }, el('div', { class: 'board-top' }, el('span', {}, 'Locked')),
    el('div', { class: 'board-body' }, el('p', { class: 'question' }, `The Championship unlocks when all nine innings are mastered. ${left.length} to go:`),
      el('ul', { class: 'togo' }, ...left.map((x) => el('li', {}, el('a', { href: `#/${slug(x)}` }, `Inning ${x.no}: ${x.title}`), ` · ${status(x).first ? 'fix the misses' : 'next: ' + nextPhase(x)}`))),
      el('p', { class: 'neutral-note' }, '50 mixed questions from all nine innings. Coach can read each question aloud, but there is no help and no score until you turn it in. There is no timer.'),
      el('div', { class: 'actions-row' }, el('a', { class: 'btn gold', href: '#/play' }, 'Play ball: next step', icon.arrow()), el('span', { class: 'grow' }), el('a', { class: 'btn ghost small', href: '#/final/preview' }, 'Grown-ups: unscored preview'))))));
  speak(`The Championship unlocks after all nine innings are mastered. ${left.length} to go.`, 'The Championship unlocks after all nine innings are mastered.');
}

/* ---------- PARENT REPORT ---------- */
function sectionSummary(x, sec) {
  if (!sec) return null;
  const logs = Object.entries(sec.practice?.log || {});
  const origs = logs.filter(([k]) => !k.includes('~'));
  const freshs = logs.filter(([k]) => k.includes('~'));
  const f = sec.test.first;
  const pend = f ? Object.entries(sec.test.review).filter(([, r]) => !r.mastered).map(([k]) => k) : [];
  return {
    teachDone: x.final ? 0 : Q.requiredTeach(x).filter((k) => sec.teach?.seen?.[k]).length,
    indep: origs.filter(([, l]) => l.result === 'independent').length, assisted: origs.filter(([, l]) => l.result === 'assisted').length,
    missedNow: origs.filter(([, l]) => l.result === 'missed').length,
    helps: logs.reduce((s, [, l]) => s + (l.helpOpens || 0), 0), fresh: freshs.length, freshInd: freshs.filter(([, l]) => l.result === 'independent').length,
    f, pend, fixed: f ? Object.values(sec.test.review).filter((r) => r.mastered).length : 0, mastered: !!(f && sec.test.mastered),
    assistedIds: origs.filter(([, l]) => l.result !== 'independent').map(([k]) => k),
  };
}
function parent(demo = false) {
  document.title = 'Grown-up report · Fraction Championship';
  const data = demo ? demoData() : S.load();
  const all = [...SECTIONS, FINALSEC];
  const sum = Object.fromEntries(all.map((x) => [x.id, sectionSummary(x, data.sections[x.id])]));
  const qById = Object.fromEntries(all.flatMap((x) => [...x.practice, ...x.test]).map((q) => [q.id, q]));
  const qno = (x, id) => 'Q' + (x.test.findIndex((q) => q.id === id) + 1);
  const row = (x) => {
    const s = sum[x.id], name = x.final ? '★ Championship (50)' : `${x.no}. ${x.title}`;
    if (!s) return el('tr', {}, el('th', { scope: 'row' }, name), el('td', { colspan: 5 }, x.final ? (SECTIONS.every((y) => sum[y.id]?.mastered) ? 'Unlocked, not taken yet.' : 'Locked until all nine innings are mastered.') : 'Not started yet.'));
    const missedList = s.f ? s.f.missed.map((id) => `${qno(x, id)} ${Q.skillOf(qById[id] || x.test.find((q) => q.id === id))}`) : [];
    return el('tr', {}, el('th', { scope: 'row' }, name),
      el('td', { 'data-label': 'Teach' }, x.final ? '–' : `${s.teachDone} of 3 examples`),
      el('td', { 'data-label': 'Practice' }, x.final ? '–' : `${s.indep} on own · ${s.assisted} with help${s.missedNow ? ` · ${s.missedNow} not finished` : ''} · ? opened ${s.helps} · fresh ${s.freshInd}/${s.fresh} on own`),
      el('td', { 'data-label': 'First try (kept)' }, s.f ? [`${s.f.score} / ${s.f.of}`, el('span', { class: 'when' }, String(s.f.at).slice(0, 10))] : 'Not taken'),
      el('td', { 'data-label': 'Mastery now' }, s.f ? `${s.f.score + s.fixed} / ${s.f.of}${s.mastered ? ' · mastered' : ''}` : '–'),
      el('td', { 'data-label': 'First-try misses' }, s.f ? (missedList.length ? el('div', {}, ...missedList.map((m, i) => el('div', { class: s.pend.includes(s.f.missed[i]) ? 'open' : 'closed' }, m, s.pend.includes(s.f.missed[i]) ? ' (to fix)' : ' (fixed)'))) : 'None missed') : '–'));
  };
  // Concepts needing instruction: first-try misses (open ones first) and practice items that needed help.
  const need = {};
  for (const x of all) {
    const s = sum[x.id]; if (!s) continue;
    for (const id of s.f?.missed || []) { const q = x.test.find((y) => y.id === id); const k = Q.skillOf(q); need[k] = need[k] || { open: 0, fixed: 0, help: 0 }; need[k][s.pend.includes(id) ? 'open' : 'fixed']++; }
    for (const id of s.assistedIds) { const q = qById[id]; if (!q) continue; const k = Q.skillOf(q); need[k] = need[k] || { open: 0, fixed: 0, help: 0 }; need[k].help++; }
  }
  const needList = Object.entries(need).sort((a, b) => b[1].open * 10 + b[1].help - (a[1].open * 10 + a[1].help));
  // Overall completion: teach, practice and mastery for each inning, plus taking and mastering the final (29 steps).
  let done = 0;
  for (const x of SECTIONS) { const s = sum[x.id]; if (!s) continue; if (s.teachDone === 3) done++; if (x.practice.every((q) => ['independent', 'assisted'].includes(data.sections[x.id].practice.log[q.id]?.result))) done++; if (s.mastered) done++; }
  if (sum.FINAL?.f) done++; if (sum.FINAL?.mastered) done++;
  const pct = Math.round((done / 29) * 100);
  const totals = Object.values(sum).filter(Boolean).reduce((a, s) => ({ indep: a.indep + s.indep, assisted: a.assisted + s.assisted, freshInd: a.freshInd + s.freshInd, fresh: a.fresh + s.fresh }), { indep: 0, assisted: 0, freshInd: 0, fresh: 0 });
  let confirmReset = false;
  const resetBtn = el('button', { class: 'btn ghost small', type: 'button', onclick: () => {
    if (!confirmReset) { confirmReset = true; resetBtn.textContent = 'Press again to erase all progress'; resetMsg.textContent = 'This erases first-try scores too. It cannot be undone.'; return; }
    S.reset(); parent();
  } }, 'Reset all progress');
  const resetMsg = el('span', { class: 'neutral-note', 'aria-live': 'polite' });
  const masteredN = SECTIONS.filter((x) => sum[x.id]?.mastered).length;
  show(el('section', { class: 'page-head on-dark' }, el('div', { class: 'wrap' }, el('p', { class: 'eyebrow' }, 'For grown-ups'), el('h1', {}, 'Progress report'),
    el('p', {}, 'Scores are for practice and coaching. They do not predict a school grade.'))),
  el('div', { class: 'wrap report-wrap' },
    demo ? el('p', {}, el('span', { class: 'demo-flag' }, 'Demo: sample data, not your child’s progress')) : null,
    !S.persistent && !demo ? el('p', { class: 'notice warn' }, 'This browser is blocking saved progress (private mode or a school setting). Progress lasts only until this page is closed.') : null,
    el('div', { class: 'result-band report-band' },
      el('div', {}, el('div', { class: 'k' }, 'Overall completion'), el('div', { class: 'v' }, pct, el('small', {}, '%'))),
      el('div', {}, el('div', { class: 'k' }, 'Innings mastered'), el('div', { class: 'v' }, masteredN, el('small', {}, ' / 9'))),
      el('div', {}, el('div', { class: 'k' }, 'Practice problems on own'), el('div', { class: 'v' }, totals.indep, el('small', {}, ` · ${totals.assisted} with help`))),
      el('div', {}, el('div', { class: 'k' }, 'Championship first try'), el('div', { class: 'v' }, sum.FINAL?.f ? sum.FINAL.f.score : '–', el('small', {}, sum.FINAL?.f ? ' / 50' : '')))),
    el('div', { class: 'table-scroll' }, el('table', { class: 'report' },
      el('caption', { class: 'sr' }, 'Progress by inning'),
      el('thead', {}, el('tr', {}, ...['Inning', 'Teach', 'Practice', 'First try (kept)', 'Mastery now', 'First-try misses'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, ...all.map(row)))),
    el('h2', { class: 'report-h' }, 'Concepts needing instruction'),
    needList.length ? el('ul', { class: 'need' }, ...needList.map(([k, v]) => el('li', { class: v.open ? 'open' : '' }, el('b', {}, k), ' · ',
      [v.open ? `${v.open} test miss${v.open > 1 ? 'es' : ''} still to fix` : null, v.fixed ? `${v.fixed} test miss${v.fixed > 1 ? 'es' : ''} fixed on a fresh question` : null, v.help ? `${v.help} practice item${v.help > 1 ? 's' : ''} needed help` : null].filter(Boolean).join(' · '))))
      : el('p', {}, 'Nothing flagged yet.'),
    el('p', { class: 'neutral-note' }, '“On own” = right on the first try with no ? help. “With help” = right after a hint, a second try or the ? lesson; each is followed by a fresh problem to do alone. A test miss counts as fixed only when a fresh question is answered without help. Fresh questions answered on their own in practice: ' + `${totals.freshInd} of ${totals.fresh}.`),
    el('div', { class: 'actions-row no-print' },
      demo ? el('a', { class: 'btn', href: '#/parent' }, 'Show real progress') : el('a', { class: 'btn ghost small', href: '#/parent/demo' }, 'Show a demo report'),
      el('button', { class: 'btn ghost small', type: 'button', onclick: () => window.print() }, 'Print report'),
      el('a', { class: 'btn ghost small', href: '#/print' }, 'Printables'),
      el('a', { class: 'btn ghost small', href: '#/final/preview' }, 'Preview the Championship (unscored)'),
      el('span', { class: 'grow' }), demo ? null : resetBtn, resetMsg)));
  lastLine = '';
}
function demoData() {
  const log = (ids) => Object.fromEntries(ids.map(([id, result, helpOpens = 0]) => [id, { result, helpOpens }]));
  const full = (sid, n, extra = []) => log([...Array.from({ length: n }, (_, i) => [`${sid}-P${String(i + 1).padStart(2, '0')}`, 'independent']), ...extra]);
  return { sections: {
    S1: { teach: { seen: { ex1: true, ex2: true, ex3: true } }, practice: { log: full('S1', 13) }, test: { first: { score: 12, of: 13, missed: ['S1-T05'], at: '2026-12-12T09:00:00Z' }, review: { 'S1-T05': { mastered: true } }, mastered: true } },
    S2: { teach: { seen: { ex1: true, ex2: true, ex3: true } }, practice: { log: { ...full('S2', 10), 'S2-P05': { result: 'assisted', helpOpens: 1 }, 'S2-P05~1': { result: 'independent', helpOpens: 0 } } }, test: { first: { score: 9, of: 10, missed: ['S2-T05'], at: '2026-12-12T10:00:00Z' }, review: { 'S2-T05': { mastered: false } }, mastered: false } },
    S3: { teach: { seen: { ex1: true, ex2: true } }, practice: { log: log([['S3-P01', 'independent'], ['S3-P02', 'assisted', 1], ['S3-P04', 'assisted', 2]]) }, test: { first: null, review: {}, mastered: false } },
    S7: { teach: { seen: { ex1: true, ex2: true, ex3: true } }, practice: { log: full('S7', 10) }, test: { first: { score: 8, of: 10, missed: ['S7-T04', 'S7-T09'], at: '2026-12-12T11:00:00Z' }, review: { 'S7-T04': { mastered: true }, 'S7-T09': { mastered: false } }, mastered: false } },
  } };
}

/* ---------- PRINTABLES ---------- */
function printHub() {
  document.title = 'Printables · Fraction Championship';
  show(el('section', { class: 'page-head on-dark' }, el('div', { class: 'wrap' }, el('p', { class: 'eyebrow' }, 'For the fridge, the car and Monday morning'), el('h1', {}, 'Printables'),
    el('p', {}, 'US Letter pages. Answer keys print separately, so the practice pages stay clean.'))),
  el('div', { class: 'wrap report-wrap' }, el('ul', { class: 'print-list' }, ...PRINTS.map((p) => el('li', {}, el('div', {}, el('h3', {}, p.title), el('p', {}, p.desc, ` · ${p.pages} ${p.pages === 1 ? 'page' : 'pages'}`)),
    el('div', { class: 'pl-act' }, el('a', { class: 'btn small', href: `#/print/${p.key}` }, 'Open'), p.hasKey ? el('a', { class: 'btn small ghost', href: `#/print/${p.key}-key` }, 'Answer key') : null))))));
  lastLine = '';
}
function printSheet(key) {
  const out = renderPrint(key);
  if (!out) { location.replace('#/print'); return; }
  document.title = `${out.title} · Fraction Championship`;
  show(el('div', { class: 'wrap no-print', style: 'padding:20px 0' }, el('div', { class: 'actions-row' }, el('button', { class: 'btn gold', type: 'button', onclick: () => window.print() }, 'Print'),
    out.keyHref ? el('a', { class: 'btn ghost', href: out.keyHref }, 'Answer key (print separately)') : null, out.backHref ? el('a', { class: 'btn ghost', href: out.backHref }, 'Student pages') : null,
    el('a', { class: 'btn ghost', href: '#/print' }, 'All printables'))), ...out.pages);
  lastLine = '';
}

/* ---------- router ---------- */
function route() {
  V.stop();
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b, c] = h.split('/');
  if (!a) return home();
  if (a === 'dugout') return dugout();
  if (a === 'play') { location.replace(nextStep()); return; }
  const m = /^s([1-9])$/.exec(a);
  if (m) {
    const x = SECTIONS[+m[1] - 1];
    if (!b) { location.replace(`#/${a}/${nextPhase(x)}`); return; }
    if (b === 'teach') return teach(x);
    if (b === 'practice') return practice(x);
    if (b === 'test') return test(x);
    if (b === 'results') return results(x);
    if (b === 'fix' && c) return fix(x, c);
  }
  if (a === 'final') {
    if (!b) return finalHome();
    if (b === 'preview') return test(FINALSEC, { preview: true });
    if (!finalUnlocked() && !status(FINALSEC).first) { location.replace('#/final'); return; }
    if (b === 'test') return test(FINALSEC);
    if (b === 'results') return results(FINALSEC);
    if (b === 'fix' && c) return fix(FINALSEC, c);
  }
  if (a === 'parent') return parent(b === 'demo');
  if (a === 'print') return b ? printSheet(b) : printHub();
  return home();
}
window.addEventListener('hashchange', route);
drawDock();
S.load();
loadAssets().then(route);
