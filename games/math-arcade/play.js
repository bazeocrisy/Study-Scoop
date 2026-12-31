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
import { ENCOURAGE, PRAISE } from './strategies.js';
import { paintQuestion, coachStrategies } from './question.js';
import { visualSvg } from './visuals.js';
import { starsFor, tier, checkTrophies, GAME_NAMES, pickMission, MISSION_STARS } from './rewards.js';
import { W, H } from './draw.js';
import { createDerby } from './scene-derby.js';
import { createGalaxy } from './scene-galaxy.js';
import { createRacers } from './scene-racers.js';
import { createHoops } from './scene-hoops.js';

const SCENES = { derby: createDerby, galaxy: createGalaxy, racers: createRacers, hoops: createHoops };
// Each game speaks its own language: no baseball words in space or on the race track.
const GAME_WORDS = { derby: { start: 'Play ball!', miss: 'Nice swing at it.' }, galaxy: { start: 'Blast off!', miss: 'Nice shot.' }, racers: { start: 'Start your engine!', miss: 'Nice try.' }, hoops: { start: 'Tip off!', miss: 'Nice shot at it.' } };
const THINK_SECONDS = 20;   // arcade pace: how long the ball, asteroid or rivals take to close in (never a penalty to the record)
const FAST_MS = 5000;
const SKIP_AFTER_MS = 450;  // a correct answer's celebration can be cut short by typing the next answer, after this long
const IDLE_MS = 60000;      // practice minutes stop counting after this long with no key press, click or tap (the tests
                            // cap a question at the same 60 s: CONFIG.responseCapMs); the next key or tap counts again
const MAX_GAP_MS = 1000;    // one gap between two frames longer than this is a sleeping device, not practice
const TOAST_MS = 2600;      // how long one toast stays (its CSS animation); the next one waits for it
const MAX_CATCH_UP = 0.25;  // seconds of animation one slow frame may catch up, in steps of at most 0.05 s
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
  // The learning book of the operation being practiced (multiplication or division); stars and settings are shared.
  const db = store.book(), profile = db.profile, settings = db.settings;
  const reduced = reducedMotion(settings);
  const scene = SCENES[game]({ profile, art, reduced });
  const S = { phase: 'loading', q: null, fact: null, input: '', askedT: 0, clock: 0, clockAt: 0, running: false, tasks: [], taskTimer: 0, lastT: 0, lastActive: 0, pendingNext: false, padPointer: false, focusBack: null, helped: false, first: true, misses: 0, streak: 0, strategy: 0, count: 0, paused: false, closed: false, lastTick: 0, sinceSave: 0, sessionCorrect: 0, sessionAsked: 0, keyMs: NaN, nextTimer: 0, judgedAt: 0, canSkip: false, solo: 0, best: 0, saves: 0, answered: 0, toastFree: 0, startedAt: performance.now() };
  // A small goal for this round, met only by answering facts (never by speed): see rewards.js.
  const mission = pickMission(mode, source.missionSeed ? source.missionSeed() : Math.floor(Math.random() * 1000));
  let missionDone = !!(source.missionDone && source.missionDone());
  // The round's counts live with the round (saved by the source), so a refresh does not lose progress toward the goal.
  const R = (source.round && source.round()) || { solo: 0, best: 0, saves: 0, answered: 0 };
  // So does the streak, and a scene's own standing (the Racers race): a resumed round carries on, it does not start over.
  if (Number.isInteger(R.streak) && R.streak > 0) S.streak = R.streak;
  if (scene.load && source.scene) scene.load(source.scene());
  if (scene.resume) scene.resume(R);   // Basketball Shootout rebuilds its scoreboard from the round's own counts

  // ---- page ----
  const canvas = h('canvas', { class: 'stage-canvas', 'aria-hidden': 'true' });
  // Stars and streak show a picture (with the word for screen readers); game scores keep their short word.
  const chip = (key, label, value, icon) => h('span', { class: 'chip', dataset: { chip: key } }, icon ? h('span', { class: 'chip-icon', 'aria-hidden': 'true' }, icon) : null, h('small', { class: icon ? 'sr-only' : '' }, label), h('b', {}, value));
  const chips = h('div', { class: 'chips' });
  const progress = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', {}));
  const partLabel = h('span', { class: 'part-label' });
  const banner = h('div', { class: 'banner', role: 'status', 'aria-live': 'polite' });
  const toast = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const soundBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sound on or off', 'aria-pressed': String(!settings.muted), onclick: () => { settings.muted = !settings.muted; audio.configure(settings); audio.unlock(); store.save(); paintSound(); } });
  const pauseBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Pause', onclick: () => pause() }, '⏸');
  const qFact = h('span', { class: 'q-fact' });
  const qAns = h('output', { class: 'q-ans', 'aria-live': 'off' });
  const qLine = h('div', { class: 'q-line', role: 'group', 'aria-label': 'Question' }, qFact, h('span', { class: 'q-eq', 'aria-hidden': 'true' }, '='), qAns);
  const hearBtn = h('button', { class: 'hear', type: 'button', 'aria-label': 'Hear the question', onclick: () => { if (S.fact) hear(E.factWords(S.fact)); } }, '🔈');
  const live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Number pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']) {
    pad.append(h('button', { type: 'button', class: `key key-${k}`, dataset: { k }, 'aria-label': k === 'del' ? 'Erase' : k === 'go' ? 'Enter answer' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k === 'go' ? 'GO' : k));
  }
  const coach = h('div', { class: 'coach', hidden: true, role: 'region', 'aria-label': 'Coach' });
  const overlay = h('div', { class: 'overlay', hidden: true });
  const stage = h('div', { class: 'stage' }, canvas, h('div', { class: 'hud-progress' }, partLabel, progress), banner, toast, coach);
  const homeBtn = h('button', { class: 'btn btn-small hud-home', type: 'button', 'aria-label': 'Arcade home (save progress)', dataset: { act: 'arcade-home' }, onclick: () => { close(); onExit(); } }, '⌂ Home');
  const hud = h('div', { class: 'hud' }, pauseBtn, homeBtn, chips, soundBtn);
  const dock = h('div', { class: 'dock' }, h('div', { class: 'q-wrap' }, qLine, hearBtn), pad);
  const view = h('section', { class: `play play-${game}`, dataset: { game, phase: 'loading', pace: settings.pace, reduced: String(reduced) } }, h('h1', { class: 'sr-only' }, GAME_NAMES[game]), hud, stage, dock, overlay, live);
  clear(root).append(view);
  const g = canvas.getContext('2d');

  let pendingShot = null;
  const arrows = { ArrowLeft: [-38, 0], ArrowRight: [38, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
  const movable = () => game === 'hoops' && S.view && S.phase === 'asking' && !S.paused && !S.closed;
  if (game === 'hoops') {
    const tip = h('span', { class: 'court-tip' }, 'Drag or use arrow keys to move. Type to shoot!');
    hud.insertBefore(tip, chips);
    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      if (!movable() || !e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    });
    canvas.addEventListener('lostpointercapture', () => { drag = null; });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.pointerId || !movable()) return;
      const scale = (S.view.x1 - S.view.x0 - 4) / canvas.getBoundingClientRect().width;
      scene.move((e.clientX - drag.clientX) * scale, (e.clientY - drag.clientY) * scale, S.view.x0 + 2);
      drag = e;
      tip.hidden = true;
      S.lastActive = T();
    });
  }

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

  // ---- the game clock and its timers ----
  // The game clock T() counts only time the game is on a visible page and not paused. Answer time, recall time,
  // practice time and every delayed step (the next question, the coach, a toast) are measured on it, so nothing that
  // was scheduled can happen behind the pause card or in a hidden tab, and time away is never counted in or out.
  const T = () => S.clock + (S.running ? performance.now() - S.clockAt : 0);
  function arm() {
    clearTimeout(S.taskTimer); S.taskTimer = 0;
    if (!S.running || !S.tasks.length) return;
    S.taskTimer = setTimeout(runTasks, Math.max(0, Math.min(...S.tasks.map((x) => x.at)) - T()));
  }
  function runTasks() {
    S.taskTimer = 0;
    if (S.closed || !S.running) return;
    const t = T() + 1;
    const due = S.tasks.filter((x) => x.at <= t).sort((a, b) => a.at - b.at);
    S.tasks = S.tasks.filter((x) => x.at > t);
    for (const x of due) { if (S.closed) return; if (S.running) x.fn(); else S.tasks.push(x); }   // a step that pauses holds the rest
    arm();
  }
  /** Start or stop the game clock to match what the learner can see. Stopping holds every delayed step where it is. */
  function syncClock() {
    const run = !S.paused && !S.closed && !document.hidden;
    if (run === S.running) return;
    if (run) { S.clockAt = performance.now(); S.running = true; arm(); }
    else { S.clock = T(); S.running = false; clearTimeout(S.taskTimer); S.taskTimer = 0; }
  }
  const later = (ms, fn) => { const task = { at: T() + ms, fn }; S.tasks.push(task); arm(); return task; };
  const cancel = (task) => { S.tasks = S.tasks.filter((x) => x !== task); arm(); };
  /** While a card (part intro, pause) is open, the game behind it cannot be reached by Tab, click or a screen reader. */
  const modal = (on) => { for (const el of [hud, stage, dock]) el.toggleAttribute('inert', on); };
  /** Keyboard focus is never left on the page body: it goes back where it was, or to the arcade's main region. */
  function focusGame(back) {
    if (back && back.isConnected && view.contains(back) && !back.disabled && back.offsetParent !== null) { back.focus({ preventScroll: true }); return; }
    if (!view.contains(document.activeElement) || document.activeElement.offsetParent === null) root.focus({ preventScroll: true });
  }
  function showBanner(text, sub) {
    clear(banner);
    if (!text) return;
    banner.append(h('strong', {}, text), sub ? h('span', {}, sub) : null);
    banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
  }
  /** A "Hear" button: the child asked for this line, so it is spoken even with sound or narration off (that press only). */
  function hear(text) {
    audio.unlock();
    if (!audio.say(text, { force: true })) showToast('This device has no voice. The words are on the screen.');
  }
  // Toasts take turns: each one stays for its whole time (TOAST_MS, the length of its animation) before the next is
  // shown, so "mastered!" is not wiped out by a trophy earned on the same answer, and a screen reader hears each one.
  // The toast has its own status region. Keep the question and hints in their own region.
  function showToast(text, onShow) {
    const wait = Math.max(0, S.toastFree - T());
    S.toastFree = T() + wait + TOAST_MS;
    const show = () => { owed.delete(text); clear(toast).append(h('span', {}, text)); toast.classList.remove('pop'); void toast.offsetWidth; toast.classList.add('pop'); if (onShow) onShow(); };
    if (wait > 0) later(wait, show); else show();
  }
  // Toasts take turns, so one earned on a round's last question can still be waiting when the round ends (W1-05).
  // Every earned toast is noted here when it is earned and taken off when it shows; what is left goes to the end
  // screen (`onFinish({ toasts })`), so nothing a child earned goes unsaid.
  const owed = new Set();
  const earnToast = (ms, text, onShow, before) => { owed.add(text); later(ms, () => { if (before) before(); showToast(text, onShow); }); };

  // ---- asking ----
  function next() {
    if (S.closed) return;
    if (S.paused) { S.pendingNext = true; return; }   // never behind the pause card: resume() asks
    S.pendingNext = false;
    const q = source.peek();
    if (!q) { finish(); return; }
    if (q.intro) { intro(q); return; }
    S.q = q; S.fact = E.getFact(q.id);
    S.count++;
    if (game === 'hoops' && S.count > 1) hud.querySelector('.court-tip').hidden = true;
    S.input = ''; S.misses = 0; S.strategy = 0; S.keyMs = NaN; S.canSkip = false;
    // Coaching that was interrupted (a refresh, a closed tab, another game) resumes as a helped question, in every mode,
    // so restarting the question can never turn it into an independent answer. The engine enforces the same rule.
    const open = !!q.helped || E.helpOpen(db, q.id, now());
    S.helped = open; S.first = !open;
    coach.hidden = true; clear(coach); showBanner('');
    paintQuestion(qLine, S.fact, qAns);   // 7 × 8 = on one line, or long division with the answer above the bracket
    // Free play tells the scene how many questions follow this one, so Racers can end its race with the round.
    scene.ask(S.fact, { left: mode === 'free' && q.total ? Math.max(0, q.total - q.n) : null });
    S.askedT = T();   // the question is on the screen from here; only visible, unpaused time counts after this
    paintChips(); paintProgress();
    setPhase('asking');
    live.textContent = E.factWords(S.fact);
    audio.sfx(game === 'derby' ? 'pitch' : game === 'galaxy' ? 'whoosh' : game === 'hoops' ? 'tap' : 'engine');
    audio.say(E.factWords(S.fact));
    if (S.helped) teach(false);
    focusGame();
  }

  function intro(q) {
    setPhase('intro');
    clear(overlay).append(h('div', { class: 'card intro-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': q.intro.title },
      h('p', { class: 'eyebrow' }, q.intro.eyebrow), h('h2', {}, q.intro.title), h('p', {}, q.intro.text),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-go', type: 'button', onclick: () => { audio.unlock(); overlay.hidden = true; modal(false); source.introShown(); next(); } }, q.intro.first ? GAME_WORDS[game].start : 'Keep going'),
        q.intro.first ? null : h('button', { class: 'btn', type: 'button', onclick: () => { overlay.hidden = true; source.introShown(); pause(true); } }, 'Take a break'))));
    overlay.hidden = false; modal(true);
    overlay.querySelector('.btn-go').focus();
  }

  function press(k) {
    audio.unlock();
    // Typing during a correct answer's celebration moves straight on to the next question (the key is kept).
    if (!S.paused && S.phase === 'judging' && S.canSkip && /^[0-9]$/.test(k) && T() - S.judgedAt >= SKIP_AFTER_MS) {
      cancel(S.nextTimer); S.canSkip = false;
      next();
      if (S.phase !== 'asking') return;
    }
    if (S.paused || !(S.phase === 'asking' || S.phase === 'retry')) return;
    if (k === 'go') { submit(); return; }
    if (k === 'del') {
      S.input = S.input.slice(0, -1);
      if (!S.input) S.keyMs = NaN;   // erased: the answer that is sent starts with the next digit typed
    } else if (S.input.length < 3) {
      // Recall time (for fluency only): when the first digit of the answer that is sent was typed.
      if (S.phase === 'asking' && !S.input && Number.isNaN(S.keyMs)) S.keyMs = Math.max(1, T() - S.askedT);
      S.input = S.input === '0' ? k : S.input + k;
    }
    audio.sfx('tap');
    paintInput();
    if (game === 'hoops') {
      // Wait for the whole answer. Erasing cancels the shot, and GO still submits immediately.
      if (pendingShot) cancel(pendingShot);
      pendingShot = null;
      if (k !== 'del' && S.input.length >= String(S.fact.answer).length) {
        const typedAt = T();
        pendingShot = later(650, () => submit(typedAt));
      }
    }
  }

  function submit(typedAt = T()) {
    if (pendingShot) cancel(pendingShot);
    pendingShot = null;
    // Only one answer per question state: the phase changes before anything else, so a double tap or a held Enter key
    // cannot score twice.
    if (S.paused || !(S.phase === 'asking' || S.phase === 'retry')) return;
    const answer = E.parseAnswer(S.input);
    if (answer === null) return;
    const wasRetry = S.phase === 'retry';
    setPhase('judging');
    const ms = Math.max(1, typedAt - S.askedT);
    const res = E.submit(db, S.fact.id, { answer, first: S.first, helped: S.helped, mixed: !!S.q.mixed, ms, keyMs: wasRetry ? NaN : S.keyMs, coached: true, game, now: now(), named: mode === 'free' && S.q.named === true });
    S.judgedAt = T();
    S.first = false;
    if (res.ok) correct(res, ms); else wrong(wasRetry);
    store.save();
  }

  function correct(res, ms) {
    const independent = res.kind === 'independent';
    // A fact already answered alone earlier in this free-play round is a repeat (rewards.js, "Repeats"): it is still
    // recorded for learning, but it earns the small star reward and does not add to streaks, goals or trophies.
    const repeat = independent && !!S.q.repeat;
    // The same fact again in a round whose facts were named in the address (?facts=7x8,7x8,...): a drill. It moves the
    // game like a helped answer and counts toward no game score or trophy (so one answer typed ten times wins no race).
    const drill = repeat && S.q.named === true;
    // A named fact that already earned its first-answer stars today as a named fact (the same address opened again):
    // the small star reward and no answer trophy count, but it is not a drill: streak, game and race go on as usual.
    const paid = independent && !repeat && !!S.q.paid;
    S.streak = !independent ? 0 : repeat ? S.streak : S.streak + 1;
    const t = independent ? tier(S.streak) : 0;
    const stars = starsFor({ kind: res.kind, streak: S.streak, repeat: repeat || paid });
    profile.stars += stars; profile.starsEarned += stars;
    const c = profile.counters;
    if (independent && !repeat && !paid) c.correct++;   // trophies count answers given alone (rewards.js); a copied answer earns stars only
    c.bestStreak = Math.max(c.bestStreak, S.streak);
    const out = scene.resolve({ type: independent && !drill ? 'hit' : 'assist', drill, tier: t, fast: independent && ms < FAST_MS, ms, pace: settings.pace });
    if (drill && !out.raceOver) out.banner = 'CORRECT!';   // answered alone, so not "you worked it out"
    if (game === 'derby' && out.homer) c.homeRuns++;
    if (game === 'galaxy' && !drill) { c.asteroids++; c.sectors = Math.max(c.sectors, out.sector || 0); }
    if (game === 'racers' && out.raceOver) { c.races++; if (out.won) c.wins++; }
    // Basketball Shootout records: baskets made on your own (not a recovery shot or a drill), the longest run of them,
    // and the most baskets in one round. They are counters like the others (saved with the profile, shown as BEST).
    if (game === 'hoops' && !drill) { if (out.swish && !repeat && !paid) c.baskets = (c.baskets || 0) + 1; c.hoopsStreak = Math.max(c.hoopsStreak || 0, S.streak); c.hoopsRound = Math.max(c.hoopsRound || 0, scene.records().made); }
    R.streak = S.streak;
    if (scene.save && source.scene) source.scene(scene.save());   // saved with the round (store.save below)
    for (const s of out.sound || []) audio.sfx(s);
    coach.hidden = true;
    showBanner(out.banner, [out.sub, `+${stars} ⭐`].filter(Boolean).join('  ·  '));
    live.textContent = `Correct. ${E.factWords(S.fact)} is ${S.fact.answer}.`;
    if (independent && !repeat && S.streak > 0 && S.streak % 3 === 0) audio.say(`${pick(PRAISE)} ${S.streak} in a row!`);
    const done = S.fact;   // the fact just answered: by the time the toast shows, S.fact can be the next question
    if (res.newlyMastered) earnToast(500, `⭐ ${E.factText(done)} mastered!`, () => audio.sfx('star'));
    // The mastery trophies (Dozen Master ... Multiplication Master) count multiplication facts only, whichever operation is open.
    const trophies = checkTrophies(profile, E.masteredCount(store.book('mul')), now());
    for (const tr of trophies) earnToast(900, `🏆 Trophy: ${tr.name}`, () => audio.sfx('unlock'));
    S.sessionCorrect++; S.answered++; R.answered++;
    if (independent) { if (!repeat) R.solo++; R.best = Math.max(R.best, S.streak); } else R.saves++;
    if (!missionDone && mission.count(R) >= mission.goal) {
      missionDone = true; source.missionMet && source.missionMet();
      profile.stars += MISSION_STARS; profile.starsEarned += MISSION_STARS; c.missions = (c.missions || 0) + 1;
      earnToast(1300, `🎯 Round goal met: ${mission.text}. +${MISSION_STARS} ⭐`, () => audio.sfx('unlock'), paintChips);
    }
    source.done(S.fact.id, res.kind);
    paintChips();
    S.canSkip = true;
    S.nextTimer = later(Math.max(500, out.ms), next);
  }

  function wrong(wasRetry) {
    S.streak = 0; R.streak = 0; S.misses++; S.helped = true;
    source.miss(S.fact.id);
    paintChips();
    if (!wasRetry) {
      const out = scene.resolve({ type: 'miss', pace: settings.pace });
      for (const s of out.sound || []) audio.sfx(s);
      later(out.ms, () => teach(true));
    } else { audio.sfx('oops'); teach(true); }
  }

  // Basketball keeps the keypad available while the learner walks through one hint at a time.
  function hoopsCoach(strategy, reveal) {
    const f = S.fact;
    const steps = f.op === 'div'
      ? [strategy.steps[0].text, `Count by ${f.b} until you reach ${f.a}. How many jumps?`]
      : strategy.steps.map(step => step.text);
    if (reveal) {
      const worked = f.op === 'div' ? `${f.b} × ${f.answer} = ${f.a}` : strategy.solved;
      steps.splice(0, steps.length, worked, E.factFull(f));
    }
    let index = S.misses >= 3 ? steps.length - 1 : 0;
    const line = h('p', { class: 'court-line' });
    const heading = h('h2');
    const back = h('button', { type: 'button', class: 'btn btn-small', onclick: () => show(index - 1) }, 'Back');
    const nextHint = h('button', { type: 'button', class: 'btn btn-small btn-go', onclick: () => show(index + 1) }, 'Next →');
    const listen = h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Hear this hint', onclick: () => hear(words()) }, '🔈');
    const words = () => steps[index].replaceAll('×', ' times ').replaceAll('÷', ' divided by ').replace(/\?(?= *[×=])/g, ' what ').replace(/= *\?/g, ' equals what ').replaceAll('=', ' equals ');
    const card = h('div', { class: 'coach-card court-help', role: 'group', 'aria-label': 'Coach steps' },
      heading, line, h('div', { class: 'row' }, back, listen, nextHint));
    function show(i) {
      index = Math.max(0, Math.min(steps.length - 1, i));
      const last = index === steps.length - 1;
      heading.textContent = last ? (reveal ? 'Now type the answer' : 'Your turn!')
        : reveal ? 'See how it works' : index === 0 ? strategy.title : 'Step ' + (index + 1);
      line.textContent = steps[index];
      coach.dataset.reveal = String(last && reveal);
      const focused = document.activeElement;
      back.hidden = index === 0;
      nextHint.hidden = last;
      if ((last && focused === nextHint) || (!index && focused === back)) listen.focus();
      card.scrollTop = 0;
      live.textContent = heading.textContent + '. ' + line.textContent;
      audio.say(words());
    }
    coach.replaceChildren(card);
    coach.hidden = false;
    coach.dataset.strategy = strategy.type;
    S.input = '';
    setPhase('retry');
    audio.sfx('oops');
    show(index);
  }

  /** The coach: a kind word, one strategy with a picture, then another try. A second miss shows the whole solution. */
  function teach(afterMiss) {
    const list = coachStrategies(S.fact);
    const reveal = S.misses >= 2;
    if (game === 'hoops') return hoopsCoach(list[0], reveal);
    const s = list[Math.min(S.misses > 0 ? S.misses - 1 : 0, list.length - 1) % list.length];
    const f = S.fact;
    clear(coach).append(
      h('div', { class: 'coach-card', tabindex: '0', role: 'group', 'aria-label': 'Coach steps' },
        h('div', { class: 'coach-head' }, coachFace(), h('div', {}, h('p', { class: 'coach-kind' }, afterMiss ? (S.misses >= 3 ? 'You can do this. Type the answer you see.' : ENCOURAGE[(f.a + f.b + S.misses) % ENCOURAGE.length].replace('Nice swing at it.', GAME_WORDS[game].miss)) : 'Welcome back. Let\'s finish this one together.'), h('h2', {}, s.title))),
        h('div', { class: 'coach-body' },
          h('div', { class: 'coach-viz', html: visualSvg(s.visual, reveal) }),
          h('ol', { class: 'coach-steps' }, s.steps.map((st, i) => h('li', { class: !reveal && i === s.steps.length - 1 ? 'ask' : '' }, reveal && i === s.steps.length - 1 ? s.solved : st.text)), reveal ? h('li', { class: 'final' }, s.final) : null)),
        h('div', { class: 'coach-foot' },
          h('button', { class: 'btn btn-small', type: 'button', onclick: () => hear(reveal ? revealWords(s, f) : s.say) }, '🔈 Hear it'),
          h('p', { class: 'coach-try' }, reveal ? `Now type it: ${E.factFull(f)}` : `Your turn: ${E.factText(f)} = ?`))));
    coach.hidden = false;
    coach.dataset.reveal = String(reveal);
    coach.dataset.strategy = s.type;
    S.input = '';
    setPhase('retry');
    coach.firstChild.addEventListener('scroll', moreCue, { passive: true });
    fitCoach();
    // What a screen reader hears is what the card shows: with the answer once it is revealed, never before.
    live.textContent = reveal
      ? `${s.title}. ${[...s.steps.slice(0, -1).map((x) => x.text), s.solved, s.final].filter(Boolean).join(' ')} ${E.factWords(f)} equals ${f.answer}. Now type ${f.answer}.`
      : `${s.title}. ${s.steps.map((x) => x.text).join(' ')}`;
    audio.sfx('oops');
    audio.say(reveal ? revealWords(s, f) : s.say);
  }
  /**
   * The whole picture is on screen when the coach opens (W2-02). When the card is taller than its room, the picture
   * gives up height until it ends above the pinned foot (and the "More below" strip): a child must never count a
   * partly hidden array. The steps are what scrolls. Runs again when the room changes (a phone is turned).
   */
  function fitCoach() {
    const card = coach.firstChild, pic = card && card.querySelector('.viz'), foot = card && card.querySelector('.coach-foot');
    if (coach.hidden || !pic || !foot) return;
    pic.style.maxHeight = ''; card.classList.remove('is-tall');
    if (card.scrollHeight > card.clientHeight + 1) {
      card.classList.add('is-tall');   // the picture starts at the top of its column, not half-way down the steps
      const pinned = getComputedStyle(foot).position === 'sticky', cue = getComputedStyle(foot, '::before');
      // the strip sits on top of the pinned foot; where it is part of the foot's own line it takes no room
      const strip = cue.display !== 'none' && cue.position === 'absolute' ? (parseFloat(cue.height) || 22) + 2 : 0;
      card.scrollTop = 0;   // (the card is at its top here: it was just made, or its room changed)
      const top = pic.getBoundingClientRect().top;
      const room = (cut) => Math.max(48, Math.floor((pinned ? foot.getBoundingClientRect().top - cut : card.getBoundingClientRect().bottom - 26) - 2 - top));
      // first without the strip: if the card then fits, nothing is below and no strip is shown
      if (pic.getBoundingClientRect().height > room(0)) pic.style.maxHeight = `${room(0)}px`;
      if (strip && card.scrollHeight > card.clientHeight + 1 && pic.getBoundingClientRect().height > room(strip)) pic.style.maxHeight = `${room(strip)}px`;
    }
    moreCue();
  }
  /** "More below" shows while part of the card is still under the fold. A class, so it works in every browser (W2-03). */
  function moreCue() {
    const card = coach.firstChild;
    if (card) card.classList.toggle('has-more', card.scrollHeight - card.clientHeight - card.scrollTop > 4);
  }
  /** What the voice says once the answer is shown: the solved strategy as the card now shows it, then the fact. */
  function revealWords(s, f) { return `${s.saySolved || s.say} ${E.factWords(f)} equals ${f.answer}.`; }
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
    S.focusBack = view.contains(document.activeElement) && !overlay.contains(document.activeElement) ? document.activeElement : null;
    S.paused = true; syncClock(); audio.hush();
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
        h('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { close(); onExit(); } }, 'Save and go Home'))));
    overlay.hidden = false; modal(true);
    overlay.querySelector('.btn-go').focus();
  }
  function resume() {
    if (!S.paused || S.closed) return;
    S.paused = false; delete view.dataset.paused;
    overlay.hidden = true; modal(false);
    S.lastActive = T();
    syncClock();   // delayed steps carry on from where they were held
    if (S.phase === 'intro' || S.pendingNext) next();
    if (overlay.hidden) focusGame(S.focusBack);
    S.focusBack = null;
  }
  function finish() {
    setPhase('done');
    store.save();
    close();
    onFinish({ correct: S.sessionCorrect, stats: scene.stats(), toasts: [...owed] });
  }
  function close() {
    if (S.closed) return;
    S.closed = true;
    S.tasks = []; syncClock();
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('pointerdown', onPointer, true);
    document.removeEventListener('visibilitychange', onVisible);
    ro.disconnect();
    audio.hush();
    store.save();
    delete window.__arcadePlay;
  }

  // ---- keyboard ----
  /** Keep Tab inside the open card (part intro or pause). */
  function trapTab(e) {
    const els = [...overlay.querySelectorAll('button, input, select, a[href]')].filter((el) => !el.disabled && el.offsetParent !== null);
    if (!els.length) { e.preventDefault(); return; }
    const first = els[0], last = els[els.length - 1], cur = document.activeElement;
    if (!overlay.contains(cur)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
  }
  // Keys. Digits, Backspace and Enter work wherever focus is. Enter with an answer typed ALWAYS sends that answer, even
  // when a helper button (Hear it, sound, pause) was clicked last and still has focus. A number-pad key reached with Tab
  // works like any button: Space or Enter presses that key. A pad key that only has focus because it was clicked or
  // tapped does not capture Enter (a child who clicks 5, 6 and then presses Enter means "send 56", not "56 and 6").
  function onKey(e) {
    S.lastActive = T();
    if (e.key === 'Tab') S.padPointer = false;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); S.paused ? resume() : pause(); return; }
    if (!overlay.hidden) { if (e.key === 'Tab') trapTab(e); return; }   // dialogs use their own buttons
    if (movable() && Object.hasOwn(arrows, e.key)) {
      e.preventDefault();
      scene.move(...arrows[e.key], S.view.x0 + 2);
      hud.querySelector('.court-tip').hidden = true;
      return;
    }
    const t = e.target, button = t instanceof HTMLButtonElement, padKey = button && t.dataset.k;
    if (t === homeBtn && (e.key === 'Enter' || e.key === ' ')) return;
    if (padKey && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();   // handled here, once (the browser's own click for the key is cancelled)
      if (!e.repeat) press(e.key === 'Enter' && S.padPointer ? 'go' : padKey);
      return;
    }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter') {
      const open = !S.paused && (S.phase === 'asking' || S.phase === 'retry');
      if (button && !(open && S.input)) return;   // nothing typed: Enter presses the focused button as usual
      e.preventDefault(); if (!e.repeat) press('go');
    }
  }
  // Some browsers click a focused button when Space is let go: for a pad key that press was already handled on key down.
  function onKeyUp(e) { if (e.key === ' ' && overlay.hidden && e.target instanceof HTMLButtonElement && e.target.dataset.k) e.preventDefault(); }
  function onPointer(e) { S.lastActive = T(); S.padPointer = !!(e.target instanceof Element && e.target.closest('.pad')); }
  function onVisible() { if (document.hidden && !S.paused && S.phase !== 'intro') pause(); syncClock(); }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointer, true);
  document.addEventListener('visibilitychange', onVisible);

  // ---- drawing loop ----
  let raf = 0, last = performance.now(), cw = 0, ch = 0;
  const t0 = last;
  function size() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = Math.max(1, Math.round(r.width * dpr)); ch = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  }
  let needsSize = true;
  // Resize only immediately before drawing: changing a canvas backing store clears it.
  const ro = new ResizeObserver(() => { needsSize = true; fitCoach(); }); ro.observe(canvas);
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (needsSize) { size(); needsSize = false; }
    last = t;
    // Real time since the last frame, on the game clock (so paused and hidden time is already left out).
    const tt = T(), gap = Math.max(0, tt - S.lastT); S.lastT = tt;
    if (!S.paused) {
      const think = settings.pace === 'arcade' && S.phase === 'asking' ? Math.min(1, (tt - S.askedT) / (THINK_SECONDS * 1000)) : null;
      // Animation moves in steps of at most 0.05 s. A slow frame takes several steps, so the scene keeps real-time pace
      // and a celebration is finished when its (real-time) timer brings the next question.
      let rem = Math.min(MAX_CATCH_UP, gap / 1000);
      do { const dt = Math.min(0.05, rem); scene.update(dt, think); rem -= dt; } while (rem > 0.0005);
      // Practice time: real time while a question or the coach is on a visible, unpaused screen, whatever the frame
      // rate; it stops IDLE_MS after the last key press, click or tap.
      if (S.phase !== 'intro' && S.phase !== 'loading' && S.phase !== 'done') {
        const add = Math.max(0, Math.min(gap, MAX_GAP_MS, S.lastActive + IDLE_MS - (tt - gap)));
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
  window.__arcadePlay = { state: () => ({ mission: { id: mission.id, goal: mission.goal, count: mission.count(R), done: missionDone }, keyMs: S.keyMs, clock: T(), shownMs: T() - S.askedT, held: S.tasks.length, answered: S.answered, playMs: performance.now() - S.startedAt, view: S.view, phase: S.phase, fact: S.fact && S.fact.id, input: S.input, streak: S.streak, helped: S.helped, paused: S.paused, count: S.count, misses: S.misses, n: S.q && S.q.n, total: S.q && S.q.total, part: S.q && S.q.part, scene: scene.state(), reduced, pace: settings.pace, canvas: [cw, ch] }),
    // For the picture tests: hold the scene in one pose (for example a swing frame) so it can be photographed.
    pose: (p) => { S.paused = p != null; syncClock(); if (scene.pose) scene.pose(p); } };
  syncClock();
  raf = requestAnimationFrame(frame);
  next();
  return { close, pause };
}
