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
    img.onerror = () => { entry.ready = false; };
    img.src = new URL(`./${meta.file}`, import.meta.url).href;
    images.set(meta.id, entry);
  }
  return manifest;
}
export const has = (id) => !!images.get(id)?.ready;
export const url = (id) => (has(id) ? images.get(id).img.src : '');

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
/** A neutral (white or gray) picture recolored with a paint color, keeping its shading and transparency. */
function tinted(id, color) {
  const key = `${id}|${color}`;
  if (tints.has(key)) return tints.get(key);
  const e = images.get(id);
  try {
    const c = document.createElement('canvas');
    c.width = e.img.naturalWidth; c.height = e.img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(e.img, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(e.img, 0, 0);
    tints.set(key, c);
    return c;
  } catch { tints.set(key, null); return null; }
}
