# Publishing the Website

One GitHub Pages site, production only:

| | URL | Built from | Updates when |
|---|---|---|---|
| **Production** | https://bazeocrisy.github.io/Study-Scoop/ | `main` | an approved pull request is merged into `main` |

The public live preview at `/preview/` (built from `develop`) was retired by the Product Owner on 2026-11-30 (DECISIONS D45). The `develop` branch and its history stay in the repository for rollback, but they are no longer built or published.

## Development flow

1. The Product Architect designs a feature.
2. Claude builds it on a feature branch from `main` and runs the tests. A pull request to `main` runs every test and builds and verifies the site (nothing is published).
3. The Product Owner reviews the pull request and screenshots, or runs the branch locally (`npm run serve`).
4. **The Product Owner explicitly approves the merge.** After it is merged, production updates automatically.

Nothing ever merges automatically. A failing test stops the publish, and the live site stays as it was.

## What is published

Only the student-facing runtime files, copied by `scripts/build-site.js` from an explicit allowlist and verified:

| Published | Never published |
|---|---|
| `index.html`, `css/*.css`, `js/` modules | `reference/` (prototypes), `tests/`, `scripts/`, `.github/` |
| `data/weeks.json` and each week **listed** in it | `docs/`, any `.md` file, `package.json` |
| `images/cone.svg`, `images/words/*.svg` | Week files not yet listed (drafts), `images/words/*.png` study cards (D13, D14), photos, scans, private folders |

The verifier fails the build if a forbidden path appears, a reference is missing or absolute, a module is unused, the data is invalid, a picture contains a script, or a personal name from the original materials appears. **The repository itself is public:** leaving a file off the website does not hide it on GitHub.

## Workflow (`.github/workflows/pages.yml`)

- **Pull requests:** all tests, build and verify. Nothing is published.
- **Push to `main`:** unit tests, the allowlist build, every existing production browser test in parallel lanes, then one publish of production at `/`. A failed or cancelled lane blocks publication. The build fails if a `preview/` folder appears. Each lane checks the exact verified revision and compares the digest of its built files to the publishing artifact.
- **Run workflow (Actions tab):** rebuilds and republishes production; use after a GitHub outage.
- Actions are pinned to commit SHAs; each job has least-privilege permissions. Only `main` publishes.

## Weekly content

Friday newsletter or Monday homework changes follow the same flow: Claude updates the week on a feature branch, the Product Owner checks it (including every vocabulary definition against the class sheet), then approves the merge into `main`.

## Rollback

- **Production:** revert the bad merge on `main` (GitHub's *Revert* button on the merged pull request); production republishes automatically.
- **Bring back the preview:** revert the D45 workflow change (`.github/workflows/pages.yml`); `develop` is still in the repository.
- **Take the whole site down:** Settings → Pages → *Unpublish site*.

## Checking locally

```
npm run build        # builds and verifies _site (prints what was left out)
npm run test:site    # builds, then runs every browser check against _site only
```
