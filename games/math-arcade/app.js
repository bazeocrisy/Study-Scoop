// Math Arcade: home, today's challenge, free play, rewards, assessment and the grown-up dashboard.
// Routes (after the #): / · /daily · /play/<game> · /rewards · /assess · /grownups
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import * as art from './assets.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';
import { startPlay } from './play.js';
import { runQuiz, finishRun, resultView } from './assess.js';
import { dashboardView } from './dashboard.js';
import { SHOP, SLOT_NAMES, GAME_NAMES, TROPHIES, buy, equip, checkTrophies } from './rewards.js';

const root = document.getElementById('arcade');
const db = store.load();
audio.configure(db.settings);
let active = null;   // the running game or quiz (closed before the next screen)

const GAMES = [
  { id: 'derby', name: 'Home Run Derby', tag: 'Answer to swing. Smash it out of the park!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#38bdf8"/><path d="M0 60h120v30H0z" fill="#22c55e"/><circle cx="84" cy="30" r="15" fill="#fff" stroke="#ef4444" stroke-width="3"/><rect x="18" y="26" width="58" height="12" rx="6" transform="rotate(-32 47 32)" fill="#d9a25e"/><circle cx="28" cy="58" r="11" fill="#7a4a2a"/><path d="M17 56a11 11 0 0 1 22 0z" fill="#2563eb"/></svg>' },
  { id: 'galaxy', name: 'Math Galaxy', tag: 'Answer to fire. Blast the asteroids!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#1e1b4b"/><circle cx="20" cy="18" r="2" fill="#fff"/><circle cx="96" cy="14" r="2" fill="#fff"/><circle cx="64" cy="74" r="2" fill="#fff"/><path d="M14 46l34-12 16 12-16 12z" fill="#38bdf8"/><circle cx="40" cy="46" r="6" fill="#7a4a2a"/><path d="M64 46h18" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/><path d="M92 28l14 6 4 16-12 12-14-6-4-14z" fill="#94a3b8"/></svg>' },
  { id: 'racers', name: 'Multiplication Racers', tag: 'Answer for turbo. Win the race!', icon: '<svg viewBox="0 0 120 90"><rect width="120" height="90" rx="14" fill="#fde68a"/><path d="M0 54h120v36H0z" fill="#475569"/><path d="M8 72h18M40 72h18M72 72h18" stroke="#fff" stroke-width="4"/><rect x="26" y="38" width="66" height="20" rx="9" fill="#ef4444"/><rect x="42" y="24" width="34" height="20" rx="9" fill="#ef4444"/><circle cx="59" cy="34" r="6" fill="#7a4a2a"/><circle cx="42" cy="60" r="9" fill="#111"/><circle cx="78" cy="60" r="9" fill="#111"/></svg>' },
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

// Another tab took over the saved progress: this one stops (it would overwrite the newer progress) and offers a reload.
store.onStale(() => {
  shut();
  document.body.dataset.screen = 'menu'; document.body.dataset.stale = 'true';
  clear(root).append(h('section', { class: 'done stale' },
    h('h1', {}, 'Math Arcade is open in another tab'),
    h('p', {}, 'Your progress is being saved there. To keep it safe, this tab has stopped.'),
    h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'use-here' }, onclick: () => location.reload() }, 'Play here instead')));
});

function screen(...kids) { shut(); document.body.dataset.screen = 'menu'; clear(root).append(...kids); root.focus({ preventScroll: true }); window.scrollTo(0, 0); }
function topbar(title, back = '#/') {
  return h('header', { class: 'topbar' }, h('a', { class: 'btn btn-quiet', href: back }, '‹ Back'), h('h1', {}, title), h('span', { class: 'star-count', 'aria-label': `${db.profile.stars} stars` }, `⭐ ${db.profile.stars}`));
}

// ---- home ----------------------------------------------------------------------------------------------------------
function planLine(ps) {
  if (ps.finished) return 'All 144 facts mastered. Keep them strong with a little practice!';
  if (!ps.seen) return `Your ${ps.days}-day plan starts with your first challenge.`;
  return `Day ${Math.min(ps.day, ps.days)} of ${ps.days} · ${ps.seen} of 144 facts started${ps.over ? '' : ps.onTrack ? ' · right on track' : ' · a little extra practice will catch you up'}`;
}
function home() {
  settleFree();
  const sum = E.summary(db, now()), ps = E.planStatus(db, now());
  const cur = db.current && db.current.day === today() && !db.current.done ? db.current : null;
  const doneToday = db.sessions.some((s) => s.type === 'daily' && s.day === today());
  const name = db.profile.nickname;
  const hero = art.url('arcade-hero');
  screen(h('section', { class: 'home' },
    h('header', { class: 'home-top' },
      h('span', { class: 'star-count', 'aria-label': `${db.profile.stars} stars` }, `⭐ ${db.profile.stars}`),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settings', dataset: { act: 'settings' }, onclick: settingsDialog }, '⚙')),
    h('div', { class: `hero${hero ? ' has-art' : ''}` },
      hero ? h('img', { class: 'hero-art', src: hero, alt: '', width: '1600', height: '900', onerror: (e) => { e.target.closest('.hero').classList.remove('has-art'); e.target.remove(); } }) : null,
      h('p', { class: 'hero-kicker' }, name ? `Welcome back, ${name}!` : 'Multiplication facts 1 to 12'),
      h('h1', { class: 'hero-title' }, 'Math ', h('b', {}, 'Arcade')),
      h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'daily' }, onclick: () => { audio.unlock(); go('#/daily'); } }, cur ? 'Keep Going: Today\'s Challenge' : doneToday ? 'Play a Bonus Challenge' : 'Start Today\'s Challenge'),
      h('p', { class: 'hero-note' }, cur ? `You are on question ${Math.min(cur.index + 1, cur.queue.length)} of ${cur.queue.length}.` : doneToday ? 'Today\'s challenge is done. Great work!' : `About ${db.settings.size === 'short' ? '8' : '15 to 20'} minutes. You pick the game.`),
      h('div', { class: 'meter', role: 'img', 'aria-label': `${sum.counts.mastered} of 144 facts mastered` }, h('i', { dataset: { pct: String(sum.masteryPercent) } }), h('span', {}, `${sum.counts.mastered} of 144 facts mastered`)),
      h('p', { class: 'hero-plan', dataset: { planDay: String(ps.day), onTrack: String(ps.onTrack) } }, planLine(ps))),
    store.persistent ? null : h('p', { class: 'warn' }, 'This browser is not saving progress (private mode or a blocked setting). You can still play, but progress will be gone when you close the page.'),
    h('h2', { class: 'section-title' }, 'Free play'),
    h('div', { class: 'game-cards' }, GAMES.map((gm) => gameCard(gm, `#/play/${gm.id}`))),
    h('nav', { class: 'home-links', 'aria-label': 'More' },
      h('a', { class: 'tile-link', href: '#/rewards' }, h('span', { 'aria-hidden': 'true' }, '🏆'), ' Rewards'),
      h('a', { class: 'tile-link', href: '#/assess' }, h('span', { 'aria-hidden': 'true' }, '📝'), ' Show What You Know'),
      h('a', { class: 'tile-link', href: '#/grownups' }, h('span', { 'aria-hidden': 'true' }, '📊'), ' For Grown-ups'))));
  const bar = root.querySelector('.meter i'); bar.style.width = `${Math.max(2, sum.masteryPercent)}%`;
}
function gameCard(gm, href, onPick) {
  const pic = art.url(`card-${gm.id}`);
  const drawn = () => h('span', { class: 'game-pic', 'aria-hidden': 'true', html: gm.icon });
  const img = pic ? h('img', { class: 'game-pic', src: pic, alt: '', width: '800', height: '600' }) : null;
  // if the picture cannot be loaded, the drawn card picture takes its place
  if (img) img.onerror = () => img.replaceWith(drawn());
  const inner = [img || drawn(), h('strong', {}, gm.name), h('span', {}, gm.tag)];
  return onPick ? h('button', { class: `game-card game-${gm.id}`, type: 'button', dataset: { game: gm.id }, onclick: () => { audio.unlock(); onPick(gm.id); } }, inner)
    : h('a', { class: `game-card game-${gm.id}`, href, dataset: { game: gm.id }, onclick: () => audio.unlock() }, inner);
}

function settingsDialog() {
  const s = db.settings;
  const apply = () => { audio.configure(s); store.save(); };
  const radio = (name, value, label, cur, set) => h('label', { class: 'toggle' }, h('input', { type: 'radio', name, value, checked: cur === value, onchange: () => { set(value); apply(); } }), ` ${label}`);
  const dlg = h('div', { class: 'overlay', dataset: { dialog: 'settings' } }, h('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' },
    h('h2', {}, 'Settings'),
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
    h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'close' }, onclick: () => { dlg.remove(); document.querySelector('[data-act="settings"]')?.focus(); } }, 'Done')));
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') dlg.querySelector('[data-act="close"]').click(); });
  document.body.append(dlg);
  dlg.querySelector('input').focus();
}

// ---- today's challenge ---------------------------------------------------------------------------------------------
function daily() {
  let s = db.current;
  if (!s || s.day !== today() || s.done) {
    settleFree(true);
    E.ensureGoal(db, now());
    s = db.current = E.buildSession(db, now(), { size: db.settings.size });
    s.intros = {}; s.pending = null;
    store.save();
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
    missionDone: () => !!s.missionMet,
    missionMet() { s.missionMet = true; },
  };
}
function playDaily(s) {
  shut(); document.body.dataset.screen = 'play';
  active = startPlay(root, {
    game: s.game, source: dailySource(s), mode: 'daily',
    onFinish: () => { active = null; dailyCheck(); },
    onExit: () => { active = null; go('#/'); },
    onSwitch: () => { active = null; s.game = ''; store.save(); chooseGame(s); },
  });
}
function dailyCheck() {
  const s = db.current;
  if (!s.checkRun) s.checkRun = { kind: 'check', items: s.check, answers: [], elapsed: 0, qMs: 0 };
  const run = s.checkRun;
  if (run.answers.length >= run.items.length) { dailyDone(); return; }
  const begin = () => { shut(); document.body.dataset.screen = 'quiz'; active = runQuiz(root, { title: 'Quick Check', run, persist: store.save, onDone: () => { active = null; dailyDone(); }, onExit: () => { active = null; go('#/'); } }); };
  if (run.answers.length) { begin(); return; }
  screen(topbar('Today\'s Challenge'), h('section', { class: 'choose' }, h('h2', {}, 'Last part: Quick Check'),
    h('p', {}, `${run.items.length} questions, all on your own. No hints this time. Just do your best.`),
    h('button', { class: 'btn btn-go btn-huge', type: 'button', dataset: { act: 'start-check' }, onclick: begin }, 'Start the Quick Check')));
}
function dailyDone() {
  const s = db.current;
  if (!s.done) {
    s.done = true; s.finishedAt = now();
    const a = finishRun(db, s.checkRun, 'Daily check');
    s.activeMs += s.checkRun.elapsed || 0;
    s.tally.checkCorrect = a.correct;
    db.sessions.push({ id: s.id, type: 'daily', day: s.day, at: s.finishedAt, game: s.game, size: s.size, asked: s.tally.asked, firstCorrect: s.tally.firstCorrect, assisted: s.tally.assisted, incorrect: s.tally.incorrect, check: { correct: a.correct, total: a.total, assessmentId: a.id }, activeMs: Math.round(s.activeMs) });
    E.dayLog(db, now()).sessions++;
    db.profile.stars += 50; db.profile.starsEarned += 50; db.profile.counters.challenges++;
    s.trophies = checkTrophies(db.profile, E.masteredCount(db), now()).map((t) => t.name);
    store.save();
    audio.sfx('fanfare');
  }
  const a = db.assessments.find((x) => x.id === db.sessions.find((x2) => x2.id === s.id)?.check.assessmentId);
  const sum = E.summary(db, now());
  screen(h('section', { class: 'done' },
    h('p', { class: 'done-burst', 'aria-hidden': 'true' }, '🎉'),
    h('h1', {}, 'Challenge complete!'),
    h('div', { class: 'tiles' },
      h('div', { class: 'tile' }, h('small', {}, 'Questions'), h('b', {}, s.tally.asked)),
      h('div', { class: 'tile' }, h('small', {}, 'Right on the first try'), h('b', {}, s.tally.firstCorrect)),
      h('div', { class: 'tile' }, h('small', {}, 'Quick Check'), h('b', {}, `${s.tally.checkCorrect} of ${s.check.length}`)),
      h('div', { class: 'tile' }, h('small', {}, 'Facts mastered'), h('b', {}, `${sum.counts.mastered} of 144`))),
    h('p', { class: 'done-plan', dataset: { planDay: String(E.planStatus(db, now()).day) } }, planLine(E.planStatus(db, now()))),
    h('p', { class: 'done-stars' }, '+50 ⭐ challenge bonus', s.trophies && s.trophies.length ? ` · 🏆 ${s.trophies.join(', ')}` : ''),
    a && a.missed.length ? h('p', {}, 'To practice next time: ', a.missed.map((id) => { const f = E.getFact(id); return `${f.a} × ${f.b}`; }).join(', '), '.') : h('p', {}, 'A perfect Quick Check. Wow!'),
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
function freeSource(game, first = [], query = '') {
  // `first`: facts to ask first, in order (from the address, e.g. #/play/derby?facts=7x8,6x7), for teaching one fact or for testing.
  // The round lives in db.freeRun and is saved with every answer, so a refresh comes back to the same question. An address
  // that names facts always starts a new round with those facts (coaching left open still carries over: see E.helpOpen).
  const old = db.freeRun;
  let st = null;
  if (old && old.game === game && !first.length && old.n < ROUND && old.day === today() && now() - old.at < FREE_RESUME_MS && now() >= old.at) st = old;
  else { settleFree(true); st = db.freeRun = { game, query, startedAt: now(), at: now(), day: today(), n: 0, cur: null, first: first.slice(), recent: [], returns: [], tally: { asked: 0, firstCorrect: 0, assisted: 0, incorrect: 0 }, activeMs: 0, missed: false, missionMet: false, seed: Math.floor(Math.random() * 1000) }; }
  return {
    st,
    peek() {
      if (st.n >= ROUND) return null;
      if (!st.cur) {
        const due = st.returns.findIndex((r) => r.at <= st.n);
        const id = due >= 0 ? st.returns.splice(due, 1)[0].id : st.first.length ? st.first.shift() : E.pickNext(db, now(), { recent: st.recent }).id;
        st.cur = id; st.missed = false;
      }
      return { id: st.cur, mixed: true, part: 'free', label: 'Free play', n: st.n + 1, total: ROUND, helped: E.helpOpen(db, st.cur, now()), intro: null };
    },
    miss(id) { st.at = now(); if (st.missed) return; st.missed = true; st.tally.incorrect++; st.returns.push({ id, at: st.n + 4 }); },
    done(id, kind) {
      if (st.cur !== id) return;
      st.tally.asked++; if (kind === 'independent') st.tally.firstCorrect++; else st.tally.assisted++;
      st.recent = [id, ...st.recent].slice(0, 5); st.cur = null; st.n++; st.at = now();
    },
    active(ms) { st.activeMs += ms; },
    missionSeed: () => st.seed,
    round: () => st.round || (st.round = { solo: 0, best: 0, saves: 0, answered: 0 }),
    missionDone: () => !!st.missionMet,
    missionMet() { st.missionMet = true; },
  };
}
function freePlay(game, query = '') {
  if (!GAME_NAMES[game]) { go('#/'); return; }
  shut(); document.body.dataset.screen = 'play';
  const first = (/(?:^|&)facts=([0-9x,]+)/.exec(query) || [, ''])[1].split(',').filter((id) => E.getFact(id));
  const src = freeSource(game, first, query);
  store.save();
  const log = () => { if (db.freeRun === src.st) { src.st.at = now(); logFree(src.st); db.freeRun = null; store.save(); } };
  active = startPlay(root, {
    game, source: src, mode: 'free',
    onExit: () => { active = null; log(); go('#/'); },
    onFinish: ({ stats }) => {
      active = null; log();
      const t = src.st.tally;
      screen(h('section', { class: 'done' }, h('h1', {}, 'Round complete!'),
        h('div', { class: 'tiles' }, h('div', { class: 'tile' }, h('small', {}, 'Right on the first try'), h('b', {}, `${t.firstCorrect} of ${t.asked}`)), ...stats.map(([l, v]) => h('div', { class: 'tile' }, h('small', {}, l), h('b', {}, v))), h('div', { class: 'tile' }, h('small', {}, 'Stars'), h('b', {}, `⭐ ${db.profile.stars}`))),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'again' }, onclick: () => freePlay(game) }, 'Play again'), h('a', { class: 'btn', href: '#/' }, 'Back to the arcade'))));
    },
  });
}

// ---- rewards -------------------------------------------------------------------------------------------------------
function swatch(it) {
  const c = it.colors || ['#94a3b8'];
  const shapes = { stadium: `<rect width="80" height="56" rx="8" fill="${c[0]}"/><path d="M0 34h80v22H0z" fill="${c[1]}"/><path d="M14 56a26 14 0 0 1 52 0z" fill="${c[2]}"/>`,
    bat: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><rect x="10" y="24" width="60" height="9" rx="4.5" transform="rotate(-24 40 28)" fill="${c[0]}"/>`,
    jersey: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><path d="M24 12l10 5h12l10-5 10 10-8 7v20H22V29l-8-7z" fill="${c[0]}"/><rect x="36" y="26" width="8" height="14" fill="${c[1] || '#fff'}"/>`,
    ship: `<rect width="80" height="56" rx="8" fill="#1e1b4b"/><path d="M14 28l34-13 18 13-18 13z" fill="${c[0]}"/><circle cx="42" cy="28" r="6" fill="${c[1] || '#fff'}"/>`,
    blaster: `<rect width="80" height="56" rx="8" fill="#1e1b4b"/><path d="M12 28h56" stroke="${c[0]}" stroke-width="8" stroke-linecap="round"/><path d="M12 28h56" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
    paint: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><circle cx="40" cy="28" r="18" fill="${c[0]}"/>`,
    track: `<rect width="80" height="56" rx="8" fill="${c[0]}"/><path d="M0 30h80v26H0z" fill="${c[1]}"/><path d="M0 38h80v12H0z" fill="${c[2]}"/>`,
    car: `<rect width="80" height="56" rx="8" fill="#e2e8f0"/><rect x="14" y="26" width="52" height="14" rx="7" fill="#ef4444"/><rect x="${it.shape === 'truck' ? 40 : 26}" y="${it.shape === 'formula' ? 20 : 14}" width="26" height="16" rx="7" fill="#ef4444"/><circle cx="26" cy="42" r="7" fill="#111"/><circle cx="56" cy="42" r="7" fill="#111"/>` };
  // With the artwork installed the shop shows the real picture (the first frame of a batter sheet, the start of a track).
  const ART = { stadium: 'derby-stadium-', bat: 'derby-bat-', jersey: 'derby-batter-', ship: 'galaxy-ship-', car: 'racers-car-', track: 'racers-bg-' };
  const pic = ART[it.slot] ? art.url(ART[it.slot] + it.id.slice(it.slot.length + 1)) : '';
  const drawn = h('span', { class: 'swatch', 'aria-hidden': 'true', html: `<svg viewBox="0 0 80 56">${shapes[it.slot]}</svg>` });
  if (!pic) return drawn;
  const img = h('img', { class: `swatch swatch-art swatch-${it.slot}`, src: pic, alt: '', loading: 'lazy', width: '160', height: '112' });
  img.onerror = () => img.replaceWith(drawn);
  return img;
}
function rewards() {
  const p = db.profile;
  const act = (fn, id, sound) => () => { audio.unlock(); if (fn(p, id)) { audio.sfx(sound); store.save(); rewards(); } };
  screen(topbar('Rewards'), h('section', { class: 'rewards' },
    h('p', { class: 'rewards-note' }, 'Every correct answer earns stars. Answers on your own and streaks earn the most.'),
    ['derby', 'galaxy', 'racers'].map((game) => h('div', { class: 'shop-game' }, h('h2', {}, GAME_NAMES[game]),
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
function assess() {
  if (!db.plan) { db.plan = E.buildPlan(now()); store.save(); }
  const plan = db.plan, run = db.assessRun;
  const covered = E.planCoverage(plan), latest = E.latestAssessed(db);
  const start = (r) => { db.assessRun = r; store.save(); playAssess(); };
  const begin = (i) => start({ kind: 'part', part: i, items: plan.parts[i].items, answers: [], elapsed: 0, qMs: 0 });
  const nextPart = plan.parts.findIndex((p) => !p.assessmentId);
  const known = Object.values(latest).filter((x) => x.ok).length, weak = Object.entries(latest).filter(([, x]) => !x.ok).map(([id]) => id);
  screen(topbar('Show What You Know'), h('section', { class: 'assess' },
    h('p', {}, 'This is the on-your-own test. No hints and no game: just you and the facts. It has no clock unless you pick the timed round.'),
    run ? h('div', { class: 'card' }, h('h2', {}, 'You have a test in progress'), h('p', { dataset: { run: run.kind } }, run.kind === 'fluency' ? `Timed round: ${run.answers.length} answered, ${Math.max(0, Math.ceil(run.seconds - (run.elapsed || 0) / 1000))} seconds left. The clock is stopped until you come back.` : `${run.answers.length} of ${run.items.length} answered.`), h('div', { class: 'row' }, h('button', { class: 'btn btn-go', type: 'button', dataset: { act: 'resume' }, onclick: playAssess }, 'Keep going'),
        run.kind === 'fluency' ? h('button', { class: 'btn', type: 'button', dataset: { act: 'end-run' }, onclick: () => endAssess() }, 'End the round now') : null)) : null,
    h('h2', {}, 'Full assessment: all 144 facts'),
    h('p', { dataset: { coverage: String(covered) } }, `${plan.parts.length} parts of ${plan.parts[0].items.length} questions. Finished: ${covered} of 144 facts.`),
    h('ol', { class: 'parts' }, plan.parts.map((p, i) => {
      const a = p.assessmentId && db.assessments.find((x) => x.id === p.assessmentId);
      return h('li', { class: a ? 'done' : '', dataset: { part: String(i) } }, h('strong', {}, `Part ${i + 1}`),
        a ? h('span', {}, ` ${a.correct} of ${a.total} (${a.percent}%) `) : h('span', {}, ` ${p.items.length} questions `),
        a ? h('button', { class: 'btn btn-small', type: 'button', onclick: () => screen(topbar('Results', '#/assess'), resultView(a, { onBack: () => assess() })) }, 'See results')
          : h('button', { class: `btn btn-small${i === nextPart ? ' btn-go' : ''}`, type: 'button', disabled: !!run, dataset: { act: `part-${i}` }, onclick: () => begin(i) }, 'Start'));
    })),
    h('div', { class: 'row' },
      h('label', {}, 'New plan with ', h('select', { dataset: { act: 'plan-parts' } }, [4, 6, 8, 12].map((n) => h('option', { value: String(n), selected: n === plan.parts.length }, `${n} parts of ${144 / n}`)))),
      h('button', { class: 'btn btn-small', type: 'button', disabled: !!run, dataset: { act: 'new-plan' }, onclick: () => { db.plan = E.buildPlan(now(), { parts: Number(root.querySelector('[data-act="plan-parts"]').value) }); store.save(); assess(); } }, 'Start a new plan')),
    h('h2', {}, 'Timed fluency round (optional)'),
    h('p', {}, `Answer as many as you can in ${E.CONFIG.assessment.fluencySeconds / 60} minutes. Speed comes after accuracy, so try this once the facts feel easy.`),
    h('button', { class: 'btn', type: 'button', disabled: !!run, dataset: { act: 'fluency' }, onclick: () => start({ kind: 'fluency', items: E.shuffle(E.FACTS.map((f) => f.id)), answers: [], elapsed: 0, qMs: 0, seconds: E.CONFIG.assessment.fluencySeconds }) }, 'Start the timed round'),
    h('h2', {}, 'Report'),
    Object.keys(latest).length ? h('div', { class: 'assess-report' },
      h('p', {}, h('b', {}, `${known}`), ` of ${Object.keys(latest).length} assessed facts were answered correctly the last time they were tested. `, h('b', {}, `${E.masteredCount(db)}`), ' facts are mastered in practice.'),
      weak.length ? h('div', {}, h('h3', {}, 'Still to learn'), h('ul', { class: 'result-list' }, weak.map((id) => { const f = E.getFact(id); return h('li', {}, `${f.a} × ${f.b} = ${f.answer}`); }))) : h('p', {}, 'No missed facts in the latest results.'),
      h('table', { class: 'grid mini', 'aria-label': 'Latest assessment result for each fact' }, h('tbody', {}, Array.from({ length: 12 }, (_, i) => h('tr', {}, h('th', { scope: 'row' }, i + 1), Array.from({ length: 12 }, (_, j) => { const x = latest[E.factId(i + 1, j + 1)]; return h('td', { class: x ? (x.ok ? 'ok' : 'no') : '', 'aria-label': `${i + 1} times ${j + 1}: ${x ? (x.ok ? 'correct' : 'missed') : 'not tested yet'}` }, x ? (x.ok ? '✓' : '✗') : '·'); }))))))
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
  screen(topbar('Results', '#/assess'), resultView(a, { onBack: () => go('#/assess'), backLabel: 'Back to the tests' }));
}
function playAssess() {
  const run = db.assessRun;
  if (!run) { assess(); return; }
  const label = assessLabel(run);
  const done = () => { active = null; endAssess(); };
  shut(); document.body.dataset.screen = 'quiz';
  active = runQuiz(root, { title: label, run, persist: store.save, onDone: done, onExit: () => { active = null; go('#/'); } });
}

// ---- routes --------------------------------------------------------------------------------------------------------
function route() {
  const [path, query] = (location.hash.replace(/^#/, '') || '/').split('?');
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) home();
  else if (parts[0] === 'daily') daily();
  else if (parts[0] === 'play') freePlay(parts[1], query);
  else if (parts[0] === 'rewards') rewards();
  else if (parts[0] === 'assess') assess();
  else if (parts[0] === 'grownups') { shut(); document.body.dataset.screen = 'menu'; dashboardView(root, { onBack: () => go('#/'), tools: query === 'tools' }); window.scrollTo(0, 0); }
  else home();
  document.body.dataset.ready = String((Number(document.body.dataset.ready) || 0) + 1);
}
// For testers and auditors: read-only views of the sound log and the saved data (docs/MATH-ARCADE.md).
window.__arcade = { audio: audio.state, audioLog: audio.log, data: () => JSON.parse(JSON.stringify(db)), plan: () => E.planStatus(db, now()), stale: store.isStale };
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', () => store.save());
art.loadManifest().then(route);
