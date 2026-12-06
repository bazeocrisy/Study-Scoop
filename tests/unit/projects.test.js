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

test('the public page names only roles and loads no private files (owner approval pending, D52)', () => {
  assert.ok(SCRIPT.includes("const TEAM={owner:'Project Owner',reviewer:'Team Leader'};\nconst ASSETS=null;"), 'public config');
  assert.doesNotMatch(PAGE, /Chris|Gabriella|Bazemore/);
  assert.doesNotMatch(PAGE, /\.pdf|\.webp|projects\/georgia-habitat\//, 'no private asset paths');
  assert.ok(!fs.existsSync(path.join(ROOT, 'games/projects')), 'no private asset folder in the repository');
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
  assert.match(SCRIPT, /You do not need a second box/);
  assert.match(SCRIPT, /Do not copy or paste them/);
  assert.match(PAGE, /Your teacher gives the grade/);
  assert.doesNotMatch(SCRIPT, /\d+\s*(?:inches|inch|cm|centimeters)\b(?![^']*rain)/i, 'no invented dimensions');
});
