// Multiplication Racers: every correct answer is a turbo boost. The race is decided by the math: rivals move a steady
// amount each question, so answering correctly (and keeping a streak) is the only way to pull ahead.
import { W, H, clamp, lerp, rr, label, factTag, Particles, SKIN, HAIR } from './draw.js';
import { item } from './rewards.js';

export const RACE = { questions: 10, unit: 100, rivals: [0.72, 0.8, 0.88], correct: 1, tierBonus: 0.1, assist: 0.5, miss: 0.2 };
const RIVALS = [{ name: 'Dash', color: '#a855f7', shape: 'sport' }, { name: 'Pepper', color: '#14b8a6', shape: 'hatch' }, { name: 'Rex', color: '#f97316', shape: 'truck' }];
const PLACE = ['1st', '2nd', '3rd', '4th'];

// Wheel centers in the car's own drawing space (the picture box is 280 x 140 at -140, -120). `drawn` is the code-drawn car.
const WHEELS = {
  drawn: { x: [-74, 76], y: -10, r: 26 },
  'racers-car-zip': { x: [-70, 72], y: -4, r: 27 },
  'racers-rival-1': { x: [-70, 67], y: -2, r: 27 },
  'racers-rival-2': { x: [-75, 70], y: -4, r: 27 },
  'racers-rival-3': { x: [-76, 76], y: -3, r: 27 },
};

export function createRacers({ profile, art, reduced }) {
  const car = item(profile.equipped.car) || item('car-zip');
  const paint = item(profile.equipped.paint) || item('paint-red');
  const track = item(profile.equipped.track) || item('track-meadow');
  const dark = track.id === 'track-city' || track.id === 'track-rainbow';
  const fx = new Particles(200);
  const speed = reduced ? 3 : 1;
  const finish = RACE.questions * RACE.unit;
  const st = { t: 0, fact: null, scroll: 0, race: 0, wins: 0, over: false, place: 0, turbo: 0, slow: 0, light: 0,
    me: { m: 0, shown: 0 }, rivals: RIVALS.map((r) => ({ ...r, m: 0, shown: 0 })), asked: 0 };

  function newRace() { st.race++; st.over = false; st.me.m = st.me.shown = 0; st.rivals.forEach((r) => { r.m = r.shown = 0; }); st.asked = 0; st.light = 1; }
  newRace();

  function ask(fact) { if (st.over) newRace(); st.fact = fact; st.asked++; }
  const placeNow = () => 1 + st.rivals.filter((r) => r.m > st.me.m).length;

  function resolve({ type, tier = 0, ms = 0, pace = 'relaxed' }) {
    const gain = type === 'hit' ? RACE.correct + RACE.tierBonus * tier : type === 'assist' ? RACE.assist : RACE.miss;
    st.me.m += gain * RACE.unit;
    if (type === 'miss') {
      st.slow = 1;
      // Rivals only move when the question is finished (after coaching), so a miss costs a little, not the race.
      return { ms: 800 / speed, banner: '', sub: '', sound: ['slow'] };
    }
    // Arcade pace: slow answers let the rivals gain a little more. Relaxed pace: thinking time never counts.
    const drag = pace === 'arcade' ? 0.9 + clamp(ms / 20000) * 0.4 : 1;
    st.rivals.forEach((r, i) => { r.m += RACE.rivals[i] * RACE.unit * drag * (0.9 + Math.random() * 0.2); });
    st.turbo = type === 'hit' ? 1 + tier * 0.4 : 0.5;
    if (!reduced && type === 'hit') fx.emit(350, 760, 18 + tier * 10, { colors: ['#fde047', '#fb923c', '#fff'], speed: 520, life: 0.6, gravity: 0, size: 10, angle: Math.PI, spread: 0.7 });
    const names = ['TURBO BOOST!', 'DOUBLE TURBO!', 'MEGA TURBO!', 'HYPER DRIVE!'];
    let banner = type === 'assist' ? 'YOU WORKED IT OUT!' : names[tier], sub = `${PLACE[placeNow() - 1]} place`, sound = type === 'assist' ? ['engine'] : ['turbo'], won = false;
    const leader = Math.max(st.me.m, ...st.rivals.map((r) => r.m));
    if (leader >= finish) {
      st.over = true; st.place = placeNow(); won = st.place === 1;
      if (won) { st.wins++; if (!reduced) fx.emit(800, 300, 90, { colors: ['#f43f5e', '#fde047', '#38bdf8', '#a3e635', '#fff'], speed: 620, life: 1.6, gravity: 300, size: 10, shape: 'star' }); }
      banner = won ? 'YOU WIN THE RACE!' : `${PLACE[st.place - 1].toUpperCase()} PLACE!`; sub = won ? 'Checkered flag!' : 'Great racing. Next race!';
      sound = won ? ['turbo', 'fanfare'] : ['turbo', 'cheer'];
    }
    return { ms: (st.over ? 2600 : 1300) / speed, banner, sub, sound, raceOver: st.over, won, place: placeNow() };
  }

  function update(dt) {
    st.t += dt; fx.update(dt);
    st.turbo = Math.max(0, st.turbo - dt * 0.9 * speed); st.slow = Math.max(0, st.slow - dt * 1.5); st.light = Math.max(0, st.light - dt * 0.5);
    const k = Math.min(1, dt * 2.6 * speed);
    const before = st.me.shown;
    st.me.shown += (st.me.m - st.me.shown) * k; st.rivals.forEach((r) => { r.shown += (r.m - r.shown) * k; });
    st.scroll += (reduced ? 0 : dt * 150 * (1 - st.slow * 0.7)) + (st.me.shown - before) * 6;
  }

  function backdrop(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, track.colors[0]); sky.addColorStop(0.55, track.colors[1]); sky.addColorStop(1, track.colors[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
  }

  function drawCar(g, x, y, color, shape, mine, boost) {
    g.save(); g.translate(x, y); g.scale(0.86, 0.86);
    if (boost > 0 && !reduced) { g.fillStyle = '#fb923c'; g.beginPath(); g.moveTo(-118, -34); g.lineTo(-170 - boost * 130 - Math.random() * 40, -22); g.lineTo(-118, -8); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(-118, -28); g.lineTo(-150 - boost * 60, -22); g.lineTo(-118, -14); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 8, 130, 14, 0, 0, 7); g.fill();
    const id = mine ? car.id.replace('car-', 'racers-car-') : `racers-rival-${RIVALS.findIndex((r) => r.color === color) + 1}`;
    if (!art.draw(g, id, -140, -120, 280, 140, mine ? { tint: color } : {})) {
      g.fillStyle = color;
      if (shape === 'truck') { rr(g, -120, -74, 236, 58, 12); g.fill(); rr(g, 6, -118, 96, 56, 14); g.fill(); }
      else if (shape === 'formula') { rr(g, -128, -46, 256, 30, 14); g.fill(); g.beginPath(); g.moveTo(-40, -46); g.lineTo(-10, -78); g.lineTo(50, -78); g.lineTo(90, -46); g.fill(); g.fillRect(-132, -86, 14, 50); rr(g, -146, -92, 44, 12, 5); g.fill(); }
      else if (shape === 'sport') { rr(g, -124, -56, 248, 40, 18); g.fill(); g.beginPath(); g.moveTo(-70, -56); g.quadraticCurveTo(-30, -104, 30, -100); g.lineTo(84, -56); g.fill(); }
      else { rr(g, -116, -62, 232, 46, 18); g.fill(); rr(g, -76, -106, 150, 58, 26); g.fill(); }
      // window and driver
      const wx = shape === 'truck' ? 54 : shape === 'formula' ? 20 : 6, wy = shape === 'truck' ? -92 : shape === 'formula' ? -64 : -78;
      g.fillStyle = '#e0f2fe'; rr(g, wx - 34, wy - 18, 68, 34, 12); g.fill();
      g.fillStyle = SKIN[mine ? 0 : (color.charCodeAt(2) % SKIN.length)]; g.beginPath(); g.arc(wx, wy + 2, 15, 0, 7); g.fill();
      g.fillStyle = mine ? color : HAIR; g.beginPath(); g.arc(wx, wy - 3, 16, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)'; rr(g, -100, -52, 190, 8, 4); g.fill();
    }
    // wheels (always drawn so they can spin); with artwork they sit in that picture's wheel wells
    const wh = art.has(id) && WHEELS[id] ? WHEELS[id] : WHEELS.drawn;
    for (const wxx of wh.x) {
      g.fillStyle = '#111827'; g.beginPath(); g.arc(wxx, wh.y, wh.r, 0, 7); g.fill();
      g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(wxx, wh.y, 11, 0, 7); g.fill();
      g.strokeStyle = '#475569'; g.lineWidth = 4; const a = reduced ? 0 : st.scroll / 26; g.beginPath(); g.moveTo(wxx - Math.cos(a) * 11, wh.y - Math.sin(a) * 11); g.lineTo(wxx + Math.cos(a) * 11, wh.y + Math.sin(a) * 11); g.stroke();
    }
    g.restore();
  }

  function draw(g, view = { x0: 0, x1: W }) {
    const X0 = view.x0, XW = view.x1 - view.x0;
    const bg = track.id.replace('track-', 'racers-bg-');
    const off = st.scroll * 0.25 % 3200;
    let tiled = art.has(bg);
    // The background repeats across everything visible, including the space beside the scene on wide screens.
    if (tiled) for (let x = -off - Math.ceil((-off - X0) / 3200) * 3200; x < view.x1; x += 3200) art.draw(g, bg, x, 0, 3200, H);
    if (!tiled) {
      const sky = g.createLinearGradient(0, 0, 0, 500); sky.addColorStop(0, track.colors[0]); sky.addColorStop(1, dark ? '#4c1d95' : '#ffffff');
      g.fillStyle = sky; g.fillRect(X0, 0, XW, 520);
      if (dark) { g.fillStyle = '#fff'; for (let i = 0; i < 50; i++) g.fillRect((i * 211) % W, (i * 67) % 260, 3, 3); }
      else { g.fillStyle = '#fde047'; g.beginPath(); g.arc(1380, 120, 70, 0, 7); g.fill(); }
      // far scenery (slow) and near scenery (faster): hills, buildings or dunes
      for (const [par, base, hgt, col] of [[0.12, 520, 200, dark ? '#312e81' : track.id === 'track-desert' ? '#d9a45b' : '#86d27f'], [0.3, 520, 120, dark ? '#1e1b4b' : track.id === 'track-desert' ? '#c98f48' : '#4fae5d']]) {
        g.fillStyle = col; const o = (st.scroll * par) % 400;
        for (let x = Math.floor(X0 / 400) * 400 - 400 - o; x < view.x1 + 400; x += 400) {
          if (track.id === 'track-city' || track.id === 'track-rainbow') { for (let b = 0; b < 4; b++) { const bh = hgt * (0.5 + ((b * 7 + Math.floor((x + o + st.scroll * par - (st.scroll * par) % 400) / 400) * 3) % 5) / 6); g.fillRect(x + b * 100, base - bh, 86, bh); } }
          else { g.beginPath(); g.ellipse(x + 200, base, 260, hgt, 0, Math.PI, 0); g.fill(); }
        }
      }
      if (track.id === 'track-rainbow') { const cols = ['#f43f5e', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#a78bfa']; cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 16; g.beginPath(); g.arc(800, 560, 520 - i * 16, Math.PI, 0); g.stroke(); }); }
      g.fillStyle = track.colors[1]; g.fillRect(X0, 520, XW, 380);
    }
    // road with four lanes
    g.fillStyle = track.colors[2]; g.fillRect(X0, 560, XW, 318);
    g.fillStyle = '#fff'; g.fillRect(X0, 560, XW, 8); g.fillRect(X0, 870, XW, 8);
    const dash = st.scroll % 160;
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (const y of [640, 717, 794]) for (let x = Math.floor(X0 / 160) * 160 - dash; x < view.x1; x += 160) g.fillRect(x, y, 80, 7);
    // curb stripes
    for (let x = Math.floor(X0 / 80) * 80 - (st.scroll % 80); x < view.x1; x += 80) { g.fillStyle = '#ef4444'; g.fillRect(x, 540, 40, 20); g.fillStyle = '#fff'; g.fillRect(x + 40, 540, 40, 20); }

    const ME_X = 440, PX = 3.4;
    // finish line
    const fxLine = ME_X + (finish - st.me.shown) * PX + 110;
    if (fxLine < W + 100) {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#111' : '#fff'; g.fillRect(fxLine + c * 26, 566 + r * 26, 26, 26); }
      g.fillStyle = '#334155'; g.fillRect(fxLine - 6, 300, 12, 260); g.fillRect(fxLine + 50, 300, 12, 260);
      rr(g, fxLine - 60, 270, 180, 70, 12); g.fillStyle = '#0f172a'; g.fill(); label(g, 'FINISH', fxLine + 30, 306, 40, '#fde047');
    }
    // start lights
    if (st.light > 0 && st.me.shown < 60) { rr(g, 700, 250, 200, 80, 20); g.fillStyle = '#0f172a'; g.fill(); ['#ef4444', '#fde047', '#22c55e'].forEach((c, i) => { g.fillStyle = st.light < 0.75 - i * 0.25 ? c : '#334155'; g.beginPath(); g.arc(745 + i * 55, 290, 20, 0, 7); g.fill(); }); }

    // cars, back lane first
    const lanes = [622, 700, 862], grid = [80, -60, 130];
    const rivalX = (i) => clamp(ME_X + grid[i] + (st.rivals[i].shown - st.me.shown) * PX, view.x0 - 200, view.x1 + 200);
    st.rivals.forEach((r, i) => { if (i < 2) drawCar(g, rivalX(i), lanes[i], r.color, r.shape, false, 0); });
    const bob = reduced ? 0 : Math.sin(st.t * 18) * 2;
    drawCar(g, ME_X - st.slow * 30, 782 + bob, paint.colors[0], car.shape, true, st.turbo);
    drawCar(g, rivalX(2), lanes[2], st.rivals[2].color, st.rivals[2].shape, false, 0);
    fx.draw(g);

    // gate sign carrying the fact, and the race map
    if (st.fact && !st.over) { g.fillStyle = '#334155'; g.fillRect(1090, 130, 14, 430); g.fillRect(1436, 130, 14, 430); factTag(g, `${st.fact.a} × ${st.fact.b}`, 1270, 190, 100, '#fde047', '#0f172a', '#0f172a'); }
    rr(g, 40, 30, 620, 96, 22); g.fillStyle = 'rgba(15,23,42,.72)'; g.fill();
    label(g, `Race ${st.race}`, 64, 58, 30, '#e2e8f0', '', 'left');
    g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, 64, 86, 540, 14, 7); g.fill();
    label(g, '🏁', 626, 92, 28, '#fff');
    st.rivals.forEach((r) => { g.fillStyle = r.color; g.beginPath(); g.arc(64 + clamp(r.shown / finish) * 540, 93, 11, 0, 7); g.fill(); });
    g.fillStyle = paint.colors[0]; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(64 + clamp(st.me.shown / finish) * 540, 93, 15, 0, 7); g.fill(); g.stroke();
  }

  return {
    name: 'racers', ask, resolve, update, draw, backdrop,
    stats: () => [['Place', PLACE[placeNow() - 1]], ['Wins', st.wins]],
    state: () => ({ race: st.race, me: Math.round(st.me.m), rivals: st.rivals.map((r) => Math.round(r.m)), place: placeNow(), over: st.over, wins: st.wins, finish, turbo: st.turbo, car: car.id, paint: paint.id, track: track.id }),
  };
}
