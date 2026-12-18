// Home Run Derby: the pitcher throws a ball carrying a fact; a correct answer is the swing that hits it.
// The math decides the hit: the scene only shows what play.js tells it (hit, miss or a helped hit).
import { W, H, clamp, lerp, easeOut, rr, label, factTag, Particles, kid, crowd, SKIN } from './draw.js';
import { item } from './rewards.js';

const SHIRTS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

// Batter artwork: four 512 px frames drawn in a 420 box. GRIP is where the hands are in each frame (frame pixels), the
// angle the bat points (radians, 0 = toward the pitcher), and whether the bat is behind the batter in that frame.
const BATTER = { x: 170, y: 430, size: 420, k: 420 / 512 };
const GRIP = [
  { x: 186, y: 190, a: -1.85, behind: true },    // ready: bat up over the back shoulder
  { x: 264, y: 262, a: 2.75, behind: true },     // swing start: bat trailing behind
  { x: 366, y: 240, a: 0.12, behind: false },    // contact: bat level, out in front
  { x: 352, y: 158, a: -2.5, behind: true },     // follow-through: bat wrapped around
];

export function createDerby({ profile, art, reduced }) {
  const stadium = item(profile.equipped.stadium) || item('stadium-sandlot');
  const bat = item(profile.equipped.bat) || item('bat-wood');
  const jersey = item(profile.equipped.jersey) || item('jersey-blue');
  const night = stadium.id === 'stadium-night' || stadium.id === 'stadium-dome';
  const fx = new Particles();
  const st = { t: 0, fact: null, phase: 'idle', pt: 0, hold: 0, swing: -1, cheer: 0, ball: { x: 1040, y: 500, r: 14, show: false }, fly: null, runs: 0, homers: 0, pitches: 0, flash: 0, windup: 0 };
  const speed = reduced ? 3 : 1;
  let PITCH = { x: 1046, y: 492 };
  const ZONE = { x: 540, y: 640 };
  // Pitcher artwork: a square box with the feet on the mound of the stadium picture (or of the drawn field).
  const onArtField = () => art.has(stadium.id.replace('stadium-', 'derby-stadium-'));
  const PITCHER = { get x() { return onArtField() ? 786 : 965; }, get y() { return onArtField() ? 286 : 336; }, size: 240, hand: [0.03, 0.35] };

  function ask(fact) {
    st.fact = fact; st.phase = 'pitch'; st.pt = 0; st.hold = 0; st.fly = null; st.swing = -1; st.pitches++; st.windup = 0;
    // With the stadium and pitcher artwork the mound and the throwing hand are in other places than in the drawn scene.
    PITCH = art.has('derby-pitcher') ? { x: PITCHER.x + PITCHER.hand[0] * PITCHER.size, y: PITCHER.y + PITCHER.hand[1] * PITCHER.size } : { x: 1046, y: 492 };
    st.ball.show = true; st.ball.x = PITCH.x; st.ball.y = PITCH.y; st.ball.r = 14;
  }

  /** type: 'hit' | 'miss' | 'assist'. Returns how long the play takes and the words for the banner. */
  function resolve({ type, tier = 0, fast = false }) {
    st.swing = 0; st.phase = 'swing';
    if (type !== 'miss') st.ball.show = true;
    const from = { x: st.ball.x, y: st.ball.y, r: st.ball.r };
    if (type === 'hit') {
      const homer = tier >= 1 || fast;
      st.fly = { kind: homer ? 'homer' : 'hit', t: 0, from, dur: (homer ? 2.1 : 1.5) / speed, to: homer ? { x: 1180 + Math.random() * 260, y: 150 } : { x: 900 + Math.random() * 380, y: 470 }, peak: homer ? 520 : 300, tier };
      st.runs += homer ? 2 + tier : 1; if (homer) st.homers++;
      st.cheer = 1;
      const names = ['HOME RUN!', 'HOME RUN!', 'MOON SHOT!', 'GRAND SLAM!'];
      return { ms: st.fly.dur * 1000 + 350, banner: homer ? names[tier] : 'BASE HIT!', sub: homer ? `+${2 + tier} runs` : '+1 run', homer, sound: homer ? ['crack', 'bigcheer'] : ['crack', 'cheer'] };
    }
    if (type === 'assist') {
      st.fly = { kind: 'bunt', t: 0, from, dur: 1.1 / speed, to: { x: 820, y: 700 }, peak: 60, tier: 0 };
      st.runs += 1; st.cheer = 0.5;
      return { ms: 1300 / speed, banner: 'YOU WORKED IT OUT!', sub: '+1 run', sound: ['crack', 'cheer'] };
    }
    st.fly = { kind: 'miss', t: 0, from, dur: 0.55 / speed, to: { x: 180, y: 700 }, peak: 0, tier: 0 };
    return { ms: 800 / speed, banner: '', sub: '', sound: ['whoosh', 'miss'] };
  }

  function update(dt, think) {
    st.t += dt; fx.update(dt);
    st.cheer = Math.max(0, st.cheer - dt * 0.45);
    st.flash = Math.max(0, st.flash - dt * 2);
    if (st.phase === 'pitch') {
      st.windup = Math.min(1, st.windup + dt * 2.2 * speed);
      // Relaxed pace: the ball floats in and waits. Arcade pace: it drifts closer as thinking time passes (think 0 to 1).
      const target = think === null ? 0.62 : 0.3 + 0.7 * think;
      st.pt += (target - st.pt) * Math.min(1, dt * (think === null ? 1.6 : 4) * speed);
      const p = st.pt, bob = reduced ? 0 : Math.sin(st.t * 2.4) * 10;
      st.ball.x = lerp(PITCH.x, ZONE.x, p); st.ball.y = lerp(PITCH.y, ZONE.y, p) - Math.sin(p * Math.PI) * 70 + bob;
      st.ball.r = lerp(14, 46, p);
    }
    if (st.swing >= 0) st.swing = Math.min(1, st.swing + dt * 4.5 * speed);
    if (st.fly) {
      const f = st.fly; f.t += dt;
      const lead = 0.12 / speed;
      if (f.t < lead && f.kind !== 'miss') {
        const u = f.t / lead;
        st.ball.x = lerp(f.from.x, ZONE.x, u); st.ball.y = lerp(f.from.y, ZONE.y, u); st.ball.r = lerp(f.from.r, 46, u);
      } else {
        const u = clamp((f.t - (f.kind === 'miss' ? 0 : lead)) / f.dur), e = easeOut(u);
        const sx = f.kind === 'miss' ? f.from.x : ZONE.x, sy = f.kind === 'miss' ? f.from.y : ZONE.y;
        st.ball.x = lerp(sx, f.to.x, e); st.ball.y = lerp(sy, f.to.y, e) - Math.sin(u * Math.PI) * f.peak;
        st.ball.r = f.kind === 'miss' ? lerp(f.from.r, 50, u) : lerp(46, f.kind === 'bunt' ? 22 : 9, e);
        if (!f.hit && f.kind !== 'miss') { f.hit = true; st.flash = 1; if (!reduced) fx.emit(ZONE.x, ZONE.y, 18, { colors: ['#fff', '#fde047'], speed: 520, life: 0.4, gravity: 0, size: 7 }); }
        if (f.kind !== 'miss' && !reduced && u < 0.95 && Math.random() < 0.7) fx.emit(st.ball.x, st.ball.y, 1, { colors: f.kind === 'homer' ? ['#fde047', '#fb923c', '#fff'] : ['#fff'], speed: 40, life: 0.5, gravity: 0, size: st.ball.r * 0.6 });
        if (u >= 1 && !f.done) {
          f.done = true; st.ball.show = false;
          if (f.kind === 'homer' && !reduced) for (let i = 0; i <= f.tier + 1; i++) fx.emit(f.to.x - 200 + i * 170, 130 + (i % 2) * 70, 46, { colors: ['#f43f5e', '#fde047', '#38bdf8', '#a3e635', '#fff'], speed: 380, life: 1.3, gravity: 160, size: 8, shape: 'star' });
        }
      }
    }
  }

  function backdrop(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    g.fillStyle = stadium.colors[0]; g.fillRect(0, 0, w, h);
  }

  function draw(g, view = { x0: 0, x1: W }) {
    const X0 = view.x0, XW = view.x1 - view.x0;
    if (!art.drawWide(g, stadium.id.replace('stadium-', 'derby-stadium-'), W, H, view)) {
      const sky = g.createLinearGradient(0, 0, 0, 420);
      sky.addColorStop(0, stadium.colors[0]); sky.addColorStop(1, night ? '#27315f' : '#e6f7ff');
      g.fillStyle = sky; g.fillRect(X0, 0, XW, 430);
      if (night) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(st.t + i)); g.fillRect((i * 197) % W, (i * 71) % 150, 4, 4); } g.globalAlpha = 1; }
      else { g.fillStyle = 'rgba(255,255,255,.9)'; for (const [cx, cy, s] of [[220, 90, 1], [1330, 70, 1.2], [820, 250, 0]]) if (s) { g.beginPath(); g.arc(cx, cy, 34 * s, 0, 7); g.arc(cx + 40 * s, cy + 6, 44 * s, 0, 7); g.arc(cx + 90 * s, cy, 32 * s, 0, 7); g.fill(); } }
      // light towers
      for (const x of [90, 1510]) { g.fillStyle = '#475569'; g.fillRect(x - 8, 60, 16, 230); g.fillStyle = night ? '#fef9c3' : '#e2e8f0'; rr(g, x - 60, 30, 120, 50, 10); g.fill(); if (night) { g.globalAlpha = 0.14; g.beginPath(); g.moveTo(x, 55); g.lineTo(x - 420, 900); g.lineTo(x + 420, 900); g.fill(); g.globalAlpha = 1; } }
      // stands and fans
      g.fillStyle = night ? '#1e293b' : '#64748b'; g.fillRect(X0, 230, XW, 200);
      crowd(g, 20 + Math.floor(X0 / 44) * 44, view.x1, 262, 4, st.t, reduced ? 0 : 0.15 + st.cheer, SHIRTS);
      // outfield wall
      g.fillStyle = '#14532d'; g.fillRect(X0, 400, XW, 46); g.fillStyle = '#fde047'; g.fillRect(X0, 400, XW, 7);
      // grass with mowing stripes
      g.fillStyle = stadium.colors[1]; g.fillRect(X0, 446, XW, 454);
      g.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 8; i += 2) g.fillRect(X0, 446 + i * 58, XW, 58);
      // infield dirt and base lines
      g.fillStyle = stadium.colors[2]; g.beginPath(); g.ellipse(520, 850, 780, 270, 0, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.moveTo(470, 820); g.lineTo(view.x1, 820 - (view.x1 - 470) * 0.186); g.stroke();
      g.fillStyle = stadium.colors[2]; g.beginPath(); g.ellipse(1080, 566, 92, 26, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(440, 806); g.lineTo(500, 806); g.lineTo(500, 826); g.lineTo(470, 846); g.lineTo(440, 826); g.closePath(); g.fill();
    }
    // jumbotron: the fact and the score, always drawn so the numbers stay readable over any artwork
    rr(g, 520, 22, 560, 196, 22); g.fillStyle = '#0f172a'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fde047'; g.stroke();
    label(g, st.fact ? `${st.fact.a} × ${st.fact.b}` : 'PLAY BALL!', 800, 96, 104, '#fde047');
    label(g, `RUNS ${st.runs}   HR ${st.homers}`, 800, 182, 38, '#e2e8f0');

    // pitcher
    const pitchArm = st.phase === 'pitch' ? lerp(-2.4, 0.5, easeOut(st.windup)) : 0.4;
    if (!art.draw(g, 'derby-pitcher', PITCHER.x, PITCHER.y, PITCHER.size, PITCHER.size, { frame: st.windup < 0.4 ? 0 : st.windup < 0.9 ? 1 : 2 })) {
      kid(g, 1090, 566, 0.52, { skin: SKIN[3], shirt: '#dc2626', cap: '#991b1b', face: -1, arm: pitchArm });
    }
    // batter
    const sw = st.swing < 0 ? 0 : easeOut(st.swing);
    const armA = lerp(-2.2, 0.6, sw);
    const sheet = `derby-batter-${jersey.id.replace('jersey-', '')}`;
    let hand, batA = lerp(-2.0, 0.75, sw);
    const frame = st.swing < 0 ? 0 : st.swing < 0.4 ? 1 : st.swing < 0.8 ? 2 : 3;
    // With batter artwork the bat goes behind the batter while it is held back, and follows the hands of each frame.
    const sheetOn = art.has(sheet), grip = sheetOn ? GRIP[frame] : null;
    const drawBat = () => {
      g.save(); g.translate(hand.x, hand.y); g.rotate(batA);
      if (!art.drawTrim(g, bat.id.replace('bat-', 'derby-bat-'), -16, -32, 236, 64)) {
        g.fillStyle = bat.colors[0]; rr(g, 0, -9, 90, 18, 8); g.fill(); rr(g, 70, -17, 170, 34, 17); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, 90, -12, 130, 8, 4); g.fill(); g.fillStyle = '#1f2937'; rr(g, -8, -11, 14, 22, 5); g.fill();
      }
      g.restore();
    };
    if (sheetOn) {
      hand = { x: BATTER.x + grip.x * BATTER.k, y: BATTER.y + grip.y * BATTER.k }; batA = grip.a;
      if (grip.behind) drawBat();
      art.draw(g, sheet, BATTER.x, BATTER.y, BATTER.size, BATTER.size, { frame });
      if (!grip.behind) drawBat();
    } else {
      hand = kid(g, 350, 832, 1.02, { skin: SKIN[0], shirt: jersey.colors[0], trim: jersey.colors[1], cap: jersey.colors[0], arm: armA, lean: lerp(-0.06, 0.1, sw), number: '12' });
      drawBat();
    }
    // ball and its fact tag
    if (st.ball.show) {
      const b = st.ball;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(b.x, Math.min(860, b.y + 170 - b.r), b.r * 0.9, b.r * 0.28, 0, 0, 7); g.fill();
      if (!art.draw(g, 'derby-ball', b.x - b.r, b.y - b.r, b.r * 2, b.r * 2)) {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.strokeStyle = '#94a3b8'; g.lineWidth = 3; g.stroke();
        g.strokeStyle = '#ef4444'; g.lineWidth = Math.max(2, b.r / 9);
        g.beginPath(); g.arc(b.x - b.r * 0.9, b.y, b.r * 0.8, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(b.x + b.r * 0.9, b.y, b.r * 0.8, Math.PI - 0.9, Math.PI + 0.9); g.stroke();
      }
      if (st.phase === 'pitch' && st.fact) factTag(g, `${st.fact.a} × ${st.fact.b}`, b.x, b.y - b.r - 44, 50);
    }
    if (st.flash > 0) { g.globalAlpha = st.flash * 0.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(ZONE.x, ZONE.y, 130 * (1.2 - st.flash), 0, 7); g.fill(); g.globalAlpha = 1; }
    fx.draw(g);
  }

  return {
    name: 'derby', ask, resolve, update, draw, backdrop,
    stats: () => [['Runs', st.runs], ['HR', st.homers]],
    state: () => ({ runs: st.runs, homers: st.homers, pitches: st.pitches, phase: st.phase, ballX: Math.round(st.ball.x), ballShown: st.ball.show, swing: st.swing, particles: fx.list.length, stadium: stadium.id, bat: bat.id, jersey: jersey.id }),
  };
}
