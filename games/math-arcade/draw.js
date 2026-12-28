import { factText } from './engine.js';
// Shared canvas helpers for the three game scenes. Scenes draw in a 1600 × 900 space; play.js scales it to the screen.
export const W = 1600, H = 900;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const SKIN = ['#8d5524', '#6f4322', '#a0673c', '#5c3a1e', '#7a4a2a'];
export const HAIR = '#1c1008';

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
export function label(g, text, x, y, size, fill = '#fff', stroke = '', align = 'center') {
  if (text && typeof text === 'object') { if (text.op === 'div') { ldiv(g, text, x, y, size, fill, align); return; } text = factText(text); }
  g.font = `800 ${size}px "Baloo 2", "Fredoka", system-ui, sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = Math.max(4, size / 7); g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(text, x, y); }
  g.fillStyle = fill; g.fillText(text, x, y);
}
// A fact given as an object is drawn as a question: "7 × 8", or for division the long-division sign with the divisor
// outside and the dividend under the bar (D64). The answer is never drawn.
const ldivParts = (g, f, size) => { const dv = g.measureText(String(f.b)).width, dd = g.measureText(String(f.a)).width; return { dv, dd, gap: size * 0.16, curve: size * 0.3 }; };
function ldivWidth(g, f, size) { const p = ldivParts(g, f, size); return p.dv + p.gap + p.curve + p.dd + size * 0.12; }
function ldiv(g, f, x, y, size, fill, align) {
  g.font = `800 ${size}px "Baloo 2", "Fredoka", system-ui, sans-serif`;
  const p = ldivParts(g, f, size), w = ldivWidth(g, f, size);
  const x0 = align === 'left' || align === 'start' ? x : align === 'right' || align === 'end' ? x - w : x - w / 2;
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = fill; g.strokeStyle = fill;
  g.fillText(String(f.b), x0, y + size * 0.06);
  const bx = x0 + p.dv + p.gap, top = y - size * 0.62, bottom = y + size * 0.55;
  g.lineWidth = Math.max(3, size / 12); g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx, top); g.quadraticCurveTo(bx + p.curve * 1.3, (top + bottom) / 2, bx, bottom); g.stroke();
  g.beginPath(); g.moveTo(bx, top); g.lineTo(bx + p.curve + p.dd + size * 0.12, top); g.stroke();
  g.fillText(String(f.a), bx + p.curve, y + size * 0.1);
}
/** A fact tag: a rounded sign with big numbers, used on the ball, the asteroid and the race gate. */
export function factTag(g, text, x, y, size, bg = '#ffffff', fg = '#0f172a', ring = '#0f172a') {
  g.font = `800 ${size}px "Baloo 2", "Fredoka", system-ui, sans-serif`;
  const w = (text && typeof text === 'object' ? (text.op === 'div' ? ldivWidth(g, text, size) : g.measureText(factText(text)).width) : g.measureText(text).width) + size * 0.9, h = size * 1.5;
  rr(g, x - w / 2, y - h / 2, w, h, h / 2.6);
  g.fillStyle = bg; g.fill(); g.lineWidth = Math.max(4, size / 9); g.strokeStyle = ring; g.stroke();
  label(g, text, x, y + size * 0.06, size, fg);
}

export class Particles {
  constructor(max = 260) { this.list = []; this.max = max; }
  emit(x, y, n, { colors = ['#fff'], speed = 420, life = 0.9, gravity = 500, size = 9, spread = Math.PI * 2, angle = 0, shape = 'dot' } = {}) {
    for (let i = 0; i < n && this.list.length < this.max; i++) {
      const a = angle + (Math.random() - 0.5) * spread, v = speed * (0.35 + Math.random() * 0.65);
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.4), age: 0, g: gravity, size: size * (0.6 + Math.random() * 0.8), color: colors[i % colors.length], shape, spin: Math.random() * 6 });
    }
  }
  update(dt) {
    for (const p of this.list) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
    this.list = this.list.filter((p) => p.age < p.life);
  }
  draw(g) {
    for (const p of this.list) {
      g.globalAlpha = clamp(1 - p.age / p.life);
      g.fillStyle = p.color;
      if (p.shape === 'star') star(g, p.x, p.y, p.size, p.spin + p.age * 4);
      else if (p.shape === 'chunk') { g.save(); g.translate(p.x, p.y); g.rotate(p.spin + p.age * 5); g.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }
}
export function star(g, x, y, r, rot = 0) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  g.closePath(); g.fill();
}

/**
 * A simple cartoon kid, drawn with brown skin and dark hair. (x, y) is the feet, s the scale (1 is about 300 tall).
 * arm: angle of the front arm in radians (0 is straight out in front, negative is up); used for swinging and pitching.
 */
export function kid(g, x, y, s, { skin = SKIN[0], shirt = '#2563eb', trim = '#fff', pants = '#f8fafc', cap = '', face = 1, arm = -0.4, lean = 0, number = '' } = {}) {
  g.save(); g.translate(x, y); g.scale(s * face, s); g.rotate(lean);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // legs
  g.strokeStyle = pants; g.lineWidth = 34;
  g.beginPath(); g.moveTo(-22, -120); g.lineTo(-30, -14); g.moveTo(22, -120); g.lineTo(34, -14); g.stroke();
  g.fillStyle = '#111827'; rr(g, -56, -22, 52, 24, 10); g.fill(); rr(g, 12, -22, 56, 24, 10); g.fill();
  // body
  g.fillStyle = shirt; rr(g, -50, -232, 100, 124, 30); g.fill();
  g.fillStyle = trim; g.fillRect(-50, -132, 100, 10);
  if (number) label(g, number, 0, -178, 46, trim);
  // back arm
  g.strokeStyle = skin; g.lineWidth = 24;
  g.beginPath(); g.moveTo(-40, -214); g.lineTo(-58, -150); g.stroke();
  // head
  g.fillStyle = skin; g.beginPath(); g.arc(0, -276, 46, 0, 7); g.fill();
  g.beginPath(); g.arc(-44, -274, 10, 0, 7); g.fill();
  g.fillStyle = HAIR;
  if (cap) {
    g.beginPath(); g.arc(0, -292, 46, Math.PI * 0.98, Math.PI * 2.02); g.fill();
    g.fillStyle = cap; g.beginPath(); g.arc(0, -286, 49, Math.PI, 0); g.fill(); rr(g, 6, -294, 78, 16, 8); g.fill();
  } else {
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-36 + i * 12, -306 - Math.sin((i / 6) * Math.PI) * 14, 15, 0, 7); g.fill(); }
  }
  // face
  g.fillStyle = '#fff'; g.beginPath(); g.arc(18, -280, 9, 0, 7); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(20, -280, 5, 0, 7); g.fill();
  g.strokeStyle = '#3b1d0f'; g.lineWidth = 4; g.beginPath(); g.arc(18, -262, 13, 0.15, Math.PI * 0.75); g.stroke();
  // front arm
  g.strokeStyle = skin; g.lineWidth = 24;
  const hx = 40 + Math.cos(arm) * 78, hy = -208 + Math.sin(arm) * 78;
  g.beginPath(); g.moveTo(40, -208); g.lineTo(hx, hy); g.stroke();
  g.restore();
  // hand position in scene space (ignores lean, which is always small)
  return { x: x + (40 + Math.cos(arm) * 78) * s * face, y: y + (-208 + Math.sin(arm) * 78) * s };
}

/** A row of cheering fans: brown-skinned heads in bright shirts that bounce with `cheer` (0 to 1). */
export function crowd(g, x0, x1, y, rows, t, cheer, shirts) {
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let x = x0 + (r % 2) * 22; x < x1; x += 44, k++) {
      const bounce = Math.abs(Math.sin(t * 9 + k * 1.7)) * 14 * cheer;
      const yy = y + r * 34 - bounce;
      g.fillStyle = shirts[(k * 7 + r) % shirts.length]; rr(g, x - 15, yy, 30, 30, 9); g.fill();
      g.fillStyle = SKIN[(k * 3 + r) % SKIN.length]; g.beginPath(); g.arc(x, yy - 8, 12, 0, 7); g.fill();
      g.fillStyle = HAIR; g.beginPath(); g.arc(x, yy - 13, 12, Math.PI, 0); g.fill();
      if (cheer > 0.3 && k % 3 === 0) { g.strokeStyle = SKIN[(k * 3 + r) % SKIN.length]; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 12, yy + 4); g.lineTo(x - 20, yy - 20); g.moveTo(x + 12, yy + 4); g.lineTo(x + 20, yy - 20); g.stroke(); }
    }
  }
}
