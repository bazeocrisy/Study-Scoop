// Artwork slots. asset-manifest.json lists every picture the arcade can use, with a stable file name and size.
// While a slot is "pending" the games draw their own temporary picture; when the final file is put in art/ and its
// status is set to "installed", the same place shows the artwork. No layout or game code changes.

const images = new Map();   // id -> { img, meta, ready }
const tints = new Map();
let manifest = null;

/**
 * A picture list of any shape becomes a safe one: only entries that are objects with an id and a file name are kept.
 * Anything else ({}, [], { assets: null }, a list holding null or a number) gives no pictures, never an error.
 */
export function cleanManifest(data) {
  const list = data && typeof data === 'object' && Array.isArray(data.assets) ? data.assets : [];
  const ok = (m) => !!m && typeof m === 'object' && !Array.isArray(m) && typeof m.id === 'string' && m.id !== '' && typeof m.file === 'string' && m.file !== '';
  return { assets: list.filter(ok) };
}
/** Never rejects: with no usable picture list the games draw their own pictures. */
export async function loadManifest() {
  if (manifest) return manifest;
  let data = null;
  try {
    const res = await fetch(new URL('./asset-manifest.json', import.meta.url));
    data = await res.json();
  } catch { data = null; }
  if (manifest) return manifest;   // another call finished first
  manifest = cleanManifest(data);
  for (const meta of manifest.assets) {
    if (meta.status !== 'installed') continue;
    try { images.set(meta.id, { img: null, meta, ready: false, href: new URL(`./${meta.file}`, import.meta.url).href }); } catch { /* a file name that is not an address: no picture */ }
  }
  return manifest;
}
// A picture that failed to load is asked for once more, the next time something needs it, after this long.
export const RETRY_AFTER_MS = 5000;
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let inFlight = 0;
/** One more try for a picture that failed, once the delay has passed (a brief network drop should not last all session). */
function revive(e) {
  if (e && e.failed && !e.retried && clock() - e.failedAt >= RETRY_AFTER_MS) { e.retried = true; e.failed = false; e.ready = false; e.img = null; }
}
/**
 * The entry for a picture. A picture is downloaded the first time something asks for it, so a learner's device only
 * fetches what is on screen (the equipped stadium, not all four).
 */
function get(id) {
  const e = images.get(id);
  revive(e);
  if (e && !e.img) {
    const img = e.img = new Image();
    inFlight++;
    img.onload = () => { e.ready = true; inFlight--; };
    img.onerror = () => { e.ready = false; e.failed = true; e.failedAt = clock(); inFlight--; };
    img.src = e.href;
  }
  return e;
}
/** Start fetching a picture that will be needed soon (the next sector's background). */
export const want = (id) => { get(id); };
/** True while a picture that was asked for is still on its way. */
export const loading = () => inFlight > 0;
export const has = (id) => !!get(id)?.ready;
/** The address of an installed picture for an <img> (it need not have finished loading); '' while pending or if it failed. */
export const url = (id) => { const e = images.get(id); revive(e); return e && !e.failed ? e.href : ''; };

/** Draw an installed picture into the box; returns false when the slot is still pending (the caller draws its own). */
export function draw(g, id, x, y, w, h, { frame = 0, tint = '' } = {}) {
  const e = get(id);
  if (!e || !e.ready) return false;
  let src = e.img;
  if (tint) src = tinted(id, tint) || src;
  const f = e.meta.frames;
  if (f) g.drawImage(src, (frame % f.count) * f.frameWidth, 0, f.frameWidth, e.meta.height, x, y, w, h);
  else g.drawImage(src, x, y, w, h);
  return true;
}
/**
 * A neutral (white or gray) picture recolored with a paint color, keeping its shading and transparency. Only pixels
 * that are close to gray and not dark are painted, so a driver's skin, a colored jacket, windows, lights and tires keep
 * their own colors. A slot may also list `noTint` boxes ([x, y, width, height] in picture pixels) that are never
 * painted (the driver, whose eyes and teeth are white).
 */
function tinted(id, color) {
  const key = `${id}|${color}`;
  if (tints.has(key)) return tints.get(key);
  const e = get(id);
  try {
    const c = document.createElement('canvas');
    c.width = e.img.naturalWidth; c.height = e.img.naturalHeight;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(e.img, 0, 0);
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
    const paint = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [239, 68, 68];
    const data = x.getImageData(0, 0, c.width, c.height), d = data.data, skip = e.meta.noTint || [];
    for (let i = 0, px = 0; i < d.length; i += 4, px++) {
      if (!d[i + 3]) continue;
      const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
      // weight: 1 for light gray and white, fading out as the pixel gets colorful or dark
      const w = Math.max(0, Math.min(1, (0.2 - (hi ? (hi - lo) / hi : 0)) / 0.1)) * Math.max(0, Math.min(1, (hi - 80) / 60));
      if (!w) continue;
      const px0 = px % c.width, py0 = (px - px0) / c.width;
      if (skip.some(([bx, by, bw, bh]) => px0 >= bx && px0 < bx + bw && py0 >= by && py0 < by + bh)) continue;
      for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * (1 - w) + (d[i + k] * paint[k] / 255) * w);
    }
    x.putImageData(data, 0, 0);
    tints.set(key, c);
    return c;
  } catch { tints.set(key, null); return null; }
}

/** The part of a picture that is not empty (its bounds), found once. */
const trims = new Map();
function trimOf(id) {
  if (trims.has(id)) return trims.get(id);
  const e = get(id);
  let box = [0, 0, e.img.naturalWidth, e.img.naturalHeight];
  try {
    const c = document.createElement('canvas'); c.width = box[2]; c.height = box[3];
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(e.img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= x0) box = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  } catch { /* keep the whole picture */ }
  trims.set(id, box);
  return box;
}
/** Draw only the filled part of a picture into the box (for a picture with empty margins, such as a bat). */
export function drawTrim(g, id, x, y, w, h) {
  const e = get(id);
  if (!e || !e.ready) return false;
  const [sx, sy, sw, sh] = trimOf(id);
  g.drawImage(e.img, sx, sy, sw, sh, x, y, w, h);
  return true;
}
/** The picture's own top edge, stretched upward, fills any space above the scene (a tall, narrow screen). */
function skyAbove(g, img, x, w, view, srcW = img.naturalWidth) {
  if (!(view.y0 < -1)) return;
  g.drawImage(img, 0, 0, srcW, 2, x, view.y0, w, -view.y0 + 1);
}
/**
 * A 16:9 background with landmarks the game draws on (a ball field). The picture fills the scene; on a screen wider
 * than 16:9 the space on either side shows the picture mirrored and dimmed, so the landmarks stay where they are.
 */
export function drawWide(g, id, W, H, view) {
  const e = get(id);
  if (!e || !e.ready) return false;
  g.drawImage(e.img, 0, 0, W, H);
  skyAbove(g, e.img, 0, W, view);
  for (const side of [-1, 1]) {
    const need = side < 0 ? -view.x0 : view.x1 - W;
    if (need <= 1) continue;
    g.save();
    g.beginPath(); g.rect(side < 0 ? view.x0 : W, view.y0 || 0, need, H - (view.y0 || 0)); g.clip();
    g.translate(side < 0 ? 0 : 2 * W, 0); g.scale(-1, 1);
    g.drawImage(e.img, 0, 0, W, H);
    skyAbove(g, e.img, 0, W, view);
    g.restore();
    const edge = side < 0 ? 0 : W, far = side < 0 ? view.x0 : view.x1;
    const shade = g.createLinearGradient(edge, 0, far, 0); shade.addColorStop(0, 'rgba(8,12,30,0)'); shade.addColorStop(1, 'rgba(8,12,30,.45)');
    g.fillStyle = shade; g.fillRect(Math.min(edge, far), view.y0 || 0, Math.abs(far - edge), H - (view.y0 || 0));
  }
  return true;
}
/**
 * A background with no landmarks (open space): the picture is never mirrored or repeated. On a screen wider than the
 * picture it is enlarged, keeping its shape, until it covers everything visible (its top and bottom edges are cropped).
 */
export function drawCover(g, id, W, H, view) {
  const e = get(id);
  if (!e || !e.ready) return false;
  const top = Math.min(0, view.y0 || 0), vw = view.x1 - view.x0, vh = H - top;
  const k = Math.max(1, vw / W, vh / H), w = W * k, h = H * k;
  // centered on the scene's middle, but never leaving a gap at an edge of what is visible
  const x = Math.min(view.x0, Math.max(view.x1 - w, W / 2 - w / 2)), y = Math.min(top, Math.max(H - h, H / 2 - h / 2));
  g.drawImage(e.img, x, y, w, h);
  return true;
}
/**
 * A scrolling background that repeats every `period` picture pixels. The pictures do not join perfectly where they
 * repeat, so the last `blend` pixels of one copy fade into the start of the next. The joined strip is made once.
 * `once` ([x, y, radius] in picture pixels) names a sun or moon that should not appear in every copy.
 * Draws the strip `scale` times its size, repeated from `offset` across everything visible; returns false while pending.
 */
const strips = new Map();
/**
 * Take one thing out of the sky (a sun or a moon): each row of the circle is refilled with the sky colors found at
 * its two ends, fading out toward the rim. Used on every second copy of a repeating background, so that two suns or
 * two moons are never on screen together.
 */
export function eraseDisc(ctx, cx, cy, r) {
  // The strip repeats: its right edge joins its own left edge. A disc near an edge (the City moon) continues on the
  // other side, so the box around the disc is read and written back around the join, never cut off at the edge.
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const w = Math.min(W, Math.ceil(2 * r + 12)), y0 = Math.max(0, Math.floor(cy - r)), hgt = Math.min(H - y0, Math.ceil(2 * r));
  if (!(w > 0 && hgt > 0)) return;
  const left = Math.floor(cx - r - 6), sx = ((left % W) + W) % W, first = Math.min(w, W - sx);
  const box = document.createElement('canvas'); box.width = w; box.height = hgt;
  const bx = box.getContext('2d', { willReadFrequently: true });
  bx.drawImage(ctx.canvas, sx, y0, first, hgt, 0, 0, first, hgt);
  if (first < w) bx.drawImage(ctx.canvas, 0, y0, w - first, hgt, first, 0, w - first, hgt);
  const data = bx.getImageData(0, 0, w, hgt), d = data.data, mid = cx - left;
  // The sky color beside the disc: the mean of a few pixels, or null when none of them is inside the box.
  const avg = (xa, y) => { const o = [0, 0, 0]; let n = 0; for (let k = -2; k <= 2; k++) { const x = xa + k; if (x < 0 || x >= w) continue; const i = (y * w + x) * 4; o[0] += d[i]; o[1] += d[i + 1]; o[2] += d[i + 2]; n++; } return n ? o.map((v) => v / n) : null; };
  for (let y = 0; y < hgt; y++) {
    const dy = y0 + y - cy, half = Math.sqrt(Math.max(0, r * r - dy * dy));
    const a = Math.floor(mid - half), b = Math.ceil(mid + half);
    if (b - a < 4) continue;
    const ca = avg(a - 3, y) || avg(b + 3, y), cb = avg(b + 3, y) || ca;
    if (!ca || !cb) continue;   // no sky to copy from on this row: leave the picture as it is
    for (let x = Math.max(0, a); x <= Math.min(w - 1, b); x++) {
      const t = (x - a) / (b - a), dist = Math.hypot(x - mid, dy) / r, al = dist < 0.8 ? 1 : Math.max(0, (1 - dist) / 0.2), i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * (1 - al) + (ca[k] * (1 - t) + cb[k] * t) * al);
    }
  }
  bx.putImageData(data, 0, 0);
  const back = (from, to, wide) => { ctx.clearRect(to, y0, wide, hgt); ctx.drawImage(box, from, 0, wide, hgt, to, y0, wide, hgt); };
  back(0, sx, first);
  if (first < w) back(first, 0, w - first);
}
function stripOf(id, period, blend, once) {
  const key = `${id}|${period}|${blend}`;
  if (strips.has(key)) return strips.get(key);
  const e = get(id);
  let strip = null;
  try {
    const hgt = e.img.naturalHeight, wid = period - blend, copies = once ? 2 : 1;
    const c = document.createElement('canvas'); c.width = wid * copies; c.height = hgt;
    const x = c.getContext('2d', { willReadFrequently: !!once });
    x.drawImage(e.img, 0, 0, wid, hgt, 0, 0, wid, hgt);
    // the end of the picture, fading out, laid over the start
    const o = document.createElement('canvas'); o.width = blend; o.height = hgt;
    const ox = o.getContext('2d');
    ox.drawImage(e.img, wid, 0, blend, hgt, 0, 0, blend, hgt);
    ox.globalCompositeOperation = 'destination-in';
    const fade = ox.createLinearGradient(0, 0, blend, 0);
    for (let i = 0; i <= 10; i++) { const t = i / 10, a = 1 - t * t * (3 - 2 * t); fade.addColorStop(t, `rgba(0,0,0,${a})`); }
    ox.fillStyle = fade; ox.fillRect(0, 0, blend, hgt);
    x.drawImage(o, 0, 0);
    if (once) { x.drawImage(c, 0, 0, wid, hgt, wid, 0, wid, hgt); eraseDisc(x, wid + once[0], once[1], once[2]); }
    strip = c;
  } catch { strip = null; }
  strips.set(key, strip);
  return strip;
}
export function drawStrip(g, id, { period, blend = 160, scale = 1, offset = 0, once = null }, view) {
  const e = get(id);
  if (!e || !e.ready) return false;
  const strip = stripOf(id, period, blend, once);
  const src = strip || e.img, sw = strip ? strip.width : period, w = sw * scale, h = e.img.naturalHeight * scale;
  let x = -(((offset % w) + w) % w);
  x -= Math.ceil((x - view.x0) / w) * w;
  // one pixel of overlap so no hairline shows between copies
  for (; x < view.x1; x += w) { g.drawImage(src, 0, 0, sw, e.img.naturalHeight, x, 0, w + 1, h); if (view.y0 < -1) g.drawImage(src, 0, 0, sw, 2, x, view.y0, w + 1, -view.y0 + 1); }
  return true;
}
