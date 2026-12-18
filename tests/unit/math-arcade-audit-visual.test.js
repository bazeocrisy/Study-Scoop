// Audit corrections (visual engineer): the scene rules that can be checked without a browser.
// R-28 a Racers race ends on the round's last question; R-65 nothing random decides a race; R-50 the gate sign is down
// while the banner shows; R-63 late pictures never move the Derby field in the middle of a pitch; R-66 a helped answer
// gets a new pitch (the old ball does not come back from behind the batter); R-59 portrait framing; R-24 coach pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRacers, RACE } from '../../games/math-arcade/scene-racers.js';
import { createDerby } from '../../games/math-arcade/scene-derby.js';
import { visualSvg } from '../../games/math-arcade/visuals.js';
import { strategiesFor } from '../../games/math-arcade/strategies.js';
import { tier } from '../../games/math-arcade/rewards.js';

const EQUIP = { stadium: 'stadium-sandlot', bat: 'bat-wood', jersey: 'jersey-blue', ship: 'ship-comet', blaster: 'blaster-spark', car: 'car-zip', track: 'track-meadow', paint: 'paint-red' };
/** Stand-in for assets.js: `ready` says which pictures have arrived. */
const artStub = (ready = () => false) => ({ has: (id) => !!ready(id), draw: () => false, drawWide: () => false, drawTrim: () => false, drawStrip: () => false, drawCover: () => false, url: () => '', want() {}, loading: () => false });
const fact = { a: 7, b: 8, id: '7x8', answer: 56 };

/** Play one Racers round the way play.js does. `misses[i]` true = question i is missed once, then answered with help. */
function race({ misses = [], questions = 10, free = true, pace = 'relaxed', ms = 1500, startAt = 1 } = {}) {
  const scene = createRacers({ profile: { equipped: EQUIP }, art: artStub(), reduced: false });
  let streak = 0; const outs = [];
  for (let n = startAt; n <= questions; n++) {
    scene.ask(fact, { left: free ? questions - n : null });
    let out;
    if (misses[n - 1]) { streak = 0; scene.resolve({ type: 'miss', pace }); out = scene.resolve({ type: 'assist', tier: 0, ms, pace }); }
    else { streak++; out = scene.resolve({ type: 'hit', tier: tier(streak), ms, pace }); }
    outs.push({ n, over: !!out.raceOver, won: !!out.won, banner: out.banner, state: scene.state(), stats: scene.stats() });
  }
  return { scene, outs, last: outs[outs.length - 1] };
}

test('R-28: a free-play round of 10 ends exactly at the finish of its race, whatever the number of misses', () => {
  for (let k = 0; k <= 10; k++) {
    for (const where of ['first', 'last', 'spread']) {
      const misses = Array.from({ length: 10 }, (_, i) => (where === 'first' ? i < k : where === 'last' ? i >= 10 - k : (i * 7) % 10 < k));
      const { outs, last } = race({ misses });
      assert.deepEqual(outs.filter((o) => o.over).map((o) => o.n), [10], `${k} misses (${where}): the race is over on question 10 and on no other`);
      assert.equal(last.state.race, 1, `${k} misses (${where}): still race 1: no second race is started and abandoned`);
      const place = 1 + last.state.rivals.filter((r) => r > last.state.me).length;
      assert.equal(last.state.place, place, 'the place is the real order of the cars');
      assert.equal(last.won, place === 1, 'a finished race is a win exactly when the learner is first');
      assert.deepEqual(last.stats, [['Place', ['1st', '2nd', '3rd', '4th'][place - 1]], ['Wins', place === 1 ? 1 : 0]], `${k} misses (${where}): the end screen tiles tell the truth`);
      assert.equal(last.banner, place === 1 ? 'YOU WIN THE RACE!' : `${['1ST', '2ND', '3RD', '4TH'][place - 1]} PLACE!`, 'the last banner is the race result');
      assert.equal(last.state.finish, Math.max(last.state.me, ...last.state.rivals), 'the finish line is where the leader is');
    }
  }
});

test('R-28: the old failure, shown directly: 3 helped answers no longer leave "Place 1st, Wins 0" in the middle of a race', () => {
  const { last } = race({ misses: [false, true, false, false, true, false, false, true, false, false] });
  assert.equal(last.over, true);
  assert.deepEqual(last.stats, [['Place', '1st'], ['Wins', 1]]);
  // a learner who misses everything still finishes the race, and is told the place truthfully (not a win)
  const all = race({ misses: Array(10).fill(true) }).last;
  assert.equal(all.over, true); assert.equal(all.won, false); assert.equal(all.stats[1][1], 0); assert.notEqual(all.stats[0][1], '1st');
});

test('R-28 edge cases: a resumed round, the daily challenge and a second race', () => {
  // A refresh in the middle of free play builds a new scene at question 7 of 10: the race still ends with the round.
  const resumed = race({ startAt: 7 });
  assert.deepEqual(resumed.outs.map((o) => o.over), [false, false, false, true], 'resumed at question 7: over on question 10');
  // The daily challenge gives no count (its queue can grow): a race is RACE.questions long, then a new race starts.
  const daily = race({ free: false, questions: 23 });
  assert.equal(RACE.questions, 10);
  assert.deepEqual(daily.outs.filter((o) => o.over).map((o) => o.n), [10, 20], 'daily: races end on questions 10 and 20');
  assert.equal(daily.last.state.race, 3, 'and the third race is under way');
  assert.equal(daily.outs[10].state.me, 100 + 10 * 3, 'a new race starts from zero (first boost of race 2, with the streak bonus)');
  // A miss alone never ends a race: the question is not finished until the helped answer.
  const scene = createRacers({ profile: { equipped: EQUIP }, art: artStub(), reduced: false });
  scene.ask(fact, { left: 0 });
  const miss = scene.resolve({ type: 'miss' });
  assert.equal(!!miss.raceOver, false); assert.equal(scene.state().over, false);
  assert.equal(scene.resolve({ type: 'assist' }).raceOver, true);
});

test('R-65: nothing random decides a race: the same answers always give the same positions and place', () => {
  const real = Math.random;
  const runs = [];
  try {
    for (const r of [0, 0.25, 0.5, 0.999, 0.1234]) {
      Math.random = () => r;
      for (const pace of ['relaxed', 'arcade']) {
        const { last } = race({ misses: [false, true, false, true, false, true, false, true, false, true], pace, ms: 9000 });
        runs.push([pace, last.state.me, last.state.rivals.join(','), last.state.place].join('|'));
      }
    }
  } finally { Math.random = real; }
  assert.equal(new Set(runs.filter((x) => x.startsWith('relaxed'))).size, 1, `relaxed pace: one outcome (${[...new Set(runs)].join(' / ')})`);
  assert.equal(new Set(runs.filter((x) => x.startsWith('arcade'))).size, 1, 'arcade pace: one outcome');
  // rivals move a steady, known amount per question at relaxed pace
  const { last } = race({});
  assert.deepEqual(last.state.rivals, RACE.rivals.map((v) => Math.round(v * RACE.unit * 10)));
});

test('R-50: the Racers gate sign is down while the banner celebrates, and back up for the next question', () => {
  const scene = createRacers({ profile: { equipped: EQUIP }, art: artStub(), reduced: false });
  scene.ask(fact, { left: 9 });
  assert.ok(scene.state().sign, 'the sign shows the fact while it is being asked');
  scene.resolve({ type: 'miss' });
  assert.ok(scene.state().sign, 'and during coaching');
  scene.resolve({ type: 'assist' });
  assert.equal(scene.state().sign, null, 'no sign under the banner');
  scene.ask(fact, { left: 8 });
  assert.ok(scene.state().sign);
});

const step = (scene, seconds, think = null) => { for (let t = 0; t < seconds; t += 1 / 60) scene.update(1 / 60, think); };

test('R-63: pictures that arrive in the middle of a pitch do not move the field or the ball; the next pitch uses them', () => {
  let arrived = false;
  const scene = createDerby({ profile: { equipped: EQUIP }, art: artStub(() => arrived), reduced: false });
  scene.ask(fact);
  step(scene, 3);                                   // well past the first moments
  const before = scene.state();
  assert.equal(before.field.mx, 1075, 'the drawn field while no picture has arrived');
  arrived = true;                                   // every picture arrives now, in the middle of the pitch
  scene.update(1 / 60, null);
  const after = scene.state();
  assert.deepEqual(after.field, before.field, 'mound and plate stay where they are for this pitch');
  assert.deepEqual(after.zone, before.zone, 'so does the hitting zone');
  assert.ok(Math.abs(after.ball[0] - before.ball[0]) < 3 && Math.abs(after.ball[1] - before.ball[1]) < 3, `the ball does not jump (${before.ball} -> ${after.ball})`);
  assert.deepEqual(after.look, { stadium: false, sheet: false, pitcher: false }, 'the scene keeps one look for the pitch');
  scene.resolve({ type: 'hit' }); step(scene, 2);
  scene.ask(fact);
  assert.equal(scene.state().field.mx, 895, 'the next pitch is on the stadium picture');
  assert.deepEqual(scene.state().look, { stadium: true, sheet: true, pitcher: true });
});

test('R-63 edge: pictures that arrive in the first moments (while the scene is still covered) are used at once', () => {
  let arrived = false;
  const scene = createDerby({ profile: { equipped: EQUIP }, art: artStub(() => arrived), reduced: false });
  scene.ask(fact);
  step(scene, 0.4); arrived = true; step(scene, 0.1);
  assert.equal(scene.state().field.mx, 895);
});

test('R-66: after a miss, the helped answer is a new pitch from the pitcher: the ball is never behind the batter', () => {
  for (const withArt of [false, true]) {
    const scene = createDerby({ profile: { equipped: EQUIP }, art: artStub(() => withArt), reduced: false });
    scene.ask(fact); step(scene, 1);
    scene.resolve({ type: 'miss' }); step(scene, 1.2);
    const gone = scene.state();
    assert.equal(gone.ballShown, false, 'the missed ball has gone by');
    assert.ok(gone.ballX < gone.field.px + gone.field.dx, 'it ended behind the batter');
    scene.resolve({ type: 'assist' });
    const batter = gone.field.px + gone.field.dx;
    const xs = [];
    for (let i = 0; i < 90; i++) { const s = scene.state(); if (s.ballShown) xs.push(s.ball[0]); scene.update(1 / 60, null); }
    assert.deepEqual(scene.state().pitchFrom.slice(0, 1), [xs[0]], 'the new ball starts in the pitcher\'s hand');
    assert.ok(Math.min(...xs) > batter + 40, `art ${withArt}: the ball stays in front of the batter (lowest x ${Math.min(...xs)}, batter at ${batter})`);
    assert.equal(scene.state().runs, 1, 'and the helped hit still scores');
  }
  // a first-try hit is unchanged: it starts from where the pitched ball is
  const scene = createDerby({ profile: { equipped: EQUIP }, art: artStub(), reduced: false });
  scene.ask(fact); step(scene, 1);
  const at = scene.state().ball[0];
  scene.resolve({ type: 'hit' });
  assert.equal(scene.state().ball[0], at);
});

test('R-59: on a 360 or 390 px phone the view is centered on the batter and the pitcher, with room on both sides, in every stadium', () => {
  for (const stadium of ['stadium-sandlot', 'stadium-city', 'stadium-night', 'stadium-dome']) {
    for (const withArt of [true, false]) {
      const scene = createDerby({ profile: { equipped: { ...EQUIP, stadium } }, art: artStub(() => withArt), reduced: false });
      scene.ask(fact);
      const s = scene.state(), F = scene.focus;
      // play.js: a narrow stage shows `F.min` scene units, centered on F.x and kept inside the 1600-unit scene
      const left = Math.max(0, Math.min(1600 - F.min, F.x - F.min / 2)), right = left + F.min;
      const [batter, pitcher] = s.players, room = [batter - left, right - pitcher];
      if (withArt) assert.ok(room[0] >= 15 && room[1] >= 15, `${stadium} art ${withArt}: batter side ${room[0]} and pitcher side ${room[1]} units of room`);
      assert.ok(Math.abs(room[0] - room[1]) <= 2, `${stadium} art ${withArt}: the same room on both sides (${room})`);
      assert.ok(s.field.px + 60 <= right && s.field.px - 60 >= left, `${stadium} art ${withArt}: the plate is in view`);
      assert.equal(F.min, 800, 'and the scene still fills the height of the stage (800 units across)');
    }
  }
});

test('R-24: coach pictures stay readable when drawn 290 px wide (a 320 px phone): text and dots keep a useful size', () => {
  let smallestText = Infinity, smallestDot = Infinity, checked = 0;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) for (const s of strategiesFor(a, b)) {
    if (!s.visual) continue;
    const svg = visualSvg(s.visual, true), m = /viewBox="0 0 (\S+) (\S+)"/.exec(svg);
    const w = Number(m[1]), h = Number(m[2]);
    assert.match(svg, new RegExp(`width="${w}" height="${h}"`), 'the picture carries its own size, so it is never blown up');
    const k = Math.min(1, 290 / w, 170 / h);       // the card's width and the picture's height limit on a phone
    for (const f of svg.matchAll(/font-size="(\d+)"/g)) smallestText = Math.min(smallestText, Number(f[1]) * k);
    for (const r of svg.matchAll(/ r="([\d.]+)"/g)) smallestDot = Math.min(smallestDot, Number(r[1]) * 2 * k);
    checked++;
  }
  assert.ok(checked > 400);
  assert.ok(smallestText >= 11, `smallest label ${smallestText.toFixed(1)} px (it was 6 to 7 px before)`);
  assert.ok(smallestDot >= 6.5, `smallest dot ${smallestDot.toFixed(1)} px across`);
  // the usual pictures are comfortably larger
  const usual = visualSvg(strategiesFor(7, 8)[0].visual, false), uw = Number(/viewBox="0 0 (\S+)/.exec(usual)[1]);
  assert.ok(Math.min(...[...usual.matchAll(/font-size="(\d+)"/g)].map((f) => Number(f[1]) * Math.min(1, 290 / uw))) >= 13.5, '7 x 8: labels about 14 px');
});
