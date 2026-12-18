// The game table every arcade game shares: the question, the number pad, the coach, the score chips and the loop that
// draws the scene. A scene (Derby, Galaxy, Racers) only draws; this file decides what happened, from the learning engine.
//
// One question goes: ask -> answer. Correct on the first try with no help = independent. A miss = the coach teaches a
// strategy and the learner tries again; that correct answer is "assisted" and the fact returns later for an independent try.
import * as E from './engine.js';
import * as store from './store.js';
import * as audio from './audio.js';
import * as art from './assets.js';
import { now } from './clock.js';
import { h, clear } from './dom.js';
import { strategiesFor, ENCOURAGE, PRAISE } from './strategies.js';
import { visualSvg } from './visuals.js';
import { starsFor, tier, checkTrophies, GAME_NAMES, pickMission, MISSION_STARS } from './rewards.js';
import { W, H } from './draw.js';
import { createDerby } from './scene-derby.js';
import { createGalaxy } from './scene-galaxy.js';
import { createRacers } from './scene-racers.js';

const SCENES = { derby: createDerby, galaxy: createGalaxy, racers: createRacers };
const THINK_SECONDS = 20;   // arcade pace: how long the ball, asteroid or rivals take to close in (never a penalty to the record)
const FAST_MS = 5000;
const SKIP_AFTER_MS = 450;  // a correct answer's celebration can be cut short by typing the next answer, after this long
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function reducedMotion(settings) {
  if (settings.motion === 'on') return true;
  if (settings.motion === 'off') return false;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * source: { peek() -> { id, mixed, part, label, n, total, helped } | null, done(id, kind), miss(id), pending(get/set) }
 * onFinish(): the source has no more questions. onExit(): the learner left (progress is already saved).
 */
export function startPlay(root, { game, source, onFinish, onExit, onSwitch, mode }) {
  const db = store.load(), profile = db.profile, settings = db.settings;
  const reduced = reducedMotion(settings);
  const scene = SCENES[game]({ profile, art, reduced });
  const S = { phase: 'loading', q: null, fact: null, input: '', askedAt: 0, pausedAt: 0, pausedTotal: 0, helped: false, first: true, misses: 0, streak: 0, strategy: 0, count: 0, paused: false, timers: new Set(), closed: false, lastTick: 0, sinceSave: 0, sessionCorrect: 0, sessionAsked: 0, keyMs: NaN, nextTimer: 0, judgedAt: 0, canSkip: false, solo: 0, best: 0, saves: 0, answered: 0, startedAt: performance.now() };
  // A small goal for this round, met only by answering facts (never by speed): see rewards.js.
  const mission = pickMission(mode, source.missionSeed ? source.missionSeed() : Math.floor(Math.random() * 1000));
  let missionDone = !!(source.missionDone && source.missionDone());
  // The round's counts live with the round (saved by the source), so a refresh does not lose progress toward the goal.
  const R = (source.round && source.round()) || { solo: 0, best: 0, saves: 0, answered: 0 };

  // ---- page ----
  const canvas = h('canvas', { class: 'stage-canvas', 'aria-hidden': 'true' });
  // Stars and streak show a picture (with the word for screen readers); game scores keep their short word.
  const chip = (key, label, value, icon) => h('span', { class: 'chip', dataset: { chip: key } }, icon ? h('span', { class: 'chip-icon', 'aria-hidden': 'true' }, icon) : null, h('small', { class: icon ? 'sr-only' : '' }, label), h('b', {}, value));
  const chips = h('div', { class: 'chips' });
  const progress = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', {}));
  const partLabel = h('span', { class: 'part-label' });
  const banner = h('div', { class: 'banner', role: 'status', 'aria-live': 'polite' });
  const toast = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  const soundBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sound on or off', 'aria-pressed': String(!settings.muted), onclick: () => { settings.muted = !settings.muted; audio.configure(settings); audio.unlock(); store.save(); paintSound(); } });
  const pauseBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Pause', onclick: () => pause() }, '⏸');
  const qFact = h('span', { class: 'q-fact' });
  const qAns = h('output', { class: 'q-ans', 'aria-live': 'off' });
  const qLine = h('div', { class: 'q-line', role: 'group', 'aria-label': 'Question' }, qFact, h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='), qAns);
  const hearBtn = h('button', { class: 'hear', type: 'button', 'aria-label': 'Hear the question', onclick: () => { audio.unlock(); if (S.fact) audio.say(audio.factWords(S.fact.a, S.fact.b), { force: true }); } }, '🔈');
  const live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Number pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']) {
    pad.append(h('button', { type: 'button', class: `key key-${k}`, dataset: { k }, 'aria-label': k === 'del' ? 'Erase' : k === 'go' ? 'Enter answer' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'go' ? 'GO' : k));
  }
  const coach = h('div', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'Coach' });
  const overlay = h('div', { class: 'overlay', hidden: true });
  const stage = h('div', { class: 'stage' }, canvas, h('div', { class: 'hud-progress' }, partLabel, progress), banner, toast, coach);
  const hud = h('div', { class: 'hud' }, pauseBtn, chips, soundBtn);
  const dock = h('div', { class: 'dock' }, h('div', { class: 'q-wrap' }, qLine, hearBtn), pad);
  const view = h('section', { class: `play play-${game}`, dataset: { game, phase: 'loading', pace: settings.pace } }, h('h1', { class: 'sr-only' }, GAME_NAMES[game]), hud, stage, dock, overlay, live);
  clear(root).append(view);
  const g = canvas.getContext('2d');

  function paintSound() { soundBtn.textContent = settings.muted ? '🔇' : '🔊'; soundBtn.setAttribute('aria-pressed', String(!settings.muted)); }
  function paintChips() {
    const m = Math.min(mission.goal, mission.count(R));
    const goalChip = chip('mission', `Round goal: ${mission.text}`, missionDone ? '✓' : `${m}/${mission.goal}`, '🎯');
    goalChip.title = mission.text; if (missionDone) goalChip.classList.add('met');
    clear(chips).append(chip('stars', 'Stars', profile.stars, '⭐'), chip('streak', 'Streak', S.streak, '🔥'), goalChip, ...scene.stats().map(([l, v], i) => chip(`s${i}`, l, v)));
    chips.dataset.tier = String(tier(S.streak));
  }
  function paintProgress() {
    const q = S.q;
    partLabel.textContent = q ? q.label : '';
    const pct = q && q.total ? Math.round(((q.n - 1) / q.total) * 100) : 0;
    progress.firstChild.style.width = `${pct}%`;
    progress.setAttribute('aria-valuenow', String(pct));
    progress.setAttribute('aria-label', q ? `Question ${q.n} of ${q.total}` : 'Progress');
  }
  function paintInput() {
    qAns.textContent = S.input || '\u00a0';
    qAns.classList.toggle('empty', !S.input);
    pad.querySelector('.key-go').disabled = !S.input || !(S.phase === 'asking' || S.phase === 'retry');
  }
  const setPhase = (p) => { S.phase = p; view.dataset.phase = p; paintInput(); };
  const later = (ms, fn) => { const id = setTimeout(() => { S.timers.delete(id); if (!S.closed) fn(); }, ms); S.timers.add(id); return id; };
  function showBanner(text, sub) {
    clear(banner);
    if (!text) return;
    banner.append(h('strong', {}, text), sub ? h('span', {}, sub) : null);
    banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
  }
  function showToast(text) { clear(toast).append(h('span', {}, text)); toast.classList.remove('pop'); void toast.offsetWidth; toast.classList.add('pop'); live.textContent = text; }

  // ---- asking ----
  function next() {
    if (S.closed) return;
    const q = source.peek();
    if (!q) { finish(); return; }
    if (q.intro && !S.paused) { intro(q); return; }
    S.q = q; S.fact = E.getFact(q.id);
    S.count++;
    S.input = ''; S.misses = 0; S.strategy = 0; S.keyMs = NaN; S.canSkip = false;
    // Coaching that was interrupted (a refresh, a closed tab, another game) resumes as a helped question, in every mode,
    // so restarting the question can never turn it into an independent answer. The engine enforces the same rule.
    const open = !!q.helped || E.helpOpen(db, q.id, now());
    S.helped = open; S.first = !open;
    coach.hidden = true; clear(coach); showBanner('');
    qFact.textContent = `${S.fact.a} × ${S.fact.b}`;
    qLine.setAttribute('aria-label', `${S.fact.a} times ${S.fact.b} equals`);
    scene.ask(S.fact);
    S.askedAt = performance.now(); S.pausedTotal = 0;
    paintChips(); paintProgress();
    setPhase('asking');
    live.textContent = `${S.fact.a} times ${S.fact.b}`;
    audio.sfx(game === 'derby' ? 'pitch' : game === 'galaxy' ? 'whoosh' : 'engine');
    audio.say(audio.factWords(S.fact.a, S.fact.b));
    if (S.helped) teach(false);
  }

  function intro(q) {
    setPhase('intro');
    clear(overlay).append(h('div', { class: 'card intro-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': q.intro.title },
      h('p', { class: 'eyebrow' }, q.intro.eyebrow), h('h2', {}, q.intro.title), h('p', {}, q.intro.text),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-go', type: 'button', onclick: () => { audio.unlock(); overlay.hidden = true; source.introShown(); next(); } }, q.intro.first ? 'Play ball!' : 'Keep going'),
        q.intro.first ? null : h('button', { class: 'btn', type: 'button', onclick: () => { overlay.hidden = true; source.introShown(); pause(true); } }, 'Take a break'))));
    overlay.hidden = false;
    overlay.querySelector('.btn-go').focus();
  }

  function press(k) {
    audio.unlock();
    // Typing during a correct answer's celebration moves straight on to the next question (the key is kept).
    if (!S.paused && S.phase === 'judging' && S.canSkip && /^[0-9]$/.test(k) && performance.now() - S.judgedAt >= SKIP_AFTER_MS) {
      clearTimeout(S.nextTimer); S.timers.delete(S.nextTimer); S.canSkip = false;
      next();
      if (S.phase !== 'asking') return;
    }
    if (S.paused || !(S.phase === 'asking' || S.phase === 'retry')) return;
    if (k === 'go') { submit(); return; }
    if (k === 'del') S.input = S.input.slice(0, -1);
    else if (S.input.length < 3) {
      // Recall time (for fluency only): when the first digit of a first answer was typed.
      if (S.phase === 'asking' && !S.input && Number.isNaN(S.keyMs)) S.keyMs = performance.now() - S.askedAt - S.pausedTotal;
      S.input = S.input === '0' ? k : S.input + k;
    }
    audio.sfx('tap');
    paintInput();
  }

  function submit() {
    // Only one answer per question state: the phase changes before anything else, so a double tap or a held Enter key
    // cannot score twice.
    if (S.paused || !(S.phase === 'asking' || S.phase === 'retry')) return;
    const answer = E.parseAnswer(S.input);
    if (answer === null) return;
    const wasRetry = S.phase === 'retry';
    setPhase('judging');
    const ms = performance.now() - S.askedAt - S.pausedTotal;
    const res = E.submit(db, S.fact.id, { answer, first: S.first, helped: S.helped, mixed: !!S.q.mixed, ms, keyMs: wasRetry ? NaN : S.keyMs, coached: true, game, now: now() });
    S.judgedAt = performance.now();
    S.first = false;
    if (res.ok) correct(res, ms); else wrong(wasRetry);
    store.save();
  }

  function correct(res, ms) {
    const independent = res.kind === 'independent';
    S.streak = independent ? S.streak + 1 : 0;
    const t = independent ? tier(S.streak) : 0;
    const stars = starsFor({ kind: res.kind, streak: S.streak });
    profile.stars += stars; profile.starsEarned += stars;
    const c = profile.counters;
    c.correct++; c.bestStreak = Math.max(c.bestStreak, S.streak);
    const out = scene.resolve({ type: independent ? 'hit' : 'assist', tier: t, fast: independent && ms < FAST_MS, ms, pace: settings.pace });
    if (game === 'derby' && out.homer) c.homeRuns++;
    if (game === 'galaxy') { c.asteroids++; c.sectors = Math.max(c.sectors, out.sector || 0); }
    if (game === 'racers' && out.raceOver) { c.races++; if (out.won) c.wins++; }
    for (const s of out.sound || []) audio.sfx(s);
    coach.hidden = true;
    showBanner(out.banner, [out.sub, `+${stars} ⭐`].filter(Boolean).join('  ·  '));
    live.textContent = `Correct. ${S.fact.a} times ${S.fact.b} is ${S.fact.answer}.`;
    if (independent && S.streak > 0 && S.streak % 3 === 0) audio.say(`${pick(PRAISE)} ${S.streak} in a row!`);
    if (res.newlyMastered) later(500, () => { showToast(`⭐ ${S.fact.a} × ${S.fact.b} mastered!`); audio.sfx('star'); });
    const trophies = checkTrophies(profile, E.masteredCount(db), now());
    if (trophies.length) later(900, () => { showToast(`🏆 Trophy: ${trophies[0].name}`); audio.sfx('unlock'); });
    S.sessionCorrect++; S.answered++; R.answered++;
    if (independent) { R.solo++; R.best = Math.max(R.best, S.streak); } else R.saves++;
    if (!missionDone && mission.count(R) >= mission.goal) {
      missionDone = true; source.missionMet && source.missionMet();
      profile.stars += MISSION_STARS; profile.starsEarned += MISSION_STARS; c.missions = (c.missions || 0) + 1;
      later(1300, () => { showToast(`🎯 Round goal met: ${mission.text}. +${MISSION_STARS} ⭐`); audio.sfx('unlock'); paintChips(); });
    }
    source.done(S.fact.id, res.kind);
    paintChips();
    S.canSkip = true;
    S.nextTimer = later(Math.max(500, out.ms), next);
  }

  function wrong(wasRetry) {
    S.streak = 0; S.misses++; S.helped = true;
    source.miss(S.fact.id);
    paintChips();
    if (!wasRetry) {
      const out = scene.resolve({ type: 'miss', pace: settings.pace });
      for (const s of out.sound || []) audio.sfx(s);
      later(out.ms, () => teach(true));
    } else { audio.sfx('oops'); teach(true); }
  }

  /** The coach: a kind word, one strategy with a picture, then another try. A second miss shows the whole solution. */
  function teach(afterMiss) {
    const list = strategiesFor(S.fact.a, S.fact.b);
    const reveal = S.misses >= 2;
    const s = list[Math.min(S.misses > 0 ? S.misses - 1 : 0, list.length - 1) % list.length];
    const f = S.fact;
    clear(coach).append(
      h('div', { class: 'coach-card' },
        h('div', { class: 'coach-head' }, coachFace(), h('div', {}, h('p', { class: 'coach-kind' }, afterMiss ? (S.misses >= 3 ? 'You can do this. Type the answer you see.' : ENCOURAGE[(f.a + f.b + S.misses) % ENCOURAGE.length]) : 'Welcome back. Let\'s finish this one together.'), h('h2', {}, s.title))),
        h('div', { class: 'coach-body' },
          h('div', { class: 'coach-viz', html: visualSvg(s.visual, reveal) }),
          h('ol', { class: 'coach-steps' }, s.steps.map((st, i) => h('li', { class: !reveal && i === s.steps.length - 1 ? 'ask' : '' }, reveal && i === s.steps.length - 1 ? s.solved : st.text)), reveal ? h('li', { class: 'final' }, s.final) : null)),
        h('div', { class: 'coach-foot' },
          h('button', { class: 'btn btn-small', type: 'button', onclick: () => { audio.unlock(); audio.say(reveal ? `${s.say} ${f.a} times ${f.b} equals ${f.answer}.` : s.say, { force: true }); } }, '🔈 Hear it'),
          h('p', { class: 'coach-try' }, reveal ? `Now type it: ${f.a} × ${f.b} = ${f.answer}` : `Your turn: ${f.a} × ${f.b} = ?`))));
    coach.hidden = false;
    coach.dataset.reveal = String(reveal);
    coach.dataset.strategy = s.type;
    S.input = '';
    setPhase('retry');
    live.textContent = `${s.title}. ${s.steps.map((x) => x.text).join(' ')}`;
    audio.sfx('oops');
    audio.say(reveal ? `${s.say} ${f.a} times ${f.b} equals ${f.answer}.` : s.say);
  }
  function coachFace() {
    const url = art.url('coach');
    const drawn = () => h('span', { class: 'coach-face', 'aria-hidden': 'true', html: '<svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="34" fill="#fde68a"/><circle cx="36" cy="40" r="20" fill="#7a4a2a"/><path d="M15 34a21 21 0 0 1 42 0z" fill="#16a34a"/><rect x="34" y="27" width="30" height="7" rx="3.5" fill="#15803d"/><circle cx="29" cy="40" r="2.6" fill="#111"/><circle cx="43" cy="40" r="2.6" fill="#111"/><path d="M28 48q8 7 16 0" fill="none" stroke="#3b1d0f" stroke-width="2.6" stroke-linecap="round"/></svg>' });
    if (!url) return drawn();
    const img = h('img', { class: 'coach-face', src: url, alt: '', width: '72', height: '72' });
    img.onerror = () => img.replaceWith(drawn());
    return img;
  }

  // ---- pause, finish, leave ----
  function pause(isBreak = false) {
    if (S.closed || S.paused) return;
    S.paused = true; S.pausedAt = performance.now(); audio.hush();
    view.dataset.paused = 'true';
    clear(overlay).append(h('div', { class: 'card pause-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused' },
      h('h2', {}, isBreak ? 'Break time!' : 'Paused'),
      h('p', {}, isBreak ? 'Stretch, get some water, shake it out. Your spot is saved.' : 'Your progress is saved. Take your time.'),
      h('div', { class: 'col' },
        h('button', { class: 'btn btn-go', type: 'button', onclick: resume }, 'Keep playing'),
        onSwitch ? h('button', { class: 'btn', type: 'button', onclick: () => { close(); onSwitch(); } }, 'Switch game') : null,
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: settings.narration, onchange: (e) => { settings.narration = e.target.checked; audio.configure(settings); store.save(); } }), ' Read questions aloud'),
        h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: settings.pace === 'relaxed', onchange: (e) => { settings.pace = e.target.checked ? 'relaxed' : 'arcade'; view.dataset.pace = settings.pace; store.save(); } }), ' Relaxed pace (no clock)'),
        h('label', { class: 'slider' }, 'Volume ', h('input', { type: 'range', min: '0', max: '1', step: '0.1', value: String(settings.volume), 'aria-label': 'Volume', oninput: (e) => { settings.volume = Number(e.target.value); audio.configure(settings); store.save(); } })),
        h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { close(); onExit(); } }, 'Save and leave'))));
    overlay.hidden = false;
    overlay.querySelector('.btn-go').focus();
  }
  function resume() {
    if (!S.paused) return;
    S.paused = false; delete view.dataset.paused;
    S.pausedTotal += performance.now() - S.pausedAt;
    overlay.hidden = true;
    if (S.phase === 'intro') next();
  }
  function finish() {
    setPhase('done');
    store.save();
    close();
    onFinish({ correct: S.sessionCorrect, stats: scene.stats() });
  }
  function close() {
    if (S.closed) return;
    S.closed = true;
    for (const id of S.timers) clearTimeout(id);
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisible);
    ro.disconnect();
    audio.hush();
    store.save();
    delete window.__arcadePlay;
  }

  // ---- keyboard ----
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); S.paused ? resume() : pause(); return; }
    if (!overlay.hidden) return;                       // dialogs use their own buttons
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) {
      if (e.target.dataset.k) e.preventDefault(); else return;   // Enter on a pad key is handled once, below
    }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press('go'); }
  }
  function onVisible() { if (document.hidden && !S.paused && S.phase !== 'intro') pause(); }
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisible);

  // ---- drawing loop ----
  let raf = 0, last = performance.now(), cw = 0, ch = 0;
  const t0 = last;
  function size() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = Math.max(1, Math.round(r.width * dpr)); ch = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!S.paused) {
      const think = settings.pace === 'arcade' && S.phase === 'asking' ? Math.min(1, (performance.now() - S.askedAt - S.pausedTotal) / (THINK_SECONDS * 1000)) : null;
      scene.update(dt, think);
      // Practice time: counted only while a question or the coach is on screen and the page is visible.
      if (S.phase !== 'intro' && S.phase !== 'loading' && S.phase !== 'done') {
        const add = dt * 1000;
        E.dayLog(db, now()).activeMs += add; source.active && source.active(add);
        S.sinceSave += add; if (S.sinceSave > 10000) { S.sinceSave = 0; store.save(); }
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    scene.backdrop(g, cw, ch);
    // The scene rests on the bottom edge. On a wide screen it is centered and draws its ground and sky across the whole
    // visible width (`view`), so there are no side bars.
    // On a narrow (upright) screen the scene is enlarged to fill the height and shows the part around its `focus`
    // (the players and the question) instead of shrinking to a strip with empty space above it.
    const F = scene.focus || { x: W / 2, min: W };
    const kH = ch / H, k = cw / kH >= F.min ? kH : cw / F.min, seen = cw / k;
    const left = seen >= W ? (W - seen) / 2 : Math.max(0, Math.min(W - seen, F.x - seen / 2));
    const ox = -left * k, oy = ch - H * k;
    g.setTransform(k, 0, 0, k, ox, oy);
    S.view = { x0: left - 2, x1: left + seen + 2, y0: -oy / k - 2 };
    scene.draw(g, S.view);
    // Pictures are fetched when the scene first asks for them. For the first moments show the plain backdrop instead
    // of the code-drawn stand-ins, so the scene does not change its look once the pictures arrive.
    if (art.loading() && t - t0 < 1500) { g.setTransform(1, 0, 0, 1, 0, 0); scene.backdrop(g, cw, ch); }
  }

  paintSound(); paintChips();
  window.__arcadePlay = { state: () => ({ mission: { id: mission.id, goal: mission.goal, count: mission.count(R), done: missionDone }, keyMs: S.keyMs, answered: S.answered, playMs: performance.now() - S.startedAt, view: S.view, phase: S.phase, fact: S.fact && S.fact.id, input: S.input, streak: S.streak, helped: S.helped, paused: S.paused, count: S.count, misses: S.misses, n: S.q && S.q.n, total: S.q && S.q.total, part: S.q && S.q.part, scene: scene.state(), reduced, pace: settings.pace, canvas: [cw, ch] }),
    // For the picture tests: hold the scene in one pose (for example a swing frame) so it can be photographed.
    pose: (p) => { S.paused = p != null; if (scene.pose) scene.pose(p); } };
  raf = requestAnimationFrame(frame);
  next();
  return { close, pause };
}
