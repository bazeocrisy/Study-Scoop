// Math Arcade: home, today's challenge, free play, rewards, assessment and the grown-up dashboard.
// Routes (after the #): / · /daily · /play/<game> · /rewards · /assess · /grownups
import * as E from './engine.js';
import * as store from './store.js';
import { practiceKey, readPractice, practicePool, toggleTable, toggleFact, exactFactsFor } from './practice.js';
import * as audio from './audio.js';
import * as art from './assets.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';
import { startPlay } from './play.js';
import { prepareOffline } from './install.js';
import { runQuiz, finishRun, resultView } from './assess.js';
import { dashboardView, restorePanel, resetButton, backupButton } from './dashboard.js';
import { SHOP, SLOT_NAMES, GAME_NAMES, TROPHIES, buy, equip, checkTrophies, shopArtId } from './rewards.js';

const root = document.getElementById('arcade');
// `db` is the learning book of the operation chosen on the home screen (multiplication, or division: D64). Stars, the
// shop, trophies and settings are shared by both books (store.book). It is looked up again on every screen.
let db = store.book();
audio.configure(db.settings);
const OP_NAME = Object.fromEntries(E.OPS.map(id => [id, E.SKILLS[id].name]));
const tablePool = () => practicePool(db);
function setOp(op) { if (store.opNow() === op) return; db.settings.op = op; store.save(); db = store.book(); }
let active = null;   // the running game or quiz (closed before the next screen)

const GAMES = [
  { id: 'derby', name: 'Home Run Derby', tag: 'Answer to swing. Smash it out of the park!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#38bdf8"/><path d="M0 60h120v30H0z" fill="#22c55e"/><circle cx="84" cy="30" r="15" fill="#fff" stroke="#ef4444" stroke-width="3"/><rect x="18" y="26" width="58" height="12" rx="6" transform="rotate(-32 47 32)" fill="#d9a25e"/><circle cx="28" cy="58" r="11" fill="#7a4a2a"/><path d="M17 56a11 11 0 0 1 22 0z" fill="#2563eb"/></svg>' },
  { id: 'galaxy', name: 'Math Galaxy', tag: 'Answer to fire. Blast the asteroids!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#1e1b4b"/><circle cx="20" cy="18" r="2" fill="#fff"/><circle cx="96" cy="14" r="2" fill="#fff"/><circle cx="64" cy="74" r="2" fill="#fff"/><path d="M14 46l34-12 16 12-16 12z" fill="#38bdf8"/><circle cx="40" cy="46" r="6" fill="#7a4a2a"/><path d="M64 46h18" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/><path d="M92 28l14 6 4 16-12 12-14-6-4-14z" fill="#94a3b8"/></svg>' },
  { id: 'racers', name: 'Math Racers', tag: 'Answer for turbo. Win the race!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#fde68a"/><path d="M0 54h120v36H0z" fill="#475569"/><path d="M8 72h18M40 72h18M72 72h18" stroke="#fff" stroke-width="4"/><rect x="26" y="38" width="66" height="20" rx="9" fill="#ef4444"/><rect x="42" y="24" width="34" height="20" rx="9" fill="#ef4444"/><circle cx="59" cy="34" r="6" fill="#7a4a2a"/><circle cx="42" cy="60" r="9" fill="#111"/><circle cx="78" cy="60" r="9" fill="#111"/></svg>' },
  { id: 'hoops', name: 'Basketball Shootout', tag: 'Answer to shoot. Swish it through the net!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#1e293b"/><path d="M0 58h120v32H0z" fill="#e3b27a"/><path d="M0 64h120M0 72h120M0 81h120" stroke="#c98f55" stroke-width="1.5"/><rect x="72" y="12" width="34" height="24" rx="3" fill="#e0f2fe" stroke="#fff" stroke-width="2"/><rect x="83" y="22" width="12" height="9" fill="none" stroke="#ef4444" stroke-width="1.6"/><ellipse cx="89" cy="38" rx="10" ry="2.6" fill="none" stroke="#ea580c" stroke-width="2.4"/><path d="M80 39l4 12h10l4-12M84 39l5 12 5-12" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M40 34q22-30 46-3" fill="none" stroke="#fde68a" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="66" cy="16" r="7" fill="#ea580c"/><path d="M59 16h14M66 9v14" stroke="#1c1917" stroke-width="1.2"/><rect x="24" y="40" width="16" height="20" rx="5" fill="#1d4ed8"/><circle cx="32" cy="32" r="8" fill="#7a4a2a"/><path d="M24 30a8 8 0 0 1 16 0z" fill="#1c1008"/><path d="M38 42l6-12" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round"/><path d="M27 60v14M37 60v14" stroke="#7a4a2a" stroke-width="5" stroke-linecap="round"/></svg>' },
];
const PART = {
  warmup: { label: 'Warm-up', eyebrow: 'Part 1', title: 'Warm-up', text: 'Start with facts you know. Take your time.' },
  missed: { label: 'Tricky Facts', eyebrow: 'Next up', title: 'Tricky Facts', text: 'These gave you trouble before. If you miss one, the coach will show you a strategy.' },
  fresh: { label: 'New Facts', eyebrow: 'Next up', title: 'New Facts', text: 'Some of these may be new. Try each one. The coach helps when you need it.' },
  mixed: { label: 'Mix-Up', eyebrow: 'Almost there', title: 'Mix-Up', text: 'All kinds of facts, mixed together. Show what you remember!' },
  again: { label: 'Try Again' },
};
const today = () => E.dayKey(now());
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const shut = () => { if (active) { active.close(); active = null; } };
const isGame = (id) => typeof id === 'string' && Object.hasOwn(GAME_NAMES, id);
/** The page title follows the screen (a screen reader and the tab strip both read it). */
const setTitle = (name) => { document.title = name ? `${name} · MathQuest Arcade · Transforming Youth, Inc.` : 'MathQuest Arcade · Transforming Youth, Inc.'; };

// Another tab took over the saved progress: this one stops (it would overwrite the newer progress) and offers a reload.
// It stays stopped: every route change, Back, Forward or typed address comes back to this screen (see route).
function staleScreen() {
  shut(); closeDialogs();
  document.body.dataset.screen = 'menu'; document.body.dataset.stale = 'true';
  setTitle('Open in another tab');
  if (root.querySelector('.stale')) return;
  clear(root).append(h('section', { class: 'done stale' },
    h('h1', {}, 'Math Arcade is open in another tab'),
    h('p', {}, 'Your progress is being saved there. To keep it safe, this tab has stopped.'),
    h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'use-here' }, onclick: () => location.reload() }, 'Play here instead')));
}
store.onStale(staleScreen);
/** True (and the stopped screen is showing) when this tab may no longer play: checked before any screen or game starts. */
const stopped = () => { if (store.checkOwner()) return false; staleScreen(); return true; };

function screen(...kids) { if (stopped()) return; shut(); document.body.dataset.screen = 'menu'; clear(root).append(...kids); root.focus({ preventScroll: true }); window.scrollTo(0, 0); }
// `heading: false` where the screen below brings its own main heading (one h1 on every screen).
function topbar(title, back = '#/', { heading = true } = {}) {
  return h('header', { class: 'topbar' }, h('a', { class: 'btn btn-quiet', href: back }, back === '#/' ? '⌂ Home' : '‹ Back'), heading ? h('h1', {}, title) : h('p', { class: 'topbar-title' }, title), h('span', { class: 'star-count', 'aria-label': `${db.profile.stars} stars` }, `⭐ ${db.profile.stars}`));
}
/** A game or a test has just been drawn: put the keyboard and the screen reader inside it. */
function focusPlay() { if (!root.contains(document.activeElement) || document.activeElement === root) root.focus({ preventScroll: true }); }

// ---- saving trouble, shown on every screen ---------------------------------------------------------------------------
const SAVE_TEXT = {
  blocked: 'This browser is not saving progress (private mode or a blocked setting). You can still play, but progress will be gone when you close the page.',
  full: 'This device is out of room, so new progress is not being saved. Ask a grown-up to free up some space. You can still play.',
};
const saveNote = () => (SAVE_TEXT[store.saveState()] ? h('p', { class: 'warn', dataset: { save: store.saveState() } }, SAVE_TEXT[store.saveState()]) : null);
// Storage filling up in the middle of a game must be seen too: a thin strip over any screen, gone when saving works again.
function paintSaveStrip() {
  const state = store.saveState();
  let strip = document.querySelector('.save-strip');
  // The screens make room for the strip through a class and a measured height on the body (no `:has()`: W2-04).
  document.body.classList.toggle('has-strip', state === 'full');
  if (state !== 'full') { strip?.remove(); stripSize.disconnect(); document.body.style.removeProperty('--strip-h'); return; }
  if (!strip) { strip = h('p', { class: 'save-strip', role: 'status', dataset: { save: 'full' } }); document.body.append(strip); stripSize.observe(strip); }
  strip.textContent = 'Not saving: this device is out of room. Tell a grown-up.';
  sizeStrip();
}
/** The strip's real height (one line or two, a notch): everything under it starts exactly there. */
function sizeStrip() { const strip = document.querySelector('.save-strip'); if (strip) document.body.style.setProperty('--strip-h', `${Math.ceil(strip.getBoundingClientRect().height)}px`); }
const stripSize = new ResizeObserver(sizeStrip);
store.onSaveState(paintSaveStrip);

// ---- home ----------------------------------------------------------------------------------------------------------
function planLine(ps) {
  if (ps.finished) return 'All 144 facts mastered. Keep them strong with a little practice!';
  if (!ps.seen) return `Your ${ps.days}-day plan starts with your first challenge.`;
  return `Day ${Math.min(ps.day, ps.days)} of ${ps.days} · ${ps.seen} of 144 facts started${ps.over ? '' : ps.onTrack ? ' · right on track' : ' · a little extra practice will catch you up'}`;
}
/** Where the challenge in progress is, for the home screen: practice questions first, then the Quick Check. */
function dailyNote(cur) {
  if (cur.index < cur.queue.length) return `You are on question ${cur.index + 1} of ${cur.queue.length}.`;
  const answered = cur.checkRun ? cur.checkRun.answers.length : 0;
  return `Practice is done. Next: Quick Check question ${Math.min(answered + 1, cur.check.length)} of ${cur.check.length}.`;
}
function home(step = 1) {
  settleFree(); settleDaily();
  setTitle(['', 'Choose your facts', 'Choose your game'][step - 1]);
  const op = E.opOf(db), choice = readPractice(db);
  const selected = choice.facts.length
    ? choice.facts.length <= 3 ? choice.facts.map(id => E.factText(E.getFact(id))).join(' · ') : choice.facts.length + ' chosen facts'
    : choice.tables.length ? E.SKILLS[op].sign + ' ' + choice.tables.join(', ') : 'All facts mixed';
  const sum = E.summary(db, now()), ps = E.planStatus(db, now());
  // "Keep going" only for a challenge that was really begun (a game picked or a question answered), not one only looked at.
  const open = db.current && db.current.day === today() && !db.current.done ? db.current : null;
  const cur = open && (open.index > 0 || open.game || open.checkRun) ? open : null;
  const doneToday = db.sessions.some((s) => s.type === 'daily' && s.day === today() && !s.unfinished);
  const name = db.profile.nickname;
  const hero = step === 1 ? art.url('arcade-hero') : null;
  screen(h('section', { class: 'home quest', dataset: { step } },
    h('header', { class: 'home-top' },
      step === 1 && learnerButton(),
      step > 1 ? h('a', { class: 'btn btn-small', href: step === 2 ? '#/' : '#/facts' }, step === 2 ? '⌂ Home' : '‹ Back') :
        h('a', { class: 'btn btn-small reset-entry', href: '#/reset', dataset: { act: 'open-reset' } }, 'Reset progress'),
      h('span', { class: 'star-count', 'aria-label': `${db.profile.stars} stars` }, `⭐ ${db.profile.stars}`),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settings', dataset: { act: 'settings' }, onclick: settingsDialog }, '⚙')),
    h('div', { class: 'quest-banner', hidden: step !== 1 },
      hero ? h('img', { class: 'hero-art', src: hero, alt: '', width: '1600', height: '900', onerror: e => e.target.remove() }) : null,
      step === 1 && h('div', { class: 'brand' },
        h('h1', { class: 'hero-title' },
          h('span', { class: 'sr-only' }, 'MathQuest Arcade'),
          h('img', { class: 'quest-logo', alt: '', src: 'math-arcade/art/mathquest-logo.webp', width: 900, height: 332,
            onerror: e => { e.target.previousElementSibling.classList.remove('sr-only'); e.target.remove(); } })),
        h('p', {}, 'by Transforming Youth, Inc.'))),
    h('ol', { class: 'quest-path', 'aria-label': 'Steps to play' },
      ['Math', 'Facts', 'Game'].map((label, i) =>
        h('li', { 'aria-current': step === i + 1 ? 'step' : null },
          h('b', { 'aria-hidden': 'true' }, i + 1 < step ? '✓' : i + 1), label))),
    h('section', { hidden: step !== 1 },
      h('h2', { class: 'quest-title' }, 'What do you want to practice?'),
      h('div', { class: 'op-switch', role: 'group', 'aria-label': 'What to practice' },
        E.OPS.map(id => h('button', {
          class: 'quest-op', type: 'button', dataset: { op: id },
          onclick: () => { if (!stopped()) { setOp(id); go('#/facts'); } }
        }, h('b', { 'aria-hidden': 'true' }, E.SKILLS[id].sign),
        h('span', {}, h('strong', {}, OP_NAME[id]), h('small', {}, E.SKILLS[id].example)),
        h('i', { 'aria-hidden': 'true' }, '›'))))),
    h('section', { hidden: step !== 2 },
      step === 2 && h('h1', { class: 'quest-title', tabindex: '-1' }, OP_NAME[op]),
      practicePanel(),
      h('a', { class: 'btn quest-next', href: '#/games' }, 'Next: Pick a game →')),
    h('section', { hidden: step !== 3 },
      step === 3 && h('h1', { class: 'quest-title', tabindex: '-1' }, 'Pick a game to play!'),
      h('p', { class: 'quest-summary' }, OP_NAME[op] + ' · ' + selected),
      h('div', { class: 'row' }, h('a', { class: 'btn btn-small', href: '#/' }, '⌂ Arcade home')),
      h('div', { class: 'game-cards' }, GAMES.map(gm => gameCard(gm, '#/play/' + gm.id, null, step === 3)))),
    h('div', { class: 'hero', hidden: step !== 1 },
      h('p', { class: 'hero-kicker' }, name ? `Welcome back, ${name}!` : `${OP_NAME[op]} facts 1 to 12`),
      name ? h('p', { class: 'quest-book' }, OP_NAME[op]) : null,
      h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'daily' }, onclick: () => { audio.unlock(); wantBonus = !cur && doneToday; go('#/daily'); } }, cur ? 'Keep Going: Today\'s Challenge' : doneToday ? 'Play a Bonus Challenge' : 'Start Today\'s Challenge'),
      h('p', { class: 'hero-note' }, cur ? dailyNote(cur) : doneToday ? 'Today\'s challenge is done. Great work!' : `About ${db.settings.size === 'short' ? '8' : '15 to 20'} minutes. You pick the game.`),
      h('div', { class: 'meter', role: 'img', 'aria-label': `${sum.counts.mastered} of 144 facts mastered` }, h('i', { dataset: { pct: String(sum.masteryPercent) } }), h('span', {}, `${sum.counts.mastered} of 144 facts mastered`)),
      h('p', { class: 'hero-plan', dataset: { planDay: String(ps.day), onTrack: String(ps.onTrack) } }, planLine(ps))),
    saveNote(),
    store.loadNotice() ? h('p', { class: 'warn', dataset: { notice: 'aside' } }, 'Some saved progress could not be read. A grown-up can look at this on the For Grown-ups page.') : null,
    h('nav', { class: 'home-links', hidden: step !== 1, 'aria-label': 'More' },
      h('a', { class: 'tile-link', href: '#/rewards' }, h('span', { 'aria-hidden': 'true' }, '🏆'), ' Rewards'),
      h('a', { class: 'tile-link', href: '#/assess' }, h('span', { 'aria-hidden': 'true' }, '📝'), ' Show What You Know'),
      h('a', { class: 'tile-link', href: '#/grownups' }, h('span', { 'aria-hidden': 'true' }, '📊'), ' For Grown-ups'),
      h('a', { class: 'tile-link', href: '#/help' }, 'Help & install'))));
  if (step > 1) root.querySelector('section:not([hidden]) > h1.quest-title')?.focus({ preventScroll: true });
  const bar = root.querySelector('.meter i'); bar.style.width = `${Math.max(2, sum.masteryPercent)}%`;
}
// The practice picker only changes free play.
function practicePanel() {
  const op = E.opOf(db), sign = E.SKILLS[op].sign;
  let choice = readPractice(db), factTable = choice.facts.length ? E.SKILLS[op].table(E.getFact(choice.facts[0])) : choice.tables[0] || 1, expanded = false;
  const panel = h('section', { class:'practice-panel', 'aria-labelledby':'practice-heading' });
  const set = (next, focusPick) => {
    if (stopped()) return;
    if (JSON.stringify(next) !== JSON.stringify(choice)) {
      // Selecting different practice ends an interrupted free round so stale questions cannot leak into the new pool.
      // Answers already recorded remain in the learning book. The child's daily challenge stays intact.
      settleFree(true);
      choice = next;
      db.settings[practiceKey(op)] = choice;
      store.save();
    }
    paint(focusPick);
  };
  const text = () => choice.facts.length
    ? `${choice.facts.length} chosen fact${choice.facts.length===1?'':'s'}`
    : choice.tables.length ? `${sign} ${choice.tables.join(', ')} selected` : 'All facts mixed';
  function button(label, active, pick, action) {
    return h('button', {class:'practice-chip',type:'button','aria-pressed':String(active),dataset:{pick},onclick:action},label);
  }
  function paint(focusPick) {
    const detail = h('details',{class:'exact-practice',open:expanded},
      h('summary',{},'Pick individual facts'));
    detail.addEventListener('toggle',()=>{if (detail.isConnected) expanded=detail.open;});
    const tableSelect=h('select',{'aria-label':'Individual fact table',onchange:e=>{factTable=Number(e.target.value);expanded=true;paint('exact-table');},dataset:{pick:'exact-table'}},
      Array.from({length:12},(_,i)=>h('option',{value:String(i+1),selected:factTable===i+1},`${sign} ${i+1}`)));
    detail.append(h('div',{class:'exact-options'},h('label',{class:'exact-table-label'},'Show table ',tableSelect),
      h('p',{class:'exact-note'},'Tap the exact questions you want. You can choose from more than one table.'),
      h('div',{class:'exact-grid',role:'group','aria-label':'Choose individual facts'},
        exactFactsFor(op,factTable).map(f=>button(E.factText(f),choice.facts.includes(f.id),`fact-${f.id}`,()=>{expanded=true;set(toggleFact(choice,f.id,op),`fact-${f.id}`);}))),
      choice.facts.length ? h('div',{class:'chosen-facts'},h('p',{},choice.facts.map(id=>E.factText(E.getFact(id))).join(' · ')),h('button',{class:'btn btn-small',type:'button',dataset:{pick:'clear-facts'},onclick:()=>set({tables:choice.tables,facts:[]},'all')},'Clear individual facts')) : null));
    clear(panel).append(
      h('div',{class:'practice-heading'},h('h2',{id:'practice-heading'},'Choose your facts'),h('span',{class:'practice-status',role:'status'},text())),
      h('p',{class:'practice-guide'},'Tap one or more numbers, or try All mixed.'),
      h('div',{class:'table-grid',role:'group','aria-label':'Practice tables'},
        button('All mixed',!choice.tables.length&&!choice.facts.length,'all',()=>set({tables:[],facts:[]},'all')),
        Array.from({length:12},(_,i)=>{const n=i+1;return button(`${sign} ${n}`,!choice.facts.length&&choice.tables.includes(n),`table-${n}`,()=>{factTable=n;set(toggleTable(choice,n,op),`table-${n}`);});})),
      detail);
    if (focusPick) [...panel.querySelectorAll('[data-pick]')].find(el=>el.dataset.pick===focusPick)?.focus({preventScroll:true});
  }
  paint();
  return panel;
}
function gameCard(gm, href, onPick, showArt = true) {
  const pic = showArt ? art.url(`card-${gm.id}`) : null;
  const drawn = () => h('span', { class: 'game-pic', 'aria-hidden': 'true', html: gm.icon });
  const img = pic ? h('img', { class: 'game-pic', src: pic, alt: '', width: '800', height: '600' }) : null;
  // if the picture cannot be loaded, the drawn card picture takes its place
  if (img) img.onerror = () => img.replaceWith(drawn());
  const inner = [img || drawn(), h('strong', {}, gm.name), h('span', {}, gm.tag)];
  return onPick ? h('button', { class: `game-card game-${gm.id}`, type: 'button', dataset: { game: gm.id }, onclick: () => { audio.unlock(); onPick(gm.id); } }, inner)
    : h('a', { class: `game-card game-${gm.id}`, href, dataset: { game: gm.id }, onclick: () => audio.unlock() }, inner);
}

// ---- dialogs ---------------------------------------------------------------------------------------------------------
// A dialog is truly modal: the rest of the page is inert, Tab stays inside, Escape closes it, it cannot be opened twice,
// it closes when the screen changes, and focus goes back to the control that opened it.
let dialog = null;
function closeDialogs(refocus = false) {
  if (!dialog) return;
  const d = dialog; dialog = null;
  window.removeEventListener('keydown', d.onKey, true);
  for (const el of d.inert) el.inert = false;
  d.node.remove();
  if (refocus) { const back = d.opener && d.opener.isConnected ? d.opener : document.querySelector(d.openerSel); if (back) back.focus(); else root.focus({ preventScroll: true }); }
}
function openDialog(node, openerSel) {
  if (dialog) return false;
  const opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  const inert = [...document.body.children].filter((el) => !el.inert && el.tagName !== 'SCRIPT');
  for (const el of inert) el.inert = true;
  const focusables = () => [...node.querySelectorAll('button, input, select, a[href], [tabindex="0"]')].filter((el) => !el.disabled && el.offsetParent !== null);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialogs(true); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (!node.contains(at)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };
  window.addEventListener('keydown', onKey, true);
  dialog = { node, inert, onKey, opener, openerSel };
  document.body.append(node);
  return true;
}
const icons = ['⚾', '🚀', '🏀', '🏎️', '⭐'];
const avatar = id => h('span', { 'aria-hidden': 'true' }, icons[id - 1]);
function learnerButton() {
  return h('button', { class: 'btn btn-small learner-switch', type: 'button', dataset: { act: 'learners', slot: store.learnerId },
    'aria-haspopup': 'dialog', onclick: learnerDialog }, avatar(store.learnerId),
    h('span', {}, h('strong', {}, db.profile.nickname || 'Learner ' + store.learnerId), h('small', {}, 'Switch learner')));
}
function learnerDialog() {
  if (dialog || stopped()) return;
  const list = store.learners(), next = list.findIndex(({ id }, i) => id !== i + 1);
  const slot = (next < 0 ? list.length : next) + 1;
  const nick = h('input', { type: 'text', maxlength: 16, autocomplete: 'off', id: 'new-nickname', placeholder: 'Learner ' + slot });
  const error = h('p', { role: 'alert' });
  function choose(id, name = null) {
    if (id === store.learnerId) return closeDialogs(true);
    if (!store.selectLearner(id, name)) {
      error.textContent = 'Could not switch. Check that this browser can save progress and has free space.';
      return;
    }
    // Replace the recovery or reset route before loading a different profile.
    history.replaceState(null, '', '#/');
    location.reload();
  }
  const panel = h('section', { class: 'card learner-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'learner-title' },
    h('h2', { id: 'learner-title' }, 'Who’s playing?'),
    list.map(({ id, name }) => h('button', { type: 'button', class: 'btn', dataset: { learner: id },
      'aria-current': id === store.learnerId ? 'true' : null, onclick: () => choose(id) },
      avatar(id), (name ? name + ' · ' : '') + 'Learner ' + id, id === store.learnerId ? ' ✓' : '')),
    slot <= store.LEARNER_LIMIT ? [
      h('label', { for: 'new-nickname' }, 'New learner nickname (optional)'), nick,
      h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'add-learner' }, onclick: () => choose(slot, nick.value) }, '+ Add learner')
    ] : h('p', {}, 'All five profiles are in use. A grown-up can rename a learner in For Grown-ups.'),
    error, h('p', {}, 'Saved only in this browser. Anyone who uses it can switch learners. Use a nickname and save a backup before clearing browser data.'),
    h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => closeDialogs(true) }, 'Close'));
  if (openDialog(h('div', { class: 'overlay' }, panel), '[data-act="learners"]')) panel.querySelector('button').focus();
}
function settingsDialog() {
  if (dialog) return;
  const s = db.settings;
  const apply = () => { audio.configure(s); store.save(); };
  const radio = (name, value, label, cur, set) => h('label', { class: 'toggle' }, h('input', { type: 'radio', name, value, checked: cur === value, onchange: () => { set(value); apply(); } }), ` ${label}`);
  const dlg = h('div', { class: 'overlay', dataset: { dialog: 'settings' } }, h('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'settings-title' },
    h('h2', { id: 'settings-title' }, 'Settings'),
    h('fieldset', {}, h('legend', {}, 'Sound'),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !s.muted, dataset: { act: 'sound' }, onchange: (e) => { s.muted = !e.target.checked; apply(); audio.unlock(); audio.sfx('correct'); } }), ' Sound on'),
      h('label', { class: 'slider' }, 'Volume ', h('input', { type: 'range', min: '0', max: '1', step: '0.1', value: String(s.volume), dataset: { act: 'volume' }, oninput: (e) => { s.volume = Number(e.target.value); apply(); audio.unlock(); audio.sfx('tap'); } })),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: s.narration, dataset: { act: 'narration' }, onchange: (e) => { s.narration = e.target.checked; apply(); } }), ' Read questions aloud')),
    h('fieldset', {}, h('legend', {}, 'Pace'),
      radio('pace', 'relaxed', 'Relaxed: no clock, think as long as you like', s.pace, (v) => { s.pace = v; }),
      radio('pace', 'arcade', 'Arcade: the action keeps moving (answers still never time out)', s.pace, (v) => { s.pace = v; })),
    h('fieldset', {}, h('legend', {}, 'Motion'),
      radio('motion', 'auto', 'Follow this device', s.motion, (v) => { s.motion = v; }),
      radio('motion', 'on', 'Less motion (calmer screens)', s.motion, (v) => { s.motion = v; }),
      radio('motion', 'off', 'Full motion', s.motion, (v) => { s.motion = v; })),
    h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'close' }, onclick: () => closeDialogs(true) }, 'Done')));
  if (!openDialog(dlg, '[data-act="settings"]')) return;
  dlg.querySelector('input').focus();
}

// ---- today's challenge ---------------------------------------------------------------------------------------------
let wantBonus = false;   // set only by the "Play a Bonus Challenge" button: a finished challenge is never replaced by a visit
/**
 * A challenge left unfinished on an earlier day is closed: what was answered goes into the session history (marked
 * not finished, with no bonus), as an interrupted free-play round does. The answers themselves were saved as they were given.
 */
function settleDaily() {
  const s = db.current;
  if (!s || s.done || s.day === today()) return;
  const checked = s.checkRun ? s.checkRun.answers.length : 0;
  if (s.tally.asked || checked) {
    const at = s.startedAt || now();
    db.sessions.push({ id: s.id, type: 'daily', day: s.day, at, game: s.game, size: s.size, asked: s.tally.asked, firstCorrect: s.tally.firstCorrect, assisted: s.tally.assisted, incorrect: s.tally.incorrect,
      check: checked ? { correct: E.scoreAssessment(s.checkRun.answers).correct, total: s.check.length, assessmentId: null } : null, activeMs: Math.round(s.activeMs + (s.checkRun ? s.checkRun.elapsed || 0 : 0)), unfinished: true });
    E.dayLog(db, at).sessions++;
  }
  db.current = null; store.save();
}
function daily() {
  setTitle('Today\'s Challenge');
  settleDaily();
  let s = db.current;
  const bonus = wantBonus; wantBonus = false;
  // Today's finished challenge stays finished: a reload, Back or a typed address shows its summary again.
  if (s && s.done && s.day === today() && !bonus) { dailyDone(); return; }
  if (!s || s.done) {
    settleFree(true);
    E.ensureGoal(db, now());
    s = db.current = E.buildSession(db, now(), { size: db.settings.size });
    s.intros = {}; s.pending = null;
    store.save();
    if (stopped()) return;
  }
  if (s.index >= s.queue.length) { dailyCheck(); return; }
  if (!s.game) { chooseGame(s); return; }
  playDaily(s);
}
function chooseGame(s) {
  const started = s.index > 0;
  screen(topbar('Today\'s Challenge'), h('section', { class: 'choose' },
    h('h2', {}, started ? 'Pick a game to keep going' : 'Pick your game'),
    h('p', {}, `${s.queue.length - s.index} questions${started ? ' left' : ''}, then a quick check. Your progress goes with you to any game.`),
    h('div', { class: 'game-cards' }, GAMES.map((gm) => gameCard(gm, null, (id) => { s.game = id; store.save(); playDaily(s); })))));
}
function dailySource(s) {
  let shown = null;
  return {
    peek() {
      if (s.index >= s.queue.length) return null;
      const item = s.queue[s.index], part = PART[item.part] || PART.mixed;
      const intro = part.title && !s.intros[item.part] ? { ...part, first: s.index === 0 } : null;
      shown = item;
      return { id: item.id, mixed: item.mixed, part: item.part, label: part.label, n: s.index + 1, total: s.queue.length, helped: s.pending === `${s.index}:${item.id}` || E.helpOpen(db, item.id, now()), intro };
    },
    introShown() { s.intros[s.queue[s.index].part] = 1; store.save(); },
    miss(id) {
      const key = `${s.index}:${id}`;
      if (s.pending === key) return;          // counted once per question, however many tries it takes
      s.pending = key; s.tally.incorrect++;
      E.requeue(s, id);
    },
    done(id, kind) {
      if (!shown || shown.id !== id) return;  // never advance twice for one question
      shown = null;
      s.tally.asked++;
      if (kind === 'independent') s.tally.firstCorrect++; else s.tally.assisted++;
      s.index++; s.pending = null;
    },
    active(ms) { s.activeMs += ms; },
    missionSeed: () => Number(String(s.startedAt).slice(-4)) || 0,
    round: () => s.round || (s.round = { solo: 0, best: 0, saves: 0, answered: 0 }),
    scene(v) { if (v !== undefined) s.scenes = { ...(s.scenes || {}), [s.game]: v }; return (s.scenes || {})[s.game] || null; },
    missionDone: () => !!s.missionMet,
    missionMet() { s.missionMet = true; },
  };
}
function playDaily(s) {
  if (stopped()) return;
  if (!isGame(s.game)) { s.game = ''; chooseGame(s); return; }
  setTitle(`Today's Challenge: ${GAME_NAMES[s.game]}`);
  shut(); document.body.dataset.screen = 'play';
  active = startPlay(root, {
    game: s.game, source: dailySource(s), mode: 'daily',
    onFinish: ({ toasts } = {}) => { active = null; dailyCheck(toasts); },
    onExit: () => { active = null; go('#/'); },
    onSwitch: () => { active = null; s.game = ''; store.save(); chooseGame(s); },
  });
  focusPlay();
}
/** What was earned on a round's last question and had no time to show as a toast (W1-05): said on the next screen. */
function earnedList(toasts) {
  return toasts && toasts.length ? h('ul', { class: 'earned', role: 'status', 'aria-label': 'Just earned' }, toasts.map((t) => h('li', {}, t))) : null;
}
function dailyCheck(toasts) {
  const s = db.current;
  if (!s.checkRun) s.checkRun = { kind: 'check', items: s.check, answers: [], elapsed: 0, qMs: 0 };
  const run = s.checkRun;
  if (run.answers.length >= run.items.length) { dailyDone(); return; }
  const begin = () => { if (stopped()) return; setTitle('Quick Check'); shut(); document.body.dataset.screen = 'quiz'; active = runQuiz(root, { title: 'Quick Check', run, persist: store.save, onDone: () => { active = null; dailyDone(); }, onExit: () => { active = null; go('#/'); } }); focusPlay(); };
  if (run.answers.length) { begin(); return; }
  screen(topbar('Today\'s Challenge'), h('section', { class: 'choose' }, h('h2', {}, 'Last part: Quick Check'), earnedList(toasts),
    h('p', {}, `${run.items.length} questions, all on your own. No hints this time. Just do your best.`),
    h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'start-check' }, onclick: begin }, 'Start the Quick Check')));
}
const BONUS = 50;
function dailyDone() {
  const s = db.current;
  if (stopped()) return;
  if (!s.done) {
    s.done = true; s.finishedAt = now();
    const a = finishRun(db, s.checkRun, 'Daily check');
    s.activeMs += s.checkRun.elapsed || 0;
    s.tally.checkCorrect = a.correct;
    db.sessions.push({ id: s.id, type: 'daily', day: s.day, at: s.finishedAt, game: s.game, size: s.size, asked: s.tally.asked, firstCorrect: s.tally.firstCorrect, assisted: s.tally.assisted, incorrect: s.tally.incorrect, check: { correct: a.correct, total: a.total, assessmentId: a.id }, activeMs: Math.round(s.activeMs) });
    E.dayLog(db, now()).sessions++;
    // The bonus is for showing a fact on your own: it is paid when at least one Quick Check answer is right. A check
    // with nothing right (every question skipped or missed) still finishes the challenge, with no bonus stars.
    s.bonus = a.correct > 0 ? BONUS : 0;
    const c = db.profile.counters;
    db.profile.stars += s.bonus; db.profile.starsEarned += s.bonus; c.challenges++;
    // Day trophies count different days, so several challenges in one day count once.
    if (c.lastChallengeDay !== s.day) { c.challengeDays = (c.challengeDays || 0) + 1; c.lastChallengeDay = s.day; }
    s.trophies = checkTrophies(db.profile, E.masteredCount(store.book('mul')), now()).map((t) => t.name);   // mastery trophies count multiplication facts
    store.save();
    audio.sfx('fanfare');
  }
  setTitle('Challenge complete');
  const a = db.assessments.find((x) => x.id === db.sessions.find((x2) => x2.id === s.id)?.check?.assessmentId);
  const sum = E.summary(db, now()), ps = E.planStatus(db, now());
  const bonus = s.bonus ?? BONUS;
  // A challenge where most first tries were missed does not end with "right on track": it ends with what happens next.
  const tough = s.tally.asked > 0 && s.tally.firstCorrect * 2 < s.tally.asked;
  // Nor does a challenge whose Quick Check had nothing right (the check is the part done alone).
  const checkMissed = !tough && s.check.length > 0 && s.tally.checkCorrect === 0;
  screen(h('section', { class: 'done', dataset: { daily: 'done', tough: String(tough), bonus: String(bonus), check: checkMissed ? 'none' : 'some' } },
    h('p', { class: 'done-burst', 'aria-hidden': 'true' }, tough || checkMissed ? '💪' : '🎉'),
    h('h1', {}, 'Challenge complete!'),
    h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Questions'), h('b', {}, s.tally.asked)),
      h('div', { class: 'tile' }, h('small', {}, 'Right on the first try'), h('b', {}, s.tally.firstCorrect)),
      h('div', { class: 'tile' }, h('small', {}, 'Quick Check'), h('b', {}, `${s.tally.checkCorrect} of ${s.check.length}`)),
      h('div', { class: 'tile' }, h('small', {}, 'Facts mastered'), h('b', {}, `${sum.counts.mastered} of 144`))),
    tough ? h('p', { class: 'done-plan', dataset: { planDay: String(ps.day) } }, 'That was a tough one, and you kept going. These facts will come back, and the coach will help you with them.')
      : checkMissed ? h('p', { class: 'done-plan', dataset: { planDay: String(ps.day) } }, 'You finished all the practice. The Quick Check was hard today. Those facts will come back, and the coach will help you with them.')
        : h('p', { class: 'done-plan', dataset: { planDay: String(ps.day) } }, planLine(ps)),
    h('p', { class: 'done-stars' }, bonus ? `+${bonus} ⭐ challenge bonus` : 'No bonus stars this time. Get one Quick Check answer right to earn the bonus.', s.trophies && s.trophies.length ? ` · 🏆 ${s.trophies.join(', ')}` : ''),
    a && a.missed.length ? h('p', {}, 'To practice next time: ', a.missed.map((id) => E.factText(E.getFact(id))).join(', '), '.') : a ? h('p', {}, 'A perfect Quick Check. Wow!') : null,
    h('div', { class: 'row' }, h('a', { class: 'btn btn-go', href: '#/' }, 'Back to the arcade'), h('a', { class: 'btn', href: '#/rewards' }, 'Spend my stars'))));
}

// ---- free play -----------------------------------------------------------------------------------------------------
const ROUND = 10;
const FREE_RESUME_MS = 30 * 60000;
function logFree(st) {
  if (!st || !st.tally.asked) return;
  db.sessions.push({ id: `f${st.startedAt}`, type: 'free', day: st.day, at: st.at, game: st.game, asked: st.tally.asked, firstCorrect: st.tally.firstCorrect, assisted: st.tally.assisted, incorrect: st.tally.incorrect, check: null, activeMs: Math.round(st.activeMs) });
  E.dayLog(db, st.at).sessions++;
}
/** A free-play round that was interrupted (a refresh, a closed tab) is kept in db.freeRun. Close it once it is too old to resume, or always with `force`. */
function settleFree(force = false) {
  const st = db.freeRun;
  if (!st) return;
  if (!force && st.day === today() && now() - st.at < FREE_RESUME_MS && now() >= st.at) return;
  logFree(st); db.freeRun = null; store.save();
}
/** Facts that were answered alone today as facts named in the address (their first-answer stars are paid once a day). */
const namedPaidToday = () => (db.namedPaid && db.namedPaid.day === today() && Array.isArray(db.namedPaid.ids) ? db.namedPaid.ids : []);
function freeSource(game, first = []) {
  // `first`: facts to ask first, in order (from the address, e.g. #/play/derby?facts=7x8,6x7), for teaching one fact or for testing.
  // The round lives in db.freeRun and is saved with every answer, so a refresh comes back to the same question. An address
  // that names facts always starts a new round with those facts (coaching left open still carries over: see E.helpOpen).
  const old = db.freeRun;
  let st = null;
  if (old && old.game === game && !first.length && old.n < ROUND && old.day === today() && now() - old.at < FREE_RESUME_MS && now() >= old.at) st = old;
  else { settleFree(true); st = db.freeRun = { game, startedAt: now(), at: now(), day: today(), n: 0, cur: null, first: first.slice(), recent: [], returns: [], tally: { asked: 0, firstCorrect: 0, assisted: 0, incorrect: 0 }, activeMs: 0, missed: false, missionMet: false, seed: Math.floor(Math.random() * 1000) }; }
  return {
    st,
    peek() {
      if (st.n >= ROUND) return null;
      if (!st.cur) {
        const due = st.returns.findIndex((r) => r.at <= st.n);
        const named = due < 0 && st.first.length > 0;   // asked for by the address, not chosen by the engine
        const id = due >= 0 ? st.returns.splice(due, 1)[0].id : st.first.length ? st.first.shift() : E.pickNext(db, now(), { recent: st.recent, pool: tablePool() }).id;
        st.cur = id; st.missed = false; st.named = named;
      }
      // Mixed-practice credit only when the fact really is among other facts (see E.freeMixed).
      // A repeat (rewards.js): answered alone earlier in THIS round. Only that makes a named round a drill (W1-04):
      // ten different named facts are an ordinary round, whatever was practiced earlier in the day.
      // `paid`: a fact the address named that already earned its first-answer stars today as a named fact (db.namedPaid),
      // so opening the same address again and again pays those stars once a day; streak and game go on as usual.
      const repeat = (st.solo || []).includes(st.cur), paid = !repeat && !!st.named && namedPaidToday().includes(st.cur);
      // One chosen table is practice of that table, not mixed practice: no mixed-practice credit (D64).
      return { id: st.cur, mixed: (readPractice(db).facts.length === 0 && readPractice(db).tables.length !== 1) && E.freeMixed(st.cur, st.recent, !!st.named), repeat, paid, named: !!st.named, part: 'free', label: 'Free play', n: st.n + 1, total: ROUND, helped: E.helpOpen(db, st.cur, now()), intro: null };
    },
    miss(id) { st.at = now(); if (st.missed) return; st.missed = true; st.tally.incorrect++; st.returns.push({ id, at: st.n + 4 }); },
    done(id, kind) {
      if (st.cur !== id) return;
      st.tally.asked++; if (kind === 'independent') st.tally.firstCorrect++; else st.tally.assisted++;
      // facts answered alone in this round: the same fact again is a repeat for rewards (rewards.js, "Repeats")
      if (kind === 'independent') { st.solo = st.solo || []; if (!st.solo.includes(id)) st.solo.push(id); }
      if (kind === 'independent' && st.named) { const ids = namedPaidToday(); if (!ids.includes(id)) db.namedPaid = { day: today(), ids: [...ids, id] }; }
      st.recent = [id, ...st.recent].slice(0, 5); st.cur = null; st.n++; st.at = now();
    },
    active(ms) { st.activeMs += ms; },
    missionSeed: () => st.seed,
    round: () => st.round || (st.round = { solo: 0, best: 0, saves: 0, answered: 0 }),
    scene(v) { if (v !== undefined) st.scene = v; return st.scene || null; },
    missionDone: () => !!st.missionMet,
    missionMet() { st.missionMet = true; },
  };
}
const QUERY_MAX = 600;   // room for a long list of facts; nothing longer is read, and none of it is saved
function freePlay(game, query = '') {
  // Only the three games are games: "constructor", "toString" and the like are names every object has, not games.
  // The bad address is replaced in the history (not followed by a new entry), so Back does not loop through it.
  if (!isGame(game)) { location.replace('#/'); return; }
  if (stopped()) return;
  setTitle(GAME_NAMES[game]);
  shut(); document.body.dataset.screen = 'play';
  // Every entry is checked on its own: one that is not a fact (13x13, abc) is skipped and the valid ones are kept.
  let first = (/(?:^|&)facts=([^&]*)/.exec(String(query).slice(0, QUERY_MAX)) || [, ''])[1].split(/,|%2C/i).filter((id) => E.getFact(id)).slice(0, 144);
  // An address that names division facts (56/7) practices division, and one naming multiplication facts multiplication.
  if (first.length && E.getFact(first[0]).op !== E.opOf(db)) setOp(E.getFact(first[0]).op);
  first = first.filter((id) => E.getFact(id).op === E.opOf(db));
  const src = freeSource(game, first);
  store.save();
  if (stopped()) return;
  const log = () => { if (db.freeRun === src.st) { src.st.at = now(); logFree(src.st); db.freeRun = null; store.save(); } };
  active = startPlay(root, {
    game, source: src, mode: 'free',
    onExit: () => { active = null; log(); go('#/'); },
    onFinish: ({ stats, toasts }) => {
      active = null; log();
      const t = src.st.tally;
      setTitle('Round complete');
      screen(h('section', { class: 'done' }, h('h1', {}, 'Round complete!'), earnedList(toasts),
        h('div', { class: 'tiles' }, h('div', { class: 'tile' }, h('small', {}, 'Right on the first try'), h('b', {}, `${t.firstCorrect} of ${t.asked}`)), ...stats.map(([l, v]) => h('div', { class: 'tile' }, h('small', {}, l), h('b', {}, v))), h('div', { class: 'tile' }, h('small', {}, 'Stars'), h('b', {}, `⭐ ${db.profile.stars}`))),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'again' }, onclick: () => freePlay(game) }, 'Play again'), h('a', { class: 'btn', href: '#/' }, 'Back to the arcade'))));
    },
  });
  focusPlay();
}

// ---- rewards -------------------------------------------------------------------------------------------------------
function swatch(it) {
  // Only plain color codes go into the drawing (they come from the shop list in rewards.js, never from saved data).
  const c = (it.colors || ['#94a3b8']).map((x) => (/^#[0-9a-f]{3,8}$/i.test(x) ? x : '#94a3b8'));
  const shapes = { stadium: `<rect width="80" height="56" rx="8" fill="${c[0]}"/><path d="M0 34h80v22H0z" fill="${c[1]}"/><path d="M14 56a26 14 0 0 1 52 0z" fill="${c[2]}"/>`,
    bat: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><rect x="10" y="24" width="60" height="9" rx="4.5" transform="rotate(-24 40 28)" fill="${c[0]}"/>`,
    jersey: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><path d="M24 12l10 5h12l10-5 10 10-8 7v20H22V29l-8-7z" fill="${c[0]}"/><rect x="36" y="26" width="8" height="14" fill="${c[1] || '#fff'}"/>`,
    ship: `<rect width="80" height="56" rx="8" fill="#1e1b4b"/><path d="M14 28l34-13 18 13-18 13z" fill="${c[0]}"/><circle cx="42" cy="28" r="6" fill="${c[1] || '#fff'}"/>`,
    blaster: `<rect width="80" height="56" rx="8" fill="#1e1b4b"/><path d="M12 28h56" stroke="${c[0]}" stroke-width="8" stroke-linecap="round"/><path d="M12 28h56" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
    paint: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><circle cx="40" cy="28" r="18" fill="${c[0]}"/>`,
    track: `<rect width="80" height="56" rx="8" fill="${c[0]}"/><path d="M0 30h80v26H0z" fill="${c[1]}"/><path d="M0 38h80v12H0z" fill="${c[2]}"/>`,
    court: `<rect width="80" height="56" rx="8" fill="${c[2]}"/><path d="M0 30h80v26H0z" fill="${c[0]}"/><path d="M40 34h40v18H36z" fill="${c[1]}"/><path d="M0 30h80" stroke="#fff" stroke-width="2"/><rect x="58" y="6" width="16" height="12" rx="2" fill="#e0f2fe"/><ellipse cx="64" cy="20" rx="6" ry="1.8" fill="none" stroke="#ea580c" stroke-width="2"/>`,
    uniform: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><path d="M28 8h8a4 4 0 0 0 8 0h8l4 10v32H24V18z" fill="${c[0]}" stroke="${c[1]}" stroke-width="2.5"/><rect x="34" y="24" width="12" height="16" rx="2" fill="${c[1]}"/>`,
    ball: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><circle cx="40" cy="28" r="19" fill="${c[0]}"/>${c.length > 2 ? `<path d="M21.5 24h37v8h-37z" fill="${c[1]}"/><path d="M23 32h34a19 19 0 0 1-34 0z" fill="${c[2]}"/>` : ''}<path d="M21 28h38M40 9v38M27 14q9 14 0 28M53 14q-9 14 0 28" fill="none" stroke="${c[c.length > 2 ? 3 : 1]}" stroke-width="2"/>`,
    car: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><rect x="14" y="26" width="52" height="14" rx="7" fill="#ef4444"/><rect x="${it.shape === 'truck' ? 40 : 26}" y="${it.shape === 'formula' ? 20 : 14}" width="26" height="16" rx="7" fill="#ef4444"/><circle cx="26" cy="42" r="7" fill="#111"/><circle cx="56" cy="42" r="7" fill="#111"/>` };
  // With the artwork installed the shop shows a small copy of the real picture (art/thumb-<picture>.webp, 160 x 112,
  // made by scripts/make-arcade-thumbs.py): the full-size game pictures are never downloaded just to fill a swatch.
  const full = shopArtId(it) ? art.url(shopArtId(it)) : '';
  const pic = full.replace(/\/art\/([a-z0-9-]+)\.(?:webp|png)$/, '/art/thumb-$1.webp');
  const drawn = h('span', { class: 'swatch', 'aria-hidden': 'true', html: `<svg viewBox="0 0 80 56">${shapes[it.slot]}</svg>` });
  if (!pic || pic === full) return drawn;
  const img = h('img', { class: `swatch swatch-art swatch-${it.slot}`, src: pic, alt: '', loading: 'lazy', width: '160', height: '112' });
  img.onerror = () => img.replaceWith(drawn);
  return img;
}
function rewards() {
  setTitle('Rewards');
  const p = db.profile;
  const act = (fn, id, sound) => () => { audio.unlock(); if (fn(p, id)) { audio.sfx(sound); store.save(); rewards(); } };
  screen(topbar('Rewards'), h('section', { class: 'rewards' },
    h('p', { class: 'rewards-note' }, 'Every correct answer earns stars. Answers on your own and streaks earn the most.'),
    ['derby', 'galaxy', 'racers', 'hoops'].map((game) => h('div', { class: 'shop-game' }, h('h2', {}, GAME_NAMES[game]),
      [...new Set(SHOP.filter((i) => i.game === game).map((i) => i.slot))].map((slot) => h('div', { class: 'shop-row' }, h('h3', {}, SLOT_NAMES[slot]),
        h('ul', { class: 'shop-items' }, SHOP.filter((i) => i.game === game && i.slot === slot).map((it) => {
          const owned = p.owned.includes(it.id), on = p.equipped[slot] === it.id;
          return h('li', { class: `shop-item${on ? ' on' : ''}${owned ? ' owned' : ''}`, dataset: { item: it.id } }, swatch(it), h('strong', {}, it.name),
            on ? h('span', { class: 'pill' }, 'Using') : owned ? h('button', { class: 'btn btn-small', type: 'button', onclick: act(equip, it.id, 'tap') }, 'Use')
              : h('button', { class: 'btn btn-small btn-go', type: 'button', disabled: p.stars < it.cost, 'aria-label': `Unlock ${it.name} for ${it.cost} stars`, onclick: act(buy, it.id, 'unlock') }, `⭐ ${it.cost}`));
        })))))),
    h('h2', {}, 'Trophies'),
    h('ul', { class: 'trophies' }, TROPHIES.map((t) => { const got = !!p.trophies[t.id]; return h('li', { class: got ? 'got' : '', dataset: { trophy: t.id } }, h('span', { class: 'trophy-cup', 'aria-hidden': 'true' }, got ? '🏆' : '🔒'), h('strong', {}, t.name), h('span', {}, t.how)); }))));
}

// ---- assessment ----------------------------------------------------------------------------------------------------
/** Facts the full assessment has covered: the finished parts of this plan, and those carried over from an earlier plan. */
const coveredFacts = (plan) => new Set([...(plan.carried || []), ...plan.parts.filter((p) => p.assessmentId).flatMap((p) => p.items)]);
function assess() {
  setTitle('Show What You Know');
  if (!db.plan) { db.plan = E.buildPlan(now(), { op: E.opOf(db) }); store.save(); }
  const plan = db.plan, run = db.assessRun;
  const covered = coveredFacts(plan).size, carried = (plan.carried || []).length, latest = E.latestAssessed(db);
  // A new plan asks first when parts are finished (one stray tap must not hide them), and it keeps what was covered.
  const newPlan = () => { db.plan = { ...E.buildPlan(now(), { parts: Number(root.querySelector('[data-act="plan-parts"]').value), op: E.opOf(db) }), carried: [...coveredFacts(plan)] }; store.save(); assess(); root.querySelector('[data-coverage]')?.focus(); };
  const askNewPlan = (e) => {
    if (!plan.parts.some((p) => p.assessmentId)) { newPlan(); return; }
    const btn = e.currentTarget, box = h('span', { class: 'confirm', role: 'group', 'aria-label': 'Start a new plan?' });
    const keep = h('button', { class: 'btn btn-small', type: 'button', dataset: { act: 'new-plan-no' }, onclick: () => { box.replaceWith(btn); btn.focus(); } }, 'Keep this plan');
    box.append(h('span', {}, 'Start a new plan? The finished parts stay in the report, and the facts they covered still count. '), h('button', { class: 'btn btn-small btn-danger', type: 'button', dataset: { act: 'new-plan-yes' }, onclick: newPlan }, 'Yes, start a new plan'), keep);
    btn.replaceWith(box); keep.focus();
  };
  const start = (r) => { db.assessRun = r; store.save(); playAssess(); };
  const begin = (i) => start({ kind: 'part', part: i, items: plan.parts[i].items, answers: [], elapsed: 0, qMs: 0 });
  const nextPart = plan.parts.findIndex((p) => !p.assessmentId);
  const known = Object.values(latest).filter((x) => x.ok).length, weak = Object.entries(latest).filter(([, x]) => !x.ok).map(([id]) => id);
  screen(topbar('Show What You Know'), h('section', { class: 'assess' },
    h('p', {}, 'This is the on-your-own test. No hints and no game: just you and the facts. It has no clock unless you pick the timed round.'),
    run ? h('div', { class: 'card' }, h('h2', {}, 'You have a test in progress'), h('p', { dataset: { run: run.kind } }, run.kind === 'fluency' ? `Timed round: ${run.answers.length} answered, ${Math.max(0, Math.ceil(run.seconds - (run.elapsed || 0) / 1000))} seconds left. The clock is stopped until you come back.` : `${run.answers.length} of ${run.items.length} answered.`), h('div', { class: 'row' }, h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'resume' }, onclick: playAssess }, 'Keep going'),
        run.kind === 'fluency' ? h('button', { class: 'btn', type: 'button', dataset: { act: 'end-run' }, onclick: () => endAssess() }, 'End the round now') : null)) : null,
    h('h2', {}, `Full assessment: all 144 ${E.opOf(db) === 'div' ? 'division ' : ''}facts`),
    h('p', { tabindex: '-1', dataset: { coverage: String(covered) } }, `${plan.parts.length} parts of ${plan.parts[0].items.length} questions. Finished: ${covered} of 144 facts${carried ? ` (${carried} of them on an earlier plan)` : ''}.`),
    h('ol', { class: 'parts' }, plan.parts.map((p, i) => {
      const a = p.assessmentId && db.assessments.find((x) => x.id === p.assessmentId);
      return h('li', { class: a ? 'done' : '', dataset: { part: String(i) } }, h('strong', {}, `Part ${i + 1}`),
        a ? h('span', {}, ` ${a.correct} of ${a.total} (${a.percent}%) `) : h('span', {}, ` ${p.items.length} questions `),
        a ? h('button', { class: 'btn btn-small', type: 'button', onclick: () => { setTitle('Results'); screen(topbar('Results', '#/assess', { heading: false }), resultView(a, { onBack: () => assess() })); } }, 'See results')
          : h('button', { class: `btn btn-small${i === nextPart ? ' btn-go' : ''}`, type: 'button', disabled: !!run, dataset: { act: `part-${i}` }, onclick: () => begin(i) }, 'Start'));
    })),
    h('div', { class: 'row' },
      h('label', {}, 'New plan with ', h('select', { dataset: { act: 'plan-parts' } }, [4, 6, 8, 12].map((n) => h('option', { value: String(n), selected: n === plan.parts.length }, `${n} parts of ${144 / n}`)))),
      h('button', { class: 'btn btn-small', type: 'button', disabled: !!run, dataset: { act: 'new-plan' }, onclick: askNewPlan }, 'Start a new plan')),
    h('h2', {}, 'Timed fluency round (optional)'),
    h('p', {}, `Answer as many as you can in ${E.CONFIG.assessment.fluencySeconds / 60} minutes. Speed comes after accuracy, so try this once the facts feel easy.`),
    h('button', { class: 'btn', type: 'button', disabled: !!run, dataset: { act: 'fluency' }, onclick: () => start({ kind: 'fluency', items: E.shuffle(E.factsFor(db).map((f) => f.id)), answers: [], elapsed: 0, qMs: 0, seconds: E.CONFIG.assessment.fluencySeconds }) }, 'Start the timed round'),
    h('h2', {}, 'Report'),
    Object.keys(latest).length ? h('div', { class: 'assess-report' },
      h('p', {}, h('b', {}, `${known}`), ` of ${Object.keys(latest).length} assessed facts were answered correctly the last time they were tested. `, h('b', {}, `${E.masteredCount(db)}`), ' facts are mastered in practice.'),
      weak.length ? h('div', {}, h('h3', {}, 'Still to learn'), h('ul', { class: 'result-list' }, weak.map((id) => h('li', {}, E.factFull(E.getFact(id)))))) : h('p', {}, 'No missed facts in the latest results.'),
      h('table', { class: 'grid mini', 'aria-label': 'Latest assessment result for each fact' }, h('tbody', {}, Array.from({ length: 12 }, (_, i) => h('tr', {}, h('th', { scope: 'row' }, i + 1), Array.from({ length: 12 }, (_, j) => { const id = E.gridId(E.opOf(db), i + 1, j + 1), x = latest[id]; return h('td', { class: x ? (x.ok ? 'ok' : 'no') : '', 'aria-label': `${E.factWords(E.getFact(id))}: ${x ? (x.ok ? 'correct' : 'missed') : 'not tested yet'}` }, x ? (x.ok ? '✓' : '✗') : '·'); }))))))
      : h('p', { class: 'muted' }, 'No results yet.')));
}
const assessLabel = (run) => (run.kind === 'fluency' ? 'Timed fluency round' : `Full assessment, part ${run.part + 1}`);
/** Close the assessment in progress and show its result. A timed round's result is scored on the time actually used. */
function endAssess() {
  const run = db.assessRun;
  if (!run) { assess(); return; }
  shut();
  if (run.kind === 'fluency') run.items = run.answers.map((x) => x.id);
  const a = run.answers.length ? finishRun(db, run, assessLabel(run)) : null;
  if (a && run.kind === 'part' && db.plan.parts[run.part]) db.plan.parts[run.part].assessmentId = a.id;
  db.assessRun = null; store.save();
  if (!a) { assess(); return; }
  audio.sfx('fanfare');
  setTitle('Results');
  screen(topbar('Results', '#/assess', { heading: false }), resultView(a, { onBack: () => go('#/assess'), backLabel: 'Back to the tests' }));
}
function playAssess() {
  const run = db.assessRun;
  if (!run) { assess(); return; }
  const label = assessLabel(run);
  const done = () => { active = null; endAssess(); };
  if (stopped()) return;
  setTitle(label);
  shut(); document.body.dataset.screen = 'quiz';
  active = runQuiz(root, { title: label, run, persist: store.save, onDone: done, onExit: () => { active = null; go('#/'); } });
  focusPlay();
}

// ---- when something is wrong ------------------------------------------------------------------------------------------
/** The tools a grown-up needs when saved progress is the trouble: keep a copy, bring back a backup, or erase. */
function repairTools(after) {
  return h('details', { class: 'repair' }, h('summary', {}, 'For grown-ups: fix saved progress'),
    h('p', {}, 'If this keeps happening, the saved progress on this device may be damaged. You can save a copy of it, restore a backup file, or erase it and start again.'),
    h('div', { class: 'settings-grid' }, backupButton(), restorePanel({ onDone: after }), resetButton(after)));
}
/** A screen could not be drawn. Say so plainly, and leave a way home and a way to fix the saved progress. */
function errorScreen() {
  try { shut(); } catch { active = null; }
  closeDialogs();
  document.body.dataset.screen = 'menu'; document.body.dataset.error = 'true';
  setTitle('Something went wrong');
  const again = () => { delete document.body.dataset.error; go('#/'); };
  clear(root).append(h('section', { class: 'done oops' },
    h('h1', {}, 'Something went wrong'),
    h('p', {}, 'This screen could not be shown. Your saved progress has not been changed.'),
    h('div', { class: 'row' }, h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'error-home' }, onclick: again }, 'Back to the arcade'), h('a', { class: 'btn', href: '#/grownups', dataset: { act: 'error-grownups' } }, 'For Grown-ups')),
    repairTools(again)));
  root.focus({ preventScroll: true });
}
/** Saved data this page cannot read at all. Nothing is saved over it until a grown-up picks one of the ways on. */
function recoverScreen(p) {
  shut(); closeDialogs();
  document.body.dataset.screen = 'menu'; document.body.dataset.recover = p.kind;
  setTitle('Saved progress could not be read');
  if (root.querySelector('.recover')) return;
  const done = () => { delete document.body.dataset.recover; go('#/'); };
  const keepFile = h('button', { class: 'btn', type: 'button', dataset: { act: 'aside-file' }, onclick: () => saveTextFile(store.asideText(), 'math-arcade-old-data.txt') }, 'Save the old data as a file');
  // "Start fresh" when this device has no room to keep the unreadable text anywhere (W1-03): the fresh start would
  // destroy the only copy, so nothing happens until a grown-up has been offered the file and has said so in words.
  const ask = h('div', { class: 'recover-ask', role: 'group', 'aria-label': 'Start fresh without a copy?', hidden: true });
  const fresh = (withoutCopy, from) => {
    if (store.startFresh(withoutCopy)) { audio.configure(db.settings); done(); return; }
    if (!store.problem()) { done(); return; }
    const file = h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'aside-file-first' }, onclick: () => { saveTextFile(store.asideText(), 'math-arcade-old-data.txt'); said.textContent = 'The file was handed to this device. Check that it was saved before you start fresh.'; } }, 'Save the unreadable text as a file');
    const said = h('p', { role: 'status', 'aria-live': 'polite', dataset: { said: 'file' } });
    clear(ask).append(
      h('h2', { tabindex: '-1' }, 'There is no room to keep a copy'),
      h('p', {}, 'This device is full, so the unreadable data cannot be kept beside a fresh start. If you start fresh now, the unreadable data is erased for good and cannot be brought back.'),
      h('p', {}, 'Save it as a file first if there is any chance you want it.'),
      h('div', { class: 'row' }, file,
        h('button', { class: 'btn btn-danger', type: 'button', dataset: { act: 'start-fresh-no-copy' }, onclick: () => fresh(true) }, 'Start fresh and erase the unreadable data'),
        h('button', { class: 'btn', type: 'button', dataset: { act: 'start-fresh-cancel' }, onclick: () => { ask.hidden = true; clear(ask); (from || root).focus(); } }, 'Do not start fresh yet')),
      said);
    ask.hidden = false;
    ask.querySelector('h2').focus();
  };
  clear(root).append(h('section', { class: 'done recover' },
    h('h1', {}, 'Saved progress could not be read'),
    h('p', {}, p.kind === 'newer' ? 'The progress saved on this device was made by a newer Math Arcade. This page cannot read it.' : 'The progress saved on this device is damaged. This page cannot read it.'),
    h('p', {}, p.copied ? 'Nothing has been erased. A copy of the old data is kept on this device.' : 'Nothing has been erased. There was no room to keep a second copy, so save the old data as a file first if you want to keep it.'),
    h('p', {}, 'Ask a grown-up to choose what to do.'),
    store.learners().length > 1 && learnerButton(),
    h('div', { class: 'settings-grid' },
      h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'start-fresh' }, onclick: (e) => fresh(false, e.currentTarget) }, 'Start fresh'),
      restorePanel({ onDone: done }),
      keepFile),
    ask));
  root.focus({ preventScroll: true });
}
function saveTextFile(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A dedicated parent page makes shared-browser reset easy to find without clearing unrelated website data.
function resetProgress() {
  setTitle('Reset progress');
  screen(topbar('Reset progress'), h('section', { class: 'done reset-progress' },
    h('h2', {}, store.learnerLabel()),
    h('p', {}, 'Taking turns? Switch learners to keep everyone’s progress.'),
    learnerButton(),
    h('p', {}, 'Reset erases only this learner’s math progress, stars, trophies, assessments, settings and nickname. Save a backup first if you want to keep them.'),
    h('div', { class: 'row' }, backupButton(), resetButton(() => go('#/'))),
    h('h2', {}, 'Restore this learner'),
    h('p', {}, 'A backup replaces only the selected learner’s record. Other learners stay unchanged.'),
    restorePanel({ onDone: () => go('#/') })));
}

// ---- routes --------------------------------------------------------------------------------------------------------
function helpScreen() {
  setTitle('Help & install');
  const status = h('p', { role: 'status', class: 'offline-status' }, 'Optional: download the arcade for offline play while connected to Wi-Fi.');
  const button = h('button', { type: 'button', class: 'btn btn-go', onclick: async () => {
    button.disabled = true; status.textContent = 'Downloading the games. Keep this page open…';
    try { status.textContent = await prepareOffline(); }
    catch (err) { status.textContent = 'Could not prepare offline play. Check your connection, device storage and browser settings, then try again.'; }
    finally { button.disabled = false; }
  } }, 'Prepare offline play');
  screen(topbar('Help & install'), h('section', { class: 'done help-content' },
    h('h2', {}, 'Play offline'),
    h('p', {}, 'Download the four games while connected to Wi-Fi. Installing is optional. Links to Study Scoop still need the internet.'),
    button, status,
    h('h2', {}, 'Install on your device'),
    h('ul', {},
      h('li', {}, h('strong', {}, 'iPhone and iPad: '), 'Open in Safari, choose Share, then Add to Home Screen.'),
      h('li', {}, h('strong', {}, 'Android: '), 'In Chrome, open the menu and choose Install app or Add to Home screen if available.'),
      h('li', {}, h('strong', {}, 'Desktop: '), 'Look for the browser’s install option.')),
    h('p', {}, 'Offline downloads use device storage. Browser cleanup may remove them.'),
    h('h2', {}, 'For families and teachers'),
    h('p', {}, 'Choose the correct learner on the arcade home. Each learner has separate progress in this browser. There is no online account or device sync. Back up before clearing browser data or changing devices.'),
    h('a', {class: 'btn', href: '#/grownups?tools'}, 'Progress & backup tools'),
    h('h2', {}, 'Practice a little each day'),
    h('p', {}, 'Pick multiplication or division, choose facts and a game. Try the daily challenge or a short practice round. Use the coach when a fact is hard.')));
}

function draw() {
  const [path, query] = (location.hash.replace(/^#/, '') || '/').split('?');
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) home();
  else if (parts[0] === 'facts') home(2);
  else if (parts[0] === 'games') home(3);
  else if (parts[0] === 'daily') daily();
  else if (parts[0] === 'play') freePlay(parts[1], query);
  else if (parts[0] === 'rewards') rewards();
  else if (parts[0] === 'assess') assess();
  else if (parts[0] === 'reset') resetProgress();
  else if (parts[0] === 'help') helpScreen();
  else if (parts[0] === 'grownups') { shut(); document.body.dataset.screen = 'menu'; setTitle('Grown-up Dashboard'); dashboardView(root, { onBack: () => go('#/'), tools: query === 'tools' }); root.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  else home();
}
let drawn = false;
function route() {
  // An address that is not a route (the skip link's "#arcade") changes nothing once a screen is showing.
  if (drawn && location.hash && !location.hash.startsWith('#/')) return;
  closeDialogs();
  db = store.book();   // the chosen operation's book (a restore or reset replaces the saved object)
  try {
    const p = store.problem();
    // A tab that lost the saved progress to another tab stays stopped, whatever the address says.
    if (!store.checkOwner()) staleScreen();
    else if (p) recoverScreen(p);
    else { delete document.body.dataset.error; draw(); }
  } catch (err) {
    try { console.error(err); errorScreen(); } catch { clear(root).append(h('p', { class: 'loading', role: 'alert' }, 'Math Arcade could not show this screen. Please reload the page.')); }
  }
  drawn = true;
  document.body.dataset.ready = String((Number(document.body.dataset.ready) || 0) + 1);
}
// The skip link moves focus to the screen that is showing (a game too); it never changes the address or the screen.
const skip = document.querySelector('a.skip');
if (skip) {
  const toMain = (e) => { e.preventDefault(); e.stopPropagation(); root.focus({ preventScroll: true }); root.scrollIntoView({ block: 'start' }); };
  skip.addEventListener('click', toMain);
  skip.addEventListener('keydown', (e) => { if (e.key === 'Enter') toMain(e); });
}
// For testers and auditors: read-only views of the sound log and the saved data (docs/MATH-ARCADE.md).
window.__arcade = { audio: audio.state, audioLog: audio.log, data: () => JSON.parse(JSON.stringify(store.load())), op: () => E.opOf(db), plan: () => E.planStatus(db, now()), stale: store.isStale, saveState: store.saveState };
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', () => store.save());
document.addEventListener('visibilitychange', () => { if (!document.hidden) store.checkOwner(); });
paintSaveStrip();
// The picture list is a nicety: the arcade never waits long for it. If it is slow, hangs or cannot be read, the first
// screen is drawn with the code-drawn pictures; pictures that arrive later are used by the screens opened after that.
const MANIFEST_WAIT_MS = 2500;
let listed = false;
const pictures = Promise.resolve().then(() => art.loadManifest()).then(() => { listed = true; }, () => { /* no pictures: the games draw their own */ });
Promise.race([pictures, new Promise((r) => setTimeout(r, MANIFEST_WAIT_MS))]).then(() => {
  const late = !listed;
  route();
  // The list came after the first screen: show the home pictures if the learner is still on the untouched home screen.
  if (late) pictures.then(() => { if (listed && !dialog && !store.isStale() && !store.problem() && document.body.dataset.screen === 'menu' && root.querySelector('.home') && (document.activeElement === root || document.activeElement === document.body)) route(); });
});

