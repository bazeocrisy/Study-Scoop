# Math Arcade: internal audit evidence package (D63)

For ChatGPT's independent external forensic audit and the Product Owner's release decision.
Release candidate: **commit `fa2867a`** on branch `fix/math-arcade-internal-audit`. Production is unchanged at
`1fc7149`. Nothing in this package is merged or deployed, and this package does not approve a release: the Product
Owner keeps final release authority.

Passed / failed / skipped / never executed are stated separately in every section. Every count below comes from a run
that happened; nothing is estimated unless it says so.

## 1. Executive readiness assessment

**Internal assessment: ready for independent external audit.** This is not a production approval.

- All four high-severity defects (R-01 damaged backups, R-02 stale tabs, R-03 "I don't know yet" answers, R-04 coach on
  small phones) are corrected, were independently verified in round 1 with real browsers and real input, and stayed
  fixed through three later verification rounds.
- 64 of 66 original findings marked "Fix" are corrected and independently verified; R-59 could not be reproduced on the
  old code; R-69 is a test-suite correction without a separate verdict. 7 findings are disclosed by their original
  disposition (including S-01: division is not built).
- Four rounds of correction and independent verification found 49 further items (27, 15, 5, 2). All but three are
  corrected and verified. Open: **Y-01** (P3, made by round 4), **Y-02** (P2/P3, pre-existing) and **V4-08** (P3,
  disclosed). None loses data, gives wrong mathematics or blocks play. Details in section 9.
- The owner's frozen learning rules are unchanged and proven so: 1,371,068 answers through production's engine and the
  candidate's, 0 differences; mastery constants and intervals byte-identical.
- No arithmetic error was found by any auditor or verifier: all 144 facts and all 527 coaching strategies
  (1,219 equations) are checked by tests; the product is never shown before the reveal (checked for every fact).
- Complete regression on the candidate: unit 588/588, 17 browser suites on the repository and 17 on the built site, all
  passed, nothing skipped.
- Saved progress is safe in both directions: production data opens in the candidate unchanged, and candidate data
  opens in production unchanged (rollback is safe).
- Not done by anyone: real phones, Safari, Firefox, a screen reader, sound by ear, a session with the learner.

Recommendation to ChatGPT: weight the audit toward the areas never tested (section 9) and toward Y-01 and Y-02.

## 2. Original forensic audit report

Five independent auditors, read-only, each with its own scripts, on commit `95477d9` (identical to `1fc7149`):
`original-code.md` (architecture, security, privacy, saved data), `original-math.md` (mathematics, learning design,
scoring, mastery), `original-func.md` (every workflow, live), `original-ux.md` (interface, responsiveness,
accessibility, artwork), `original-perf.md` (performance, reliability, animation, audio, test quality). Committed
unedited in `ef922f8`, before any correction.

## 3. Complete defect register

`DEFECT-REGISTER.md`: R-01 to R-72 and S-01 (P0 0, P1 4, P2 24, P3 44, scope 1), with source, feature, finding, root
cause (P1) and disposition. Never edited after `ef922f8`. Findings from verification are kept as separate registers,
each committed before the round that corrected them: `VERIFICATION-FINDINGS.md` (V-ids), `-ROUND2.md` (W-ids),
`-ROUND3.md` (X-ids); Y-ids are in `REMEDIATION.md` section 7 and `verification-round4.md`.

## 4. Root cause analysis

Per defect: `REMEDIATION.md` Tables 1 to 4 (root cause column; for P2/P3 original findings the cause is in the
original report the register names). Patterns behind most defects:

1. **Saving before validating** (R-01, R-29, R-06): data was written before it was proven usable. Now everything is
   checked first and nothing changes until it is.
2. **Routes and keys not checking state** (R-02, R-03, R-11, R-17): a stopped tab, a focused button or a skip link could
   take input meant for something else. Now every route checks ownership, and key rules are explicit and documented.
3. **Wall-clock timers in a pausable game** (R-07, R-47, R-27, R-35): scheduled steps ran while paused or hidden. Now a
   game clock holds every step.
4. **Fixed breakpoints for content of unknown size** (R-04, R-14, V1-05, W2-02, W2-07, X-01, X-04): layouts guessed
   the room. The final fixes measure (`fitCoach`, `is-tight`). The open Y-01 and Y-02 are leftovers of this pattern.
5. **A correction changing a frozen rule** (V0-01): a fix for one mode (address-named repeats) was applied to all play.
   Caught by independent verifiers, undone, and now pinned by a differential test against production's engine.

## 5. Corrections and changed-file inventory

`REMEDIATION.md` Tables 1 to 4 (correction per defect, with files and functions) and section 11 (all 73 changed files,
grouped). Commits, in order: `ef922f8` audit, `672dfcc` round 1, `ceaf83b` CI, `a96bf85` round 1 findings, `b15a5d5`
round 2, `ecec662` + `316c409` round 2 findings, `3571e4f` round 3, `6118048` round 3 findings, `fa2867a` round 4
(candidate), then documents only.

## 6. Independent verification results

| Round | Code verified | Verifiers (none wrote a correction) | Reports | Outcome |
|---|---|---|---|---|
| 1 | `672dfcc` | 4: high-severity, data/shell, play/audio/engine, visual and whole-app sweep | `verification-p1/data/play/visual.md` | 59 verified, 5 partly, 1 not reproducible, 0 not fixed; 27 new (incl. V0-01, P1 regression) |
| 2 | `b15a5d5` | 2: logic, visual | `verification-round2-logic/visual.md` | V0-01 verified (0 differences in 1,371,068 answers); 6 partly; 15 new |
| 3 | `3571e4f` | 1 | `verification-round3.md` | 13 of 14 verified, 1 partly; frozen rule re-verified; 5 new |
| 4 | `fa2867a` | 1 | `verification-round4.md` | all 7 verified; 2 new (Y-01, Y-02), open |

Each verifier reproduced each defect on the old code with its own scripts before testing the new code, attacked each
correction with its own cases, and judged the regression tests (see each report's "Engineers' tests" section).

## 7. Complete regression test results

On `fa2867a`, nothing skipped (full table in `REMEDIATION.md` section 9):

| Run | Passed | Failed | Skipped | Never executed |
|---|---|---|---|---|
| `npm test` (unit) | 588 | 0 | 0 | 0 |
| `npm run proofread` | 0 findings | | | |
| `npm run test:browser`, 17 suites, repository | 17 suites (arcade: 688 + 615 + 86 + 195 + 1,451 checks) | 0 | 0 | 0 |
| `npm run test:site`, build verifier + 17 suites, built site | 17 suites (arcade: 679 + 615 + 86 + 195 + 1,451 checks) | 0 | 0 | 0 |
| CI on the pull request | see the pull request's checks | | | |

Never executed by any test: real devices, Safari, Firefox, screen reader, real sound (section 9).

## 8. Desktop, tablet and mobile screenshots

`docs/screenshots/math-arcade/`, WebP, synthetic data. 74 were captured from the candidate `fa2867a` on 2026-12-19
(the shared suite with `SS_SHOTS`): phone (`phone-*`, `portrait-360-*`, `portrait-390-*`, `home-phone`,
`dashboard-phone`), phone sideways (`landscape-*`, 844 x 390; `phone-wide-*`), tablet (`tablet-*` 768 x 1024,
`tablet-wide-*` 1024 x 768), laptop (`laptop-*` 1366 x 768), desktop (`desktop-*` 1920 x 1080), each for Derby, Galaxy,
Racers and the coach, plus the flow screens (home, daily intro and done, Quick Check, pause, assessment result, rewards,
dashboard) and every unlockable picture in play. Seven are kept from the D62 candidate and are not from `fa2867a`:
`before-home-phone`, `before-phone-racers` (deliberate "before" images), `art-car-paints` and the four `unlocked-*`.
Each verification report also lists its own screenshots and contact sheets (working files, not in the repository).

## 9. Outstanding defects and known limitations

Open defects (`REMEDIATION.md` section 7 and 8):

| ID | Sev | What | Effect on the learner |
|---|---|---|---|
| Y-01 | P3, made by round 4 | On browser windows 360 to 379 px high and about 900 px wide or more, the coach steps sit behind "More below" | One extra scroll in the coach in an unusual window shape; picture readable |
| Y-02 | P2/P3, pre-existing | Quiz at 720x540 and 800x600: the lower keypad rows are below the fold | The child scrolls to reach some keys in the assessment on small laptop windows; a physical keyboard works |
| V4-08 | P3 | At the opt-in "arcade" pace a slow but fully accurate child can lose a race | Only at the faster pace, which is off by default |
| R-21, R-37, R-42, R-64, R-68, R-71, S-01 | various | Disclosed by original disposition (mirrored Derby sides on very wide screens; test tools and no adult gate; two-days rule across midnight; Derby hit size by answer time; frame and memory notes; untested environments; division not built) | As described in the register |

Known limits: coach pictures at 455x256 (300% zoom) are below the size bar and the coach foot is not pinned there;
the coach foot is not pinned at 844x300; picture labels and the keypad fit is proven only in Chromium; history caps keep
about the latest 60 assessment parts and 110 timed rounds (older ones are let go, and the dashboard says so); a tree or
rock can appear faintly at the join of the racer backgrounds; progress lives in one browser on one device. Full list:
`REMEDIATION.md` section 8. Never tested: section 12 there.

## 10. Requirements and test coverage matrix

| Requirement (from the audit brief) | Tests | Status |
|---|---|---|
| Multiplication facts 1 to 12, all calculations correct | main.unit "all 144 ordered facts"; engine.unit strategy truth (527 strategies, 1,219 equations); engine.browser R-08 (every fact in the real page) | Pass |
| Division facts 1 to 12 | none | **Not built (S-01, owner scope decision)** |
| Learning, not guessing (coach after a miss, no answer before the reveal, independent answers only count) | engine.unit R-08, R-38, R-39; play.browser R-03, R-56; main.browser coach sections | Pass |
| Scoring and mastery (rule frozen) | engine.unit frozen-rule differential and digest; R-40; data.unit R-43 | Pass; 0 differences from production |
| 14-day plan and sessions | engine.unit R-09, R-10, V3-01; `scripts/math-arcade-simulate.js` | Pass; imperfect learners do not finish in 14 days (disclosed, by design) |
| Saved progress, backup, restore, recovery | data.unit and data.browser R-01, R-02, R-06, R-29, R-32, R-33, W1-01, W1-03 | Pass |
| Two tabs | data.browser R-02 (iframe and real second tab) | Pass |
| Audio and speech | play.unit and play.browser R-34, R-60, R-67, V3-05, V3-08 | Pass (not heard by ear) |
| Pause, hidden tab, timing | play.browser R-07, R-47, R-27, R-35, R-41 | Pass |
| Animation, scenes, races | visual.unit and visual.browser R-15, R-28, R-50, R-61, R-63, R-65, R-66, V4-06 | Pass |
| Mobile, tablet, desktop layouts | visual.browser R-04, R-14, R-24, R-54, R-55, R-62, V4-05, W2-02, W2-07, X-01, X-04 | Pass at every tested size; Y-01, Y-02 open |
| Accessibility (keyboard, focus, contrast, motion, announcements) | visual.browser R-19, R-20, R-22, R-23; play.browser R-11, R-18, R-57; data.browser R-16, R-17 | Pass in Chromium; no screen reader used |
| Edge cases (damaged data, full storage, bad addresses, slow or missing pictures, module failure) | data.browser R-06, R-26, R-31, R-33; engine.browser R-26, R-63 | Pass |
| Privacy (no data leaves the device; no names) | build verifier; data verifier: 0 off-origin requests on the built site | Pass |

Per-defect coverage is in `REMEDIATION.md` Tables 1 to 4 (every R-id marked "Fix" has a named check except R-69, which
is itself a test correction; V0-01's checks are the "frozen rule" tests).

## 11. Final candidate commit hash

**`fa2867aecbb9f85020612bfce056bd2b9e75ac51`** (`fa2867a`). Commits after it on the branch change only documents and
screenshots, which are not product code or tests; the pull request's head is the last of them.

## 12. Pull request and live preview URLs

- Pull request for branch `fix/math-arcade-internal-audit`: listed in `STATUS.md` and in the D63 decision record (not
  merged). Pull request 110, named "the existing pull request" in the brief, was already merged as `1fc7149`, so it
  cannot be updated; the corrections are in a new pull request.
- Live production (the version with the audited defects, unchanged): https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html
- There is no public preview of the candidate (publishing one would be a deployment). Run it locally (section 13).

## 13. Instructions for ChatGPT to independently test every implemented feature

### 13.1 Setup

```bash
git clone https://github.com/bazeocrisy/Study-Scoop.git && cd Study-Scoop
git checkout fa2867aecbb9f85020612bfce056bd2b9e75ac51
npm run serve
```

Open `http://127.0.0.1:<port>/Study-Scoop/games/math-arcade.html` (the address `npm run serve` prints; no dependencies to install, Node 22 and a Chrome or Chromium for the browser suites). To test the
exact files a merge would publish: `node scripts/build-site.js _site`, then serve `_site` the same way.
Production for comparison: `git checkout 1fc7149`. Use a fresh browser profile; progress is saved in
`localStorage` under `studyscoop-math-arcade-v1`. Use only made-up data.

### 13.2 Run the automated evidence yourself

```bash
npm test && npm run proofread && npm run test:browser && npm run test:site
```

Expect the counts in section 7. To see a regression check fail on the old code, copy a production tree
(`git archive 1fc7149 | tar -x -C /some/folder`) and run an audit suite against it, for example
`node tests/math-arcade-audit-play.browser.js --site /some/folder`: it fails there (the round 1 verifier saw 48 failed checks before stopping it), and passes on the candidate.
`node scripts/math-arcade-simulate.js` prints the learning simulations.

### 13.3 Useful addresses

- `#/play/derby`, `#/play/galaxy`, `#/play/racers`: free play. Add `?facts=7x8,12x12` to choose facts.
- `#/daily`: today's challenge (practice in any game, then a 6-question Quick Check).
- `#/assess`: the assessment (parts and an optional timed round). `#/rewards`: shop and trophies.
- `#/grownups`: dashboard. `#/grownups?tools`: adds "Pretend it is one day later" for the two-day mastery rule.

### 13.4 Feature checks (do each on a phone size such as 360 x 740, a sideways phone such as 844 x 390, a tablet, and a desktop)

1. **High severity R-01, backups:** play a little, dashboard > Save a backup file. Edit copies of the file to break it
   (cut it short; turn a number into text; replace an object with an array; delete `facts`). Restore each: a damaged
   file must be refused, and progress must be exactly as before (compare `localStorage`) after leaving and reloading.
   A good file must ask before replacing, and the dashboard must match it afterwards.
2. **R-02, two tabs:** open the arcade in two tabs. The older tab must show a stopped screen; Back, Forward, typed
   addresses and keys there must not start play. "Play here instead" must move ownership both ways without losing an
   answer.
3. **R-03, "I don't know yet":** in a Quick Check, assessment part and timed round, click "I don't know yet", then type
   an answer and press Enter (also Tab first, also NumpadEnter). Each typed answer must be stored as an answer
   (check the result screen and dashboard). Space on that button with digits typed shows a hint and sends nothing.
4. **R-04, coach on small phones:** at 320 x 568, 360 x 560, 375 x 553 miss 12x12, 9x12, 7x8 once, twice and three
   times in each game. The whole picture, every step (or a "More below" cue), "Your turn" and Hear must be visible or
   one scroll away inside the card, and the keypad must still type the answer. Labels must be readable and the dots
   countable; the answer must never appear before the reveal.
5. **Frozen learning rules:** compare `CONFIG.mastery` and `intervalsDays` in `games/math-arcade/engine.js` with
   `1fc7149`. Play the same answers in both versions (ordinary free play and a daily challenge) and compare each fact's
   level and next review date in `localStorage`; they must match. Only `?facts=` rounds limit a fact's level rise to
   once a day.
6. **Two-day mastery:** answer a fact correctly on your own 3 times, once in mixed practice, then
   `#/grownups?tools` > Pretend it is one day later and answer again. It becomes mastered only after the second day.
7. **Daily challenge:** start it, reload on every screen, press Back after "Challenge complete!": the finished summary
   returns; a bonus challenge comes only from its button. Practice is always 54 questions (standard) or 28 (short).
8. **Coaching quality:** for 1 x n, n x 1, 5 x b, 9 x b, 12 x 12, read every step and listen to Hear: true, clear for a
   third grader, no answer before the reveal.
9. **Pause and hidden tab:** pause at many moments (during the question, just after a right answer, during the coach);
   nothing must be asked, coached or spoken while paused, and answer times must not include paused time.
10. **Keyboard and focus:** play a whole round with the keyboard only; Tab to the keypad keys and use Space and Enter;
    the focus ring must be visible on light and dark screens; the skip link must not submit anything; the settings and
    pause dialogs must trap focus and return it.
11. **Sound and voice:** with sound off, Hear still speaks; the arcade must use device voices only (no request to any
    voice service: watch the network panel on the built site).
12. **Races:** in Racers free play, a round of 10 ends at the finish line; all right at the default pace always wins;
    reload mid-round must not turn a lost race into a win.
13. **Rewards:** stars, trophies, equipping items; the shop's thumbnails load small; equipped items show in play.
14. **Dashboard:** at 320, 360, 390 px the tables scroll inside their own boxes and no number breaks across lines;
    the note "New facts are slowed..." appears when more than 24 (12 short) missed facts wait and goes away after.
15. **Damaged saved data and storage:** put invalid JSON in `studyscoop-math-arcade-v1` and reload: a recovery screen
    must offer to start fresh, restore, or save the unreadable text; nothing is thrown away silently. Fill
    `localStorage` with another key until full: an "out of room" strip must appear without covering controls, and
    "Start fresh" must ask before destroying the only copy.
16. **Start-up faults:** block `asset-manifest.json` or one module in the browser's network tools: the home screen must
    still appear (pictures fall back to drawings) or a "could not start" message with Try again.
17. **Open items:** reproduce Y-01 (window about 1000 x 370, open the coach) and Y-02 (assessment at 720 x 540 and
    800 x 600) and judge their severity for this learner.
18. **What nobody has done:** a real phone and tablet, Safari and Firefox, a screen reader, sound by ear, and a session
    with the learner. These are the most valuable independent checks.
