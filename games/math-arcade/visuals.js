// Pictures for the coach: arrays, equal groups, skip-counting hops and turnaround arrays, drawn as SVG from the numbers.
// Nothing here is artwork; a picture always matches the fact it explains (tests count the dots).

const A = '#2563eb', B = '#f59e0b', FADE = '#cbd5e1', INK = '#0f172a';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (w, h, label, body) => `<svg class="viz" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
const text = (x, y, s, size = 20, anchor = 'start', fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="${anchor}" fill="${fill}" font-family="inherit">${esc(s)}</text>`;

function dots(x0, y0, rows, cols, cell, colorOf) {
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    out += `<circle class="dot" cx="${x0 + c * cell + cell / 2}" cy="${y0 + r * cell + cell / 2}" r="${cell * 0.36}" fill="${colorOf(r, c)}"/>`;
  }
  return out;
}

function arrayViz(v, reveal) {
  const cell = 26, { rows, cols, splitRows = 0, fadeAfter = false } = v;
  // Labels are large enough to read when the picture is 300 px wide on a phone (R-24). A wide, short array carries its
  // labels underneath, so the dots can use the whole width.
  const below = cols > 8 && rows <= 6, lines = splitRows ? 2 : 1;
  const w = below ? Math.max(cols * cell + 16, 300) : cols * cell + 290;
  const h = below ? rows * cell + 16 + lines * 28 + 6 : Math.max(rows * cell + 16, splitRows ? 72 : 40);
  let body = dots(8, 8, rows, cols, cell, (r) => (splitRows && r >= splitRows ? (fadeAfter ? FADE : B) : A));
  const x = below ? 8 : cols * cell + 24;
  // where label line i (0 or 1) sits: under the array, or beside the rows it names (`mid`)
  const y = (i, mid) => (below ? rows * cell + 16 + 22 + i * 28 : mid);
  if (splitRows) {
    const top = splitRows, rest = rows - splitRows;
    body += `<line x1="4" y1="${8 + top * cell}" x2="${cols * cell + 12}" y2="${8 + top * cell}" stroke="${INK}" stroke-width="2" stroke-dasharray="6 5"/>`;
    if (fadeAfter) {
      body += text(x, y(0, 8 + (rows * cell) / 2 - 8), `${rows} rows of ${cols} = ${rows * cols}`, 24, 'start', INK);
      body += text(x, y(1, 8 + (rows * cell) / 2 + 22), `take away 1 row of ${cols}`, 24, 'start', '#475569');
    } else {
      body += text(x, y(0, 8 + (top * cell) / 2 + 7), `${top} × ${cols} = ${top * cols}`, 24, 'start', A);
      body += text(x, y(1, 8 + top * cell + (rest * cell) / 2 + 7), `${rest} × ${cols} = ${rest * cols}`, 24, 'start', '#b45309');
    }
  } else {
    body += text(x, y(0, 8 + (rows * cell) / 2 + 7), `${rows} rows of ${cols}${reveal ? ` = ${rows * cols}` : ''}`, 24);
  }
  const label = splitRows && !fadeAfter ? `An array of ${rows} rows of ${cols}, split into ${splitRows} rows and ${rows - splitRows} rows` : fadeAfter ? `${rows} rows of ${cols} with the last row taken away` : `An array of ${rows} rows of ${cols}`;
  return svg(w, h, label, body);
}

function groupsViz(v, reveal) {
  const { groups, size } = v;
  const per = Math.min(size, size > 6 ? Math.ceil(size / 2) : size), rowsIn = Math.ceil(size / per), cell = 18;
  const bw = per * cell + 16, bh = rowsIn * cell + 16, gap = 10;
  // Wide boxes go three to a row, so the picture is never a thin strip with tiny dots on a phone (R-24).
  const perRow = Math.min(groups, bw > 80 ? 3 : bw > 60 ? 4 : 6), rows = Math.ceil(groups / perRow);
  const w = perRow * (bw + gap) + gap, h = rows * (bh + gap) + gap + 30;
  let body = '';
  for (let g = 0; g < groups; g++) {
    const x = gap + (g % perRow) * (bw + gap), y = gap + Math.floor(g / perRow) * (bh + gap);
    body += `<rect class="group" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="12" fill="#eff6ff" stroke="${A}" stroke-width="2.5"/>`;
    for (let i = 0; i < size; i++) body += `<circle class="dot" cx="${x + 8 + (i % per) * cell + cell / 2}" cy="${y + 8 + Math.floor(i / per) * cell + cell / 2}" r="6.2" fill="${B}"/>`;
  }
  body += text(w / 2, h - 8, `${groups === 1 ? '1 group' : `${groups} groups`} of ${size}${reveal ? ` = ${groups * size}` : ''}`, 20, 'middle');
  return svg(w, h, `${groups} equal groups of ${size}`, body);
}

function skipViz(v, reveal) {
  const { by, count } = v, bw = 58, gap = 8, perRow = Math.min(count, 6), rows = Math.ceil(count / perRow), pitch = 88;
  const w = perRow * (bw + gap) + gap, h = rows * pitch + 4;
  let body = '';
  for (let i = 0; i < count; i++) {
    const x = gap + (i % perRow) * (bw + gap), y = 4 + Math.floor(i / perRow) * pitch, last = i === count - 1;
    // the hop (an arc) with its "+by" under it, large enough to read on a phone (R-24), then the box with the count
    body += `<path d="M${x + 4} ${y + 38} Q${x + bw / 2} ${y - 22} ${x + bw - 4} ${y + 38}" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round"/>`;
    body += text(x + bw / 2, y + 36, `+${by}`, 17, 'middle', A);
    body += `<rect class="hop" x="${x}" y="${y + 42}" width="${bw}" height="40" rx="10" fill="${last ? '#fef3c7' : '#eff6ff'}" stroke="${last ? B : A}" stroke-width="2.5"/>`;
    body += text(x + bw / 2, y + 70, last && !reveal ? '?' : String(by * (i + 1)), 22, 'middle');
  }
  return svg(w, h, `Skip counting by ${by}, ${count} ${count === 1 ? 'hop' : 'hops'}`, body);
}

function turnViz(v, reveal) {
  const { rows, cols } = v, cell = 15;
  const w1 = cols * cell, h1 = rows * cell, w2 = rows * cell, h2 = cols * cell, H = Math.max(h1, h2) + 44, W = w1 + w2 + 110;
  let body = dots(8, 8 + (H - 44 - h1) / 2, rows, cols, cell, () => A);
  body += text(8 + w1 + 46, (H - 44) / 2 + 14, '=', 34, 'middle');
  body += dots(8 + w1 + 92, 8 + (H - 44 - h2) / 2, cols, rows, cell, () => B);
  body += text(8 + w1 / 2, H - 10, `${rows} × ${cols}`, 19, 'middle', A);
  body += text(8 + w1 + 92 + w2 / 2, H - 10, `${cols} × ${rows}${reveal ? ` = ${rows * cols}` : ''}`, 19, 'middle', '#b45309');
  return svg(W, H, `${rows} rows of ${cols} is the same amount as ${cols} rows of ${rows}`, body);
}

/** The picture for a strategy's `visual`. `reveal` adds the answer (shown only after a second miss). */
export function visualSvg(v, reveal = false) {
  if (!v) return '';
  if (v.kind === 'array') return arrayViz(v, reveal);
  if (v.kind === 'groups') return groupsViz(v, reveal);
  if (v.kind === 'skip') return skipViz(v, reveal);
  if (v.kind === 'turn') return turnViz(v, reveal);
  return '';
}
