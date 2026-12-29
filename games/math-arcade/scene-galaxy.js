// Math Galaxy: an asteroid carries a fact toward the ship; a correct answer fires the energy blast that destroys it.
import { W, H, clamp, lerp, easeOut, rr, label, Particles, SKIN, HAIR } from './draw.js';
import { item } from './rewards.js';

export const SECTORS = [
  { name: 'Moon Orbit', sky: ['#0b1437', '#1e3a8a'], planet: '#cbd5e1', rock: '#94a3b8' },
  { name: 'Asteroid Belt', sky: ['#1a1033', '#5b21b6'], planet: '#f59e0b', rock: '#a8a29e' },
  { name: 'Ice Nebula', sky: ['#062a3a', '#0e7490'], planet: '#a5f3fc', rock: '#7dd3fc' },
  { name: 'Crystal Field', sky: ['#2a0a3a', '#be185d'], planet: '#f0abfc', rock: '#e879f9' },
  { name: 'Black Hole Edge', sky: ['#050510', '#3b0764'], planet: '#111827', rock: '#fb923c' },
];
export const PER_SECTOR = 8;
// Ship pictures are 720 x 540, drawn half size. `tip` is where the blast leaves the ship and `rear` the engine nozzle
// (picture pixels); `drawn` is the code-drawn ship.
const SHIPS = {
  'ship-comet': { tip: [707, 302], rear: [19, 290] },
  'ship-falcon': { tip: [704, 300], rear: [22, 290] },
  'ship-viper': { tip: [705, 297], rear: [22, 292] },
  'ship-titan': { tip: [702, 295], rear: [18, 284] },
  drawn: { tip: [740, 270], rear: [60, 270] },
};

export function createGalaxy({ profile, art, reduced }) {
  const ship = item(profile.equipped.ship) || item('ship-comet');
  const blaster = item(profile.equipped.blaster) || item('blaster-spark');
  const fx = new Particles(320);
  const speed = reduced ? 3 : 1;
  const stars = Array.from({ length: 90 }, (_, i) => ({ x: (i * 733) % W, y: (i * 389) % H, z: 1 + (i % 3) }));
  const shape = Array.from({ length: 11 }, (_, i) => 0.78 + ((i * 37) % 23) / 100);
  const st = { t: 0, fact: null, phase: 'idle', rock: { x: 1800, y: 430, r: 118, rot: 0, show: false, shake: 0 }, beam: 0, beamKind: '', ring: 0, warp: 0, shieldFlash: 0,
    sector: Math.min(SECTORS.length - 1, profile.counters.sectors || 0), inSector: 0, blasted: 0, shields: 3 };
  const SHIP = { x: 330, y: 470 };
  const shipArt = ship.id.replace('ship-', 'galaxy-ship-');
  let view = { x0: 0, x1: W, y0: 0 };
  /** Blast tip and engine nozzle, measured from the ship's center. */
  const points = () => { const p = art.has(shipArt) ? SHIPS[ship.id] || SHIPS.drawn : SHIPS.drawn; return { tx: p.tip[0] / 2 - 180, ty: p.tip[1] / 2 - 135, rx: p.rear[0] / 2 - 180, ry: p.rear[1] / 2 - 135 }; };
  // On a narrow screen the asteroid waits where it can be seen.
  const waitX = () => Math.min(1010, view.x1 - 180);

  function ask(fact) {
    st.fact = fact; st.phase = 'approach';
    st.rock = { x: view.x1 + 220, y: 330 + Math.random() * 240, r: 118, rot: Math.random() * 6, show: true, shake: 0, home: 0 };
  }

  function resolve({ type, tier = 0, drill = false }) {
    const r = st.rock;
    if (type === 'miss') {
      st.beam = 1; st.beamKind = 'wide'; r.shake = 1; st.shieldFlash = 1; st.phase = 'hold';
      return { ms: 800 / speed, banner: '', sub: '', sound: ['laser', 'shield'] };
    }
    st.beam = 1; st.beamKind = type === 'assist' ? 'soft' : tier >= 2 ? 'mega' : 'hit';
    st.impactAge=0; st.phase = 'boom'; r.show = false;
    const colors = [SECTORS[st.sector].rock, '#fde047', '#fb923c', '#fff', blaster.colors[0]];
    if (!reduced) {
      fx.emit(r.x, r.y, type === 'assist' ? 26 : 50 + tier * 22, { colors, speed: 520 + tier * 120, life: 1.1, gravity: 0, size: 12, shape: 'chunk' });
      fx.emit(r.x, r.y, 20 + tier * 10, { colors: ['#fff', '#fde047'], speed: 300, life: 0.7, gravity: 0, size: 9, shape: 'star' });
    }
    if (tier >= 1 && type === 'hit') st.ring = 1;
    // The same named fact again in its round (a drill, play.js) is blasted but not counted: "Blasted" on the score bar and
    // the end screen then agrees with the trophy counter, which does not count it either.
    if (!drill) { st.blasted++; st.inSector++; }
    let warped = false;
    if (!drill && st.inSector >= PER_SECTOR) {
      st.inSector = 0; st.shields = 3;
      if (st.sector < SECTORS.length - 1) { st.sector++; warped = true; st.warp = 1; }
    }
    const names = ['BLAST!', 'DOUBLE BLAST!', 'MEGA BLAST!', 'SUPERNOVA!'];
    return { ms: (warped ? 2100 : 1250) / speed, banner: warped ? `SECTOR ${st.sector + 1}: ${SECTORS[st.sector].name.toUpperCase()}` : type === 'assist' ? 'YOU WORKED IT OUT!' : names[tier], sub: warped ? 'Warp speed!' : tier >= 1 && type === 'hit' ? 'Power-up!' : '',
      sound: warped ? ['laser', 'boom', 'powerup'] : tier >= 1 && type === 'hit' ? ['laser', 'boom', 'powerup'] : ['laser', 'boom'], sector: st.sector, warped };
  }

  function update(dt, think) {
    st.t += dt; fx.update(dt);
    if (st.phase==='boom') st.impactAge += dt;
    st.beam = Math.max(0, st.beam - dt * 4 * speed); st.ring = Math.max(0, st.ring - dt * 1.4 * speed);
    st.warp = Math.max(0, st.warp - dt * 0.6 * speed); st.shieldFlash = Math.max(0, st.shieldFlash - dt * 2);
    const r = st.rock;
    r.rot += dt * 0.5; r.shake = Math.max(0, r.shake - dt * 2.5);
    if (st.phase === 'approach' || st.phase === 'hold') {
      // Relaxed pace: the asteroid drifts in and waits. Arcade pace: it keeps coming until it bumps the shield.
      const target = think === null ? waitX() : lerp(waitX() + 170, 640, think);
      r.x += (target - r.x) * Math.min(1, dt * 2.2 * speed);
      if (think !== null && think >= 1 && st.phase === 'approach') { st.phase = 'hold'; st.shieldFlash = 1; st.shields = Math.max(0, st.shields - 1); st.bumped = true; }
    }
    const drift = (reduced ? 20 : 90) + st.warp * 2600;
    for (const s of stars) { s.x -= dt * drift * s.z * 0.5; if (s.x < -10) { s.x = W + 10; s.y = Math.random() * H; } }
  }

  function backdrop(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, SECTORS[st.sector].sky[0]); sky.addColorStop(1, SECTORS[st.sector].sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
  }

  function draw(g, v = { x0: 0, x1: W, y0: 0 }) {
    view = v;
    const sec = SECTORS[st.sector];
    // Space has no landmarks: the picture covers everything visible and is never mirrored or repeated.
    if (st.sector < SECTORS.length - 1) art.want(`galaxy-bg-sector-${st.sector + 2}`);   // ready before the jump
    if (!art.drawCover(g, `galaxy-bg-sector-${st.sector + 1}`, W, H, view)) {
      // the sky gradient is the backdrop (it fills the whole screen); a planet for each sector
      g.fillStyle = sec.planet; g.beginPath(); g.arc(1320, 190, 130, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(1360, 220, 130, -1.2, 2.2); g.fill();
      if (st.sector === 4) { g.strokeStyle = '#fb923c'; g.lineWidth = 16; g.beginPath(); g.ellipse(1320, 190, 220, 54, -0.3, 0, 7); g.stroke(); }
      else { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(1270, 150, 34, 0, 7); g.arc(1350, 250, 20, 0, 7); g.fill(); }
    }
    const span = view.x1 - view.x0;
    for (const s of stars) { g.globalAlpha = 0.18 + s.z * 0.16; g.fillStyle = '#fff'; g.fillRect(view.x0 + (s.x / W) * span, (view.y0 || 0) + (s.y / H) * (H - (view.y0 || 0)), s.z + st.warp * 90 * s.z, s.z); }
    g.globalAlpha = 1;

    // ship (with its young pilot in the window)
    const bob = reduced ? 0 : Math.sin(st.t*1.7)*18;
    const sx = SHIP.x + (reduced ? 0 : 12*Math.sin(st.t*.9) - st.beam*24 + st.warp*54);
    const sy = SHIP.y + bob;
    const P = points(), onArt = art.has(shipArt), ex = sx + P.rx + 14, ey = sy + P.ry;
    // engine flame, from the nozzle of the ship that is showing
    if (!reduced) {
      g.save(); g.translate(ex,ey); g.scale(1,.26); g.globalCompositeOperation='lighter';
      const len=129 + 12*Math.sin(st.t*35) + st.warp*185 + st.beam*65;
      const jet=g.createRadialGradient(0,0,0,0,0,len);
      jet.addColorStop(0,'#fff'); jet.addColorStop(.18,'#a5f3fc'); jet.addColorStop(.42,'#0284c7bd'); jet.addColorStop(1,'#3b82f600');
      g.fillStyle=jet; g.fillRect(-len,-len,len*1.15,len*2);g.restore();
    }
    if (!art.draw(g, shipArt, sx - 180, sy - 135, 360, 270)) {
      g.fillStyle = ship.colors[1]; g.beginPath(); g.moveTo(sx - 110, sy - 20); g.lineTo(sx - 170, sy - 110); g.lineTo(sx - 40, sy - 30); g.fill(); g.beginPath(); g.moveTo(sx - 110, sy + 20); g.lineTo(sx - 170, sy + 110); g.lineTo(sx - 40, sy + 30); g.fill();
      g.fillStyle = ship.colors[0]; g.beginPath(); g.moveTo(sx + 175, sy); g.quadraticCurveTo(sx + 40, sy - 84, sx - 150, sy - 46); g.lineTo(sx - 150, sy + 46); g.quadraticCurveTo(sx + 40, sy + 84, sx + 175, sy); g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(sx + 10, sy - 34, 110, 12, -0.08, 0, 7); g.fill();
      g.fillStyle = '#bae6fd'; g.beginPath(); g.ellipse(sx + 34, sy - 6, 62, 40, 0, 0, 7); g.fill(); g.strokeStyle = '#0f172a'; g.lineWidth = 6; g.stroke();
      g.fillStyle = SKIN[0]; g.beginPath(); g.arc(sx + 34, sy + 2, 25, 0, 7); g.fill();
      g.fillStyle = HAIR; g.beginPath(); g.arc(sx + 34, sy - 5, 26, Math.PI * 1.05, Math.PI * 1.95); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(sx + 44, sy + 1, 4, 0, 7); g.fill(); g.strokeStyle = '#3b1d0f'; g.lineWidth = 3; g.beginPath(); g.arc(sx + 42, sy + 8, 8, 0.2, 2.2); g.stroke();
      g.fillStyle = blaster.colors[0]; rr(g, sx + 150, sy - 10, 44, 20, 8); g.fill();
    }
    // shield line (shown when bumped)
    if (st.shieldFlash > 0) { g.globalAlpha = st.shieldFlash * 0.7; g.strokeStyle = '#7dd3fc'; g.lineWidth = 12; g.beginPath(); g.arc(sx, sy, 260, -1.1, 1.1); g.stroke(); g.globalAlpha = 1; }

    // asteroid and its fact
    const r = st.rock;
    if (r.show) {
      const jx = r.shake ? Math.sin(st.t * 60) * 12 * r.shake : 0;
      g.save(); g.translate(r.x + jx, r.y);
      g.save(); g.rotate(reduced ? 0 : r.rot);
      if (!art.draw(g, 'galaxy-asteroid', -r.r, -r.r, r.r * 2, r.r * 2)) {
        g.fillStyle = sec.rock; g.beginPath();
        shape.forEach((k, i) => { const a = (i / shape.length) * Math.PI * 2; g.lineTo(Math.cos(a) * r.r * k, Math.sin(a) * r.r * k); });
        g.closePath(); g.fill(); g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke();
        g.fillStyle = 'rgba(0,0,0,.16)'; for (const [cx, cy, cr] of [[-40, -34, 22], [44, 30, 16], [-24, 50, 12], [52, -44, 10]]) { g.beginPath(); g.arc(cx, cy, cr, 0, 7); g.fill(); }
      }
      g.restore();
      if (st.fact) { rr(g, -147, -57, 294, 114, 25); g.fillStyle = 'rgba(15,23,42,.82)'; g.fill(); label(g, st.fact, 0, 4, 65, '#fff'); }
      g.restore();
    }
    // energy blast
    if (st.beam > 0) {
      const y2 = st.beamKind === 'wide' ? r.y - 190 : r.y, x2 = st.beamKind === 'wide' ? view.x1 + 40 : r.x;
      g.save(); g.globalAlpha = st.beam; g.lineCap = 'round'; g.shadowBlur=22; g.shadowColor=blaster.colors[0];
      g.strokeStyle = blaster.colors[0]; g.lineWidth = st.beamKind === 'mega' ? 44 : st.beamKind === 'soft' ? 12 : 24;
      g.beginPath(); g.moveTo(sx + P.tx, sy + P.ty); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = g.lineWidth / 3; g.beginPath(); g.moveTo(sx + P.tx, sy + P.ty); g.lineTo(x2, y2); g.stroke();
      g.restore();
    }
    // Hot fragments travel outward with independent spin and cool as they coast.
    if (!reduced && st.phase==='boom' && st.impactAge<1) {
      const age=st.impactAge;
      g.save();g.translate(r.x,r.y);
      for (let i=0;i<12;i++) {
        const a=i*2.4, radius=(80+age*(150+(i*57)%300)), side=(22+i%4*12)*(1-age*.65);
        g.save();g.translate(Math.cos(a)*radius,Math.sin(a)*radius);g.rotate(a+age*(i%2?4:-5));
        g.globalAlpha=1-age;art.draw(g,'galaxy-asteroid',-side/2,-side/2,side,side);g.restore();
      }
      const radius=50+age*260, flash=g.createRadialGradient(0,0,0,0,0,radius);
      flash.addColorStop(0,'#fff7cc');flash.addColorStop(.34,'#fb923c');flash.addColorStop(1,'#fb630000');
      g.globalCompositeOperation='lighter';g.globalAlpha=Math.max(0,1-age*2);g.fillStyle=flash;g.fillRect(-radius,-radius,2*radius,2*radius);g.restore();
    }
    if (st.ring > 0) { g.globalAlpha = st.ring; g.strokeStyle = '#fde047'; g.lineWidth = 14; g.beginPath(); g.arc(r.x, r.y, (1 - st.ring) * 460 + 60, 0, 7); g.stroke(); g.globalAlpha = 1; }
    fx.draw(g);
    // sector sign and progress lights
    const hx = Math.max(40, view.x0 + 24);
    rr(g, hx, 30, 470, 84, 22); g.fillStyle = 'rgba(15,23,42,.7)'; g.fill();
    label(g, `Sector ${st.sector + 1}: ${sec.name}`, hx + 24, 60, 34, '#e0f2fe', '', 'left');
    for (let i = 0; i < PER_SECTOR; i++) { g.fillStyle = i < st.inSector ? '#fde047' : 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(hx + 36 + i * 30, 94, 9, 0, 7); g.fill(); }
  }

  return {
    name: 'galaxy', ask, resolve, update, draw, backdrop, focus: { x: 505, min: 800 },
    stats: () => [['Sector', st.sector + 1], ['Blasted', st.blasted]],
    state: () => ({ sector: st.sector, inSector: st.inSector, blasted: st.blasted, shields: st.shields, phase: st.phase, rockX: Math.round(st.rock.x), rockShown: st.rock.show, particles: fx.list.length, ship: ship.id, blaster: blaster.id, bumped: !!st.bumped, tip: points(), art: { ship: art.has(shipArt), sector: art.has(`galaxy-bg-sector-${st.sector + 1}`), asteroid: art.has('galaxy-asteroid') } }),
  };
}

