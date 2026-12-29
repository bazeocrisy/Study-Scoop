// Pictures for the coach: arrays, equal groups, skip-counting hops and turnaround arrays, drawn as SVG from the numbers.
// Nothing here is artwork; a picture always matches the fact it explains (tests count the dots).

const A = '#2563eb', B = '#f59e0b', FADE = '#cbd5e1', INK = '#0f172a';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (w, h, label, body) => `<svg class="viz" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
const text = (x, y, s, size = 20, anchor = 'start', fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="${anchor}" fill="${fill}" font-family="inherit">${esc(s)}</text>`;

/** "1 row", "3 rows": a picture never says "1 rows" (V3-04). */
const rowsOf = (n) => `${n} ${n === 1 ? 'row' : 'rows'}`;
const groupsOf = (n) => `${n} ${n === 1 ? 'group' : 'groups'}`;

function dots(x0, y0, rows, cols, cell, colorOf, fill = 0.4) {
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    out += `<circle class="dot" cx="${x0 + c * cell + cell / 2}" cy="${y0 + r * cell + cell / 2}" r="${cell * fill}" fill="${colorOf(r, c)}"/>`;
  }
  return out;
}

function arrayViz(v, reveal) {
  const cell = 26, { rows, cols, splitRows = 0, fadeAfter = false } = v;
  // Labels are large enough to read when the picture is 300 px wide on a phone (R-24). A wide, short array carries its
  // labels underneath, so the dots can use the whole width.
  // A tall array (7 rows or more) is the picture that gets shrunk the most (a phone on its side gives it about 145 px of
  // height), so its labels are drawn larger: they stay 11.5 px or more wherever the dots can still be counted (V1-05).
  const below = cols > 8 && rows <= 6, lines = splitRows ? 2 : 1, size = !below && rows > 6 ? 30 : 24;
  // room for the longest label beside a tall array (about 13.5 units a letter at this size)
  const longest = fadeAfter ? `take away 1 row of ${cols}` : splitRows ? `${Math.max(splitRows, rows - splitRows)} × ${cols} = ${rows * cols}` : `${rowsOf(rows)} of ${cols} = ${rows * cols}`;
  const w = below ? Math.max(cols * cell + 16, 300) : cols * cell + (size === 30 ? 28 + longest.length * 13.5 : 290);
  const h = below ? rows * cell + 16 + lines * 28 + 6 : Math.max(rows * cell + 16, splitRows ? 72 : 40);
  let body = dots(8, 8, rows, cols, cell, (r) => (splitRows && r >= splitRows ? (fadeAfter ? FADE : B) : A));
  const x = below ? 8 : cols * cell + 24;
  // where label line i (0 or 1) sits: under the array, or beside the rows it names (`mid`)
  const y = (i, mid) => (below ? rows * cell + 16 + 22 + i * 28 : mid);
  if (splitRows) {
    const top = splitRows, rest = rows - splitRows;
    body += `<line x1="4" y1="${8 + top * cell}" x2="${cols * cell + 12}" y2="${8 + top * cell}" stroke="${INK}" stroke-width="2" stroke-dasharray="6 5"/>`;
    if (fadeAfter) {
      body += text(x, y(0, 8 + (rows * cell) / 2 - 8), `${rowsOf(rows)} of ${cols} = ${rows * cols}`, size, 'start', INK);
      body += text(x, y(1, 8 + (rows * cell) / 2 + 22), `take away 1 row of ${cols}`, size, 'start', '#475569');
    } else {
      body += text(x, y(0, 8 + (top * cell) / 2 + 7), `${top} × ${cols} = ${top * cols}`, size, 'start', A);
      body += text(x, y(1, 8 + top * cell + (rest * cell) / 2 + 7), `${rest} × ${cols} = ${rest * cols}`, size, 'start', '#b45309');
    }
  } else {
    body += text(x, y(0, 8 + (rows * cell) / 2 + 7), `${rowsOf(rows)} of ${cols}${reveal ? ` = ${rows * cols}` : ''}`, size);
  }
  const label = splitRows && !fadeAfter ? `An array of ${rowsOf(rows)} of ${cols}, split into ${rowsOf(splitRows)} and ${rowsOf(rows - splitRows)}` : fadeAfter ? `${rowsOf(rows)} of ${cols} with the last row taken away` : `An array of ${rowsOf(rows)} of ${cols}`;
  return svg(w, h, label, body);
}

function groupsViz(v, reveal) {
  const { groups, size } = v, shared = v.kind === 'share';
  const per = Math.min(size, size > 6 ? Math.ceil(size / 2) : size), rowsIn = Math.ceil(size / per), cell = 18;
  const bw = per * cell + 16, bh = rowsIn * cell + 16, gap = 10;
  // Wide boxes go three to a row, so the picture is never a thin strip with tiny dots on a phone (R-24).
  const perRow = Math.min(groups, bw > 80 ? 3 : bw > 60 ? 4 : 6), rows = Math.ceil(groups / perRow);
  // The picture is at least as wide as its label with the answer (about 10 units a letter), so "1 group of 7 = 7" under
  // one small box is never cut off; the boxes stay in the middle.
  // Division (share): the label names the whole and the groups, never the size of a group until the reveal.
  const said = shared ? `${groups * size} in ${groups === 1 ? '1 group' : `${groups} equal groups`}` : `${groupsOf(groups)} of ${size}`, natural = perRow * (bw + gap) + gap;
  const tail = shared ? `: ${size} in each` : ` = ${groups * size}`;
  const w = Math.max(natural, `${said}${tail}`.length * 10 + 12), h = rows * (bh + gap) + gap + 30, left = (w - natural) / 2;
  let body = '';
  for (let g = 0; g < groups; g++) {
    const x = left + gap + (g % perRow) * (bw + gap), y = gap + Math.floor(g / perRow) * (bh + gap);
    body += `<rect class="group" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="12" fill="#eff6ff" stroke="${A}" stroke-width="2.5"/>`;
    for (let i = 0; i < size; i++) body += `<circle class="dot" cx="${x + 8 + (i % per) * cell + cell / 2}" cy="${y + 8 + Math.floor(i / per) * cell + cell / 2}" r="7" fill="${B}"/>`;
  }
  body += text(w / 2, h - 8, `${said}${reveal ? tail : ''}`, 20, 'middle');
  if (shared) return svg(w, h, `${groups * size} dots in ${groups === 1 ? '1 group' : `${groups} equal groups`}${reveal ? `, ${size} in each` : ''}`, body);
  return svg(w, h, groups === 1 ? `1 group of ${size}` : `${groups} equal groups of ${size}`, body);
}

function skipViz(v, reveal) {
  const { by, count } = v, bw = 58, gap = 8, perRow = Math.min(count, 6), rows = Math.ceil(count / perRow), pitch = 88;
  const w = perRow * (bw + gap) + gap, h = rows * pitch + 4;
  let body = '';
  for (let i = 0; i < count; i++) {
    const x = gap + (i % perRow) * (bw + gap), y = 4 + Math.floor(i / perRow) * pitch, last = i === count - 1;
    // the hop (an arc) with its "+by" under it, large enough to read on a phone (R-24), then the box with the count
    body += `<path d="M${x + 4} ${y + 38} Q${x + bw / 2} ${y - 22} ${x + bw - 4} ${y + 38}" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round"/>`;
    body += text(x + bw / 2, y + 36, `+${by}`, 20, 'middle', A);
    body += `<rect class="hop" x="${x}" y="${y + 42}" width="${bw}" height="40" rx="10" fill="${last ? '#fef3c7' : '#eff6ff'}" stroke="${last ? B : A}" stroke-width="2.5"/>`;
    body += text(x + bw / 2, y + 70, last && !reveal ? '?' : String(by * (i + 1)), 22, 'middle');
  }
  return svg(w, h, `Skip counting by ${by}, ${count} ${count === 1 ? 'hop' : 'hops'}`, body);
}

function turnViz(v, reveal) {
  const { rows, cols } = v, cell = 15, mid = 36, pad = 6;
  const w1 = cols * cell, h1 = rows * cell, w2 = rows * cell, h2 = cols * cell, H = Math.max(h1, h2) + 44;
  // Each array sits in the middle of a slot at least as wide as its label, so a thin array (1 x 7) never has its label
  // cut off at the edge of the picture, with or without the answer (V3-06).
  const l1 = `${rows} × ${cols}`, l2 = `${cols} × ${rows}`, l2full = `${l2} = ${rows * cols}`;
  const s1 = Math.max(w1, l1.length * 8 + 8), s2 = Math.max(w2, l2full.length * 8 + 8), W = pad + s1 + mid + s2 + pad;
  const c1 = pad + s1 / 2, c2 = pad + s1 + mid + s2 / 2;
  let body = dots(c1 - w1 / 2, 8 + (H - 44 - h1) / 2, rows, cols, cell, () => A, 0.44);
  body += text(pad + s1 + mid / 2, (H - 44) / 2 + 14, '=', 34, 'middle');
  body += dots(c2 - w2 / 2, 8 + (H - 44 - h2) / 2, cols, rows, cell, () => B, 0.44);
  body += text(c1, H - 10, l1, 20, 'middle', A);
  body += text(c2, H - 10, reveal ? l2full : l2, 20, 'middle', '#b45309');
  return svg(W, H, `${rowsOf(rows)} of ${cols} is the same amount as ${rowsOf(cols)} of ${rows}`, body);
}

/** Division: count by the divisor up to the dividend. Each hop is numbered; how many hops is the answer (said at the reveal). */
function hopsViz(v, reveal) {
  const { by, count } = v, bw = 58, gap = 8, perRow = Math.min(count, 6), rows = Math.ceil(count / perRow), pitch = 88;
  const w = Math.max(perRow * (bw + gap) + gap, 230), h = rows * pitch + 34;
  let body = '';
  for (let i = 0; i < count; i++) {
    const x = gap + (i % perRow) * (bw + gap), y = 4 + Math.floor(i / perRow) * pitch, last = i === count - 1;
    body += `<path d="M${x + 4} ${y + 38} Q${x + bw / 2} ${y - 22} ${x + bw - 4} ${y + 38}" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round"/>`;
    body += text(x + bw / 2, y + 36, `+${by}`, 20, 'middle', A);
    body += `<rect class="hop" x="${x}" y="${y + 42}" width="${bw}" height="40" rx="10" fill="${last ? '#fef3c7' : '#eff6ff'}" stroke="${last ? B : A}" stroke-width="2.5"/>`;
    body += text(x + bw / 2, y + 70, String(by * (i + 1)), 22, 'middle');
  }
  body += text(w / 2, h - 8, reveal ? `${count} ${count === 1 ? 'hop' : 'hops'} of ${by}` : `How many hops of ${by}?`, 20, 'middle');
  return svg(w, h, `Counting by ${by} up to ${by * count}${reveal ? `: ${count} ${count === 1 ? 'hop' : 'hops'}` : ''}`, body);
}

/** Division: the fact family as a number triangle, the whole on top and the two factors below ("?" until the reveal). */
function familyViz(v, reveal) {
  const { n, d, q } = v, w = 260, h = 190;
  const node = (x, y, label, fill, stroke) => `<circle cx="${x}" cy="${y}" r="34" fill="${fill}" stroke="${stroke}" stroke-width="3"/>${text(x, y + 10, label, 28, 'middle')}`;
  let body = `<path d="M130 44 L52 146 L208 146 Z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  body += node(130, 44, String(n), '#fef3c7', B) + node(52, 146, String(d), '#eff6ff', A) + node(208, 146, reveal ? String(q) : '?', reveal ? '#dcfce7' : '#fff', reveal ? '#16a34a' : A);
  body += text(130, 118, `× and ÷`, 20, 'middle', '#475569');
  return svg(w, h, `Fact family triangle: ${n} on top, ${d} and ${reveal ? q : 'a missing number'} below`, body);
}

/** The picture for a strategy's `visual`. `reveal` adds the answer (shown only after a second miss). */
export function visualSvg(v, reveal = false) {
  if (!v) return '';
  if (v.kind === 'array') return arrayViz(v, reveal);
  if (v.kind === 'groups') return groupsViz(v, reveal);
  if (v.kind === 'skip') return skipViz(v, reveal);
  if (v.kind === 'turn') return turnViz(v, reveal);
  if (v.kind === 'share') return groupsViz(v, reveal);
  if (v.kind === 'hops') return hopsViz(v, reveal);
  if (v.kind === 'family') return familyViz(v, reveal);
  return '';
}
