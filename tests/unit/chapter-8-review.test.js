// Chapter 8 Review (D51): Vocabulary, Test Tricks, Practice Questions and Chapter Test in one stand-alone page.
// Its full learning checks (147 real-Chromium checks: 51,000 generated answer keys against an independent key, scoring,
// help, storage and layouts at 360/768/1280 px) ship in the audited draft 3 package; these checks guard that the
// published file is exactly that audited draft and keeps its storage and links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = fs.readFileSync(path.join(ROOT, 'games/chapter-8-review.html'));
const PAGE = RAW.toString('utf8');
const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];
const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');

test('Chapter 8 Review is byte-for-byte the audited draft 3 (D51) plus only the Fraction Championship (D53) and Fraction Flavors (D54) entries', () => {
  // Take out the owner-requested entries (their links and CSS lines); what is left must be the audited draft exactly.
  const lines = RAW.toString('utf8').split('\n');
  const entry = lines.filter((l) => l.startsWith('.fc-entry') || l.startsWith("    el('a',{class:'fc-entry',href:'fraction-championship.html'}") || l.startsWith("    el('a',{class:'fc-entry ff',href:'fraction-flavors.html'}"));
  assert.equal(entry.length, 11, 'two link lines and nine CSS lines');
  const audited = lines.filter((l) => !entry.includes(l)).join('\n');
  assert.equal(crypto.createHash('sha256').update(audited).digest('hex'), '459047ce91e47c31c99bc39ff1bfb26f1adf61bed2999a7f039b4ac96454bee4');
});

test('Chapter 8 Review saves only under studyscoop-chapter-8-review-v1 and reset clears only that key', () => {
  assert.ok(SCRIPT.includes("const STORE='studyscoop-chapter-8-review-v1';"));
  for (const m of code.matchAll(/localStorage\.(setItem|getItem|removeItem)\(([^,)]+)/g)) assert.equal(m[2].trim(), 'STORE', m[0]);
  assert.doesNotMatch(code, /localStorage\.clear|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(PAGE, /studyscoop-lesson-8-/);
});

test('Chapter 8 Review links back to Chapter 8 and Study Scoop Home, same tab, and loads nothing from other sites', () => {
  assert.ok(SCRIPT.includes("href:'chapter-8.html'},'‹ Back to Chapter 8'"));
  assert.ok(SCRIPT.includes("href:'../index.html#week'},'🏠 Study Scoop Home'"));
  assert.doesNotMatch(PAGE, /\starget=["'_]|target:'/, 'no link opens a new tab');
  assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i);
  assert.doesNotMatch(PAGE, /<link[^>]+stylesheet|<script[^>]+src=/i);
});

test('Chapter 8 Review has the four hub sections and their sizes, and the hub links to them (D51)', () => {
  for (const id of ['vocab', 'tricks', 'practice', 'test']) assert.ok(SCRIPT.includes(`h==='${id}'`), id);
  assert.match(SCRIPT, /sub:'50 mixed problems with hints and “Show me\.”'/);
  assert.match(SCRIPT, /sub:'25 questions like the real test\. One try, no hints\.'/);
  const hub = fs.readFileSync(path.join(ROOT, 'games/chapter-8.html'), 'utf8');
  for (const id of ['vocab', 'tricks', 'practice', 'test']) assert.ok(hub.includes(`href:'chapter-8-review.html#${id}'`), `hub links ${id}`);
  assert.doesNotMatch(hub, /soon:'/, 'no Coming soon card is left');
});

test('Chapter 8 Review keeps the audit corrections (C8-01, C8-02, C8-03)', () => {
  assert.doesNotMatch(PAGE, /only when the wholes are the same size|No<\/b>, because the wholes are different sizes/);
  assert.ok(PAGE.includes('so I compare the actual amounts before deciding'));
  assert.ok(SCRIPT.includes("h1.addEventListener('click',()=>{ if(it.done) return;"));
  assert.ok(SCRIPT.includes("dens=[2,3,4,6,8].filter(x=>x>n)"));
});
