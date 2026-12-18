// Artwork slots. asset-manifest.json lists every picture the arcade can use, with a stable file name and size.
// While a slot is "pending" the games draw their own temporary picture; when the final file is put in art/ and its
// status is set to "installed", the same place shows the artwork. No layout or game code changes.

const images = new Map();   // id -> { img, meta, ready }
const tints = new Map();
let manifest = null;

export async function loadManifest() {
  if (manifest) return manifest;
  try {
    const res = await fetch(new URL('./asset-manifest.json', import.meta.url));
    manifest = await res.json();
  } catch { manifest = { assets: [] }; }
  for (const meta of manifest.assets) {
    if (meta.status !== 'installed') continue;
    const img = new Image();
    const entry = { img, meta, ready: false };
    img.onload = () => { entry.ready = true; };
    img.onerror = () => { entry.ready = false; entry.failed = true; };
    img.src = new URL(`./${meta.file}`, import.meta.url).href;
    images.set(meta.id, entry);
  }
  return manifest;
}
export const has = (id) => !!images.get(id)?.ready;
/** The address of an installed picture for an <img> (it need not have finished loading); '' while pending or if it failed. */
export const url = (id) => { const e = images.get(id); return e && !e.failed ? e.img.src : ''; };

/** Draw an installed picture into the box; returns false when the slot is still pending (the caller draws its own). */
export function draw(g, id, x, y, w, h, { frame = 0, tint = '' } = {}) {
  const e = images.get(id);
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
  const e = images.get(id);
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
  const e = images.get(id);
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
  const e = images.get(id);
  if (!e || !e.ready) return false;
  const [sx, sy, sw, sh] = trimOf(id);
  g.drawImage(e.img, sx, sy, sw, sh, x, y, w, h);
  return true;
}
/**
 * A 16:9 background on a screen that is wider than 16:9: the picture fills the scene, and the space on either side
 * shows the picture mirrored and dimmed, so there are no blank bars and the scene's landmarks stay where they are.
 */
export function drawWide(g, id, W, H, view) {
  const e = images.get(id);
  if (!e || !e.ready) return false;
  g.drawImage(e.img, 0, 0, W, H);
  for (const side of [-1, 1]) {
    const need = side < 0 ? -view.x0 : view.x1 - W;
    if (need <= 1) continue;
    g.save();
    g.beginPath(); g.rect(side < 0 ? view.x0 : W, 0, need, H); g.clip();
    g.translate(side < 0 ? 0 : 2 * W, 0); g.scale(-1, 1);
    g.drawImage(e.img, 0, 0, W, H);
    g.restore();
    const edge = side < 0 ? 0 : W, far = side < 0 ? view.x0 : view.x1;
    const shade = g.createLinearGradient(edge, 0, far, 0); shade.addColorStop(0, 'rgba(8,12,30,0)'); shade.addColorStop(1, 'rgba(8,12,30,.45)');
    g.fillStyle = shade; g.fillRect(Math.min(edge, far), 0, Math.abs(far - edge), H);
  }
  return true;
}
