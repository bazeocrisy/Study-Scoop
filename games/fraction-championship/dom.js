// DOM helpers shared by the screens and the printables. createElement and text nodes only; markup strings are never parsed.
import { fractionWords, numberWord } from './math.js';
import { s as sv } from './diagrams.js';

export function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const TOKEN = /(\[\[(?:\d+|\?)\/(?:\d+|\?)\]\][.,?!:;]?)/;
const TOKEN1 = /^\[\[(\d+|\?)\/(\d+|\?)\]\]([.,?!:;]?)$/;
/** Words for a fraction that may have a missing number ("how many ninths", "two over what number"). */
export function fracSpoken(n, d) {
  if (n !== '?' && d !== '?') return fractionWords({ n: +n, d: +d });
  if (n === '?' && d === '?') return 'a missing fraction';
  if (n === '?') return 'how many ' + fractionWords({ n: 2, d: +d }).replace(/^two /, '');
  return `${numberWord(+n)} over what number`;
}
/** Text with [[n/d]] tokens: stacked fractions on screen, words for screen readers. */
export function rich(str) {
  const frag = document.createDocumentFragment();
  // A fraction keeps the punctuation right after it on the same line ("4/6." never wraps before the period).
  String(str).split(TOKEN).forEach((part) => {
    const m = TOKEN1.exec(part);
    if (m) {
      const fr = el('span', { class: 'fr' + (m[1] === '?' || m[2] === '?' ? ' has-blank' : ''), role: 'img', 'aria-label': fracSpoken(m[1], m[2]) },
        el('span', { 'aria-hidden': 'true', class: m[1] === '?' ? 'blank' : null }, m[1] === '?' ? '?' : m[1]), el('span', { 'aria-hidden': 'true', class: m[2] === '?' ? 'blank' : null }, m[2] === '?' ? '?' : m[2]));
      frag.append(m[3] ? el('span', { class: 'nowrap' }, fr, m[3]) : fr);
    } else if (part) frag.append(part);
  });
  return frag;
}
/** The same text written for the ear. */
export function speakable(str) {
  return String(str)
    .replace(/\[\[(\d+|\?)\/(\d+|\?)\]\]/g, (_, n, d) => fracSpoken(n, d))
    .replace(/(\d+)\/(\d+)/g, (_, n, d) => fractionWords({ n: +n, d: +d }))
    .replace(/\s×\s/g, ' times ').replace(/\s÷\s/g, ' divided by ').replace(/\s=\s/g, ' equals ')
    .replace(/\s>\s/g, ' is greater than ').replace(/\s<\s/g, ' is less than ')
    .replace(/____/g, ' blank ').replace(/☐/g, ' blank ').replace(/[“”]/g, '').replace(/…/g, '.').replace(/\s+/g, ' ').trim();
}
export const icon = {
  play: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M7 4l13 8-13 8z', fill: 'currentColor' })),
  pause: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M6 4h4v16H6zM14 4h4v16h-4z', fill: 'currentColor' })),
  replay: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z', fill: 'currentColor' })),
  sound: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 9h4l5-4v14l-5-4H4zM16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })),
  mute: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 9h4l5-4v14l-5-4H4zM16 9l6 6M22 9l-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 })),
  arrow: () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M4 12h14M13 6l6 6-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6 })),
  trophy: () => sv('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true' }, sv('path', { d: 'M14 6h20v10a10 10 0 0 1-20 0zM14 10H7a7 7 0 0 0 7 9M34 10h7a7 7 0 0 1-7 9M24 26v8M16 42h16l-2-8H18z', fill: 'none', stroke: '#F4C65B', 'stroke-width': 3, 'stroke-linejoin': 'round' })),
  lock: () => sv('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' }, sv('rect', { x: 5, y: 11, width: 14, height: 10, fill: 'none', stroke: '#F4C65B', 'stroke-width': 2.4 }), sv('path', { d: 'M8 11V8a4 4 0 0 1 8 0v3', fill: 'none', stroke: '#F4C65B', 'stroke-width': 2.4 })),
};
