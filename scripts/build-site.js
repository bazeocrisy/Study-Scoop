// Builds the publishable website from an explicit allowlist, then verifies it (docs/DEPLOYMENT.md, DECISIONS D11).
// Only student-facing runtime files are copied. Prototypes, tests, docs and anything not listed below never reach the site.
// Run: node scripts/build-site.js [outDir]   (default _site; exits 1 if verification finds a problem)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateIndex, validateWeek } from '../js/lib/validate.js';
import { validateLesson, validateLessonIndex } from '../js/lib/lessons.js';
import { validateChapters } from '../js/lib/chapters.js';
import { validateMathPractice, validateMathWords, validateTests } from '../js/lib/activities.js';
import { pictureName } from '../js/lib/data.js';
import { validateArea } from '../js/lib/area.js';
import { validatePacket } from '../js/lib/homework.js';
import { validateReadingIndex, validateStory } from '../js/lib/reading.js';
import { isWordIllustration } from '../js/lib/word-illustrations.js';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The only files that may be published. A path must match one pattern exactly. */
export const ALLOW = [
  /^index\.html$/,
  /^labs\/\d{4}-\d{2}-\d{2}-(?:spelling|vocab)\.html$/,
  // Stand-alone games (D28, D32).
  /^games\/multiplication-mastery-8\.html$/,
  /^games\/fraction-scoop-shop\.html$/,
  // Learning Club, a stand-alone page linked from Skill Builders (D38).
  /^games\/learning-club\.html$/,
  // Math Galaxy (Galaxy Flash Cards), a stand-alone fact game linked at the bottom of the Math page (D50).
  /^games\/galaxy-flash-cards\.html$/,
  // Read & Respond: a stand-alone listen, read and write-a-sentence page (draft, awaiting audit and owner approval). Ships with no story text; a grown-up adds it, and it travels only in the share link.
  /^games\/read-respond\.html$/,
  // Read & Respond stage picture: the owner's own illustration, shown only when a story link asks for it.
  /^games\/read-respond-scene\.webp$/,
  // Lesson 8-1, a stand-alone lesson on the Math chapter picker (D41).
  /^games\/lesson-8-1\.html$/,
  // Lesson 8-2, beside 8-1 inside the Chapter 8 card (D46).
  /^games\/lesson-8-2\.html$/,
  // Lesson 8-3, beside 8-1 and 8-2 inside the Chapter 8 card (D47).
  /^games\/lesson-8-3\.html$/,
  // Lessons 8-4 and 8-5, after 8-3 inside the Chapter 8 card (D48).
  /^games\/lesson-8-4\.html$/,
  /^games\/lesson-8-5\.html$/,
  // Lessons 8-6 and 8-7, after 8-5 in the Chapter 8 hub (draft, awaiting audit and owner approval).
  /^games\/lesson-8-6\.html$/,
  /^games\/lesson-8-7\.html$/,
  // Chapter 8 hub: same menu as Chapter 7 (Vocabulary, Lessons, Homework, Test Tricks, Practice, Chapter Test); lessons stay stand-alone pages.
  /^games\/chapter-8\.html$/,
  // Chapter 8 Homework Lean, a stand-alone learn-then-practice page beside the lessons in the Chapter 8 card.
  /^games\/chapter-8-homework\.html$/,
  // Chapter 8 Review: Vocabulary, Test Tricks, Practice Questions and Chapter Test, linked from the four hub cards (D51).
  /^games\/chapter-8-review\.html$/,
  // Fraction Championship: Topic 8 test prep, one entry inside Chapter 8 Review (D53, awaiting owner review). Its own modules, styles,
  // artwork manifest and (once supplied and approved) artwork; progress only in this browser.
  /^games\/fraction-championship\.html$/,
  /^games\/fraction-championship\/[a-z0-9-]+\.(?:js|css|json)$/,
  /^games\/fraction-championship\/art\/[a-z0-9-]+\.(?:webp|png)$/,
  // Fraction Flavors (D54): Topic 8 step-by-step study guide, one self-contained page; first entry inside Chapter 8 Review.
  /^games\/fraction-flavors\.html$/,
  // Fraction Flavors paper practice (D57): the printable worksheet and its answer key, made by Study Scoop (no scans).
  /^games\/fraction-flavors\/(?:paper-practice|answer-key)\.pdf$/,
  // Fraction Flavors share picture (D59): the thumbnail shown when the link is emailed or texted; drawn by Study Scoop, no photos.
  /^games\/fraction-flavors\/share\.png$/,
  // Math Arcade (D60, awaiting owner approval to publish): multiplication facts 1 to 12 in three arcade games, with one shared
  // learning engine, a daily challenge, an assessment and a grown-up dashboard. Its own modules, styles, artwork manifest and
  // (once supplied) artwork; progress only in this browser.
  /^games\/math-arcade\.html$/,
  /^games\/math-arcade-sw\.js$/,
  /^games\/math-arcade\/manifest\.webmanifest$/,
  /^games\/math-arcade\/brand\/(?:icon-192|icon-512|apple-touch)\.png$/,
  /^games\/math-arcade\/[a-z0-9-]+\.(?:js|css|json)$/,
  /^games\/math-arcade\/art\/[a-z0-9-]+\.(?:webp|png)$/,
  // Projects (D52): the Georgia Habitat Project, a stand-alone step-by-step page listed on the Projects section.
  // The owner approved publishing the team's first names, the teacher packet, the easy-read copy and both guides (full name cropped out).
  /^games\/project-georgia-habitat\.html$/,
  /^games\/projects\/georgia-habitat\/[a-z0-9-]+\.(?:webp|pdf)$/,
  // Stand-alone weekly spelling flash cards, one self-contained page per week (owner-approved child's name, like D28).
  /^flashcards\/\d{4}-\d{2}-\d{2}\/index\.html$/,
  /^css\/[a-z0-9-]+\.css$/,
  /^js\/(?:(?:lib|views)\/)?[a-z0-9-]+\.js$/,
  /^data\/(?:weeks|pictures|\d{4}-\d{2}-\d{2})\.json$/,
  /^data\/lessons\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/,
  /^data\/tests\/(?:index|\d{4}-\d{2}-\d{2})\.json$/,
  /^data\/practice\/(?:math|math-words|area)\.json$/,
  /^data\/reading\/(?:index|[a-z][a-z0-9]*)\.json$/,
  /^data\/homework\/(?:index|\d{4}-\d{2}-\d{2})\.json$/,
  /^downloads\/homework-\d{4}-\d{2}-\d{2}\.pdf$/,
  /^images\/cone\.svg$/,
  /^images\/words\/[a-z0-9-]+\.(?:svg|webp)$/,
  // Original newsletter flyers, only after a privacy review recorded in the week file (D26). Raw photos stay in images/newsletters (never published).
  /^images\/flyers\/\d{4}-\d{2}-\d{2}-[a-z]+\.webp$/,
  /^images\/homework\/\d{4}-\d{2}-\d{2}-[a-z]+(?:-[a-z]+)*\.webp$/,
  /^fonts\/[a-z0-9-]+\.woff2$/,
];
/** Where the build looks. Nothing outside these is ever read. */
const SOURCES = ['index.html', 'css', 'js', 'data', 'images', 'fonts', 'downloads', 'labs', 'games', 'flashcards'];
/** Runtime files the site cannot work without. */
export const REQUIRED = ['index.html', 'css/style.css', 'js/app.js', 'data/weeks.json', 'images/cone.svg'];
/** Source kept for its audited tests but no longer used by any page (Lesson 7-1 journey replaced the Partition Lab). */
export const RETIRED = ['js/lib/partition-reasoning.js'];
/** Word pictures kept in the repository but not published (forensic audit 2026-11-13): the 2026-11-09 spelling
 *  illustration replaces the first five, and fortunate.webp did not show the meaning clearly (the clover drawing,
 *  images/words/fortunate.svg, is shown instead). Each is also left out of data/pictures.json "photos". */
export const WITHHELD = ['extract', 'formed', 'fortunate', 'inform', 'misinform', 'uninformed'].map((w) => `images/words/${w}.webp`);
/** Named so a check proves they are absent (the allowlist already excludes them). */
export const FORBIDDEN = [
  'reference', 'reference/vocabulary-prototype.html', 'reference/spelling-test-prototype.html',
  'tests', 'tests/browser.test.js', 'docs', 'docs/STUDY-SCOOP-AUDIT-REPORT.md', 'docs/original-handoff',
  'images/newsletters', 'private', 'local-fixtures', 'scripts', '.github', '.git', 'node_modules',
  'package.json', 'README.md', 'STATUS.md', 'CLAUDE.md', '.gitignore',
];
// Personal names from the original materials (DECISIONS D2). None may be published.
const NAMES = /\bChris\b|Chris's|Christopher|Bazemore|Ms\. Lee|\bMaya\b|\bJordan\b|\bSam\b/;
/** The Product Owner chose to publish their own child's name and photos in this one game (D28). No other file is exempt. */
export const OWNER_APPROVED_NAMES = new Set(['games/multiplication-mastery-8.html', 'flashcards/2026-11-30/index.html', 'games/learning-club.html', 'games/galaxy-flash-cards.html', 'games/project-georgia-habitat.html']);

const isAllowed = (rel) => ALLOW.some((re) => re.test(rel));

function walk(root, dir = '') {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  if (!fs.statSync(full).isDirectory()) return [dir];
  const out = [];
  for (const e of fs.readdirSync(full, { withFileTypes: true })) out.push(...walk(root, dir ? `${dir}/${e.name}` : e.name));
  return out;
}

const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Copies allowed files from `src` into a fresh `out`. Returns what was copied and what was left out (and why). */
// D55: every published page reads aloud with the most natural voice on the device. The build links js/natural-voice.js
// as the first script in each page's <head>; the source pages (and their audited hashes) are unchanged. Pages with their
// own voice design are left alone: the Fraction Championship keeps personal lines on device voices, and Fraction Flavors
// already ranks voices the same way. The Math Arcade promises that nothing is sent anywhere, so it uses device voices only
// (games/math-arcade/audio.js) and must not get this script, which prefers online voices.
export const OWN_VOICE = ['games/fraction-championship.html', 'games/fraction-flavors.html', 'games/math-arcade.html'];
export function withNaturalVoice(html, rel) {
  const up = '../'.repeat(rel.split('/').length - 1);
  const tag = `<script src="${up}js/natural-voice.js"></script>`;
  if (!/<head[^>]*>/i.test(html)) throw new Error(`${rel} has no <head> for the natural voice`);
  return html.replace(/<head[^>]*>/i, (h) => `${h}\n${tag}`);
}

export function buildSite(out, src = REPO) {
  out = path.resolve(out);
  // The output folder is deleted first, so never let it be the repository, a source folder or anything above them.
  const inside = (a, b) => a === b || a.startsWith(b + path.sep);
  if (inside(path.resolve(src), out) || SOURCES.some((s) => inside(out, path.resolve(src, s)))) {
    throw new Error(`Refusing to build into ${out}`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  const listed = new Set(readJSON(path.join(src, 'data/weeks.json')).weeks.map((w) => `data/${w.id}.json`));
  const lessonIndex = path.join(src, 'data/lessons/index.json');
  const lessons = new Set(fs.existsSync(lessonIndex) ? readJSON(lessonIndex).lessons.map((l) => `data/lessons/${l.id}.json`) : []);
  const readingIndex = path.join(src, 'data/reading/index.json');
  const readingStories = new Set(fs.existsSync(readingIndex) ? readJSON(readingIndex).stories.map((r) => `data/reading/${r.id}.json`) : []);
  const testIndex = path.join(src, 'data/tests/index.json');
  const testWeeks = new Set(fs.existsSync(testIndex) ? readJSON(testIndex).weeks.filter((id) => listed.has(`data/${id}.json`)).map((id) => `data/tests/${id}.json`) : []);
  // A flyer is published only when a listed week names it in its reviewed "flyer" (D26).
  const flyers = new Set([...listed].flatMap((f) => { try { const w = readJSON(path.join(src, f)); return [w.flyer, w.homeworkPapers].flatMap((papers) => papers?.reviewed ? (papers.pages || []).map((pg) => pg.src) : []); } catch { return []; } }));
  const copied = [], skipped = [];
  const labs = new Set([...listed].flatMap((f) => Object.values(readJSON(path.join(src, f)).labs || {})));
  for (const rel of SOURCES.flatMap((s) => walk(src, s))) {
    let why = null;
    if (!isAllowed(rel)) why = 'not on the allowlist';
    else if (RETIRED.includes(rel)) why = 'retired: kept in the repository for its tests, not used by the site';
    else if (WITHHELD.includes(rel)) why = 'withheld: kept in the repository, not used by the site';
    else if (rel.startsWith('labs/') && !labs.has(rel)) why = 'not named by a published week';
    else if (/^data\/\d/.test(rel) && !listed.has(rel)) why = 'not listed in data/weeks.json';
    else if (/^data\/lessons\/(?!index\.json$)/.test(rel) && !lessons.has(rel)) why = 'not listed in data/lessons/index.json';
    else if (/^data\/reading\/(?!index\.json$)/.test(rel) && !readingStories.has(rel)) why = 'not listed in data/reading/index.json';
    else if (/^data\/tests\/(?!index\.json$)/.test(rel) && !testWeeks.has(rel)) why = 'not listed in data/tests/index.json (or its week is not published)';
    else if (/^images\/(?:flyers|homework)\//.test(rel) && !flyers.has(rel)) why = 'not named in a published week\'s privacy-reviewed flyer';
    if (why) { skipped.push(`${rel} (${why})`); continue; }
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    if (rel.endsWith('.html') && !OWN_VOICE.includes(rel)) fs.writeFileSync(path.join(out, rel), withNaturalVoice(fs.readFileSync(path.join(src, rel), 'utf8'), rel));
    else fs.copyFileSync(path.join(src, rel), path.join(out, rel));
    copied.push(rel);
  }
  return { copied, skipped };
}

// Local references in the page, stylesheets and modules. Each must resolve inside the site.
const htmlRefs = (text) => [...text.matchAll(/\s(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
const cssRefs = (text) => [...text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
const jsRefs = (text) => [...text.matchAll(/(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/gm)]
  .map((m) => m[1] || m[2]);

/** Returns plain-English problems with a built site folder; an empty list means it is safe to publish. */
export function verifySite(dir) {
  const problems = [];
  const files = walk(dir);
  const has = (rel) => fs.existsSync(path.join(dir, rel));
  const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');

  for (const rel of files) if (!isAllowed(rel)) problems.push(`${rel} is not on the publishing allowlist`);
  for (const rel of FORBIDDEN) if (has(rel)) problems.push(`${rel} must not be published`);
  for (const rel of WITHHELD) if (has(rel)) problems.push(`${rel} is withheld and must not be published`);
  for (const rel of REQUIRED) if (!has(rel)) problems.push(`${rel} is required but missing`);
  if (problems.length && !has('index.html')) return problems;

  // Follow every reference from index.html; each must exist, be relative, and stay inside the site.
  const entrypoints = ['index.html', ...files.filter((f) => /^(?:labs|games|flashcards)\//.test(f) && f.endsWith('.html'))];
  const used = new Set(entrypoints);
  const queue = [...entrypoints];
  while (queue.length) {
    const from = queue.shift();
    if (!has(from)) continue;
    const text = read(from);
    const refs = from.endsWith('.html') ? [...htmlRefs(text), ...[...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].flatMap((m) => cssRefs(m[1]))] : from.endsWith('.css') ? cssRefs(text) : jsRefs(text);
    for (const ref of refs) {
      if (ref.startsWith('#') || ref.startsWith('data:')) continue;
      if (/^[a-z]+:|^\/\//i.test(ref)) { problems.push(`${from} loads ${ref} from another site`); continue; }
      if (ref.startsWith('/')) { problems.push(`${from} uses ${ref}, which breaks under /Study-Scoop/; use a relative path`); continue; }
      if (from.endsWith('.js') && !ref.startsWith('.')) { problems.push(`${from} imports ${ref}; use a relative path`); continue; }
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), ref.split(/[?#]/)[0]));
      if (target.startsWith('..')) { problems.push(`${from} refers to ${ref}, outside the site`); continue; }
      // A link built in a script from a template (for example lesson-${n}.html): it must match at least one published file (D51).
      if (target.includes('${')) {
        const re = new RegExp('^' + target.split(/\$\{[^}]*\}/).map((x) => x.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join('[^/]+') + '$');
        if (!files.some((f) => re.test(f))) problems.push(`${from} refers to ${target}, which matches no published file`);
        continue;
      }
      if (!has(target)) { problems.push(`${from} refers to ${target}, which is missing`); continue; }
      if (!used.has(target)) { used.add(target); if (/\.(css|js)$/.test(target)) queue.push(target); }
    }
  }
  // The offline worker is registered dynamically by install.js (only after explicit choice).
  if (used.has('games/math-arcade/install.js') && has('games/math-arcade-sw.js')) used.add('games/math-arcade-sw.js');
  for (const rel of files) if (/\.(css|js)$/.test(rel) && !used.has(rel)) problems.push(`${rel} is published but never used`);

  // Math Arcade: the Rewards shop shows a small copy (art/thumb-<picture>.webp, made by scripts/make-arcade-thumbs.py) of
  // each stadium, bat, batter, ship, car and track. Each copy must be published and small, and none may be a stray.
  if (has('games/math-arcade/asset-manifest.json')) {
    const SHOP_PICTURES = /^(?:derby-stadium|derby-bat|derby-batter|galaxy-ship|racers-car|racers-bg|hoops-court|hoops-ball)-[a-z0-9]+$/;
    const want = (readJSON(path.join(dir, 'games/math-arcade/asset-manifest.json')).assets || []).filter((a) => a.status === 'installed' && SHOP_PICTURES.test(a.id)).map((a) => `games/math-arcade/art/thumb-${a.id}.webp`);
    for (const rel of want) {
      if (!has(rel)) problems.push(`${rel} is missing: run python3 scripts/make-arcade-thumbs.py`);
      else if (fs.statSync(path.join(dir, rel)).size > 20000) problems.push(`${rel} is too big for a shop thumbnail (over 20 KB)`);
    }
    for (const rel of files) if (/^games\/math-arcade\/art\/thumb-/.test(rel) && !want.includes(rel)) problems.push(`${rel} is a thumbnail with no shop picture`);
  }

  // Weekly data: valid, listed, complete, and every picture it names exists.
  if (has('data/weeks.json')) {
    const index = readJSON(path.join(dir, 'data/weeks.json'));
    problems.push(...validateIndex(index).map((p) => `data/weeks.json: ${p}`));
    const listed = new Set((index.weeks || []).map((w) => `data/${w.id}.json`));
    let vocabPictures = 0;
    for (const rel of files) if (/^data\/\d/.test(rel) && !listed.has(rel)) problems.push(`${rel} is published but not listed in data/weeks.json`);
    for (const w of index.weeks || []) {
      const rel = `data/${w.id}.json`;
      if (!has(rel)) { problems.push(`${rel} is listed in data/weeks.json but missing`); continue; }
      const week = readJSON(path.join(dir, rel));
      problems.push(...validateWeek(week, w.id).map((p) => `${rel}: ${p}`));
      for (const lab of Object.values(week.labs || {})) if (!has(lab)) problems.push(`${rel} names missing illustrated lab ${lab}`);
      for (const paper of [week.flyer, week.homeworkPapers]) {
        for (const pg of paper?.pages || []) if (!has(pg.src)) problems.push(`${rel} names missing original paper ${pg.src}`);
      }
      for (const w of week.spelling?.words || []) {
        if (w.img && !has(`images/words/${w.img}.svg`)) problems.push(`${rel} names picture images/words/${w.img}.svg, which is missing`);
      }
      vocabPictures += (week.vocab?.words || []).filter((w) => has(`images/words/${pictureName(w.word)}.svg`)).length;
    }
    // Vocabulary pictures are optional per word (a missing one is hidden), but a site with none means the images were left out.
    if (!vocabPictures) problems.push('no vocabulary pictures were published');
    const labs = new Set((index.weeks || []).flatMap((w) => has(`data/${w.id}.json`) ? Object.values(readJSON(path.join(dir, `data/${w.id}.json`)).labs || {}) : []));
    for (const rel of files.filter((f) => f.startsWith('labs/'))) {
      if (!labs.has(rel)) problems.push(`${rel} is published but not named by a week`);
      const back = /class="lab-return"[\s\S]*?href="([^"]+)"/.exec(read(rel))?.[1];
      const match = /^labs\/(\d{4}-\d{2}-\d{2})-(spelling|vocab)\.html$/.exec(rel);
      if (!match || back !== `../index.html#${match[2]}?week=${match[1]}`) problems.push(`${rel} needs the correct week and subject in its relative return link`);
    }
  }

  if (has('data/pictures.json')) {
    for (const [week, subjects] of Object.entries(readJSON(path.join(dir, 'data/pictures.json')).illustrations || {})) {
      for (const [subject, words] of Object.entries(subjects)) for (const [word, p] of Object.entries(words)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || !['spelling', 'vocab'].includes(subject) || !isWordIllustration(p)) problems.push(`data/pictures.json: invalid illustration for ${week}/${subject}/${word}`);
        else if (!has(p.src)) problems.push(`data/pictures.json: missing illustration ${p.src}`);
      }
    }
  }

  // Lessons: the index is valid, every listed lesson is published and passes the lesson checks (its math included),
  // and nothing unlisted is published (a draft lesson stays off the site, like a draft week).
  if (has('data/lessons/index.json')) {
    const lessonIndex = readJSON(path.join(dir, 'data/lessons/index.json'));
    problems.push(...validateLessonIndex(lessonIndex), ...validateChapters(lessonIndex));
    const ids = new Set((lessonIndex.lessons || []).map((l) => l.id));
    for (const rel of files.filter((f) => /^data\/lessons\/(?!index\.json$)/.test(f))) {
      if (!ids.has(rel.slice('data/lessons/'.length, -'.json'.length))) problems.push(`${rel} is published but not listed in data/lessons/index.json`);
    }
    for (const id of ids) {
      const rel = `data/lessons/${id}.json`;
      if (!has(rel)) { problems.push(`${rel} is listed in data/lessons/index.json but missing`); continue; }
      problems.push(...validateLesson(readJSON(path.join(dir, rel)), id).map((p) => `${rel}: ${p}`));
    }
  }
  // Reading Coach (D27): the library index is valid, every listed story is published and passes the story checks
  // (word count, clue words, answer keys), and nothing unlisted is published.
  if (has('data/reading/index.json')) {
    const readingIndex = readJSON(path.join(dir, 'data/reading/index.json'));
    problems.push(...validateReadingIndex(readingIndex));
    const ids = new Set((readingIndex.stories || []).map((r) => r.id));
    for (const rel of files.filter((f) => /^data\/reading\/(?!index\.json$)/.test(f))) {
      if (!ids.has(rel.slice('data/reading/'.length, -'.json'.length))) problems.push(`${rel} is published but not listed in data/reading/index.json`);
    }
    for (const entry of readingIndex.stories || []) {
      const rel = `data/reading/${entry.id}.json`;
      if (!has(rel)) { problems.push(`${rel} is listed in data/reading/index.json but missing`); continue; }
      problems.push(...validateStory(readJSON(path.join(dir, rel)), entry));
    }
  }
  // Practice tests: each listed week's tests are published, belong to a published week, and pass every check
  // (answer keys, pictures, teacher definitions). Nothing unlisted is published.
  if (has('data/tests/index.json')) {
    const weeks = readJSON(path.join(dir, 'data/tests/index.json')).weeks;
    if (!Array.isArray(weeks)) problems.push('data/tests/index.json: "weeks" must be a list');
    for (const rel of files.filter((f) => /^data\/tests\/(?!index\.json$)/.test(f))) {
      if (!(weeks || []).includes(rel.slice('data/tests/'.length, -'.json'.length))) problems.push(`${rel} is published but not listed in data/tests/index.json`);
    }
    // A test listed for a week that is not published (a draft week) is simply left out, like the week itself.
    for (const id of (weeks || []).filter((w) => has(`data/${w}.json`))) {
      const rel = `data/tests/${id}.json`;
      if (!has(rel)) { problems.push(`${rel} is listed in data/tests/index.json but missing`); continue; }
      problems.push(...validateTests(readJSON(path.join(dir, rel)), readJSON(path.join(dir, `data/${id}.json`))));
    }
  }
  // Homework packets (D23): Study Scoop's own version of the week's homework. Every question is checked, and its
  // download must be a PDF that Study Scoop printed itself (never a scan of a class worksheet).
  if (has('data/homework/index.json')) {
    const weeks = readJSON(path.join(dir, 'data/homework/index.json')).weeks;
    if (!Array.isArray(weeks)) problems.push('data/homework/index.json: "weeks" must be a list');
    for (const rel of files.filter((f) => /^data\/homework\/(?!index\.json$)/.test(f))) {
      if (!(weeks || []).includes(rel.slice('data/homework/'.length, -'.json'.length))) problems.push(`${rel} is published but not listed in data/homework/index.json`);
    }
    for (const id of weeks || []) {
      const rel = `data/homework/${id}.json`;
      if (!has(rel)) { problems.push(`${rel} is listed in data/homework/index.json but missing`); continue; }
      const packet = readJSON(path.join(dir, rel));
      problems.push(...validatePacket(packet, id));
      if (packet.download) {
        if (!has(packet.download)) problems.push(`${rel}: its download ${packet.download} is missing`);
        else {
          const pdf = fs.readFileSync(path.join(dir, packet.download)).toString('latin1');
          if (!pdf.startsWith('%PDF') || !/\/Producer \(Skia\/PDF/.test(pdf)) problems.push(`${packet.download} must be the PDF Study Scoop prints from its own page (npm run homework-pdf), never a scan`);
        }
      }
    }
  }
  for (const rel of files.filter((f) => f.startsWith('downloads/'))) {
    const owner = has('data/homework/index.json') && (readJSON(path.join(dir, 'data/homework/index.json')).weeks || []).some((id) => has(`data/homework/${id}.json`) && readJSON(path.join(dir, `data/homework/${id}.json`)).download === rel);
    if (!owner) problems.push(`${rel} is published but no homework packet names it`);
  }
  // Math practice problems: every answer key, picture and property is checked before publishing.
  if (has('data/practice/math.json')) problems.push(...validateMathPractice(readJSON(path.join(dir, 'data/practice/math.json'))));
  // Math Vocabulary questions: every property, definition and true-or-false key is checked before publishing.
  if (has('data/practice/math-words.json')) problems.push(...validateMathWords(readJSON(path.join(dir, 'data/practice/math-words.json'))));
  // Topic 6: Area questions: every answer is worked out again from its picture or numbers, and every word question
  // uses the teacher's exact definitions from its week.
  if (has('data/practice/area.json')) {
    const bank = readJSON(path.join(dir, 'data/practice/area.json'));
    const rel = `data/${bank.week}.json`;
    if (!has(rel)) problems.push(`data/practice/area.json: its week ${bank.week} is not published`);
    else problems.push(...validateArea(bank, readJSON(path.join(dir, rel))));
  }

  // The picture list must match the published pictures exactly (pages use it so they never ask for a missing file).
  if (has('data/pictures.json')) {
    const list = readJSON(path.join(dir, 'data/pictures.json'));
    const atlases = new Set(Object.values(list.illustrations || {}).flatMap((subjects) => Object.values(subjects).flatMap((words) => Object.values(words))).filter(isWordIllustration).map((p) => p.src));
    const names = (ext, listed = []) => files
      .filter((f) => f.startsWith('images/words/') && f.endsWith(ext))
      .map((f) => ({ file: f, name: f.slice('images/words/'.length, -ext.length) }))
      .filter(({ file, name }) => !atlases.has(file) || listed.includes(name))
      .map(({ name }) => name).sort();
    if (JSON.stringify(list.photos) !== JSON.stringify(names('.webp', list.photos))) problems.push('data/pictures.json: "photos" does not match the published .webp pictures');
    if (JSON.stringify(list.drawings) !== JSON.stringify(names('.svg'))) problems.push('data/pictures.json: "drawings" does not match the published .svg pictures');
  }

  // Pictures may not run scripts or load anything; no published text may contain personal names.
  for (const rel of files.filter((f) => f.endsWith('.svg'))) {
    const text = read(rel);
    if (/<script|\son[a-z]+\s*=|<foreignObject/i.test(text)) problems.push(`${rel} contains a script`);
    if (/(?:href|src)\s*=\s*["'](?:https?:)?\/\//i.test(text)) problems.push(`${rel} loads something from another site`);
  }
  for (const rel of files.filter((f) => /\.(html|css|js|json|svg)$/.test(f) && !OWNER_APPROVED_NAMES.has(f))) {
    const m = NAMES.exec(read(rel));
    if (m) problems.push(`${rel} contains the personal name ${JSON.stringify(m[0])}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const out = path.resolve(process.argv[2] || path.join(REPO, '_site'));
  const { copied, skipped } = buildSite(out);
  console.log(`Built ${path.relative(REPO, out) || out}: ${copied.length} files published, ${skipped.length} left out.`);
  for (const s of skipped) console.log(`  left out: ${s}`);
  const problems = verifySite(out);
  if (problems.length) {
    console.log(`\nNOT SAFE TO PUBLISH (${problems.length} problem${problems.length > 1 ? 's' : ''}):`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exit(1);
  }
  console.log('Verified: only approved files, every reference resolves, data valid, no personal names.');
}


