// Publishing workflow: production from main only, with every required check before publication (D15, D45).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO } from '../../scripts/build-site.js';

const YML = fs.readFileSync(path.join(REPO, '.github/workflows/pages.yml'), 'utf8').replace(/\r\n/g, '\n');
const job = (name) => {
  const m = YML.match(new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z-]+:\\n|$)`));
  assert.ok(m, `job ${name} exists`);
  return m[1];
};
const inOrder = (text, patterns) => {
  let at = -1;
  for (const p of patterns) {
    const i = text.slice(at + 1).search(p);
    assert.ok(i >= 0, `${p} appears after position ${at}`);
    at += 1 + i;
  }
};
const files = (field) => [...job('browser').matchAll(new RegExp(`^\\s+${field}: ([^\\n]+)$`, 'gm'))]
  .flatMap((m) => m[1].trim().split(/\s+/)).sort();

test('pushes to main publish; pull requests only check; all test lanes gate publication (D45)', () => {
  assert.match(YML, /\non:\n  pull_request:\n  push:\n    branches: \[main\]\n  workflow_dispatch:\n/);
  assert.match(YML, /\npermissions: \{\}\n/);
  assert.match(job('check'), /if: always\(\) && github\.event_name == 'pull_request'/);
  assert.match(job('check'), /needs: \[build, browser\]/);
  assert.match(job('check'), /test "\$BUILD_RESULT" = success\n\s+test "\$BROWSER_RESULT" = success/);
  assert.doesNotMatch(job('check') + job('browser'), /upload-pages-artifact|deploy-pages|pages: write/);
  assert.match(job('build'), /name: Upload the site for publishing\n\s+if: github\.event_name != 'pull_request'\n\s+uses: actions\/upload-pages-artifact/);
  assert.match(job('deploy'), /if: github\.event_name != 'pull_request'\n\s+needs: \[build, browser\]/);
  assert.match(job('deploy'), /name: github-pages/);
  assert.doesNotMatch(job('deploy'), /always\(\)|continue-on-error/);
});

test('production comes from the exact main revision; each browser lane verifies the identical allowlisted site (D45)', () => {
  inOrder(job('build'), [
    /ref: \$\{\{ github\.event_name == 'workflow_dispatch' && 'main' \|\| github\.sha \}\}/,
    /run: npm test\n/,
    /run: node scripts\/build-site\.js _site\n/,
    /test ! -e _site\/preview\n/,
    /id: snapshot/,
    /echo "revision=\$\(git rev-parse HEAD\)"/,
    /echo "digest=\$\(cd _site .*sha256sum/,
    /upload-pages-artifact@[0-9a-f]{40} .*\n\s+with:\n\s+path: _site\n/,
  ]);
  inOrder(job('browser'), [
    /needs: build/,
    /ref: \$\{\{ needs\.build\.outputs\.revision \}\}/,
    /test "\$\(git rev-parse HEAD\)" = "\$REVISION"/,
    /node scripts\/build-site\.js _site/,
    /test "\$\(cd _site .*sha256sum.*\)" = "\$DIGEST"/,
    /node "tests\/\$file" --site _site/,
  ]);
  assert.doesNotMatch(YML.replace(/^#.*$/gm, ''), /develop|_preview/);
});

test('every original repository and built-site validation runs exactly once, with no failed lane ignored', () => {
  const scripts = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).scripts;
  const repoExpected = scripts['test:browser'].split(' && ').map((cmd) => {
    const m = cmd.match(/^node tests\/(\S+)$/);
    assert.ok(m, `unrecognized browser test command: ${cmd}`);
    return m[1];
  }).sort();
  const siteExpected = [
    'browser.test.js', 'homework-nov02.browser.js', 'homework-dec07.browser.js',
    'weekly-labs.browser.js', 'layout.browser.js', 'simple-learning.browser.js',
    'math-arcade.browser.js', 'math-arcade-audit-data.browser.js', 'math-arcade-audit-engine.browser.js',
    'math-arcade-audit-play.browser.js', 'math-arcade-audit-visual.browser.js',
    'math-arcade-hoops.browser.js', 'math-arcade-division.browser.js',
  ].sort();
  assert.deepEqual(files('repo'), repoExpected);
  assert.deepEqual(files('site'), siteExpected);
  assert.match(job('browser'), /fail-fast: false/);
  assert.match(job('browser'), /name: Browser tests \(repository\)\n\s+if: github\.event_name == 'pull_request'/);
  assert.match(job('browser'), /TESTS: \$\{\{ matrix\.repo \}\}[\s\S]*?set -euo pipefail\n\s+for file in \$TESTS; do node "tests\/\$file"; done/);
  assert.match(job('browser'), /TESTS: \$\{\{ matrix\.site \}\}[\s\S]*?set -euo pipefail\n\s+for file in \$TESTS; do/);
  assert.doesNotMatch(YML, /continue-on-error/);
  assert.match(job('browser'), /dec07-homework-review/);
});

test('actions are pinned, credentials are not kept, and only deploy may write to Pages', () => {
  const uses = [...YML.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length >= 6);
  for (const u of uses) assert.match(u, /^actions\/[a-z-]+@[0-9a-f]{40}$/, u);
  assert.equal((YML.match(/persist-credentials: false/g) || []).length, (YML.match(/actions\/checkout@/g) || []).length);
  assert.equal((YML.match(/pages: write/g) || []).length, 1);
  assert.match(job('deploy'), /pages: write/);
  assert.doesNotMatch(YML.replace(/^#.*$/gm, ''), /merge|contents: write|secrets\./i);
});
