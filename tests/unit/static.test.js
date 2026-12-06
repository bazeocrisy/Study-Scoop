// Privacy, security and repository hygiene checks on the source files themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
// Code without its comments, so a comment that explains a rule (e.g. "no localStorage") is not a violation.
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
// Short failure messages: name the file and the matched text instead of printing the whole file.
const refute = (re, text, label) => {
  const m = re.exec(text);
  assert.ok(!m, `${label}: found ${JSON.stringify(m && m[0])}`);
};

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}

const APP_FILES = ['index.html', 'css/style.css', ...walk('js')];
const PUBLISHED = ['index.html', ...walk('js'), ...walk('css'), ...walk('data'), ...walk('images'), ...walk('reference'), ...walk('docs')];

// D29: the only storage is Chapter 7 lesson progress: Lesson 7-1 in js/lib/journey-store.js (one key) and, extended
// by the owner on 2026-11-12, Lessons 7-2 to 7-7 in js/lib/lesson-store.js (one key per lesson, same pattern).
const STORE_FILE = 'js/lib/journey-store.js', LESSON_STORE = 'js/lib/lesson-store.js';
test('only approved lesson progress and tab-scoped homework can use browser storage', () => {
  for (const f of APP_FILES) {
    const src = code(f);
    if (f === LESSON_STORE) {
      refute(/sessionStorage|indexedDB|document\.cookie|serviceWorker|sendBeacon|fetch\(|XMLHttpRequest/, src, f);
      assert.deepEqual([...new Set(src.match(/[`']studyScoop\.[^`']*[`']/g))], ['`studyScoop.lesson${id}.progress`', "'studyScoop.probe'"], 'one key per lesson (and a probe that is removed at once)');
      continue;
    }
    if (f === STORE_FILE) {
      refute(/sessionStorage|indexedDB|document\.cookie|serviceWorker|sendBeacon|fetch\(|XMLHttpRequest/, src, f);
      assert.deepEqual([...new Set(src.match(/'studyScoop\.[^']*'/g))], ["'studyScoop.lesson7-1.progress'"], 'one storage key');
      continue;
    }
    if (f === 'js/activity-player.js') {
      assert.deepEqual([...new Set(src.match(/`study-scoop:homework:v1:[^`]+`/g))],
        ['`study-scoop:homework:v1:${key}`', '`study-scoop:homework:v1:${key()}`']);
      assert.equal((src.match(/\bsessionStorage\b/g) || []).length, 2, 'only the homework read and write');
    } else {
      refute(/sessionStorage/, src, f);
    }
    refute(/localStorage|indexedDB|document\.cookie|serviceWorker|sendBeacon/, src, f);
    refute(/gtag|google-analytics|googletagmanager|analytics|plausible|matomo|fbq\(/i, src, f);
  }
});

test('the app makes no external requests (no external URLs; fonts come from this site only)', () => {
  for (const f of APP_FILES) {
    const urls = (code(f).match(/https?:\/\/[^\s"'<>)]+/g) || []).filter((u) => !u.startsWith('http://www.w3.org/2000/svg'));
    assert.deepEqual(urls, [], f);
  }
  const css = read('css/style.css');
  refute(/@import/, css, 'css/style.css');
  // Self-hosted fonts (DECISIONS D16): every font file is a relative path inside fonts/.
  // The only url()s are the font files and inline SVG decoration (the drip band).
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)/g)) assert.match(m[1], /^(?:\.\.\/fonts\/[a-z0-9-]+\.woff2$|data:image\/svg\+xml,)/, m[1].slice(0, 60));
  for (const f of fs.readdirSync(path.join(ROOT, 'fonts')).filter((n) => n.endsWith('.woff2'))) {
    assert.equal(fs.readFileSync(path.join(ROOT, 'fonts', f)).subarray(0, 4).toString('latin1'), 'wOF2', `${f} is a WOFF2 font`);
  }
});

test('lesson code has no eval, inline styles or lesson-specific branches (one engine for every lesson)', () => {
  for (const f of walk('js')) {
    const src = code(f);
    refute(/\beval\(|new Function|style="|<style/, src, f);
    refute(/['"`](?:5-1|5-2)['"`]/, src, `${f} names a lesson`);
  }
});

test('index.html has a strict Content Security Policy and ten sections', () => {
  const page = read('index.html');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1] || '';
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /connect-src 'self'/);
  refute(/unsafe-inline|unsafe-eval|\*/, csp, 'CSP');
  assert.equal((page.match(/data-tab="/g) || []).length, 10);
  assert.match(page, /<html lang="en">/);
  assert.match(page, /<script type="module" src="js\/app\.js"><\/script>/);
  refute(/\son[a-z]+=/i, page, 'index.html inline event handler');
});

test('no newsletter photos, mockups or private folders are in the repository', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'images/newsletters')), 'images/newsletters must not exist');
  assert.ok(!fs.existsSync(path.join(ROOT, 'reference/design-mockup')), 'design mockups are kept private');
  for (const f of PUBLISHED) refute(/\.(jpe?g|heic|pdf)$/i, f, 'photos and scans are not published');
});

test('the app does not link to the reference prototypes or newsletter photos', () => {
  for (const f of APP_FILES) refute(/reference\/|images\/newsletters/, code(f), f);
});

test('no personal names from the original materials are published', () => {
  // See docs/DECISIONS.md D2. Fictional names in example sentences were replaced with family words.
  const NAMES = /\bChris\b|Chris's|Christopher|Bazemore|Ms\. Lee|\bMaya\b|\bJordan\b|\bSam\b/;
  for (const f of PUBLISHED.filter((p) => /\.(html|js|json|md|svg|css)$/.test(p))) {
    // These two documents record what was found and what was replaced.
    if (f === 'docs/DECISIONS.md' || f === 'docs/STUDY-SCOOP-AUDIT-REPORT.md') continue;
    // The Product Owner approved their own child's name in this one game (D28).
    if (f === 'games/multiplication-mastery-8.html') continue;
    refute(NAMES, read(f), f);
  }
});

test('no credentials or keys are committed', () => {
  for (const f of PUBLISHED.filter((p) => /\.(html|js|json|md|css)$/.test(p))) {
    refute(/api[_-]?key\s*[:=]|secret\s*[:=]|password\s*[:=]|BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}/i, read(f), f);
  }
});
