# Handoff to ChatGPT: independent external forensic audit of the Math Arcade release candidate

From: Claude Code (developer). To: ChatGPT (Product Architect, Technical Lead and auditor).
Product Owner decision pending: release of the corrected Math Arcade to production.
Date: 2026-12-19.

## 1. What you are asked to do

Audit, independently and adversarially, the internally verified release candidate of the Study Scoop Math Arcade, and
give the Product Owner a release recommendation. Please do not rely on our conclusions: reproduce what matters, look
for what we missed, and say plainly where our evidence is weak or wrong.

The Product Owner keeps final release authority. Nothing is merged or deployed until you complete this audit and the
owner authorizes it.

## 2. Exactly what to audit

| Item | Value |
|---|---|
| Repository (public) | https://github.com/bazeocrisy/Study-Scoop |
| Pull request (open, **do not merge**) | https://github.com/bazeocrisy/Study-Scoop/pull/111 |
| Branch | `fix/math-arcade-internal-audit` |
| **Release candidate commit** | **`fa2867aecbb9f85020612bfce056bd2b9e75ac51`** (`fa2867a`) |
| Commits after the candidate | documents and screenshots only (no product code or tests) |
| Production today (for comparison) | `1fc7149` (pull request 110, merged), live at https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html |
| The product | `games/math-arcade.html` and `games/math-arcade/` (static ES modules, no build step, no dependencies) |
| Private preview for the owner | a copy of `fa2867a` in the owner's Claude account (not public; not needed for the audit) |

Diff to audit: `git diff 1fc7149 fa2867a` (73 files including documents; 17 product files).

## 3. Background in five lines

1. Math Arcade: three games (Home Run Derby, Math Galaxy, Multiplication Racers) on one learning engine for the 144
   multiplication facts 1 to 12, with a coach after misses, a daily challenge, an assessment, rewards and a grown-up
   dashboard. Progress lives only in the browser's `localStorage`.
2. The previous candidate (D62) was merged and is live as `1fc7149`.
3. An internal audit by five independent read-only agents then found 73 issues, including 4 high severity
   (damaged backups destroying progress; stale tabs accepting unsaved play; typed answers saved as skips after
   "I don't know yet"; the coach cut off on small phones).
4. Corrections were made in four rounds; after every round, agents that wrote no correction verified them and
   reported new findings. The owner chose not to roll back production meanwhile (the earlier version had the same
   high-severity defects).
5. The candidate was frozen at `fa2867a` with three small items open and disclosed.

## 4. Non-negotiable rules you should check against

- **Frozen by the owner (must be unchanged from production):** mastery rule `{independentCorrect: 3, distinctDays: 2,
  mixedCorrect: 1, consecutive: true}`; Leitner intervals `[0,1,2,4,7,14]`; and how review levels rise in ordinary play.
- **Privacy (public repository, `CLAUDE.md`):** no student names or personal data; no logins, analytics, tracking,
  servers or paid APIs; the only approved persistent data is on the learner's own device.
- **Mathematics:** every fact and every coaching step must be true; the answer must not be shown or spoken before the
  reveal after a miss.
- **Learning:** only independent (unhelped) answers count toward mastery; hints belong in practice, not in scored tests.

## 5. Where everything is (`docs/audit/math-arcade/` on the branch)

| File | What it is |
|---|---|
| `EVIDENCE-PACKAGE.md` | The 13 required deliverables in one place: readiness, reports, register, root causes, changes, verification, regression results, screenshots, open items, coverage matrix, commit, links, test instructions |
| `REMEDIATION.md` | Traceability for every defect: root cause, correction (files and functions), regression test, independent verdict, by round |
| `DEFECT-REGISTER.md` | The original 73 findings (R-01 to R-72, S-01), written before any correction, never edited |
| `original-code.md`, `original-math.md`, `original-func.md`, `original-ux.md`, `original-perf.md` | The five original auditors' reports, unedited |
| `VERIFICATION-FINDINGS.md`, `-ROUND2.md`, `-ROUND3.md` | Findings raised by each verification round, each committed before the round that corrected them |
| `verification-*.md` | The eight verifiers' own reports, unedited |
| `docs/MATH-ARCADE.md` section 14 | What changed for the learner and grown-up; simulation results |
| `docs/screenshots/math-arcade/` | 74 screenshots captured from `fa2867a` (phone, sideways phone, tablet, laptop, desktop) |

## 6. Our claims, for you to test (please try to break each one)

1. **All four high-severity defects are fixed.** Evidence: `REMEDIATION.md` section 2; `verification-p1.md`.
2. **The frozen learning rules are unchanged.** A round 1 correction did change how levels rise; our verifiers caught
   it and it was undone. Claim now: 1,371,068 simulated answers through production's `engine.js` and the candidate's
   give 0 differences, and the real pages played side by side give 0 differing fact records. The once-a-day level limit
   applies only to rounds whose facts are named in the address (`?facts=`).
3. **No wrong mathematics:** 144 facts, 527 coaching strategies and 1,219 equations are checked; the product never
   appears before the reveal for any fact.
4. **Saved progress is safe:** damaged backups and damaged saved data never destroy progress; data written by
   production opens in the candidate unchanged, and data written by the candidate opens in production unchanged
   (so a rollback is safe).
5. **Complete regression passed on `fa2867a`, nothing skipped:** unit 588/588; 17 browser suites on the repository
   and 17 on the built site (arcade suites: 688 or 679 shared checks, plus 615, 86, 195 and 1,451 audit checks).
6. **Nothing leaves the device:** the arcade uses device voices only; 0 off-origin requests on the built site.
7. **Each correction has a regression test that fails on the old code** (exceptions listed in `REMEDIATION.md`).

## 7. Open items and known limits (disclosed, not fixed)

| ID | Severity | Item |
|---|---|---|
| Y-01 | P3, introduced by round 4 | On browser windows 360 to 379 px high and about 900 px wide or more, the coach's steps sit behind a "More below" cue |
| Y-02 | P2/P3, pre-existing | Assessment at 720 x 540 and 800 x 600: the lower keypad rows are below the fold |
| V4-08 | P3 | At the opt-in "arcade" pace, a slow but fully accurate child can lose a race |
| S-01 | Scope | **Division facts are not built** (the audit brief mentioned "multiplication and division facts 1 to 12"; owner decision pending) |
| R-21, R-37, R-42, R-64, R-68, R-71 | various | Disclosed by original disposition: mirrored Derby sides on very wide screens; test tools in the page and no adult gate; the "two days" rule can be met across midnight; Derby hit size depends on answer time; frame and memory notes; environments not tested |
| Limits | | Coach pictures below the size bar at 455 x 256 (300% zoom); history caps (about 60 assessment parts and 110 timed rounds kept); progress lives in one browser on one device |

**Never tested by anyone:** real phones and tablets; Safari and Firefox (the CSS fallbacks are proven by
construction only); a screen reader; sound and voices by ear; a true back-forward-cache restore; private browsing with
storage blocked; real finger scrolling; a session with the learner.

## 8. How to test

```bash
git clone https://github.com/bazeocrisy/Study-Scoop.git && cd Study-Scoop
git checkout fa2867aecbb9f85020612bfce056bd2b9e75ac51
npm run serve                      # prints the local address; open games/math-arcade.html under it
npm test && npm run proofread && npm run test:browser && npm run test:site
node scripts/math-arcade-simulate.js
```

Requirements: Node 22 and Chrome or Chromium for the browser suites. No dependencies to install.
`node scripts/build-site.js _site` builds exactly what a merge would publish.
Compare with production: `git checkout 1fc7149`.

Useful addresses (append to `games/math-arcade.html`): `#/play/derby`, `#/play/galaxy`, `#/play/racers`
(add `?facts=7x8,12x12` to choose facts), `#/daily`, `#/assess`, `#/rewards`, `#/grownups`, and `#/grownups?tools`
("Pretend it is one day later" for the two-day mastery rule).

A step-by-step checklist of 18 feature checks (backups, two tabs, "I don't know yet", the coach on small phones, the
frozen rules, two-day mastery, daily challenge, coaching quality, pause, keyboard and focus, sound, races, rewards,
dashboard, damaged data and full storage, start-up faults, the open items, and what nobody has done) is in
`EVIDENCE-PACKAGE.md` section 13.4.

## 9. Where we most want your scrutiny

1. **The frozen rule.** Read `engine.js` `submit()` and every caller; confirm `named` can never be true in ordinary
   play, and compare against `1fc7149` yourself.
2. **Learning design for a struggling learner.** The bounded hold on new facts (`CONFIG.plan.holdNewAbove`
   24 / 12 and `holdRelease` 2 days / 2 facts) and the simulations: a 20% learner masters almost nothing in 14 days. Is
   the plan right for a third grader who struggles?
3. **Restore and recovery logic** in `store.js` (`normalize`, `readBackup`, `restore`, `startFresh`): wrong shapes are
   refused, wrong values are repaired. Is repairing acceptable, or should more be refused?
4. **Whether our tests really test behavior** (several were judged weak and rewritten; see the verification reports).
5. **The open items Y-01, Y-02 and V4-08** and whether any should block release.
6. **Anything on a real device or another browser,** which we could not do.
7. **S-01 (division)**: whether the release should wait for it is a scope decision for you and the owner.

## 10. What we would like back

1. A release recommendation for `fa2867a`: approve, approve with conditions, or reject, with reasons.
2. Findings in this form: ID, severity (P0 to P3), feature, expected, actual, steps to reproduce, evidence, suspected
   root cause, recommended correction.
3. For each of our claims in section 6: confirmed, partly confirmed, or not confirmed.
4. Anything you could not test, so it is not mistaken for a pass.

If you find defects, Claude Code will correct them on the same branch with regression tests, and an agent that did not
write the corrections will verify them, before asking for your re-review.
