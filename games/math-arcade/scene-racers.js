// Multiplication Racers: every correct answer is a turbo boost. The race is decided by the math: rivals move a steady
// amount each question, so answering correctly (and keeping a streak) is the only way to pull ahead. Nothing random
// touches a position (rivals only sway a little on screen).
// A race lasts RACE.questions questions and ends when its last question is answered: whoever is in front then has won,
// and the finish line is drawn there. In free play the round and the race end on the same question (play.js says how
// many questions are left), so a round never stops in the middle of a race.
import { W, H, clamp, lerp, rr, label, factTag, Particles, SKIN, HAIR } from './draw.js';
import { item } from './rewards.js';

export const RACE = { questions: 10, unit: 100, rivals: [0.72, 0.8, 0.88], correct: 1, tierBonus: 0.1, assist: 0.5, miss: 0.2 };
const RIVALS = [{ name: 'Dash', color: '#a855f7', shape: 'sport' }, { name: 'Pepper', color: '#14b8a6', shape: 'hatch' }, { name: 'Rex', color: '#f97316', shape: 'truck' }];
const PLACE = ['1st', '2nd', '3rd', '4th'];

// Wheel centers in the car's own drawing space (the picture box is 280 x 140 at -140, -120), measured from each
// picture's wheel wells. `drawn` is the code-drawn car. Every car is then set down so its tires touch the road.
const WHEELS = {
  drawn: { x: [-74, 76], y: -10, r: 26 },
  'racers-car-zip': { x: [-96,86], y: -20, r: 36 },
  'racers-car-bolt': { x: [-88,83], y: -15, r: 30 },
  'racers-car-rumble': { x: [-74,77], y: -14, r: 33 },
  'racers-car-rocket': { x: [-104,82], y: -13, r: 32 },
  'racers-rival-1': { x: [-88,83], y: -15, r: 30 },
  'racers-rival-2': { x: [-96,86], y: -20, r: 36 },
  'racers-rival-3': { x: [-74,77], y: -14, r: 33 },
};
const TIRE_LINE = 23;   // where the bottom of every tire sits, in the car's drawing space
// Scrolling backgrounds: `ground` is the picture row where the scenery ends (the game's own road starts there), and
// `period` how many picture pixels pass before the scenery repeats. `once` is a sun or moon ([x, y, radius]) that is
// taken out of every second copy, so two are never on screen together.
export const TRACKS = Object.freeze(Object.fromEntries(['meadow', 'city', 'desert', 'rainbow'].map(name => ['track-' + name, Object.freeze({ ground: 900, period: 3200 })])));
const ROAD_TOP = 545, ME_X0 = 440;

export function createRacers({ profile, art, reduced }) {
  const car = item(profile.equipped.car) || item('car-zip');
  const paint = item(profile.equipped.paint) || item('paint-red');
  const track = item(profile.equipped.track) || item('track-meadow');
  const dark = track.id === 'track-city' || track.id === 'track-rainbow';
  const fx = new Particles(200);
  const speed = reduced ? 3 : 1;
  const st = { t: 0, fact: null, scroll: 0, race: 0, wins: 0, over: false, place: 0, turbo: 0, turboDecay: 1, slow: 0, light: 0, left: RACE.questions, finish: RACE.questions * RACE.unit, line: RACE.questions * RACE.unit,
    me: { m: 0, shown: 0 }, rivals: RIVALS.map((r) => ({ ...r, m: 0, shown: 0 })), asked: 0 };

  function newRace() { st.race++; st.over = false; st.me.m = st.me.shown = 0; st.rivals.forEach((r) => { r.m = r.shown = 0; }); st.asked = 0; st.light = 1; st.left = RACE.questions; st.finish = st.line = RACE.questions * RACE.unit; }
  newRace();

  /**
   * The race standing, to be saved with the round after every finished question, and put back when the round is
   * resumed (a reload). Without it a reload would line every car up again in the middle of a race while the question
   * count went on, and the race would no longer show what was answered.
   */
  function save() { return { race: st.race, wins: st.wins, asked: st.asked, over: st.over, me: Math.round(st.me.m * 100) / 100, rivals: st.rivals.map((r) => Math.round(r.m * 100) / 100) }; }
  function load(snap) {
    const n = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
    if (!snap || typeof snap !== 'object' || !Array.isArray(snap.rivals) || snap.rivals.length !== st.rivals.length) return false;
    const far = RACE.questions * RACE.unit * 3;
    const race = n(snap.race, 1e6), wins = n(snap.wins, 1e6), asked = n(snap.asked, RACE.questions), me = n(snap.me, far), rivals = snap.rivals.map((v) => n(v, far));
    if ([race, wins, asked, me, ...rivals].includes(null) || race < 1 || wins > race || !Number.isInteger(race) || !Number.isInteger(wins) || !Number.isInteger(asked)) return false;
    st.race = race; st.wins = wins; st.asked = asked; st.over = snap.over === true && asked >= 1;
    st.me.m = st.me.shown = me; st.rivals.forEach((r, i) => { r.m = r.shown = rivals[i]; });
    st.light = asked ? 0 : 1; st.left = Math.max(0, RACE.questions - asked);
    st.finish = st.line = Math.max(leaderNow() + (st.left + 1) * RACE.unit, RACE.unit);
    if (st.over) st.place = placeNow();
    return true;
  }
  const leaderNow = () => Math.max(st.me.m, ...st.rivals.map((r) => r.m));
  /** `left`: how many questions come after this one in the round (free play), or null when the race keeps its own count. */
  function ask(fact, { left = null } = {}) {
    if (st.over) newRace();
    st.turbo = 0;   // A skipped celebration must not carry over to the next question.
    st.fact = fact; st.asked++; st.answered = false;
    const own = RACE.questions - st.asked;
    st.left = Math.max(0, left === null ? own : Math.min(own, left));
    // where the finish line is expected: the leader's place once the questions that are left have been answered
    st.finish = Math.max(leaderNow() + (st.left + 1) * RACE.unit, RACE.unit);
  }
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
    st.rivals.forEach((r, i) => { r.m += RACE.rivals[i] * RACE.unit * drag; });
    st.answered = true;   // the gate sign comes down while the banner celebrates, so the two never cover each other
    st.turbo = type === 'hit' ? 1 + tier * 0.4 : 0.5;
    // Higher tiers have longer flames, but the same 1.3 second answer window.
    // Finish by 0.9 s to allow for slow frames before the new question.
    st.turboDecay = st.turbo / 0.9;
    if (!reduced && type === 'hit') fx.emit(350, 760, 18 + tier * 10, { colors: ['#fde047', '#fb923c', '#fff'], speed: 520, life: 0.6, gravity: 0, size: 10, angle: Math.PI, spread: 0.7 });
    const names = ['TURBO BOOST!', 'DOUBLE TURBO!', 'MEGA TURBO!', 'HYPER DRIVE!'];
    let banner = type === 'assist' ? 'YOU WORKED IT OUT!' : names[tier], sub = `${PLACE[placeNow() - 1]} place`, sound = type === 'assist' ? ['engine'] : ['turbo'], won = false;
    // The race ends with its last question: the finish line is where the leader is now.
    st.finish = leaderNow() + st.left * RACE.unit;
    if (st.left <= 0) {
      st.over = true; st.place = placeNow(); won = st.place === 1;
      if (won) { st.wins++; if (!reduced) fx.emit(800, 300, 90, { colors: ['#f43f5e', '#fde047', '#38bdf8', '#a3e635', '#fff'], speed: 620, life: 1.6, gravity: 300, size: 10, shape: 'star' }); }
      banner = won ? 'YOU WIN THE RACE!' : `${PLACE[st.place - 1].toUpperCase()} PLACE!`; sub = won ? 'Checkered flag!' : 'Great racing. Next race!';
      sound = won ? ['turbo', 'fanfare'] : ['turbo', 'cheer'];
    }
    return { ms: (st.over ? 2600 : 1300) / speed, banner, sub, sound, raceOver: st.over, won, place: placeNow() };
  }

  function update(dt) {
    st.t += dt; fx.update(dt);
    st.turbo = Math.max(0, st.turbo - dt * st.turboDecay * speed); st.slow = Math.max(0, st.slow - dt * 1.5); st.light = Math.max(0, st.light - dt * 0.5);
    const k = Math.min(1, dt * 2.6 * speed);
    const before = st.me.shown;
    st.me.shown += (st.me.m - st.me.shown) * k; st.rivals.forEach((r) => { r.shown += (r.m - r.shown) * k; });
    st.line += (st.finish - st.line) * k;
    st.scroll += (reduced ? 0 : dt * 150 * (1 - st.slow * 0.7)) + (st.me.shown - before) * 6;
  }

  function backdrop(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, track.colors[0]); sky.addColorStop(0.55, track.colors[1]); sky.addColorStop(1, track.colors[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
  }

  function drawCar(g, x, y, color, shape, mine, boost) {
    g.save(); g.translate(x, y); const size=mine ? .89 : .73; g.scale(size,size);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, TIRE_LINE - 2, 130, 12, 0, 0, 7); g.fill();
    if (boost > 0 && !reduced) { const flame=g.createLinearGradient(-125,0,-285,0); flame.addColorStop(0,'#fff9cf'); flame.addColorStop(.4,'#fb923c'); flame.addColorStop(1,'#f43f5e00'); g.fillStyle = flame; g.beginPath(); g.moveTo(-118, -34); g.lineTo(-170 - boost * 130 - Math.random() * 40, -22); g.lineTo(-118, -8); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(-118, -28); g.lineTo(-150 - boost * 60, -22); g.lineTo(-118, -14); g.fill(); }
    
    const id = mine ? car.id.replace('car-', 'racers-car-') : `racers-rival-${RIVALS.findIndex((r) => r.color === color) + 1}`;
    const wh = art.has(id) && WHEELS[id] ? WHEELS[id] : WHEELS.drawn;
    g.translate(0, TIRE_LINE - (wh.y + wh.r));
    const photo = art.draw(g, id, -140, -120, 280, 140, mine ? { tint: color } : {});
    if (!photo) {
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
    for (const wxx of wh.x) {
      const hub = wh.r * 0.44, a = reduced ? 0 : st.scroll / wh.r;
      if (photo) {
        // Rotate only the wheel interior. Body, tires and suspension stay planted.
        g.save();g.translate(wxx,wh.y);g.beginPath();g.arc(0,0,wh.r*.68,0,Math.PI*2);g.clip();
        g.rotate(a);art.draw(g,id,-140-wxx,-120-wh.y,280,140,mine?{tint:color}:{});g.restore();
        continue;
      }
      g.fillStyle = '#111827'; g.beginPath(); g.arc(wxx, wh.y, wh.r, 0, 7); g.fill();
      g.strokeStyle = '#374151'; g.lineWidth = 3; g.beginPath(); g.arc(wxx, wh.y, wh.r - 5, 0, 7); g.stroke();
      g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(wxx, wh.y, hub, 0, 7); g.fill();
      // three spokes, so the spin is easy to see
      g.strokeStyle = '#475569'; g.lineWidth = 4; g.beginPath();
      for (let k = 0; k < 3; k++) { const b = a + (k * Math.PI * 2) / 3; g.moveTo(wxx, wh.y); g.lineTo(wxx + Math.cos(b) * hub, wh.y + Math.sin(b) * hub); }
      g.stroke();
    }
    g.restore();
  }

  function draw(g, view = { x0: 0, x1: W, y0: 0 }) {
    const X0 = view.x0, XW = view.x1 - view.x0;
    const bg = track.id.replace('track-', 'racers-bg-');
    // The scenery is sized so it ends where the road begins, and repeats (with its joins blended) across everything
    // visible, including the space beside the scene on wide screens.
    const T = TRACKS[track.id] || TRACKS['track-meadow'];
    const tiled = art.drawStrip(g, bg, { period: T.period, scale: ROAD_TOP / T.ground, offset: st.scroll * 0.25, once: T.once }, view);
    if (tiled) { g.fillStyle = track.colors[2]; g.fillRect(X0, ROAD_TOP - 6, XW, H - ROAD_TOP + 6); }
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
    // road with four lanes, and the verge below it
    g.fillStyle = dark ? '#0f172a' : '#3f6212'; g.fillRect(X0, 878, XW, 22);
    const asphalt=g.createLinearGradient(0,560,0,878);
    asphalt.addColorStop(0,dark?'#121628':'#363941'); asphalt.addColorStop(.45,dark?'#34344b':'#63646a'); asphalt.addColorStop(1,dark?'#181b2b':'#393a40');
    g.fillStyle=asphalt;g.fillRect(X0,560,XW,318);
    for (let i=0;i<170;i++) {
      const x=X0+((i*719-st.scroll+1e7)%(XW+200))-100;
      g.fillStyle=i%2?'#ffffff18':'#00000025';g.fillRect(x,565+(i*173)%302,14+(i*43)%84,1.5);
    }
    for (const y of [609,687,768,847]) {
      g.fillStyle='#050a181f';g.fillRect(X0,y,XW,11);g.fillRect(X0,y-20,XW,4);
    }
    g.fillStyle = '#fff'; g.fillRect(X0, 560, XW, 8); g.fillRect(X0, 870, XW, 8);
    const dash = st.scroll % 160;
    g.fillStyle = 'rgba(255,255,255,.6)';
    for (const y of [640, 717, 794]) for (let x = Math.floor(X0 / 160) * 160 - dash; x < view.x1; x += 160) g.fillRect(x, y, 80, 4);
    // curb stripes
    for (let x = Math.floor(X0 / 80) * 80 - (st.scroll % 80); x < view.x1; x += 80) { g.fillStyle = '#ef4444'; g.fillRect(x, 540, 40, 20); g.fillStyle = '#fff'; g.fillRect(x + 40, 540, 40, 20); }

    const ME_X = ME_X0, PX = 3.4;
    // finish line
    const finish = Math.max(st.line, 1), fxLine = ME_X + (finish - st.me.shown) * PX + 110;
    if (fxLine < W + 100) {
      for (let r = 0; r < 12; r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#111' : '#fff'; g.fillRect(fxLine + c * 26, 566 + r * 26, 26, 26); }
      g.fillStyle = '#334155'; g.fillRect(fxLine - 6, 300, 12, 260); g.fillRect(fxLine + 50, 300, 12, 260);
      rr(g, fxLine - 60, 270, 180, 70, 12); g.fillStyle = '#0f172a'; g.fill(); label(g, 'FINISH', fxLine + 30, 306, 40, '#fde047');
    }
    // start lights
    const narrow = view.x1 < 1500, mid = narrow ? view.x0 + 150 : 800;
    if (st.light > 0 && st.me.shown < 60) { rr(g, mid - 100, 330, 200, 80, 20); g.fillStyle = '#0f172a'; g.fill(); ['#ef4444', '#fde047', '#22c55e'].forEach((c, i) => { g.fillStyle = st.light < 0.75 - i * 0.25 ? c : '#334155'; g.beginPath(); g.arc(mid - 55 + i * 55, 370, 20, 0, 7); g.fill(); }); }

    // cars, back lane first
    const lanes = [622, 700, 862], grid = [95, 375, 244];
    // Rivals sway a little so they look alive. The sway is only on screen: it never changes a position or the result.
    const sway = (i) => (reduced || st.over ? 0 : Math.sin(st.t * (1.1 + i * 0.37) + i * 2.1) * 9);
    // The starting grid is staggered for looks; it closes up as the race goes on, so at the finish each car is drawn
    // exactly as far ahead or behind as it really is.
    const stagger = clamp(1 - st.me.shown / Math.max(1, st.finish));
    const rivalX = (i) => clamp(ME_X + grid[i] * stagger + (st.rivals[i].shown - st.me.shown) * PX + sway(i), view.x0 - 200, view.x1 + 200);
    st.rivals.forEach((r, i) => { if (i < 2) drawCar(g, rivalX(i), lanes[i], r.color, r.shape, false, 0); });
    const bob = reduced ? 0 : Math.sin(st.t * 18) * .85;
    drawCar(g, ME_X - st.slow * 30, 782 + bob, paint.colors[0], car.shape, true, st.turbo);
    drawCar(g, rivalX(2), lanes[2], st.rivals[2].color, st.rivals[2].shape, false, 0);
    // "YOU": a tag that points at the learner's own car, so it is never mistaken for a rival
    const yx = ME_X - st.slow * 30, yy = 782 + bob - 142;
    g.fillStyle = '#0f172a'; g.beginPath(); g.moveTo(yx - 16, yy + 18); g.lineTo(yx + 16, yy + 18); g.lineTo(yx, yy + 40); g.closePath(); g.fill();
    rr(g, yx - 58, yy - 26, 116, 48, 16); g.fillStyle = '#fde047'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#0f172a'; g.stroke();
    label(g, 'YOU', yx, yy, 34, '#0f172a');
    fx.draw(g);

    // gate sign carrying the fact, and the race map
    // (on a narrow screen the sign and the map move to where they can be seen)
    const sx = narrow ? view.x1 - 215 : 1270, sy = narrow ? 300 : 190; st.narrow = narrow;
    if (st.fact && !st.over && !st.answered) { g.fillStyle = '#334155'; g.fillRect(sx - 180, sy - 60, 14, ROAD_TOP - sy + 60); g.fillRect(sx + 166, sy - 60, 14, ROAD_TOP - sy + 60); factTag(g, st.fact, sx, sy, 100, '#fde047', '#0f172a', '#0f172a'); }
    const mx = Math.max(40, view.x0 + 24);
    rr(g, mx, 30, 620, 96, 22); g.fillStyle = 'rgba(15,23,42,.72)'; g.fill();
    label(g, `Race ${st.race}`, mx + 24, 58, 30, '#e2e8f0', '', 'left');
    g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, mx + 24, 86, 540, 14, 7); g.fill();
    label(g, '🏁', mx + 586, 92, 28, '#fff');
    st.rivals.forEach((r) => { g.fillStyle = r.color; g.beginPath(); g.arc(mx + 24 + clamp(r.shown / finish) * 540, 93, 11, 0, 7); g.fill(); });
    g.fillStyle = paint.colors[0]; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(mx + 24 + clamp(st.me.shown / finish) * 540, 93, 15, 0, 7); g.fill(); g.stroke();
  }

  return {
    name: 'racers', ask, resolve, save, load, update, draw, backdrop, focus: { x: 540, min: 800 },
    stats: () => [['Place', PLACE[placeNow() - 1]], ['Wins', st.wins]],
    state: () => ({ you: [ME_X0 - st.slow * 30, 782 - 142], sign: st.fact && !st.over && !st.answered ? [st.narrow ? 'narrow' : 'wide'] : null, race: st.race, me: Math.round(st.me.m), rivals: st.rivals.map((r) => Math.round(r.m)), place: placeNow(), over: st.over, wins: st.wins, finish: Math.round(st.finish), left: st.left, asked: st.asked, turbo: st.turbo, car: car.id, paint: paint.id, track: track.id, scroll: st.scroll, art: { car: art.has(car.id.replace('car-', 'racers-car-')), track: art.has(track.id.replace('track-', 'racers-bg-')), rivals: [1, 2, 3].every((n) => art.has(`racers-rival-${n}`)) } }),
  };
}

