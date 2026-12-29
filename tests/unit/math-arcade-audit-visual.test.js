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
  assert.equal(scene.state().field.mx, 802, 'the next pitch is on the stadium picture');
  assert.deepEqual(scene.state().look, { stadium: true, sheet: true, pitcher: true });
});

test('R-63 edge: pictures that arrive in the first moments (while the scene is still covered) are used at once', () => {
  let arrived = false;
  const scene = createDerby({ profile: { equipped: EQUIP }, art: artStub(() => arrived), reduced: false });
  scene.ask(fact);
  step(scene, 0.4); arrived = true; step(scene, 0.1);
  assert.equal(scene.state().field.mx, 802);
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

// ---- round 2 ----------------------------------------------------------------------------------------------------------
const everyPicture = function* () {
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) for (const s of strategiesFor(a, b)) if (s.visual) for (const reveal of [false, true]) yield { a, b, s, reveal, svg: visualSvg(s.visual, reveal) };
};
const sizeOf = (svg) => { const m = /viewBox="0 0 (\S+) (\S+)"/.exec(svg); return [Number(m[1]), Number(m[2])]; };
const labelsOf = (svg) => [...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-size="(\d+)" font-weight="700" text-anchor="(\w+)"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ x: Number(m[1]), size: Number(m[2]), anchor: m[3], text: m[4] }));

test('V1-05: on a phone held sideways (a 330 x 146 px box, or 243 x 190 px beside the steps) labels stay 11.5 px and dots 8 px', () => {
  // The two boxes the coach gives a picture on its side: under the head across the card (568 x 320 to 683 x 384), and
  // the left column at 844 x 390. Measured in the browser test too; here every fact and every strategy is covered.
  const BOXES = [[330, 146], [243, 190]];
  let worstText = Infinity, worstDot = Infinity, n = 0;
  for (const { a, b, s, svg } of everyPicture()) {
    const [w, h] = sizeOf(svg);
    for (const [bw, bh] of BOXES) {
      const k = Math.min(1, bw / w, bh / h);
      const text = Math.min(...[...svg.matchAll(/font-size="(\d+)"/g)].map((f) => Number(f[1]) * k));
      const dot = Math.min(99, ...[...svg.matchAll(/ r="([\d.]+)"/g)].map((r) => Number(r[1]) * 2 * k));
      assert.ok(text >= 11.5, `${a} x ${b} ${s.visual.kind} in ${bw} x ${bh}: labels ${text.toFixed(1)} px`);
      assert.ok(dot >= 8, `${a} x ${b} ${s.visual.kind} in ${bw} x ${bh}: dots ${dot.toFixed(1)} px`);
      worstText = Math.min(worstText, text); worstDot = Math.min(worstDot, dot); n++;
    }
  }
  assert.ok(n > 1500, `pictures measured: ${n}`);
  // Negative: the round-1 picture of 12 x 12 (24-unit labels beside the array, 602 units wide) misses the bar in the same box.
  const old = Math.min(1, 243 / 602, 190 / 328);
  assert.ok(24 * old < 11.5 && 26 * 0.72 * old < 8, 'the round-1 size of the 12 x 12 array fails this measurement');
});

test('V1-05: dots are still counted one by one, and never touch', () => {
  for (const { a, b, s, svg } of everyPicture()) {
    const dots = [...svg.matchAll(/<circle class="dot" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
    if (s.visual.kind === 'array') assert.equal(dots.length, s.visual.rows * s.visual.cols, `${a} x ${b}`);
    if (s.visual.kind === 'turn') assert.equal(dots.length, 2 * a * b, `${a} x ${b}`);
    const [w, h] = sizeOf(svg);
    for (const [x, y, r] of dots) assert.ok(x - r >= 0 && x + r <= w && y - r >= 0 && y + r <= h, `${a} x ${b} ${s.visual.kind}: a dot is outside the picture`);
    // neighbours in a row: centres are further apart than two radii
    for (let i = 1; i < dots.length; i++) if (dots[i][1] === dots[i - 1][1] && dots[i][0] > dots[i - 1][0]) assert.ok(dots[i][0] - dots[i - 1][0] >= dots[i][2] * 2 + 1, `${a} x ${b} ${s.visual.kind}: dots touch`);
  }
});

test('R-08 rule: no picture shows the product before the reveal, in its labels or in its description', () => {
  let n = 0;
  for (const { a, b, s, reveal, svg } of everyPicture()) {
    if (reveal) continue;
    const p = String(a * b), words = [...labelsOf(svg).map((l) => l.text), /aria-label="([^"]*)"/.exec(svg)[1]];
    // a factor may equal the product (1 x 7 shows a 7): what must not appear is the product as a result ("= 7")
    for (const t of words) assert.ok(!new RegExp(`= ${p}(\\D|$)`).test(t), `${a} x ${b} ${s.visual.kind}: "${t}" gives the answer away`);
    if (a > 1 && b > 1 && s.visual.kind !== 'skip') for (const t of words) assert.ok(!new RegExp(`(^|\\D)${p}(\\D|$)`).test(t) || s.visual.fadeAfter, `${a} x ${b} ${s.visual.kind}: "${t}" holds the product`);
    n++;
  }
  assert.ok(n > 400);
  // and the reveal does show it where a "rows of" or turnaround label is drawn
  assert.match(visualSvg({ kind: 'turn', rows: 1, cols: 7 }, true), /7 × 1 = 7</);
  assert.match(visualSvg({ kind: 'array', rows: 12, cols: 12, splitRows: 0 }, true), /12 rows of 12 = 144</);
});

test('V3-04: pictures say "1 group", "1 row", "1 hop": never a plural after 1 (1 x n and n x 1, every strategy)', () => {
  let ones = 0;
  for (const { a, b, s, reveal, svg } of everyPicture()) {
    const words = [...labelsOf(svg).map((l) => l.text), /aria-label="([^"]*)"/.exec(svg)[1]].join(' | ');
    assert.ok(!/(^|[^\d])1 (equal )?(groups|rows|hops)\b/.test(words), `${a} x ${b} ${s.visual.kind}${reveal ? ' revealed' : ''}: ${words}`);
    assert.ok(!/\b([2-9]|1\d) (group|row|hop)\b(?! of \d+ taken)/.test(words.replace(/take away 1 row/g, '')), `${a} x ${b} ${s.visual.kind}: a singular after a larger number: ${words}`);
    if (a === 1 || b === 1) ones++;
  }
  assert.ok(ones > 60);
  assert.match(visualSvg({ kind: 'groups', groups: 1, size: 7 }), /aria-label="1 group of 7"/);
  assert.match(visualSvg({ kind: 'groups', groups: 7, size: 1 }), /aria-label="7 equal groups of 1"/);
  assert.match(visualSvg({ kind: 'turn', rows: 1, cols: 7 }), /aria-label="1 row of 7 is the same amount as 7 rows of 1"/);
  assert.match(visualSvg({ kind: 'turn', rows: 7, cols: 1 }), /aria-label="7 rows of 1 is the same amount as 1 row of 7"/);
  assert.match(visualSvg({ kind: 'array', rows: 1, cols: 7, splitRows: 0 }), /aria-label="An array of 1 row of 7"/);
  assert.match(visualSvg({ kind: 'array', rows: 1, cols: 7, splitRows: 0 }), />1 row of 7</);
  assert.match(visualSvg({ kind: 'array', rows: 3, cols: 7, splitRows: 2 }), /split into 2 rows and 1 row"/);
});

test('V3-06: every label of a turnaround or groups picture lies inside the picture, for the thinnest pictures too (1 x n, n x 1)', () => {
  // Baloo 2 bold is about 0.38 em a letter in these labels (93 px for "12 × 11 = 132" at 19 px, measured in the browser).
  const width = (l) => l.text.length * l.size * 0.4;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) for (const reveal of [false, true]) {
    const svg = visualSvg({ kind: 'turn', rows: a, cols: b }, reveal), [w] = sizeOf(svg);
    for (const l of labelsOf(svg)) {
      const half = l.anchor === 'middle' ? width(l) / 2 : 0, right = l.anchor === 'middle' ? l.x + half : l.x + width(l);
      assert.ok(l.x - half >= 0 && right <= w, `${a} x ${b}${reveal ? ' revealed' : ''}: "${l.text}" runs from ${Math.round(l.x - half)} to ${Math.round(right)} in a picture ${w} wide`);
    }
  }
  // the same for equal groups: "1 group of 7 = 7" under one small box was wider than its picture (found by the browser check)
  let groupPictures = 0;
  for (const { a: x, b: y, s: st, reveal, svg } of everyPicture()) {
    if (st.visual.kind !== 'groups') continue;
    const [w] = sizeOf(svg); groupPictures++;
    for (const l of labelsOf(svg)) assert.ok(l.x - (l.text.length * l.size * 0.46) / 2 >= 0 && l.x + (l.text.length * l.size * 0.46) / 2 <= w, `${x} x ${y} groups${reveal ? ' revealed' : ''}: "${l.text}" does not fit in ${w}`);
    for (const m of svg.matchAll(/<rect class="group" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g)) assert.ok(Number(m[1]) >= 0 && Number(m[1]) + Number(m[2]) <= w, `${x} x ${y}: a group box is outside the picture`);
  }
  assert.ok(groupPictures > 100);
  // Negative: the round-1 layout put the label of a 15-unit-wide array at its centre, 117 units from the left of a
  // 230-unit picture... and the revealed "7 × 1 = 7" at 207.5 of 230, which this measurement rejects.
  const oldRight = 8 + 7 * 15 + 92 + 15 / 2 + ('7 × 1 = 7'.length * 19 * 0.4) / 2;
  assert.ok(oldRight > 7 * 15 + 15 + 110, 'the round-1 place of the revealed label is outside the picture');
});

