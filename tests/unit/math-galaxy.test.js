// Math Galaxy (D50): a stand-alone game linked at the bottom of the Math page, with owner-approved names and storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const GAME = 'games/galaxy-flash-cards.html';

test('the Math page ends with a Math Fact Games heading over both game buttons (D50)', () => {
  const src = read('js/views/math.js');
  const body = src.slice(src.indexOf('function chooseChapter('), src.indexOf('function chapterPage('));
  const tail = body.slice(body.lastIndexOf('testsNote('));
  assert.match(tail, /^testsNote\(ctx, 'Every weekly practice test'\)\}\s*<section class="math-games" aria-labelledby="h-games">\s*<h2 id="h-games">Math Fact Games<\/h2>/, 'the games section comes after the Tests note, under its own heading');
  const mm = tail.indexOf('href="games/multiplication-mastery-8.html"'), galaxy = tail.indexOf('href="games/galaxy-flash-cards.html"');
  assert.ok(mm > 0 && galaxy > mm, 'Multiplication Mastery, then Math Galaxy');
  assert.match(tail.slice(galaxy), /🌌 Math Galaxy<\/a><\/p>\s*<\/section>`;\s*\}/, 'and Math Galaxy is the last thing on the page');
  assert.equal(body.match(/multiplication-mastery-8\.html/g).length, 1, 'Multiplication Mastery is linked once');
});

test('Math Galaxy loads nothing from other sites and links back to Study Scoop (D39, D50)', () => {
  const html = read(GAME);
  const urls = (html.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter((u) => !u.startsWith('http://www.w3.org/2000/svg'));
  assert.deepEqual(urls, []);
  for (const m of html.matchAll(/url\(\s*["']?([^"')]+)/g)) if (!m[1].startsWith('data:')) assert.match(m[1], /^\.\.\/fonts\/fredoka-(?:500|700)\.woff2$/);
  for (const f of ['fredoka-500.woff2', 'fredoka-700.woff2']) assert.equal(fs.readFileSync(path.join(ROOT, 'fonts', f)).subarray(0, 4).toString('latin1'), 'wOF2');
  assert.ok(html.includes('href="../index.html#math"'), 'Back to Study Scoop');
  assert.match(html, /class="ss-home" href="\.\.\/index\.html#week"/, 'Study Scoop Home');
});

test('Math Galaxy uses only its owner-approved browser storage keys (D50)', () => {
  const html = read(GAME);
  assert.doesNotMatch(html, /sessionStorage|indexedDB|document\.cookie|serviceWorker|sendBeacon|fetch\(|XMLHttpRequest/);
  const keys = new Set([...html.matchAll(/localStorage\.(?:get|set|remove)Item\(\s*([^,)]+)/g)].map((m) => m[1].trim()));
  assert.deepEqual([...keys].sort(), ["'fc-min'", "'fc-speed'", "'fc-tables-'+o", "'fc-tables-'+op", 'CT_LOG_KEY'].sort());
  assert.match(html, /const CT_LOG_KEY='fc-ct-log';/);
});
