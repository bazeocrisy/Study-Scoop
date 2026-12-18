// Publishing: the built site contains only approved runtime files, and the verifier catches anything unsafe.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FORBIDDEN, REPO, REQUIRED, buildSite, verifySite , RETIRED, WITHHELD } from '../../scripts/build-site.js';

const made = [];
const tmp = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `ss-${name}-`)); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
function files(dir, sub = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, sub), { withFileTypes: true })) {
    const p = sub ? `${sub}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(dir, p)); else out.push(p);
  }
  return out.sort();
}
const repoFiles = (dir) => files(REPO, dir);

const SITE = tmp('site');
const { copied, skipped } = buildSite(SITE);
const PUBLISHED = files(SITE);

/** A fresh copy of the built site to break on purpose. */
function brokenSite(change) {
  const dir = tmp('broken');
  fs.cpSync(SITE, dir, { recursive: true });
  change(dir);
  return verifySite(dir);
}
const put = (dir, rel, text = 'x') => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
const caught = (problems, pattern) => assert.ok(problems.some((p) => pattern.test(p)), `expected ${pattern}, got ${JSON.stringify(problems)}`);

test('the built site passes verification', () => {
  assert.deepEqual(verifySite(SITE), []);
  // Only the full-size study-card originals (PNG; the site uses small WebP copies, DECISIONS D13, D14, D16)
  // and the font licence note are left out.
  // Retired source kept only for its tests (Lesson 7-1 journey) is also left out.
  assert.deepEqual(skipped.sort(), [...repoFiles('images/words').filter((f) => f.endsWith('.png')), 'fonts/README.md', 'games/math-arcade/art/README.md']
    .map((f) => `${f} (not on the allowlist)`).concat(RETIRED.map((f) => `${f} (retired: kept in the repository for its tests, not used by the site)`))
    .concat(WITHHELD.map((f) => `${f} (withheld: kept in the repository, not used by the site)`)).sort());
  assert.deepEqual([...copied].sort(), PUBLISHED);
});

test('the built site is exactly the page, styles, modules, fonts, listed weeks, lessons, practice tests and pictures', () => {
  const weeks = JSON.parse(fs.readFileSync(path.join(REPO, 'data/weeks.json'), 'utf8')).weeks.map((w) => `data/${w.id}.json`);
  const lessons = JSON.parse(fs.readFileSync(path.join(REPO, 'data/lessons/index.json'), 'utf8')).lessons.map((l) => `data/lessons/${l.id}.json`);
  const expected = ['index.html', ...repoFiles('css'), ...repoFiles('js').filter((f) => !RETIRED.includes(f)), 'data/weeks.json', 'data/pictures.json', ...weeks,
    'data/lessons/index.json', ...lessons, 'images/cone.svg',
    // Reading Coach (D27): the library index and every story it lists.
    'data/reading/index.json', ...JSON.parse(fs.readFileSync(path.join(REPO, 'data/reading/index.json'), 'utf8')).stories.map((r) => `data/reading/${r.id}.json`),
    'data/practice/math.json', 'data/practice/math-words.json', 'data/practice/area.json', 'data/tests/index.json', ...JSON.parse(fs.readFileSync(path.join(REPO, 'data/tests/index.json'), 'utf8')).weeks.map((id) => `data/tests/${id}.json`),
    ...repoFiles('images/words').filter((f) => /\.(svg|webp)$/.test(f) && !WITHHELD.includes(f)), ...repoFiles('fonts').filter((f) => f.endsWith('.woff2')),
    // Homework packets (D23): Study Scoop's own version of the week's homework and its printed PDF.
    'data/homework/index.json', ...JSON.parse(fs.readFileSync(path.join(REPO, 'data/homework/index.json'), 'utf8')).weeks.flatMap((id) => { const packet = JSON.parse(fs.readFileSync(path.join(REPO, `data/homework/${id}.json`), 'utf8')); return [`data/homework/${id}.json`, ...(packet.download ? [packet.download] : [])]; }),
    // Original newsletter flyers (D26): only the pages a listed week names in its privacy-reviewed "flyer".
    ...weeks.flatMap((f) => { const w = JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8')); return [...Object.values(w.labs || {}), ...[w.flyer, w.homeworkPapers].flatMap((papers) => papers?.reviewed ? papers.pages.map((pg) => pg.src) : [])]; }),
    // Stand-alone games (D28, D32).
    'games/multiplication-mastery-8.html', 'games/fraction-scoop-shop.html', 'games/learning-club.html', 'games/galaxy-flash-cards.html', 'games/read-respond.html', 'games/read-respond-scene.webp',
    // Lessons 8-1 to 8-7, stand-alone (D41, D46, D47, D48, D49), the Chapter 8 hub (D49) and the Chapter 8 Review (D51).
    'games/lesson-8-1.html', 'games/lesson-8-2.html', 'games/lesson-8-3.html', 'games/lesson-8-4.html', 'games/lesson-8-5.html', 'games/lesson-8-6.html', 'games/lesson-8-7.html', 'games/chapter-8.html', 'games/chapter-8-homework.html', 'games/chapter-8-review.html',
    // Projects (D52).
    'games/project-georgia-habitat.html', ...repoFiles('games/projects/georgia-habitat').filter((f) => /\.(webp|pdf)$/.test(f)),
    // Fraction Championship (D53): the page, its modules, styles and artwork manifest.
    // Fraction Flavors (D54).
    'games/fraction-flavors.html', 'games/fraction-flavors/paper-practice.pdf', 'games/fraction-flavors/answer-key.pdf', 'games/fraction-flavors/share.png',
    // Math Arcade (D60): the page, its modules, styles and artwork manifest.
    'games/math-arcade.html', ...repoFiles('games/math-arcade').filter((f) => /\.(js|css|json|webp|png)$/.test(f)),
    'games/fraction-championship.html', ...repoFiles('games/fraction-championship').filter((f) => /\.(js|css|json|webp|png)$/.test(f)),
    'flashcards/2026-11-30/index.html'];
  assert.deepEqual(PUBLISHED, expected.sort());
  for (const rel of REQUIRED) assert.ok(PUBLISHED.includes(rel), `${rel} is published`);
  assert.deepEqual([...new Set(PUBLISHED.map((f) => f.split('/')[0]))].sort(), ['css', 'data', 'downloads', 'flashcards', 'fonts', 'games', 'images', 'index.html', 'js', 'labs']);
});

test('a flyer image is published only when a listed week names it in a reviewed "flyer"; raw newsletter photos never (D26)', () => {
  const src = tmp('flyer-src');
  for (const x of ['index.html', 'css', 'js', 'data', 'images', 'fonts', 'downloads', 'labs', 'flashcards']) fs.cpSync(path.join(REPO, x), path.join(src, x), { recursive: true });
  put(src, 'images/flyers/2026-10-19-front.webp', 'not reviewed');
  put(src, 'images/newsletters/2026-10-19.jpg', 'raw photo');
  const out = tmp('flyer-out');
  const result = buildSite(out, src);
  assert.ok(result.skipped.includes("images/flyers/2026-10-19-front.webp (not named in a published week's privacy-reviewed flyer)"));
  assert.ok(!fs.existsSync(path.join(out, 'images/newsletters')), 'raw photos are never published');
  assert.ok(fs.existsSync(path.join(out, 'images/flyers/2026-10-26-front.webp')), 'the reviewed flyer is published');
  // Without its review date, the week file is invalid and the flyer is not published.
  const wk = JSON.parse(fs.readFileSync(path.join(src, 'data/2026-10-26.json'), 'utf8'));
  delete wk.flyer.reviewed;
  put(src, 'data/2026-10-26.json', JSON.stringify(wk));
  const out2 = tmp('flyer-out2');
  const r2 = buildSite(out2, src);
  assert.ok(r2.skipped.some((x) => x.startsWith('images/flyers/2026-10-26-front.webp')));
});

test('a draft lesson (not listed) is left out, and a broken lesson fails verification', () => {
  const src = tmp('lesson-src');
  for (const s of ['index.html', 'css', 'js', 'data', 'images', 'fonts', 'downloads', 'labs', 'games', 'flashcards']) fs.cpSync(path.join(REPO, s), path.join(src, s), { recursive: true });
  put(src, 'data/lessons/9-9.json', '{"id":"9-9"}');
  const out = tmp('lesson-out');
  const result = buildSite(out, src);
  assert.ok(result.skipped.includes('data/lessons/9-9.json (not listed in data/lessons/index.json)'));
  assert.deepEqual(verifySite(out), []);
  // A wrong product in a worked example is caught before anything is published.
  const f = path.join(out, 'data/lessons/5-1.json');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"6 × 3 = 5 × 3 + 1 × 3 = 15 + 3 = 18"', '"6 × 3 = 5 × 3 + 1 × 3 = 15 + 3 = 19"'));
  caught(verifySite(out), /data\/lessons\/5-1\.json: 5-1: .*is not true/);
  // The picture list must match the pictures that are really published.
  fs.rmSync(path.join(out, 'images/words/produce.webp'));
  caught(verifySite(out), /data\/pictures\.json: "photos" does not match/);
});

test('development files are absent from the built site, not merely unlinked', () => {
  for (const rel of ['reference/vocabulary-prototype.html', 'reference/spelling-test-prototype.html', 'tests/browser.test.js',
    'docs/STUDY-SCOOP-AUDIT-REPORT.md', ...FORBIDDEN]) {
    assert.ok(!fs.existsSync(path.join(SITE, rel)), `${rel} must be absent`);
  }
  // The prototypes and the audit report really exist in the repository, so their absence is the build's doing.
  for (const rel of ['reference/vocabulary-prototype.html', 'tests/browser.test.js', 'docs/STUDY-SCOOP-AUDIT-REPORT.md']) {
    assert.ok(fs.existsSync(path.join(REPO, rel)), `${rel} exists in the repository`);
  }
  // The only PNGs are the Fraction Flavors share picture and the Math Arcade's transparent character artwork, each
  // one a slot named in games/math-arcade/asset-manifest.json (D60, D61; checked in tests/unit/math-arcade.test.js).
  // The only PDFs are homework packets Study Scoop printed from its own page (checked by the verifier), and the
  // Georgia Habitat teacher packet and easy-read copy the Product Owner approved for publishing (D52).
  for (const rel of PUBLISHED.filter((f) => !/^downloads\/homework-\d{4}-\d{2}-\d{2}\.pdf$|^games\/projects\/georgia-habitat\/teacher-(?:packet|recreated)\.pdf$|^games\/fraction-flavors\/(?:paper-practice|answer-key)\.pdf$|^games\/fraction-flavors\/share\.png$|^games\/math-arcade\/art\/[a-z0-9-]+\.png$/.test(f))) assert.doesNotMatch(rel, /\.(md|jpe?g|png|heic|pdf|txt|mjs|cjs|ts|map|yml)$|^\.|\/\./, rel);
});

test('the build leaves out anything not on the allowlist, even inside approved folders', () => {
  const src = tmp('src');
  for (const s of ['index.html', 'css', 'js', 'data', 'images', 'fonts', 'downloads', 'labs', 'games', 'flashcards']) fs.cpSync(path.join(REPO, s), path.join(src, s), { recursive: true });
  for (const rel of ['reference/vocabulary-prototype.html', 'tests/browser.test.js', 'docs/notes.md', 'images/newsletters/2026-10-12.jpg',
    'images/words/scan.png', 'js/notes.md', 'js/.secret.js', 'css/draft.css.bak', 'data/2099-11-02.json', 'data/notes.json',
    'images/mockup.svg']) put(src, rel);
  const out = tmp('out');
  const result = buildSite(out, src);
  assert.deepEqual(files(out), PUBLISHED);
  // Ignore what the real repository build already leaves out (the study cards); check only the planted files.
  assert.deepEqual(result.skipped.filter((s) => !skipped.includes(s)).sort(), [
    'css/draft.css.bak (not on the allowlist)', 'data/2099-11-02.json (not listed in data/weeks.json)', 'data/notes.json (not on the allowlist)',
    'images/mockup.svg (not on the allowlist)', 'images/newsletters/2026-10-12.jpg (not on the allowlist)',
    'images/words/scan.png (not on the allowlist)', 'js/.secret.js (not on the allowlist)', 'js/notes.md (not on the allowlist)']);
  assert.deepEqual(verifySite(out), []);
});

test('the build refuses to empty the repository or a source folder', () => {
  for (const out of [REPO, path.dirname(REPO), path.join(REPO, 'js'), path.join(REPO, 'data', 'x')]) {
    assert.throws(() => buildSite(out), /Refusing/, out);
  }
  assert.ok(fs.existsSync(path.join(REPO, 'js/app.js')));
});

test('the verifier rejects each forbidden or unapproved file', () => {
  for (const rel of ['reference/vocabulary-prototype.html', 'reference/spelling-test-prototype.html', 'tests/browser.test.js',
    'docs/STUDY-SCOOP-AUDIT-REPORT.md', 'images/newsletters/2026-10-12.jpg', 'private/roster.json', 'local-fixtures/a.json',
    'README.md', 'package.json', '.github/workflows/pages.yml', 'images/scan.png', 'js/debug.mjs']) {
    caught(brokenSite((d) => put(d, rel)), new RegExp(`^${rel.replace(/[.]/g, '\\.')} (is not on the publishing allowlist|must not be published)`));
  }
});

test('the verifier catches missing runtime files and broken references', () => {
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'css/style.css'))), /index\.html refers to css\/style\.css, which is missing/);
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'js/views/math.js'))), /js\/app\.js refers to js\/views\/math\.js, which is missing/);
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'js/lib/html.js'))), /refers to js\/lib\/html\.js, which is missing/);
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'images/cone.svg'))), /images\/cone\.svg is required but missing/);
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'index.html'))), /index\.html is required but missing/);
  caught(brokenSite((d) => put(d, 'js/extra.js', 'export const x = 1;')), /js\/extra\.js is published but never used/);
});

test('the verifier catches paths that would break under /Study-Scoop/ or reach another site', () => {
  const edit = (d, rel, from, to) => { const f = path.join(d, rel); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(from, to)); };
  caught(brokenSite((d) => edit(d, 'index.html', 'href="css/style.css"', 'href="/css/style.css"')), /breaks under \/Study-Scoop\//);
  caught(brokenSite((d) => edit(d, 'index.html', 'src="js/app.js"', 'src="https://cdn.example.com/app.js"')), /from another site/);
  caught(brokenSite((d) => edit(d, 'js/app.js', "from './lib/html.js'", "from '../../lib/html.js'")), /outside the site/);
  caught(brokenSite((d) => edit(d, 'js/app.js', "from './lib/html.js'", "from 'html'")), /use a relative path/);
});

test('the verifier checks the weekly data and its pictures', () => {
  const weeks = JSON.parse(fs.readFileSync(path.join(SITE, 'data/weeks.json'), 'utf8'));
  const [first] = weeks.weeks;
  caught(brokenSite((d) => fs.rmSync(path.join(d, `data/${first.id}.json`))), /is listed in data\/weeks\.json but missing/);
  caught(brokenSite((d) => put(d, 'data/2099-11-02.json', '{}')), /data\/2099-11-02\.json is published but not listed/);
  caught(brokenSite((d) => put(d, 'data/weeks.json', JSON.stringify({ ...weeks, current: '2030-01-07' }))), /^data\/weeks\.json: /);
  caught(brokenSite((d) => put(d, `data/${first.id}.json`, '{"id":"x"}')), new RegExp(`^data/${first.id}\\.json: `));
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'images/words/rushed.svg'))), /names picture images\/words\/rushed\.svg, which is missing/);
  caught(brokenSite((d) => fs.rmSync(path.join(d, 'images/words'), { recursive: true })), /no vocabulary pictures were published/);
});

test('a draft practice test (not listed) is left out, and a wrong answer key fails verification', () => {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-src-'));
  for (const s of ['index.html', 'css', 'js', 'data', 'images', 'fonts', 'downloads', 'labs', 'games', 'flashcards']) fs.cpSync(path.join(REPO, s), path.join(src, s), { recursive: true });
  put(src, 'data/tests/2026-10-12.json', '{"id":"2026-10-12"}');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-out-'));
  const result = buildSite(out, src);
  assert.ok(result.skipped.some((s) => s.startsWith('data/tests/2026-10-12.json (not listed')), 'draft test left out');
  // A wrong answer key, a split array whose answer does not match its picture, and a changed teacher definition.
  const broken = (change) => brokenSite((d) => {
    const f = path.join(d, 'data/tests/2026-10-19.json');
    const t = JSON.parse(fs.readFileSync(f, 'utf8'));
    change(t);
    fs.writeFileSync(f, JSON.stringify(t));
  });
  caught(broken((t) => { t.math.items.find((i) => i.id === 'm2').answer = '1'; }), /prompt says 6 × 0 but the answer is 1/);
  caught(broken((t) => { const it = t.math.items.find((i) => i.id === 'm10'); it.model.cut.at = 4; }), /does not match the picture|also matches the picture/);
  caught(broken((t) => { const it = t.vocab.items.find((i) => i.kind === 'meaning'); it.options.find((o) => o.correct).text = 'Something else'; }), /teacher's definition/);
  caught(broken((t) => { t.math.items[0].hints = ['a hint']; }), /cannot have hints/);
});

test('a link built from a template must match a published file (D51)', () => {
  assert.deepEqual(verifySite(SITE).filter((p) => /lesson-\$\{/.test(p)), [], 'the Chapter 8 Review lesson links match the published lessons');
  caught(brokenSite((d) => put(d, 'games/chapter-8-review.html', fs.readFileSync(path.join(d, 'games/chapter-8-review.html'), 'utf8').replace('lesson-${v.lesson}.html', 'missing-${v.lesson}.html'))), /refers to games\/missing-\$\{v\.lesson\}\.html, which matches no published file/);
});

test('the verifier rejects pictures with scripts or outside links, and personal names', () => {
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  caught(brokenSite((d) => put(d, 'images/words/produce.svg', svg('<script>alert(1)</script>'))), /produce\.svg contains a script/);
  caught(brokenSite((d) => put(d, 'images/words/produce.svg', svg('<rect onload="x()"/>'))), /contains a script/);
  caught(brokenSite((d) => put(d, 'images/words/produce.svg', svg('<image href="https://example.com/a.png"/>'))), /loads something from another site/);
  caught(brokenSite((d) => {
    const f = path.join(d, 'data/weeks.json'); const w = JSON.parse(fs.readFileSync(f, 'utf8'));
    w.weeks[0].label = 'Ms. Lee week'; fs.writeFileSync(f, JSON.stringify(w));
  }), /contains the personal name "Ms\. Lee"/);
});

test('only the owner-approved game and flash cards are exempt from the personal-name check (D28)', async () => {
  const { OWNER_APPROVED_NAMES } = await import('../../scripts/build-site.js');
  assert.deepEqual([...OWNER_APPROVED_NAMES], ['games/multiplication-mastery-8.html', 'flashcards/2026-11-30/index.html', 'games/learning-club.html', 'games/galaxy-flash-cards.html', 'games/project-georgia-habitat.html']);
});
