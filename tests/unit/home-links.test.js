// D39: every page has a way back to Study Scoop Home, and Home stands out in color.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []);
const STANDALONE = [...walk('games'), ...walk('labs'), ...walk('flashcards')].filter((f) => f.endsWith('.html'));

test('every stand-alone page links to Study Scoop Home (index.html#week) with the teal Home button', () => {
  assert.ok(STANDALONE.length >= 5, 'found the stand-alone pages');
  for (const f of STANDALONE) {
    const s = fs.readFileSync(f, 'utf8');
    const depth = f.split(path.sep).length - 1;
    const home = '../'.repeat(depth) + 'index.html#week';
    if (f.endsWith('learning-club.html')) { assert.ok(s.includes(`home: '${home}'`), `${f}: Learning Club bar links Home`); continue; }
    assert.ok(new RegExp(`class=["']ss-home["'][^>]*href=["']${home.replace(/[.]/g, '\\.')}["']|class:'ss-home',href:'${home.replace(/[.]/g, '\\.')}'`).test(s), `${f}: Study Scoop Home link to ${home}`);
    assert.match(s, /\.ss-home\{background:#0b6e63/, `${f}: Home is teal`);
  }
});

test('lab templates carry the same Home link, so new weekly labs get it too', () => {
  for (const f of walk('scripts/author/lab-templates')) assert.ok(fs.readFileSync(f, 'utf8').includes('<a class="ss-home" href="../index.html#week">'), f);
});

test('inside the app, Home is a solid teal button and secondary buttons have a light tint', () => {
  const css = fs.readFileSync('css/style.css', 'utf8');
  assert.match(css, /\.btn\.home, \.bar-btns \.btn\.home, a\.btn\.home \{ background: var\(--teal\);/);
  assert.match(css, /\.bar-btns \.btn:not\(\.home\) \{ background: var\(--berry-tint\);/);
});
