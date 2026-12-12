// Exact math pictures, drawn from the numbers (never artwork). Green solid-dash = left wing, orange dotted = right wing,
// and every highlight also has a text label, so nothing depends on colour alone.
import { butterfly, fractionWords, lcm } from './math.js';

const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
export const C = { green: '#087A55', orange: '#B45309', navy: '#132B47', ink: '#16283B', gold: '#F4C65B', cream: '#FFF8E8', field: '#174D39', line: '#9AA7B5' };

/**
 * The teacher's Butterfly picture. opts: { hi: 'den'|'num'|'leftWing'|'rightWing'|'both'|null,
 *   left: product or null, right: product or null, symbol: '>'|'<'|'='|null, unknown: text for an empty box }
 * Each wing runs corner to corner, from the bottom of one fraction up to the top of the other; its product is
 * written ABOVE the fraction where the wing ends (the teacher's note: 28 above 4/6, 18 above 3/7).
 */
export function butterflySVG(L, R, o = {}) {
  const W = 640, H = 344, lx = 168, rx = 472, ty = 214, by = 296, bar = 232, top = 182, bot = 266;
  const hi = o.hi || null;
  // compact: nothing above the fractions yet, so leave out the product band (used by question prompts).
  const y0 = o.compact ? 140 : 0;
  const svg = s('svg', { viewBox: `0 ${y0} ${W} ${H - y0}`, class: 'bf-svg', role: 'img',
    'aria-label': `${fractionWords(L)} compared with ${fractionWords(R)}` + (o.left != null ? `. ${numberLabel(o.left)} above ${fractionWords(L)}` : '') + (o.right != null ? `. ${numberLabel(o.right)} above ${fractionWords(R)}` : '') + (o.symbol ? `. ${fractionWords(L)} ${o.symbol === '>' ? 'is greater than' : o.symbol === '<' ? 'is less than' : 'is equal to'} ${fractionWords(R)}` : '') });
  svg.append(s('defs', {},
    s('marker', { id: 'ah-g', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto' }, s('path', { d: 'M0 0L10 5L0 10z', fill: C.green })),
    s('marker', { id: 'ah-o', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: 'auto' }, s('path', { d: 'M0 0L10 5L0 10z', fill: C.orange }))));
  const leftOn = hi === 'leftWing' || hi === 'both' || o.left != null;
  const rightOn = hi === 'rightWing' || hi === 'both' || o.right != null;
  // A wing: a straight corner-to-corner line, shortened so it never covers a digit, arrow at the top number.
  const wing = (x1, y1, x2, y2, color, dash, marker, on, strong) => {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), k1 = 50 / len, k2 = 50 / len;
    return s('path', { d: `M${x1 + dx * k1} ${y1 + dy * k1} L${x2 - dx * k2} ${y2 - dy * k2}`, fill: 'none', stroke: color, 'stroke-width': strong ? 8 : 6,
      'stroke-dasharray': dash, 'stroke-linecap': 'round', 'marker-end': `url(#${marker})`, opacity: on ? 1 : 0.22, class: 'wing' });
  };
  svg.append(
    wing(rx, bot, lx, top, C.green, '18 10', 'ah-g', leftOn, hi === 'leftWing'),
    wing(lx, bot, rx, top, C.orange, '2 12', 'ah-o', rightOn, hi === 'rightWing'));
  const ring = (x, y, color, label) => s('g', {}, s('circle', { cx: x, cy: y, r: 34, fill: '#fff', stroke: color, 'stroke-width': 6 }),
    label ? s('text', { x, y: y + 58, 'font-size': 19, 'font-weight': 700, fill: color, 'text-anchor': 'middle', 'letter-spacing': '.1em' }, label) : null);
  if (hi === 'den') svg.append(ring(lx, by - 22, C.navy, 'BOTTOM'), ring(rx, by - 22, C.navy, 'BOTTOM'));
  if (hi === 'num') svg.append(ring(lx, ty - 22, C.navy), ring(rx, ty - 22, C.navy));
  if (hi === 'leftWing') svg.append(ring(lx, ty - 22, C.green), ring(rx, by - 22, C.green));
  if (hi === 'rightWing') svg.append(ring(rx, ty - 22, C.orange), ring(lx, by - 22, C.orange));
  const num = (x, y, v) => s('text', { x, y, 'font-size': 68, 'font-weight': 700, fill: C.ink, 'text-anchor': 'middle', class: 'bf-num' }, v);
  svg.append(num(lx, ty, L.n), num(lx, by, L.d), num(rx, ty, R.n), num(rx, by, R.d),
    s('path', { d: `M${lx - 44} ${bar} H${lx + 44} M${rx - 44} ${bar} H${rx + 44}`, stroke: C.ink, 'stroke-width': 6, 'stroke-linecap': 'round' }));
  // Above each fraction: its product once found, or the multiplication being worked on.
  const slot = (x, v, color, a, b, working) => {
    if (v != null) return s('g', { class: 'bf-prod' },
      s('text', { x, y: 86, 'font-size': 50, 'font-weight': 800, fill: color, 'text-anchor': 'middle' }, v),
      s('path', { d: `M${x - 36} 102 H${x + 36}`, stroke: color, 'stroke-width': 4, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' }),
      s('text', { x, y: 128, 'font-size': 17, 'font-weight': 700, fill: color, 'text-anchor': 'middle' }, `${a} × ${b}`));
    if (working) return s('g', {}, s('rect', { x: x - 62, y: 46, width: 124, height: 60, rx: 6, fill: '#fff', stroke: color, 'stroke-width': 3, 'stroke-dasharray': '7 6' }),
      s('text', { x, y: 88, 'font-size': 30, 'font-weight': 800, fill: color, 'text-anchor': 'middle' }, `${a} × ${b}`));
    return null;
  };
  svg.append(slot(lx, o.left, C.green, L.n, R.d, hi === 'leftWing'), slot(rx, o.right, C.orange, R.n, L.d, hi === 'rightWing'));
  // The butterfly's body: the symbol box.
  svg.append(s('rect', { x: 288, y: 206, width: 64, height: 64, rx: 8, fill: o.symbol ? C.gold : '#fff', stroke: C.navy, 'stroke-width': 3, 'stroke-dasharray': o.symbol ? null : '6 6' }),
    s('text', { x: 320, y: 255, 'font-size': 50, 'font-weight': 800, fill: C.navy, 'text-anchor': 'middle' }, o.symbol || (o.unknown ?? '')));
  return svg;
}
const numberLabel = (n) => String(n);

/** Two equal-length bars (same-size wholes). With `cut`, both are also cut into L.d × R.d tiny equal pieces. */
export function barsSVG(L, R, o = {}) {
  const W = 640, x0 = 20, w = 400, h = 46, common = L.d * R.d, p = butterfly(L, R);
  const rows = [[L, C.green, 'left'], [R, C.orange, 'right']];
  const svg = s('svg', { viewBox: `0 0 ${W} ${o.cut ? 210 : 190}`, class: 'bars-svg', role: 'img',
    'aria-label': `Two same-size bars. ${fractionWords(L)} shaded on top, ${fractionWords(R)} shaded below.` + (o.cut ? ` Both cut into ${common} equal tiny pieces: ${p.left} and ${p.right}.` : '') });
  rows.forEach(([f, color, side], i) => {
    const y = 26 + i * 86, g = s('g', {});
    for (let k = 0; k < f.d; k++) {
      g.append(s('rect', { x: x0 + (w * k) / f.d, y, width: w / f.d, height: h, fill: k < f.n ? color : '#fff', 'fill-opacity': k < f.n ? 0.85 : 1, stroke: C.navy, 'stroke-width': 2.5 }));
    }
    if (o.cut && common <= 90) for (let k = 1; k < common; k++) if (k % (common / f.d)) g.append(s('path', { d: `M${x0 + (w * k) / common} ${y + 4} V${y + h - 4}`, stroke: k * f.d < f.n * common ? '#fff' : C.line, 'stroke-width': 1 }));
    g.append(s('rect', { x: x0, y, width: w, height: h, fill: 'none', stroke: C.navy, 'stroke-width': 3.5 }));
    const lbl = o.cut ? `${f.n}/${f.d} = ${side === 'left' ? p.left : p.right}/${common}` : `${f.n}/${f.d}`;
    g.append(s('text', { x: x0 + w + 18, y: y + 32, 'font-size': 26, 'font-weight': 700, fill: color }, lbl));
    svg.append(g);
  });
  svg.append(s('text', { x: x0, y: o.cut ? 200 : 182, 'font-size': 17, fill: C.ink }, o.cut ? `Same-size wholes, both cut into ${common} equal pieces` : 'Same-size wholes'));
  return svg;
}

/** Equal groups for a multiplication: `rows` rows of `per` dots, with the skip-count at the end of each row. */
export function groupsSVG(rows, per, color = C.green) {
  const gap = 30, r = 10, W = 90 + per * gap + 70, H = rows * 34 + 24;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'groups-svg', role: 'img', 'aria-label': `${rows} rows of ${per} dots: ${rows * per} in all` });
  for (let i = 0; i < rows; i++) {
    const y = 22 + i * 34;
    svg.append(s('text', { x: 6, y: y + 6, 'font-size': 16, fill: C.ink }, `row ${i + 1}`));
    for (let j = 0; j < per; j++) svg.append(s('circle', { cx: 80 + j * gap, cy: y, r, fill: color }));
    svg.append(s('text', { x: 80 + per * gap + 4, y: y + 7, 'font-size': 20, 'font-weight': 700, fill: C.ink }, (i + 1) * per));
  }
  return svg;
}

/** Why "count the missing pieces" fails: the missing pieces are different sizes. */
export function missingSVG(L, R) {
  const W = 640, x0 = 20, w = 400, h = 46, m = lcm(L.d, R.d);
  const svg = s('svg', { viewBox: `0 0 ${W} 214`, class: 'bars-svg', role: 'img',
    'aria-label': `Same-size bars. ${fractionWords(L)} is missing ${fractionWords({ n: L.d - L.n, d: L.d })}. ${fractionWords(R)} is missing ${fractionWords({ n: R.d - R.n, d: R.d })}.` });
  svg.append(s('defs', {}, s('pattern', { id: 'hatch', width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('path', { d: 'M0 0V10', stroke: C.navy, 'stroke-width': 3 }))));
  [[L, C.green], [R, C.orange]].forEach(([f, color], i) => {
    const y = 22 + i * 88;
    for (let k = 0; k < f.d; k++) svg.append(s('rect', { x: x0 + (w * k) / f.d, y, width: w / f.d, height: h, fill: k < f.n ? color : 'url(#hatch)', 'fill-opacity': k < f.n ? 0.85 : 0.5, stroke: C.navy, 'stroke-width': 2.5 }));
    svg.append(s('rect', { x: x0, y, width: w, height: h, fill: 'none', stroke: C.navy, 'stroke-width': 3.5 }),
      s('text', { x: x0 + w + 16, y: y + 22, 'font-size': 20, 'font-weight': 700, fill: color }, `${f.n}/${f.d}`),
      s('text', { x: x0 + w + 16, y: y + 44, 'font-size': 16, fill: C.ink }, `missing ${f.d - f.n} = ${(f.d - f.n) * (m / f.d)}/${m}`));
  });
  svg.append(s('text', { x: x0, y: 206, 'font-size': 17, fill: C.ink }, 'Striped = missing. Same-size wholes; the missing pieces are not the same size.'));
  return svg;
}

/** Decorative placeholder for artwork that has not been supplied. Abstract field geometry only, never a person. */
export function placeholderSVG(id, ratio) {
  const [w, h] = ratio.split(':').map(Number), W = 400, H = Math.round((400 * h) / w);
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ph-svg', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid slice' },
    s('defs', {}, s('pattern', { id: `mow-${id}`, width: 40, height: 40, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' },
      s('rect', { width: 20, height: 40, fill: '#1B5640' }), s('rect', { x: 20, width: 20, height: 40, fill: '#174D39' }))),
    s('rect', { width: W, height: H, fill: `url(#mow-${id})` }),
    s('path', { d: `M${W / 2} ${H * 0.92} L${W * 0.2} ${H * 0.55} L${W / 2} ${H * 0.18} L${W * 0.8} ${H * 0.55} Z`, fill: 'none', stroke: '#FFF8E8', 'stroke-opacity': 0.35, 'stroke-width': 3 }),
    s('circle', { cx: W / 2, cy: H * 0.55, r: Math.min(W, H) * 0.06, fill: '#B98A55', 'fill-opacity': 0.45 }),
    s('path', { d: `M0 ${H * 0.92} Q ${W / 2} ${H * 0.5} ${W} ${H * 0.92}`, fill: 'none', stroke: '#B98A55', 'stroke-opacity': 0.35, 'stroke-width': 10 }));
}

/* ---------- models for Innings 1-6, 8 and 9 (all exact, all drawn from the numbers) ---------- */
const frLabel = (f) => `${f.n}/${f.d}`;

/**
 * One bar = one whole, cut into f.d equal parts with f.n shaded.
 * o: { color, cut: k (each part cut into k smaller equal parts), label: text at the right, w, h, ghost: shade nothing }
 */
export function barSVG(f, o = {}) {
  const x0 = 20, w = o.w || 480, h = o.h || 64, color = o.color || C.green, H = h + 34, W = o.label === false ? x0 * 2 + w : 640;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bar-svg', role: 'img',
    'aria-label': o.aria || `A bar cut into ${f.d} equal parts with ${f.n} shaded` + (o.cut > 1 ? `, each part cut into ${o.cut} smaller equal parts` : '') });
  for (let k = 0; k < f.d; k++) svg.append(s('rect', { x: x0 + (w * k) / f.d, y: 10, width: w / f.d, height: h, fill: k < f.n && !o.ghost ? color : '#fff', 'fill-opacity': 0.88, stroke: C.navy, 'stroke-width': 3 }));
  if (o.cut > 1) for (let k = 1; k < f.d * o.cut; k++) if (k % o.cut) svg.append(s('path', { d: `M${x0 + (w * k) / (f.d * o.cut)} 14 V${10 + h - 4}`, stroke: k < f.n * o.cut ? '#fff' : C.line, 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
  svg.append(s('rect', { x: x0, y: 10, width: w, height: h, fill: 'none', stroke: C.navy, 'stroke-width': 4 }));
  if (o.label !== false) svg.append(s('text', { x: x0 + w + 20, y: 10 + h / 2 + 11, 'font-size': 32, 'font-weight': 700, fill: color === C.orange ? C.orange : C.ink }, o.label || ''));
  return svg;
}

/** Several bars of the SAME length stacked (same-size wholes), each with its own label. rows: [{ f, color, cut, label }] */
export function stackSVG(rows, o = {}) {
  const W = 640, x0 = 20, W0 = 440, h = 50, gap = 30, H = rows.length * (h + gap) + (o.note ? 34 : 6);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars-svg', role: 'img',
    'aria-label': o.aria || 'Same-size bars: ' + rows.map((r) => `${fractionWords(r.f)} shaded`).join('; ') });
  rows.forEach((r, i) => {
    const y = 8 + i * (h + gap), f = r.f, color = r.color || (i ? C.orange : C.green), w = r.w || W0;
    for (let k = 0; k < f.d; k++) svg.append(s('rect', { x: x0 + (w * k) / f.d, y, width: w / f.d, height: h, fill: k < f.n ? color : '#fff', 'fill-opacity': 0.86, stroke: C.navy, 'stroke-width': 2.5 }));
    if (r.cut > 1) for (let k = 1; k < f.d * r.cut; k++) if (k % r.cut) svg.append(s('path', { d: `M${x0 + (w * k) / (f.d * r.cut)} ${y + 4} V${y + h - 4}`, stroke: k < f.n * r.cut ? '#fff' : C.line, 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
    svg.append(s('rect', { x: x0, y, width: w, height: h, fill: 'none', stroke: C.navy, 'stroke-width': 3.5 }),
      s('text', { x: x0 + w + 18, y: y + 34, 'font-size': 28, 'font-weight': 700, fill: color }, r.label ?? frLabel(f)));
  });
  if (o.note) svg.append(s('text', { x: x0, y: H - 8, 'font-size': 18, fill: C.ink }, o.note));
  return svg;
}

/** A circle cut into f.d equal sectors with f.n shaded. */
export function circleSVG(f, o = {}) {
  const R = 120, cx = 160, cy = 140;
  const svg = s('svg', { viewBox: '0 0 320 280', class: 'circle-svg', role: 'img', 'aria-label': `A circle cut into ${f.d} equal parts with ${f.n} shaded` });
  for (let k = 0; k < f.d; k++) {
    const a0 = (2 * Math.PI * k) / f.d - Math.PI / 2, a1 = (2 * Math.PI * (k + 1)) / f.d - Math.PI / 2;
    const p = `M${cx} ${cy} L${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)} A${R} ${R} 0 ${f.d === 1 ? 1 : 0} 1 ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)} Z`;
    svg.append(s('path', { d: p, fill: k < f.n ? (o.color || C.green) : '#fff', 'fill-opacity': 0.88, stroke: C.navy, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  }
  svg.append(s('circle', { cx, cy, r: R, fill: 'none', stroke: C.navy, 'stroke-width': 4 }));
  return svg;
}

/** A bar cut into parts of the given relative widths (used to show parts that are NOT equal). */
export function partsSVG(widths, o = {}) {
  const W = 640, x0 = 20, w = 480, h = 64, total = widths.reduce((a, b) => a + b, 0);
  const equal = widths.every((x) => x === widths[0]);
  const svg = s('svg', { viewBox: `0 0 ${W} 100`, class: 'bar-svg', role: 'img', 'aria-label': `A bar cut into ${widths.length} parts that are ${equal ? 'all the same size' : 'not the same size'}` });
  let x = x0;
  widths.forEach((wd, i) => {
    const pw = (w * wd) / total;
    svg.append(s('rect', { x, y: 10, width: pw, height: h, fill: o.shadeFirst && i === 0 ? C.green : '#fff', 'fill-opacity': 0.85, stroke: C.navy, 'stroke-width': 3 }));
    if (o.measure) svg.append(s('text', { x: x + pw / 2, y: 96, 'font-size': 16, 'font-weight': 700, fill: C.ink, 'text-anchor': 'middle' }, `${wd}`));
    x += pw;
  });
  svg.append(s('rect', { x: x0, y: 10, width: w, height: h, fill: 'none', stroke: C.navy, 'stroke-width': 4 }));
  return svg;
}

export const NL = { W: 640, x0: 50, x1: 590 };
/**
 * Number line from 0 to 1 cut into d equal jumps. o: { point: k (a dot at k/d), labels: 'ends'|'all'|'none',
 *   jumps: n (arcs over the first n jumps), tick: k (gold ring on tick k), color, second: { d, point, labels } (a second line below) }
 */
export function numberLineSVG(d, o = {}) {
  const lines = [{ d, point: o.point, labels: o.labels || 'ends', jumps: o.jumps, color: o.color || C.green }];
  if (o.second) lines.push({ color: C.orange, labels: 'ends', ...o.second });
  const H = lines.length * 120 + 6, { x0, x1 } = NL;
  const svg = s('svg', { viewBox: `0 0 ${NL.W} ${H}`, class: 'nl-svg', role: 'img',
    'aria-label': lines.map((L) => `Number line from 0 to 1 cut into ${L.d} equal jumps` + (L.point != null ? `, with a point at ${fractionWords({ n: L.point, d: L.d })}` : '')).join('. ') });
  lines.forEach((L, i) => {
    const y = 60 + i * 120, X = (k) => x0 + ((x1 - x0) * k) / L.d;
    svg.append(s('path', { d: `M${x0 - 20} ${y} H${x1 + 20}`, stroke: C.navy, 'stroke-width': 4, 'stroke-linecap': 'round' }));
    for (let k = 0; k <= L.d; k++) {
      const end = k === 0 || k === L.d;
      svg.append(s('path', { d: `M${X(k)} ${y - (end ? 18 : 13)} V${y + (end ? 18 : 13)}`, stroke: C.navy, 'stroke-width': end ? 4 : 3 }));
      const lab = k === 0 ? '0' : k === L.d ? '1' : L.labels === 'all' ? `${k}/${L.d}` : null;
      if (lab && L.labels !== 'none') svg.append(s('text', { x: X(k), y: y + 46, 'font-size': lab.length > 1 ? 22 : 26, 'font-weight': 700, fill: C.ink, 'text-anchor': 'middle' }, lab));
    }
    if (L.jumps) for (let k = 0; k < L.jumps; k++) {
      svg.append(s('path', { d: `M${X(k) + 4} ${y - 16} Q ${(X(k) + X(k + 1)) / 2} ${y - 52} ${X(k + 1) - 4} ${y - 16}`, fill: 'none', stroke: L.color, 'stroke-width': 3.5 }),
        s('text', { x: (X(k) + X(k + 1)) / 2, y: y - 46, 'font-size': 17, 'font-weight': 700, fill: L.color, 'text-anchor': 'middle' }, k + 1));
    }
    if (o.tick != null && i === 0) svg.append(s('circle', { cx: X(o.tick), cy: y, r: 16, fill: 'none', stroke: C.gold, 'stroke-width': 5 }));
    if (L.point != null) svg.append(s('circle', { cx: X(L.point), cy: y, r: 12, fill: L.color, stroke: '#fff', 'stroke-width': 3 }));
  });
  if (o.align != null && lines.length === 2) {
    const x = x0 + (x1 - x0) * o.align;
    svg.append(s('path', { d: `M${x} 34 V${H - 22}`, stroke: C.gold, 'stroke-width': 4, 'stroke-dasharray': '8 6' }));
  }
  return svg;
}

/** A large stacked fraction, with the top or bottom number ringed: used for numerator and denominator pictures. */
export function fractionPic(f, hi) {
  const svg = s('svg', { viewBox: '0 0 300 220', class: 'frac-pic', role: 'img', 'aria-label': `The fraction ${fractionWords(f)}` + (hi ? `, with the ${hi === 'top' ? 'top' : 'bottom'} number circled` : '') });
  if (hi) svg.append(s('circle', { cx: 150, cy: hi === 'top' ? 62 : 162, r: 46, fill: '#fff', stroke: C.gold, 'stroke-width': 8 }));
  svg.append(s('text', { x: 150, y: 88, 'font-size': 76, 'font-weight': 700, fill: C.ink, 'text-anchor': 'middle' }, f.n),
    s('path', { d: 'M100 112 H200', stroke: C.ink, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    s('text', { x: 150, y: 188, 'font-size': 76, 'font-weight': 700, fill: C.ink, 'text-anchor': 'middle' }, f.d));
  return svg;
}

/** Big plain math text, e.g. "5 > 2" or "4 × 7 = 28", with an optional highlighted part. */
export function mathTextSVG(parts, label) {
  const svg = s('svg', { viewBox: '0 0 520 130', class: 'mt-svg', role: 'img', 'aria-label': label });
  const t = s('text', { x: 260, y: 88, 'font-size': 72, 'font-weight': 800, fill: C.ink, 'text-anchor': 'middle' });
  for (const p of parts) t.append(typeof p === 'string' ? s('tspan', {}, p) : s('tspan', { fill: C.green, 'text-decoration': 'underline' }, p.hi));
  svg.append(t);
  return svg;
}
