// Projects (D52): the Projects list and the Georgia Habitat Project page stay public-safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECTS, validateProjects } from '../../js/lib/projects.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'games/project-georgia-habitat.html'), 'utf8');
const SCRIPT = PAGE.match(/<script>([\s\S]*)<\/script>/)[1];
const code = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '');

test('the project list is valid and every project page exists', () => {
  assert.deepEqual(validateProjects(PROJECTS), []);
  for (const p of PROJECTS) assert.ok(fs.existsSync(path.join(ROOT, p.href)), p.href);
  assert.deepEqual(validateProjects([{ ...PROJECTS[0], href: 'https://example.com/x.html' }]), ['georgia-habitat: href must be a games/project-*.html page']);
  assert.match(validateProjects([PROJECTS[0], PROJECTS[0]]).join(), /used twice/);
});

test('the page shows only the owner-approved first names and published pictures (D52)', () => {
  assert.ok(SCRIPT.includes("const TEAM={owner:'Chris II',reviewer:'Gabriella'};"), 'approved first names');
  assert.doesNotMatch(PAGE, /Christopher|Bazemore/, 'no full name');
  const dir = path.join(ROOT, 'games/projects/georgia-habitat');
  const files = fs.readdirSync(dir);
  for (const k of ['packet', 'reference']) for (let i = 1; i <= 10; i++) assert.ok(files.includes(`${k}-${String(i).padStart(2, '0')}.webp`), `${k} page ${i}`);
  for (const f of ['front.webp', 'back.webp', 'teacher-packet.pdf', 'teacher-recreated.pdf']) assert.ok(files.includes(f), f);
  for (const m of SCRIPT.matchAll(/\$\{P\}icon-\$\{k\}|P\+'([a-z0-9-]+\.(?:webp|pdf))'/g)) if (m[1]) assert.ok(files.includes(m[1]), m[1]);
  for (const f of files) assert.match(f, /^[a-z0-9-]+\.(?:webp|pdf)$/, f);
});

test('the project page saves only its own key and talks to no other site', () => {
  assert.ok(SCRIPT.includes("const STORE='studyscoop-project-georgia-habitat-v1';"));
  for (const m of code.matchAll(/localStorage\.(setItem|getItem|removeItem)\(([^,)]+)/g)) assert.equal(m[2].trim(), 'STORE', m[0]);
  assert.doesNotMatch(code, /localStorage\.clear|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(PAGE, /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i);
  assert.doesNotMatch(PAGE, /<link[^>]+stylesheet|<script[^>]+src=/i);
});

test('the project keeps the teacher requirements from the handoff', () => {
  assert.equal((SCRIPT.match(/\{t:'/g) || []).length, 15, '15 steps');
  assert.ok(SCRIPT.includes('const DUE=new Date(2026,11,9,8,30);'), 'due Wednesday December 9, 2026, 8:30 AM');
  assert.match(SCRIPT, /\['Science content',20,/);
  assert.match(SCRIPT, /\['Presentation',15,/);
  assert.match(SCRIPT, /\['Oral presentation',10,/);
  assert.match(SCRIPT, /\['Turned in on time',5,/);
  assert.match(SCRIPT, /No second box needed/);
  assert.match(SCRIPT, /No copying/);
  assert.match(PAGE, /Your teacher gives the grade/);
  assert.doesNotMatch(SCRIPT, /\d+\s*(?:inches|inch|cm|centimeters)\b(?![^']*rain)/i, 'no invented dimensions');
});
