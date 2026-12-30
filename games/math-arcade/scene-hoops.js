// Basketball Shootout: every answer is a shot at the hoop. The math decides the shot: the scene only shows what play.js
// tells it (the same hit, miss and helped answers as the other games). A correct answer is a basket (a swish), a wrong
// answer is a shot that rolls off the rim (then the coach teaches), and the answer worked out with the coach is a
// "recovery shot": a short bank shot that goes in for 1 point. It is shown as a basket, but it is not a basket made on
// your own: it never adds to the shooting streak. Nothing here is timed: the shot waits for the answer.
import { W, H, clamp, lerp, easeOut, rr, label, Particles, crowd, SKIN, HAIR } from './draw.js';
import { item } from './rewards.js';

const FANS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#f8fafc'];
// The court, in the 1600 x 900 scene space. The floor starts at FLOOR; the hoop is on the right.
const FLOOR = 470;
const RIM = { x: 1270, y: 330, rx: 50, ry: 12 };          // the middle of the rim
const BOARD = { x: 1196, y: 196, w: 150, h: 112 };         // the backboard
const POLE = { x: 1420, top: 236, foot: 690 };
const START = { x: 640, y: 830, s: 1.02 };               // where the shooter's shoes are
const PASS_FROM = { x: 125, y: 510 };
const BALL_R = 27;
// What a basket is worth on the scoreboard (a game score only: stars and mastery come from play.js and the engine).
export const POINTS = { basket: 2, recovery: 1 };

export function createHoops({ profile, art, reduced }) {
  // Position belongs to this round. Keep the player's silhouette in the narrowest camera view.
  const SHOOTER = { ...START };
  function move(dx, dy, left) {
    if (st.phase !== 'ready') return;
    SHOOTER.x = clamp(SHOOTER.x + dx, Math.max(230, left + 120), 1060);
    SHOOTER.y = clamp(SHOOTER.y + dy, 650, 840);
  }
  const court = item(profile.equipped.court) || item('court-gym');
  const uniform = item(profile.equipped.uniform) || item('uniform-home');
  const ball = item(profile.equipped.ball) || item('ball-classic');
  const outdoor = court.id === 'court-park', night = court.id === 'court-championship';
  const courtArt = court.id.replace('court-', 'hoops-court-'), ballArt = ball.id.replace('ball-', 'hoops-ball-');
  const fx = new Particles(220);
  const speed = reduced ? 3 : 1;
  const counters = profile.counters || {};
  // made: baskets (recovery shots too); tries: every shot; run: baskets made on your own in a row (the shooting streak)
  const st = { t: 0, fact: null, phase: 'idle', shot: null, pass: 1, ballAt: [0, 0], spin: 0, net: 0, cheer: 0, flash: 0, posed: null,
    points: 0, made: 0, tries: 0, run: 0, swishes: 0, rimOuts: 0, recoveries: 0, last: '' };

  // ---- the shot ----
  // The shooter in four poses: 0 set (ball at the chest), 1 dip, 2 rise (ball above the forehead), 3 release (arm up).
  const POSES = [
    { ball: [54, -256], jump: 0, arm: 0 },
    { ball: [50, -236], jump: -6, arm: 0.1 },
    { ball: [46, -390], jump: 26, arm: 0.6 },
    { ball: [92, -470], jump: 40, arm: 1 },
  ];
  /** The pose of the shot (0 to 3, fractional) at this moment. */
  function poseNow() {
    if (st.posed !== null) return st.posed;
    const s = st.shot;
    if (!s) return 0;
    if (s.t < s.windup) return clamp(s.t / s.windup) * 3;
    return 3 - clamp((s.t - s.windup - .18/speed) / (.72/speed)) * 3;   // after the release the arm comes down slowly
  }
  function lerpPose(p) {
    const i = Math.min(2, Math.floor(p)), u = p - i, a = POSES[i], b = POSES[i + 1];
    return { ball: [lerp(a.ball[0], b.ball[0], u), lerp(a.ball[1], b.ball[1], u)], jump: lerp(a.jump, b.jump, u), arm: lerp(a.arm, b.arm, u) };
  }
  // The realistic sprite frames have their own hand landmarks; keep the original drawn player's
  // anchors as the fallback. The same shot path, timing and scoring are used for both.
  const spriteHands = [[338,208],[315,315],[338,61],[393,15]];
  function jumpHeight() {
    if (reduced || !st.shot || st.posed !== null) return 0;
    const t=(st.shot.t-st.shot.windup)*speed;
    const u=clamp((t+.19)/.49);
    return 40*4*u*(1-u);
  }
  const handBall = (p = poseNow()) => {
    if (art.has('hoops-player')) {
      const i = Math.min(2, Math.floor(p)), u = p - i;
      const [x,y] = spriteHands[i].map((v,k) => lerp(v,spriteHands[i+1][k],u));
      return [SHOOTER.x + (x-256)*448/512, SHOOTER.y + (y-620)*560/640 - jumpHeight()];
    }
    const q = lerpPose(p); return [SHOOTER.x + q.ball[0] * SHOOTER.s, SHOOTER.y + (q.ball[1] - q.jump) * SHOOTER.s];
  };
  const bez = (p0, c, p1, u) => [(1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0], (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1]];

  /**
   * A resumed round (a reload, a game switch) carries on with its scoreboard, worked out from the round's own counts
   * that play.js saves: every answered question ended in a basket (a recovery shot when it was worked out with the
   * coach, and each of those followed one shot off the rim).
   */
  function resume(R) {
    const n = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
    const answered = n(R.answered), saves = Math.min(answered, n(R.saves));
    st.made = answered; st.tries = answered + saves; st.recoveries = saves; st.rimOuts = saves;
    st.points = (answered - saves) * POINTS.basket + saves * POINTS.recovery; st.swishes = answered - saves; st.run = n(R.streak);
  }
  function ask(fact) {
    st.fact = fact; st.phase = 'ready'; st.shot = null; st.cheer = 0;
    st.pass = reduced ? 1 : 0;   // a teammate passes the next ball in (at once with reduced motion)
  }
  /** type: 'hit' | 'miss' | 'assist'. Returns how long the shot takes and the words for the banner. */
  function resolve({ type, tier = 0, drill = false }) {
    st.tries++; st.pass = 1; st.phase = 'shot';
    const windup = 0.42 / speed, flight = (type === 'assist' ? 0.85 : 1) / speed;
    const from = handBall(3);
    if (!reduced && art.has('hoops-player')) from[1]-=40*4*(.19/.49)*(1-.19/.49);
    if (type === 'hit') {
      st.made++; st.points += POINTS.basket; st.swishes++; st.last = 'swish';
      if (!drill) st.run++;
      st.shot = { kind: 'swish', t: 0, windup, flight, from, ctrl: [1000 + (SHOOTER.x - START.x) * .5, -60], to: [RIM.x, RIM.y - 6], tier };
      const names = ['SWISH!', 'NOTHING BUT NET!', 'ON FIRE!', 'UNSTOPPABLE!'];
      return { ms: (windup + flight + 0.75 / speed) * 1000, banner: names[tier], sub: `+${POINTS.basket} points`, swish: true, sound: tier >= 2 ? ['whoosh', 'bigcheer'] : ['whoosh', 'cheer'] };
    }
    if (type === 'assist') {
      // The recovery shot: a fresh ball and a short bank shot off the backboard. It scores, but the streak starts again.
      st.made++; st.points += POINTS.recovery; st.recoveries++; st.run = 0; st.last = 'recovery';
      st.pass = reduced ? 1 : 0.35;
      st.shot = { kind: 'bank', t: 0, windup: windup + 0.25 / speed, flight, from, ctrl: [1060 + (SHOOTER.x - START.x) * .5, 40], to: [BOARD.x + 92, BOARD.y + 56], tier: 0 };
      return { ms: (windup + 0.25 / speed + flight + 0.9 / speed) * 1000, banner: 'YOU WORKED IT OUT!', sub: `Recovery shot: +${POINTS.recovery} point`, recovery: true, sound: ['whoosh', 'cheer'] };
    }
    st.run = 0; st.rimOuts++; st.last = 'rim-out';
    st.shot = { kind: 'rimout', t: 0, windup, flight, from, ctrl: [960 + (SHOOTER.x - START.x) * .5, -30], to: [RIM.x - RIM.rx + 2, RIM.y - 10], tier: 0 };
    return { ms: (windup + flight + 0.45 / speed) * 1000, banner: '', sub: '', sound: ['whoosh', 'miss'] };
  }

  /** Where the ball is during a shot, and whether it is in front of the rim and net (drawn over them) or behind. */
  function shotBall(s) {
    if (s.t < s.windup) return { at: handBall(), front: true };
    const u = (s.t - s.windup) / s.flight;
    if (u <= 1) return { at: bez(s.from, s.ctrl, s.to, u), front: s.kind === 'rimout' || u < 0.85 };
    const a = s.t - s.windup - s.flight, drop = 0.28 / speed;   // seconds since the ball reached its target
    if (s.kind === 'swish') {
      if (a < drop) return { at: [RIM.x, lerp(RIM.y - 6, RIM.y + 96, a / drop)], front: false, net: true };
      return { at: bounce([RIM.x, RIM.y + 96], [RIM.x - 160, POLE.foot - BALL_R], a - drop), front: true };
    }
    if (s.kind === 'bank') {
      const glass = 0.24 / speed;   // off the glass, down into the rim, through the net
      if (a < glass) return { at: [lerp(s.to[0], RIM.x, a / glass), lerp(s.to[1], RIM.y - 6, a / glass)], front: false };
      if (a < glass + drop) return { at: [RIM.x, lerp(RIM.y - 6, RIM.y + 96, (a - glass) / drop)], front: false, net: true };
      return { at: bounce([RIM.x, RIM.y + 96], [RIM.x - 140, POLE.foot - BALL_R], a - glass - drop), front: true };
    }
    // rim-out: the ball hits the front of the rim, pops up and away, and drops to the floor short of the hoop
    const up = 0.5 / speed;
    if (a < up) { const k = a / up; return { at: [lerp(s.to[0], s.to[0] - 190, k), s.to[1] - Math.sin(k * Math.PI) * 120 + k * 40], front: true, clank: true }; }
    return { at: bounce([s.to[0] - 190, s.to[1] + 40], [s.to[0] - 330, 760], a - up), front: true };
  }
  /** A ball dropping from `a` to the floor at `b`, with two smaller bounces, then rolling to a stop. */
  function bounce(a, b, t) {
    t *= speed;
    const fall = 0.42, hops = [[0.34, 70], [0.22, 26]];
    if (t < fall) { const k = t / fall; return [lerp(a[0], b[0] + 40, k), lerp(a[1], b[1], k * k)]; }
    let x = b[0] + 40, tt = t - fall;
    for (const [d, hgt] of hops) { if (tt < d) { const k = tt / d; return [x - k * 30, b[1] - Math.sin(k * Math.PI) * hgt]; } tt -= d; x -= 30; }
    return [x - Math.min(60, tt * 60), b[1]];
  }

  function update(dt) {
    st.t += dt; fx.update(dt);
    st.cheer = Math.max(0, st.cheer - dt * 0.5); st.flash = Math.max(0, st.flash - dt * 2.5); st.net = Math.max(0, st.net - dt * 1.6 * speed);
    st.pass = Math.min(1, st.pass + dt * 2.4 * speed);
    const s = st.shot;
    if (!s || st.posed !== null) return;
    s.t += dt;
    const b = shotBall(s);
    if (s.t > s.windup && !reduced) st.spin -= dt * 9;
    if (b.net && !s.scored) {
      s.scored = true; st.net = 1; st.cheer = s.kind === 'bank' ? 0.6 : 1; st.flash = 1;
      if (!reduced) fx.emit(RIM.x, RIM.y + 30, 16 + s.tier * 10, { colors: ['#fde047', '#fb923c', '#fff', uniform.colors[0]], speed: 420, life: 0.9, gravity: 400, size: 8, shape: s.tier >= 2 ? 'star' : 'dot' });
    }
    if (b.clank && !s.clanked) { s.clanked = true; if (!reduced) fx.emit(RIM.x - RIM.rx, RIM.y, 8, { colors: ['#fff', '#fdba74'], speed: 260, life: 0.35, gravity: 0, size: 5 }); }
  }

  // ---- drawing ----
  function backdrop(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, outdoor ? '#60a5fa' : shade(court.colors[2], -0.3)); sky.addColorStop(1, outdoor ? '#dbeafe' : court.colors[2]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
  }
  function arena(g, view) {
    if (art.drawWide(g, courtArt, W, H, view)) return;
    const X0 = view.x0, XW = view.x1 - view.x0, Y0 = Math.min(0, view.y0), c = court.colors;
    const wall = g.createLinearGradient(0, Y0, 0, FLOOR);
    if (outdoor) { wall.addColorStop(0, '#60a5fa'); wall.addColorStop(1, '#dbeafe'); } else { wall.addColorStop(0, shade(c[2], -0.3)); wall.addColorStop(1, c[2]); }
    g.fillStyle = wall; g.fillRect(X0, Y0, XW, FLOOR - Y0);
    if (outdoor) {
      // a sunny city park: buildings, trees and a chain-link fence
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(860, 96, 56, 0, 7); g.fill();
      const heights = [210, 300, 250, 340, 190, 280, 230, 320];
      for (let x = Math.floor(X0 / 140) * 140 - 140; x < view.x1 + 140; x += 140) {
        const k = ((x / 140) % 8 + 8) % 8, bh = heights[k];
        g.fillStyle = k % 2 ? '#94a3b8' : '#a5b4fc'; g.fillRect(x, FLOOR - 60 - bh, 120, bh + 60);
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let wy = FLOOR - 40 - bh; wy < FLOOR - 90; wy += 36) for (let wx = x + 14; wx < x + 110; wx += 30) g.fillRect(wx, wy, 14, 18);
      }
      g.fillStyle = '#16a34a'; for (let x = Math.floor(X0 / 90) * 90 - 90; x < view.x1 + 90; x += 90) { g.beginPath(); g.arc(x + 45, FLOOR - 80, 56, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(71,85,105,.6)'; g.lineWidth = 2; g.beginPath();
      for (let x = Math.floor(X0 / 26) * 26 - 200; x < view.x1 + 200; x += 26) { g.moveTo(x, FLOOR - 170); g.lineTo(x + 170, FLOOR); g.moveTo(x + 170, FLOOR - 170); g.lineTo(x, FLOOR); }
      g.stroke();
      g.fillStyle = '#475569'; g.fillRect(X0, FLOOR - 176, XW, 8);
    } else {
      // ceiling lights, then the stands full of fans
      for (let x = Math.floor(X0 / 260) * 260 + 130; x < view.x1; x += 260) {
        const glow = g.createRadialGradient(x, 40, 4, x, 40, night ? 190 : 130);
        glow.addColorStop(0, 'rgba(255,255,240,.95)'); glow.addColorStop(1, 'rgba(255,255,240,0)');
        g.fillStyle = glow; g.fillRect(x - 200, Y0, 400, 260 - Y0);
      }
      if (night) ['#facc15', '#a855f7', '#38bdf8', '#f43f5e', '#22c55e'].forEach((col, i) => { const px = 560 + i * 120; g.fillStyle = col; g.beginPath(); g.moveTo(px, 60); g.lineTo(px + 80, 60); g.lineTo(px + 40, 140); g.closePath(); g.fill(); });
      g.fillStyle = shade(c[2], -0.45); g.fillRect(X0, 196, XW, FLOOR - 196);
      crowd(g, Math.floor(X0 / 44) * 44, view.x1 + 44, 222, 6, st.t, reduced ? 0 : 0.2 + st.cheer * 0.8, FANS);
      g.fillStyle = c[1]; g.fillRect(X0, FLOOR - 52, XW, 52);   // the courtside wall, in the court's color
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X0, FLOOR - 52, XW, 6);
    }
    floor(g, view);
  }
  function floor(g, view) {
    const X0 = view.x0, XW = view.x1 - view.x0, c = court.colors;
    g.fillStyle = c[0]; g.fillRect(X0, FLOOR, XW, H - FLOOR);
    if (outdoor) { g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 160; i++) g.fillRect(X0 + ((i * 389) % Math.max(1, XW)), FLOOR + ((i * 151) % 430), 6, 4); }
    else {
      // wood planks (narrower far away), with a shine in the middle
      for (let y = FLOOR, k = 0; y < H; y += 8 + (y - FLOOR) * 0.06, k++) { g.fillStyle = k % 2 ? 'rgba(120,53,15,.10)' : 'rgba(255,255,255,.06)'; g.fillRect(X0, y, XW, 3 + (y - FLOOR) * 0.03); }
      const gloss = g.createRadialGradient(900, 580, 40, 900, 580, 720);
      gloss.addColorStop(0, 'rgba(255,255,255,.22)'); gloss.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gloss; g.fillRect(X0, FLOOR, XW, H - FLOOR);
    }
    // the painted lane under the hoop, the free-throw circle, the three-point line, the far line and half court
    g.save();
    g.fillStyle = c[1]; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(1010, 600); g.lineTo(1700, 600); g.lineTo(1760, 790); g.lineTo(960, 790); g.closePath(); g.fill();
    g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 7; g.stroke();
    g.beginPath(); g.ellipse(985, 695, 70, 95, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
    g.beginPath(); g.ellipse(1460, 695, 780, 215, 0, Math.PI * 0.56, Math.PI * 1.44); g.stroke();
    g.beginPath(); g.moveTo(X0 - 10, 540); g.lineTo(view.x1 + 10, 540); g.stroke();
    g.beginPath(); g.ellipse(60, 700, 150, 70, 0, 0, 7); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(POLE.x - 10, POLE.foot + 4, 90, 16, 0, 0, 7); g.fill();
  }
  function hoop(g, front) {
    if (!front) {
      if (!art.draw(g, 'hoops-hoop', 1140, 150, 320, 560)) {
        // pole with padding, the arm, and the glass backboard with its border and target square
        const steel=g.createLinearGradient(POLE.x-14,0,POLE.x+14,0);
        steel.addColorStop(0,'#1e293b');steel.addColorStop(.38,'#b9c3ce');steel.addColorStop(.72,'#526175');steel.addColorStop(1,'#172033');
        g.fillStyle=steel; g.fillRect(POLE.x - 14, POLE.top, 28, POLE.foot - POLE.top);
        g.fillStyle = '#1e293b'; rr(g, POLE.x - 22, POLE.foot - 190, 44, 190, 10); g.fill();
        g.strokeStyle = '#475569'; g.lineWidth = 16; g.beginPath(); g.moveTo(BOARD.x + BOARD.w - 6, POLE.top + 10); g.lineTo(POLE.x, POLE.top + 10); g.stroke();
        g.lineWidth = 8; g.beginPath(); g.moveTo(BOARD.x + BOARD.w - 6, POLE.top + 62); g.lineTo(POLE.x, POLE.top + 18); g.stroke();
        rr(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 6); const glass=g.createLinearGradient(BOARD.x,BOARD.y,BOARD.x+150,BOARD.y+120);
        glass.addColorStop(0,'#e0f2fecc');glass.addColorStop(.48,'#c7eaff50');glass.addColorStop(1,'#6699aa80');g.fillStyle=glass; g.fill(); g.lineWidth = 7; g.strokeStyle = '#f8fafc'; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(BOARD.x + 12, BOARD.y + 10); g.lineTo(BOARD.x + 50, BOARD.y + 10); g.lineTo(BOARD.x + 26, BOARD.y + BOARD.h - 10); g.lineTo(BOARD.x + 8, BOARD.y + BOARD.h - 10); g.fill();
        g.strokeStyle = '#ef4444'; g.lineWidth = 5; g.strokeRect(RIM.x - 32, BOARD.y + 50, 64, 46);
      }
      g.fillStyle = '#9a3412'; g.fillRect(RIM.x - 8, BOARD.y + BOARD.h - 4, 16, RIM.y - BOARD.y - BOARD.h + 4);   // the rim bracket
      g.strokeStyle = '#c2410c'; g.lineWidth = 7; g.beginPath(); g.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, Math.PI, Math.PI * 2); g.stroke();
      return;
    }
    // the net (it stretches and sways when the ball goes through), then the front of the rim
    const n = st.net, sway = reduced ? 0 : Math.sin(st.t*3)*2 + Math.sin((1-n)*13)*n*13, len = 92 + n*26;
    const top = (i) => [RIM.x - RIM.rx + (i / 8) * RIM.rx * 2, RIM.y + Math.sin((i / 8) * Math.PI) * RIM.ry * 0.9];
    const bot = (i) => [RIM.x - 28 + (i / 8) * 56 + sway + (reduced ? 0 : Math.sin(st.t * 18 + i) * n * 6), RIM.y + len - Math.abs(4 - i) * 2];
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3.2; g.beginPath();
    for (let i = 0; i <= 8; i++) { const [ax, ay] = top(i), [bx, by] = bot(Math.min(8, i + 1)), [cx, cy] = bot(Math.max(0, i - 1)); g.moveTo(ax, ay); g.lineTo(bx, by); g.moveTo(ax, ay); g.lineTo(cx, cy); }
    for (let r = 1; r <= 3; r++) { const k = r / 3.4; g.moveTo(lerp(top(0)[0], bot(0)[0], k), lerp(top(0)[1], bot(0)[1], k)); for (let i = 1; i <= 8; i++) g.lineTo(lerp(top(i)[0], bot(i)[0], k), lerp(top(i)[1], bot(i)[1], k)); }
    g.stroke();
    g.strokeStyle = '#ea580c'; g.lineWidth = 8; g.beginPath(); g.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, 0, Math.PI); g.stroke();
    if (st.flash > 0) { g.globalAlpha = st.flash * 0.4; g.fillStyle = '#fde047'; g.beginPath(); g.ellipse(RIM.x, RIM.y + 30, 120, 70, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
  }

  /** The basketball in the equipped colors, with its black seams and a little shine. */
  function drawBall(g, x, y, r, rot = 0) {
    g.save(); g.translate(x, y);
    if (ball.id === 'ball-glow') { const glow = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.9); glow.addColorStop(0, 'rgba(34,211,238,.55)'); glow.addColorStop(1, 'rgba(34,211,238,0)'); g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * 1.9, 0, 7); g.fill(); }
    g.rotate(rot);
    if (!art.draw(g, ballArt, -r, -r, r * 2, r * 2)) {
      const c = ball.colors;
      g.fillStyle = c[0]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      if (c.length > 2) { g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip(); g.fillStyle = c[1]; g.fillRect(-r, -r * 0.3, r * 2, r * 0.6); g.fillStyle = c[2]; g.fillRect(-r, r * 0.3, r * 2, r); g.restore(); }
      g.strokeStyle = c[c.length > 2 ? 3 : 1]; g.lineWidth = Math.max(2, r * 0.1);
      g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
      g.beginPath(); g.arc(-r * 1.25, 0, r * 0.95, -0.95, 0.95); g.stroke();
      g.beginPath(); g.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.95, Math.PI + 0.95); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.42, r * 0.3, r * 0.18, -0.6, 0, 7); g.fill();
    }
    g.restore();
  }

  /**
   * A basketball player (a Black child), shoes at (x, y), scale s (1 is about 420 tall), facing the hoop.
   * pose: the shot pose (0 to 3) for the shooter, or 'cheer' / 'clap' for a teammate.
   */
  function player(g, x, y, s, { skin, hair, jersey, trim, number, pose = 0, cheer = 0, jump = 0 }) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(4, 2, Math.max(30, 70 - jump * 0.5), 12, 0, 0, 7); g.fill();
    g.translate(0, -jump);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const tuck = clamp(jump / 40) * 16;
    // legs, socks and high-top sneakers
    const feet = [[-26 + tuck * 0.3, tuck], [26 - tuck * 0.3, tuck * 0.6]];
    g.strokeStyle = skin; g.lineWidth = 26; g.beginPath();
    feet.forEach(([fx0, fy], i) => { g.moveTo(i ? 20 : -20, -150); g.lineTo(fx0, -44 + fy); }); g.stroke();
    g.strokeStyle = '#f8fafc'; g.lineWidth = 27; g.beginPath();
    feet.forEach(([fx0, fy]) => { g.moveTo(fx0, -48 + fy); g.lineTo(fx0, -20 + fy); }); g.stroke();
    const shoe = /^#f/i.test(trim) ? '#111827' : trim;
    feet.forEach(([fx0, fy]) => { g.fillStyle = shoe; rr(g, fx0 - 20, fy - 28, 56, 28, 11); g.fill(); g.fillStyle = '#f8fafc'; g.fillRect(fx0 - 20, fy - 8, 56, 7); });
    // shorts with side stripes, then the tank-top jersey with its trim and number
    g.fillStyle = jersey; rr(g, -50, -190, 100, 70, 14); g.fill();
    g.fillStyle = trim; g.fillRect(-50, -190, 100, 7); g.fillRect(-50, -186, 10, 62); g.fillRect(40, -186, 10, 62);
    g.fillStyle = jersey; rr(g, -44, -304, 88, 126, 18); g.fill();
    g.strokeStyle = trim; g.lineWidth = 6; g.beginPath(); g.arc(0, -304, 20, 0.15, Math.PI - 0.15); g.stroke();
    g.beginPath(); g.moveTo(-44, -296); g.lineTo(-44, -262); g.moveTo(44, -296); g.lineTo(44, -262); g.stroke();
    if (number) label(g, number, 2, -246, 46, trim, shade(jersey, -0.35));
    // the far arm (the guide hand on the ball, or a cheering arm)
    const P = typeof pose === 'number' ? lerpPose(pose) : null;
    g.strokeStyle = shade(skin, -0.15); g.lineWidth = 21; g.beginPath(); g.moveTo(-34, -286);
    if (P) { g.lineTo(lerp(-22, -6, P.arm), lerp(-226, -340, P.arm)); g.lineTo(P.ball[0] - 22 + P.arm * 4, P.ball[1] + 4 + P.arm * 30); }
    else if (pose === 'cheer') { g.lineTo(-64, -356); g.lineTo(-58, -430); }
    else { g.lineTo(-40, -218); g.lineTo(-2, -200); }
    g.stroke();
    // neck, head, ear and hair
    g.fillStyle = skin; g.fillRect(-12, -322, 24, 24);
    g.beginPath(); g.ellipse(2, -354, 40, 44, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(-36, -352, 9, 0, 7); g.fill();
    hairDo(g, hair, trim);
    // face, looking toward the hoop
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(22, -360, 8, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-2, -360, 7, 8.5, 0, 0, 7); g.fill();
    g.fillStyle = '#1c1008'; g.beginPath(); g.arc(25, -359, 4.6, 0, 7); g.fill(); g.beginPath(); g.arc(1, -359, 4.2, 0, 7); g.fill();
    g.strokeStyle = HAIR; g.lineWidth = 3.5; g.beginPath(); g.moveTo(15, -376); g.lineTo(30, -374); g.moveTo(-8, -375); g.lineTo(4, -376); g.stroke();
    g.strokeStyle = '#3b1d0f'; g.lineWidth = 4; g.beginPath(); g.arc(12, -340, 12, 0.2, Math.PI * 0.8); g.stroke();
    // the near arm (the shooting arm)
    g.strokeStyle = skin; g.lineWidth = 22; g.beginPath(); g.moveTo(34, -286);
    if (P) { g.lineTo(lerp(74, 70, P.arm), lerp(-222, -372, P.arm)); g.lineTo(P.ball[0] + lerp(12, -6, P.arm), P.ball[1] + 20); }
    else if (pose === 'cheer') { g.lineTo(64, -356); g.lineTo(62, -430); }
    else { g.lineTo(44, -218); g.lineTo(8, -204); }
    g.stroke();
    g.restore();
  }
  function hairDo(g, hair, band) {
    g.fillStyle = HAIR;
    if (hair === 'fade') {
      g.beginPath(); g.ellipse(2, -378, 42, 24, 0, Math.PI, 0); g.fill(); g.fillRect(-40, -380, 12, 26);
      g.fillStyle = band; rr(g, -40, -386, 84, 12, 6); g.fill();   // a headband in the trim color
    } else if (hair === 'puffs') {
      g.beginPath(); g.ellipse(2, -378, 42, 24, 0, Math.PI, 0); g.fill();
      g.beginPath(); g.arc(-34, -396, 22, 0, 7); g.fill(); g.beginPath(); g.arc(38, -398, 22, 0, 7); g.fill();
      g.fillStyle = '#f472b6'; g.fillRect(-24, -386, 8, 10); g.fillRect(26, -388, 8, 10);
    } else if (hair === 'locs') {
      g.beginPath(); g.ellipse(2, -378, 44, 28, 0, Math.PI, 0); g.fill();
      g.strokeStyle = HAIR; g.lineWidth = 9; g.beginPath();
      for (let i = 0; i < 6; i++) { const hx = -40 + i * 8; g.moveTo(hx, -376); g.lineTo(hx - 8, -322 + (i % 2) * 8); }
      g.stroke();
    } else {
      for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; g.beginPath(); g.arc(2 + Math.cos(a) * 36, -364 + Math.sin(a) * 32, 20, 0, 7); g.fill(); }
    }
  }

  /** The player artwork (asset-manifest.json, hoops-player), painted the jersey color; false while it is pending. */
  function sheet(g, x, y, s, frame) {
    const k = s / SHOOTER.s, w = 448 * k, h = 560 * k;
    return art.draw(g, 'hoops-player', x - w / 2, y - (620 / 640) * h, w, h, { frame, tint: uniform.colors[0] });
  }
  function scoreboard(g, view) {
    const narrow = view.x1 - view.x0 < 1200;
    const x = Math.max(view.x0 + 24, 40), y = narrow ? 64 : 28, w = narrow ? 470 : 580;
    rr(g, x, y, w, 118, 20); g.fillStyle = 'rgba(15,23,42,.88)'; g.fill(); g.lineWidth = 4; g.strokeStyle = /^#f/i.test(uniform.colors[0]) ? '#60a5fa' : uniform.colors[0]; g.stroke();
    const cell = (i, head, value, color, size = 46) => { const cx = x + 82 + i * 150; label(g, head, cx, y + 30, 22, '#94a3b8'); label(g, value, cx, y + 80, size, color); };
    cell(0, 'POINTS', String(st.points), '#fde047', 54);
    cell(1, 'BASKETS', `${st.made}/${st.tries}`, '#f8fafc', 42);
    cell(2, 'STREAK', String(st.run), st.run >= 3 ? '#fb923c' : '#f8fafc');
    if (!narrow) cell(3, 'BEST', String(Math.max(st.run, counters.hoopsStreak || 0)), '#86efac', 40);
  }

  function draw(g, view = { x0: 0, x1: W, y0: 0 }) {
    // Reframe on rotation, keeping an in-flight shot anchored to its release point.
    if (st.phase === 'ready') move(0, 0, view.x0 + 2);
    arena(g, view);
    // Solo free throw. The next ball is passed in from the sideline.
    const lift = jumpHeight();
    for (const [x,y,w] of [[SHOOTER.x, SHOOTER.y,112-lift*.4],[POLE.x,POLE.foot,78]]) {
      g.save(); g.translate(x,y); g.scale(1,.17);
      const shade=g.createRadialGradient(0,0,0,0,0,w);shade.addColorStop(0,'#10091788');shade.addColorStop(1,'#10091700');
      g.fillStyle=shade;g.fillRect(-w,-w,w*2,w*2);g.restore();
    }
    hoop(g, false);
    const s = st.shot, p = poseNow(), P = lerpPose(p);
    const poseFrame = st.shot && st.posed === null && st.cheer>.5 && !reduced ? 4 : Math.round(p);
    if (!sheet(g, SHOOTER.x, SHOOTER.y-lift, SHOOTER.s, poseFrame)) player(g, SHOOTER.x, SHOOTER.y, SHOOTER.s, { skin: SKIN[0], hair: 'fade', jersey: uniform.colors[0], trim: uniform.colors[1], number: '12', pose: p, jump: P.jump });
    // the ball: being passed in, in the shooter's hands, or in the air
    let at = handBall(p), front = true;
    if (s && st.posed === null) ({ at, front } = shotBall(s));
    if (st.pass < 1 && (!s || s.t < s.windup)) { const k = easeOut(st.pass), h0 = handBall(0); at = [lerp(PASS_FROM.x, h0[0], k), lerp(PASS_FROM.y, h0[1], k) - Math.sin(k * Math.PI) * 70]; }
    const depth=clamp((at[0]-SHOOTER.x)/(RIM.x-SHOOTER.x));
    const floorY=lerp(SHOOTER.y,POLE.foot,depth);
    g.save();g.fillStyle='rgba(10,10,25,.22)';g.beginPath();g.ellipse(at[0],floorY,22+clamp((floorY-at[1])/500)*12,6,0,0,Math.PI*2);g.fill();g.restore();
    if (!front) drawBall(g, at[0], at[1], BALL_R, st.spin);
    hoop(g, true);
    if (front) drawBall(g, at[0], at[1], BALL_R, st.spin);
    st.ballAt = at;
    fx.draw(g);
    scoreboard(g, view);
  }

  return {
    name: 'hoops', move, ask, resolve, resume, update, draw, backdrop,
    focus: { x: 1010, min: 980 },   // a narrow screen keeps the shooter and the hoop in view
    /** Tests only: hold the shooter in shot pose 0 to 3 (null lets go). */
    pose(n) { st.posed = n == null ? null : clamp(n, 0, 3); },
    stats: () => [['Points', st.points], ['Baskets', `${st.made}/${st.tries}`]],
    /** What the records are made of: the shooting streak and the baskets made in this round (play.js saves them). */
    records: () => ({ run: st.run, made: st.made }),
    state: () => ({ player: [SHOOTER.x, SHOOTER.y], phase: st.phase, shot: st.shot ? st.shot.kind : '', shotT: st.shot ? Math.round(st.shot.t * 1000) : 0, last: st.last, ball: st.ballAt.map(Math.round), rim: [RIM.x, RIM.y],
      points: st.points, best: Math.max(st.run, counters.hoopsStreak || 0), made: st.made, tries: st.tries, run: st.run, swishes: st.swishes, rimOuts: st.rimOuts, recoveries: st.recoveries, net: st.net, posed: st.posed,
      court: court.id, uniform: uniform.id, ballItem: ball.id, colors: { floor: court.colors[0], jersey: uniform.colors[0], ball: ball.colors[0] },
      art: { court: art.has(courtArt), ball: art.has(ballArt), hoop: art.has('hoops-hoop'), player: art.has('hoops-player') } }),
  };
}

/** A color made lighter (amount > 0) or darker (amount < 0). */
function shade(hex, amount) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const f = (v) => Math.round(clamp(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount, 0, 255)).toString(16).padStart(2, '0');
  return `#${f(parseInt(m[1], 16))}${f(parseInt(m[2], 16))}${f(parseInt(m[3], 16))}`;
}

