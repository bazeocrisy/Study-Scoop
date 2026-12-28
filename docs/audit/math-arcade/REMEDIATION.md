# Math Arcade: remediation and verification record (internal audit, D63)

Release candidate: commit `fa2867a` on branch `fix/math-arcade-internal-audit` (frozen; documents added after it do not
change product code or tests). Production is unchanged at merge commit `1fc7149`. Date: 2026-12-19.

This record links every defect to its root cause, correction, regression test and independent verification result.
The original audit reports, the defect register and every verification report are kept unedited beside this file. Each
was committed **before** the corrections it led to:

| Step | Commit | Record |
|---|---|---|
| Forensic audit (5 auditors) and defect register | `ef922f8` | `original-*.md`, `DEFECT-REGISTER.md` (R-01 to R-72, S-01) |
| Round 1 corrections (4 engineers) | `672dfcc` | this file, Table 1 |
| Audit suites added to `npm` scripts and CI | `ceaf83b` | section 9 |
| Round 1 verification (4 verifiers) | `a96bf85` | `verification-p1/data/play/visual.md`, `VERIFICATION-FINDINGS.md` (V-ids) |
| Round 2 corrections (2 engineers) | `b15a5d5` | Table 2 |
| Round 2 verification (2 verifiers) | `ecec662`, `316c409` | `verification-round2-logic/visual.md`, `VERIFICATION-FINDINGS-ROUND2.md` (W-ids) |
| Round 3 corrections (1 engineer) | `3571e4f` | Table 3 |
| Round 3 verification (1 verifier) | `6118048` | `verification-round3.md`, `VERIFICATION-FINDINGS-ROUND3.md` (X-ids) |
| Round 4 corrections (1 engineer) | `fa2867a` | Table 4 |
| Round 4 verification (1 verifier) and this record | after `fa2867a` | `verification-round4.md` (Y-ids, section 7) |

Rule kept throughout: **no agent verified its own corrections.** Each verifier first reproduced the defect on the old
code with its own scripts, then ran the same steps on the new code, then attacked the correction with its own extra
cases, and judged the engineers' regression tests. All agents worked on synthetic data; none had write access to git.

## 1. Summary

| | Count | Result |
|---|---|---|
| Original findings | 73 (P0 0, P1 4, P2 24, P3 44, scope 1) | 66 marked "Fix": 64 corrected and independently verified (R-10, R-20, R-24, R-32, R-55 after follow-ups); R-59 corrected but the defect could not be reproduced on the old code; R-69 (a correction to the test suite itself) has no separate verdict, though every verifier ran that suite. 7 disclosed by their original disposition (R-21, R-37, R-42, R-64, R-68, R-71, S-01), plus the stated parts of R-58, R-63, R-70 |
| High severity (P1) | 4 | R-01, R-02, R-03, R-04 all verified in round 1 and still holding in rounds 2 to 4 |
| Round 1 verification findings (V-ids) | 27 (P1 1, P2 4, P3 22) | 26 corrected and verified by round 3; V4-08 disclosed |
| Round 2 verification findings (W-ids) | 15 (P2 2, P3 13) | all corrected and verified by round 4 |
| Round 3 verification findings (X-ids) | 5 (P2 1, P3 4) | all corrected and verified in round 4 |
| Round 4 verification findings (Y-ids) | 2 (P3 1, P2/P3 1) | **open, disclosed** (section 7) |

The most important event: a round 1 correction (R-40) changed how review levels rise in ordinary play, which the owner
had frozen. Three independent verifiers caught it (V0-01, P1 regression). It was undone in round 2 and the frozen
behavior is now proven identical to production: 1,371,068 simulated answers fed to production's `engine.js` and to the
candidate's gave **0 differences** in any fact record, day row or return value; the real pages played side by side gave
0 differing records; `named` (the only path to the once-a-day limit) is sent only for address-named free play. The
mastery rule (3 independent answers, 2 distinct days, 1 in mixed practice, consecutive) and the Leitner intervals
`[0,1,2,4,7,14]` are byte-identical to production. `engine.js` has not changed since round 2.

## 2. How the four high-severity defects were proven fixed

| ID | Correction | Regression tests | Independent verification (round 1, `verification-p1.md`) |
|---|---|---|---|
| R-01 damaged backup destroyed progress | `store.js` `normalize`, `readBackup`, `restore`: the whole file is checked before anything changes; any wrong shape refuses the file; wrong scalar values are repaired with a note; restore asks first (`dashboard.js` `restorePanel`) | data.unit "R-01" (3); data.browser "R-01 / R-29", "two usable files, then Replace" | Old code: 31 of 46 damaged files replaced progress, 13 left the app dead. New: 191 files through the real file input, 0 failures; 137 refused with the saved text byte-identical after choosing, leaving and reload, all 9 routes opening; 54 accepted only after confirmation; backups from both earlier production versions restore; fuzz of 44,940 mutations, 0 crashes |
| R-02 stale tab accepted unsaved play | `store.js` `checkOwner`, `claim`; `app.js` stopped-tab screen on every route | data.unit "R-02"; data.browser "R-02", "R-02 with a REAL second tab" (ten ping-pong turns) | Old code: Back in the stopped tab restarted the game and took an answer. New: 25 of 25 checks with two real tabs: Back/Forward, 12 typed addresses, reload, keys, ping-pong ten times with no answer lost, both tabs mid-question in daily, assessment and timed round |
| R-03 typed answers saved as skips after "I don't know yet" | `assess.js` key rules: Enter with digits typed always sends, whatever has focus (extended in round 2, V1-01, and round 3, W1-02) | play.browser "R-03" (17 checks x 3 modes), V1-01 and W1-02 checks | Old code: 5 of 5 typed answers stored as skipped. New: NumpadEnter, held Enter, touch, Shift+Tab, Tab, Backspace, typing during "Saved.", leave and resume: all stored as answers; scores, saved answers and dashboard agree |
| R-04 coach cut off on small phones | `arcade.css` coach card scrolls with a pinned foot (try line, Hear), sheet layout up to 560 px, keypad folds to 2x6 while coaching; round 3 `play.js` `fitCoach`, `moreCue` | visual.browser "R-04 / R-24" (6 viewports x 3 facts x 2 misses, negative control), W2-02 whole-picture checks | Old code: try line and Hear hidden in 108 of 108 states. New: 1,008 coach states, nothing unreachable; answer typed by real touch in 336 of 336 runs; later rounds re-measured 1,728 and 3,888 coach cards with 0 hidden or covered |

## 3. Final verification state of every corrected finding

Every original finding marked "Fix" is verified, except as follows (with where it ended):

- R-10 (hold on new facts): partly in round 1; the missing upper limit (V3-01) was corrected in round 2 and verified.
- R-20 (focus ring): partly in round 1; V4-02 corrected in round 2 and W2-01 in round 3; verified.
- R-24 (coach pictures): partly in round 1; V1-05 (round 2), W2-02 (round 3), X-01 (round 4) corrected and verified. The
  bar (labels 11.5 px, dots 8 px) holds at every size tested from 320x568 to 1366x768 and across a landscape sweep of
  162 sizes, except 455x256 (300% zoom, disclosed). Y-01 (section 7) is a readability side effect, not a bar failure.
- R-32 (history size): partly in round 1; V2-01 (round 2) and W1-01, X-05 (rounds 3 and 4) corrected and verified.
- R-55 (touch targets): play screen in round 1; every screen in rounds 2 to 4 (W2-08 last); verified.
- R-28 (Racers): verified for free play; the daily challenge ends a race every 10 questions and a short challenge's last
  race is cut silently; nothing untrue is shown (disclosed).
- R-59 (portrait framing): the defect could not be reproduced on the old code by any verifier; the view is recentred
  and the check measures painted pixels, but it cannot be shown to fail on old code.

## 4. Table 1: original findings (R-01 to R-72, S-01), corrected in round 1 (`672dfcc`)

Short names: data/engine/play/visual.browser = `tests/math-arcade-audit-*.browser.js`; data/engine/play/visual.unit = `tests/unit/math-arcade-audit-*.test.js`; main.browser = `tests/math-arcade.browser.js`; main.unit = `tests/unit/math-arcade.test.js`. Verifier names p1, data, play, visual are the four round 1 reports. Root causes for P2 and P3 rows are in the original report named in the register.

| ID | Sev | Short finding | Root cause | Correction | Regression test | Round 1 verifier and verdict | Follow-up id |
|---|---|---|---|---|---|---|---|
| R-01 | P1 | Damaged backup saved over good progress; arcade can stay on "Warming up" | store.js validates four top-level fields and saves before the data is proven usable | store.js normalize, readBackup, restore: file checked in full, nothing changed until proven usable; dashboard.js restorePanel | data.unit "R-01:" (3 tests); data.browser section "R-01 / R-29"; round 2: data.browser "R-01: two usable files, then Replace" | p1: Verified | V1-02, V1-03, V1-04; test gap (two files then Replace) filled |
| R-02 | P1 | Tab that lost saving ownership still routes on Back; play not saved | app.js route never checks store.isStale() | store.js checkOwner, claim; app.js stopped, staleScreen, route: a stopped tab stays stopped whatever the address | data.unit "R-02 (store)"; data.browser section "R-02"; round 2: data.browser "R-02 with a REAL second tab" | p1: Verified | Test gap (real second tab, ten turns) filled; no defect id |
| R-03 | P1 | After "I don't know yet", answers entered with Enter stored as skipped | assess.js lets Enter reach a focused button | assess.js onKey, onKeyUp, onPointer: Enter with digits typed always sends; focus returns to the question after a click on skip | play.browser section "R-03" (skipSuite in Quick Check, part, timed round) | p1: Verified | V1-01 |
| R-04 | P1 | Coach cut off on small phones (last step, try line, Hear) | Coach is positioned inside a stage that shrinks | arcade.css: coach card is the one scrolling box, foot pinned, "More" cue, number pad folds into two rows on small phones | visual.browser "R-04 (P1)" loop (with negative control using the old CSS) | p1: Verified | V1-06, V4-01 |
| R-05 | P2 | HTML from a backup's days[].mastered reaches innerHTML on the dashboard | Not in register root cause column; see CODE-03 | dashboard.js svg, chart: chart built with DOM nodes and text, only real numbers charted | data.browser section "R-05" | data: Verified | none |
| R-06 | P2 | Unreadable or damaged saved data dropped silently, or dead screens | Not in register; see CODE-04, FUNC-04 | store.js load, normalize, setAside, asideText, startFresh; app.js recoverScreen, errorScreen, repairTools | data.unit "R-06:" (2 tests); data.browser section "R-06"; main.unit (storage key list names the "-unreadable" key) | data: Verified (notes V2-04, V2-06) | V2-04, V2-06 |
| R-07 | P2 | Pausing in a celebration: next question or coach runs behind pause; time near zero | Not in register; see CODE-05, FUNC-07, PERF-01 | play.js game clock T(), arm, runTasks, syncClock, onVisible: every delayed step and all timing run on a clock that stops when paused or hidden | play.browser section "R-07 / R-47 + R-16" | play: Verified | none |
| R-08 | P2 | Voice says the answer while the card hides it (17 skip-count-first facts) | Not in register; see MATH-01 | strategies.js skip: words and voice stop one number short; file rule that title, say and steps never state the product | engine.unit "R-08 R-38: no strategy says or shows the product..."; visual.unit "R-08 rule: no picture shows the product..."; engine.browser "R-08" | play: Verified | none |
| R-09 | P2 | Below about 40% accuracy the daily session is shorter than its fixed size | Not in register; see MATH-02 | engine.js buildSession: spare room goes to missed facts, then other facts; "the session is never short" | engine.unit "R-09: the daily challenge is never shorter than its fixed size..." | play: Verified | none |
| R-10 | P2 | New facts arrive at plan pace however many facts are being missed | Not in register; see MATH-03 | engine.js CONFIG.plan.holdNewAbove (24 standard, 12 short) and buildSession: no new facts while the missed group is larger | engine.unit "R-10: new facts are held while the missed group is large..." (expectation changed in round 2 to [0,0,2,0,0]) | play: Partly (no upper limit; old and new not byte-identical for a perfect learner) | R-10 -> V3-01 |
| R-11 | P2 | After clicking Hear or sound, Enter re-presses it; focused keypad key dead | Not in register; see FUNC-03, UX-05 | play.js key handling, onKeyUp, onPointer: Enter with an answer typed always sends; a Tab-focused pad key takes Space or Enter | play.browser section "R-11" | play: Verified | none |
| R-12 | P2 | Choosing a restore file replaces all progress with no confirmation | Not in register; see FUNC-05 | dashboard.js restorePanel, confirmButton: file shown beside this device; only "Replace" swaps progress | data.browser "R-12: a usable file asks first..."; main.browser (restore-yes click) | p1: Verified (with R-01) | none |
| R-13 | P2 | Reload or Back on "Challenge complete!" builds a new challenge | Not in register; see FUNC-06 | app.js daily: today's finished challenge stays finished; summary shown again | data.browser "R-13: reload on the completion screen" | data: Verified | none |
| R-14 | P2 | Play screen collapses on short viewports outside the landscape rule | Not in register; see UX-02, FUNC-16 | arcade.css: layouts for narrow screens on their side, very short screens, and a page-scrolling layout for the smallest | visual.browser "R-14 + R-72" loop | visual: Verified, one gap (V4-01) | V4-01 |
| R-15 | P2 | Solid black half-disc in the Midnight City sky | eraseDisc past the strip edge (register disposition) | assets.js eraseDisc: the box around the disc is read and written back around the strip join | engine.browser "R-15: every Racers background strip..." | play: Verified | none |
| R-16 | P2 | Settings and Pause not modal | Not in register; see UX-04, FUNC-08, CODE-12 | app.js openDialog, closeDialogs (settings); play.js trapTab and inert regions (pause, part intro) | data.browser section "R-16"; play.browser "R-16 (pause part)" | data: Verified (settings); play: Verified on new code (old not re-measured) | none |
| R-17 | P2 | Skip link goes Home; swallowed in play | Not in register; see UX-06 | app.js route and skip link handler: moves focus to the showing screen, never changes address | data.browser section "R-17" | data: Verified | none |
| R-18 | P2 | Assessment questions never announced to assistive technology | Not in register; see UX-07 | assess.js: each new question written to a polite live region | play.browser "R-18" (in section "R-41 + R-18") | play: Verified | none |
| R-19 | P2 | Contrast: small green button 3.3:1, locked trophy 4.0:1, hero labels about 3:1 | Not in register; see UX-08 | arcade.css: dark plate under hero text; button and locked trophy colors | visual.browser "R-19: contrast at least 4.5:1" | visual: Verified | none |
| R-20 | P2 | Yellow focus ring about 1.3:1 on light screens | Not in register; see UX-09 | arcade.css: two-color focus ring (yellow with dark bands) | visual.browser "R-20 + V4-02" (round 1 test replaced in round 2) | visual: Partly (ring still yellow-only on buttons) | R-20 -> V4-02 |
| R-21 | P2 | Derby stadium visibly mirrored at the sides beyond 16:9 | Not in register; see UX-10 | Not corrected: Disclose (already a listed limitation; the field's landmarks must stay put) | none | not assigned | none |
| R-22 | P2 | Reduced motion: toast never leaves; banner still animates | Not in register; see UX-11 | arcade.css "Less motion" rules: banners and toasts appear without moving and leave on time | visual.browser "R-22: less motion is complete" (round 2: uses a really earned trophy) | visual: Verified | Test strengthened; no defect id |
| R-23 | P2 | Side safe-area insets ignored on notched phones | Not in register; see UX-12 | arcade.css: safe-area insets applied, on its side and upright | visual.browser "R-23: notched phones" | visual: Verified | none |
| R-24 | P2 | Coach arrays and number lines too small to count on phones | Not in register; see UX-13 | visuals.js arrayViz, groupsViz, skipViz (larger labels and dots); arcade.css picture sizing | visual.unit "R-24: coach pictures stay readable when drawn 290 px wide"; visual.browser "R-24" | p1: Partly (landscape phones) | R-24 -> V1-05 |
| R-25 | P2 | Shop downloads 5 to 6 MB of full-size art for small swatches | Not in register; see PERF-02 | 24 thumb-*.webp pictures; scripts/make-arcade-thumbs.py; app.js swatch; rewards.js; build-site.js thumbnail check | data.browser section "R-25"; main.unit (every shop picture has its thumbnail) | data: Verified | none |
| R-26 | P2 | Hung or malformed picture list, or failed module, leaves "Warming up" forever | Not in register; see PERF-03, CODE-13 | assets.js cleanManifest, loadManifest (never rejects); boot.js start-up watch; app.js start without waiting for the list | engine.unit "R-26: a picture list of any shape..."; engine.browser "R-26"; data.browser section "R-26" | data: Verified; play: Verified (assets part) | none |
| R-27 | P2 | Practice time under-counted when frames are slower than 50 ms | Not in register; see PERF-04 | play.js frame loop: real time on the game clock, animation in steps of at most 0.05 s | play.browser section "R-27" | play: Verified | none |
| R-28 | P2 | Racers 10-question round ends mid-race; "Place 1st, Wins 0" | Not in register; see PERF-05 | scene-racers.js newRace, ask (left); play.js tells the scene how many questions are left | visual.unit "R-28:" (3 tests); visual.browser "R-28"; main.browser ("the race is finished when the ten-question round ends") | visual: Verified for free play (daily still ends mid-race) | V4-06, V4-08 |
| R-29 | P3 | Restore accepts wrong types, junk fact keys, __proto__, unsanitized nickname | Not in register; see CODE-06, FUNC-14 | store.js normalize (known fields only), nickname rule | data.unit "R-29:" (2 tests); data.browser section "R-01 / R-29" | p1: Verified (with R-01) | none |
| R-30 | P3 | "mastered!" toast can name the next fact | Not in register; see CODE-07 | play.js: toast text built from the answered fact (function name not stated in sources) | play.browser section "R-30" | play: Verified | V3-07 (noted on the same toast) |
| R-31 | P3 | #/play/constructor and similar crash; query string stored unbounded | Not in register; see CODE-08, FUNC-09 | app.js freePlay, freeSource: only the three games are games; query no longer stored | data.browser section "R-31" | data: Verified (new finding V2-03) | V2-03 |
| R-32 | P3 | Saved object grows without caps (about 1.9 MB after a heavy year) | Not in register; see CODE-09 | store.js CAPS, compact: caps on session, assessment and day history | data.unit "R-32:" (2 tests; bound changed in round 2 from 800 KB to 1 MB) | data: Partly (assessment history too short) | R-32 -> V2-01 |
| R-33 | P3 | Storage full: no warning, wrong reason, treated as another tab | Not in register; see CODE-10, FUNC-17 | store.js setReason, saveState, onSaveState, save, restore; app.js paintSaveStrip | data.unit "R-33:"; data.browser section "R-33" | data: Verified | V4-07, V2-06 |
| R-34 | P3 | Built page loads shared voice script; text can go to an online speech service | Not in register; see CODE-11 | audio.js localVoice, plainSpeak, say (device voices only); scripts/build-site.js OWN_VOICE adds the arcade page | play.unit "R-34:" (6 tests); play.browser section "R-34" | play: Verified | none |
| R-35 | P3 | Practice minutes have no idle cap | Not in register; see CODE-14 | play.js IDLE_MS (60 s) in the frame loop, onPointer | play.browser section "R-35" | play: Verified | none |
| R-36 | P3 | Unfinished challenge from an earlier day replaced with no session record | Not in register; see CODE-15, FUNC-11 | app.js settleDaily | data.browser "R-36: a challenge left unfinished on an earlier day..." | data: Verified | none |
| R-37 | P3 | Test hooks and ?tools clock ship; no adult gate | Not in register; see CODE-16, UX-29 | Not corrected: Disclose (owner decision) | none | not assigned | none |
| R-38 | P3 | "Times 1" hints state the answer; degenerate reveal lines for 1 x n | Not in register; see MATH-04, MATH-11 | strategies.js strategiesFor, oneGroup: hint ends in a question; 1 x n turned around then counted | engine.unit "R-08 R-38:..." and "R-38: times-one hints end in a question..."; engine.browser "R-38" | play: Verified | V3-06 (turnaround now second strategy for 1 x n) |
| R-39 | P3 | 5 x b coached by counting by b, not by 5s | Not in register; see MATH-05 | strategies.js skip (turned), strategiesFor | engine.unit "R-39: 5 x b is coached by counting by 5s"; engine.browser "R-39" | play: Verified | none |
| R-40 | P3 | One fact repeated by ?facts= earns mixed credit and farms stars and trophies | Not in register; see MATH-06 | Round 1: engine.js submit (level once a day), freeMixed; rewards.js starsFor repeat; app.js freeSource. Round 2 limited the once-a-day rule to address-named rounds | engine.unit "R-40:" (2 tests, first rewritten in round 2); engine.browser "R-40"; data.browser "R-40 (rewards part)" | play: Verified; data: Verified with notes (as "R-43 + R-40 remainder") | R-40 -> V0-01 (regression), V3-09 |
| R-41 | P3 | Recall time taken at the first key even if erased | Not in register; see MATH-07 | play.js and assess.js: recall time from the first digit of the answer that is sent | play.browser section "R-41 + R-18" | play: Verified | none |
| R-42 | P3 | "Two days" met by answers a minute apart across midnight or a clock change | Not in register; see MATH-08 | Not corrected: Disclose (mastery rule is frozen by the owner) | none | not assigned | none |
| R-43 | P3 | Rewards not matching the work (copied answers, Five-Day Star in one day, +50 with 0 of 6) | Not in register; see MATH-09 | rewards.js TROPHIES rules; app.js dailyDone (bonus needs one right check answer; day trophies count different days); store.js challengeDays | data.unit "R-43: day trophies need different days..."; data.browser "R-43" (2 blocks) | data: Verified (with notes) | Note without id: "right on track" with 0 of 6 (fixed in round 2) |
| R-44 | P3 | Same fact twice in a row across part boundaries; can open the Quick Check | Not in register; see MATH-10 | engine.js separate, openCheck, requeue | engine.unit "R-44: no fact or turnaround twice in a row..."; main.unit (requeue expectation changed) | play: Verified | none |
| R-45 | P3 | After Erase or Restore the sound button shows on but audio stays muted | Not in register; see FUNC-10 | dashboard.js resetButton and restore step: the sound engine follows the settings that come back | data.browser section "R-45" | data: Verified | none |
| R-46 | P3 | Home says "question 67 of 67" in Quick Check; visiting turns button to "Keep Going" | Not in register; see FUNC-12 | app.js dailyNote, home | data.browser "R-46 (a)" and "R-46 (b)" | data: Verified | none |
| R-47 | P3 | Part intro shows one question late when paused as the part ends | Not in register; see FUNC-13 | Fixed with R-07: play.js game clock | play.browser "R-47: pausing as a part ends does not skip the next part's intro card" | play: Verified | none |
| R-48 | P3 | "Start the plan again" also wipes assessment coverage, on one tap | Not in register; see FUNC-15 | app.js assess (asks first, keeps what was covered); dashboard.js confirmButton | data.browser section "R-48"; main.browser (new-plan-yes, plan-restart-yes clicks) | data: Verified | none |
| R-49 | P3 | Dashboard overflows sideways on 360 and 390 px phones | Not in register; see UX-14 | dashboard.js labelled scroll boxes for wide tables; arcade.css dashboard rules, 40 px grid cells | data.browser section "R-49"; main.browser (grid check accepts the scroll box) | data: Verified (cosmetic V2-05) | V4-05 (regression), V2-05 |
| R-50 | P3 | Racers banner covers the fact sign | Not in register; see UX-15 | scene-racers.js: sign taken down while the banner shows | visual.unit "R-50: the Racers gate sign is down while the banner celebrates"; visual.browser "R-58 ... R-50" | visual: Verified | none |
| R-51 | P3 | Baseball wording in the other games | Not in register; see UX-16 | play.js: each game has its own words | visual.browser "R-51: each game uses its own words" | visual: Verified | none |
| R-52 | P3 | Slashed zero in the equation font | Not in register; see UX-17 | arcade.css: digits use a face with a plain zero | visual.browser "R-52: a plain zero in the reading font" | visual: Verified, with a side effect | V4-04 |
| R-53 | P3 | Toasts hidden behind the coach | Not in register; see UX-18 | arcade.css: toast shown above the coach card | visual.browser "R-53 + V4-03" (round 2: real earned trophy) | visual: Verified, small leftover | V4-03 |
| R-54 | P3 | HUD chips wrap and shift; chip labels 12 to 13 px | Not in register; see UX-19, UX-21 | arcade.css: chip rows that never wrap, fixed bar height, larger labels | visual.browser "R-54: score chips never wrap or shift" | visual: Verified | none |
| R-55 | P3 | Some targets under 44 px | Not in register; see UX-20 | arcade.css: play-screen controls at least 44 px (round 1); round 2: fact links, selects, slider, grid cells 44 px | visual.browser "R-55: targets at least 44 px on the play screen" and "R-55 beyond the play screen" (round 2) | visual: Verified on the play screen, Partly for the wider list | Round 2 item "R-55 remainder" (no V id) |
| R-56 | P3 | Revealed answer not announced | Not in register; see UX-22 | play.js: live region carries what the card shows, with the answer once revealed | play.browser section "R-56 + R-60" | play: Verified | V3-08 (wording note) |
| R-57 | P3 | Static page title; two h1 on Results; focus on BODY at game start | Not in register; see UX-23 | app.js title per screen, topbar heading option, focusPlay; play.js focusGame | data.browser section "R-57"; play.browser "R-57" (inside section R-11) | data: Verified; play: Verified (focus part) | none |
| R-58 | P3 | No "your car" marker; goal chip unexplained; "question 29 of 29" | Not in register; see UX-24 | scene-racers.js "YOU" tag. Goal chip and "question 29 of 29": Not corrected (register: fix the first; disclose the rest) | visual.browser "R-58: a YOU tag on the learner's car" | visual: Verified | none |
| R-59 | P3 | Portrait framing cuts the pitcher at 390 px in City Park and Dome | Not in register; see UX-25 | scene-derby.js: view centered from batter to pitcher with equal margins | visual.unit "R-59:..."; visual.browser "R-59 + R-61" (round 2 added a rendered check) | visual: Not verifiable (old defect did not reproduce; new is fine) | Test strengthened; engineer states it still does not fail on old code |
| R-60 | P3 | No Hear button in landscape; Hear silent when sound is off | Not in register; see UX-26, PERF-11 | play.js hear; audio.js say with force; arcade.css shows Hear in landscape | play.unit "R-60:..."; play.browser "R-60" | play: Verified | none |
| R-61 | P3 | Swing frame 2: bat handle 30 to 40 px from the hands | Not in register; see UX-27 | scene-derby.js (sprite sheet settings; function not stated in sources) | visual.browser "R-59 + R-61" (reads canvas pixels for the grip) | visual: Verified (cosmetic note) | none |
| R-62 | P3 | Pause dialog scrolls in landscape | Not in register; see UX-28 | arcade.css: pause card in two columns on a phone on its side | visual.browser "R-62" | visual: Verified | none |
| R-63 | P3 | Late pictures swap in mid-question; blank home cards; failed picture never retried | Not in register; see PERF-06 | scene-derby.js refresh (look changes only between pitches); arcade.css card placeholders; assets.js revive (one retry). Rest: Not corrected (register: disclose the rest) | visual.unit "R-63:" (2 tests); visual.browser "R-63"; engine.browser "R-63" | visual: Verified for the parts fixed; play: Verified (retry part) | none |
| R-64 | P3 | Derby at Relaxed pace still decides home run by answer time | Not in register; see PERF-07 | Not corrected: Disclose (design: a fast answer earns the bigger hit; nothing is lost by a slow one) | none | not assigned | none |
| R-65 | P3 | Racers at Arcade pace: random rival speed can decide a close race | Not in register; see PERF-08 | scene-racers.js: nothing random touches a position; rivals only sway on screen | visual.unit "R-65: nothing random decides a race..." | visual: Verified | V4-08 |
| R-66 | P3 | Derby helped answer: ball reappears behind the batter | Not in register; see PERF-09 | scene-derby.js: helped answer gets a new pitch from the pitcher's hand | visual.unit "R-66:..." | visual: Verified | none |
| R-67 | P3 | Audio: uncaught resume() rejection; context leaked if set-up throws | Not in register; see PERF-10 | audio.js unlock | play.unit "R-67:" (3 tests); play.browser section "R-67" | play: Verified (leftover V3-05) | V3-05 |
| R-68 | P3 | Long first frame; full redraw at 60 fps idle; pictures never released | Not in register; see PERF-12, PERF-13 | Not corrected: Disclose (measured 60 fps in play; memory not measured) | none | not assigned | none |
| R-69 | P3 | Loose tests: unused `over`, wall-clock margins, mute check on a copied flag | Not in register; see PERF-15 | main.browser: `over` now asserted; mute checked on real audio nodes; errors checked for the whole run (tagged PERF-14, PERF-15 in the file) | none tagged R-69 (the correction is itself a test change, tagged PERF-15) | not assigned (p1, data, play each reviewed the changes to the existing tests) | none |
| R-70 | P3 | All-wrong short challenge grows from 28 to 68 and ends "right on track" | Not in register; see FUNC observations | app.js dailyDone: different closing message when most first tries were missed. Extra questions: Not corrected (register: missed facts coming back by design) | data.browser "R-70" | data: Verified | Note without id (0 of 6 on the check), fixed in round 2 |
| R-71 | P3 | Real second tab, bfcache, real voices, Safari, Firefox, devices, screen reader not exercised | Not in register; see CODE "not tested" | Not corrected: Disclose | none | not assigned | A real second tab is now in data.browser (round 2); the rest remains untested |
| R-72 | P3 | Dock taller than the screen at 200%+ zoom | Not in register; see UX-02 detail | Fixed with R-14: arcade.css short-screen layouts | visual.browser "R-14 + R-72" | visual: Verified | V4-01 |
| S-01 | Scope | Division is not implemented | Approved Math Arcade (D60 to D62) is multiplication facts 1 to 12 | Not corrected: Owner decision; not built in this cycle | none | not assigned | none |

Rows: 73 (R-01 to R-72 and S-01).

## 5. Table 2: round 1 verification findings (V-ids), corrected in round 2 (`b15a5d5`)

Verdicts from the two round 2 verifiers (`verification-round2-*.md`). Later follow-ups are in Tables 3 and 4.

| ID | Sev | Finding | Root cause (round 2 engineer) | Correction | Regression test | Engineer's proof that the test fails without the fix | Round 2 verdict (fresh verifier) |
|---|---|---|---|---|---|---|---|
| V0-01 | P1, regression | The R-40 correction limits level rises to once a day in all play, changing frozen behavior | R-40 put `sameDayRepeat` in engine.js submit() for every caller | engine.js submit takes `named` (default false), limit applies only when named is true; play.js submit; app.js freeSource.peek returns `named` | engine.unit "frozen rule: in ordinary play levels, review dates and mastery fields are exactly those of 1fc7149..." and "frozen rule: a daily challenge raises a fact once for every independent answer..." (no V0-01 tag in the test names) | Yes. Both frozen-rule tests fail on the pre-round-2 tree; the digest test passes on 1fc7149's own engine. Separate comparison script: 764,291 answers, 0 differences from 1fc7149; 91,436 differences on the pre-round-2 engine | Verified (1,371,068 answers, 0 differences from production engine) |
| V3-01 | P2 | Hold on new facts has no upper limit; nothing tells the grown-up | buildSession introduced no new fact at all while missed > holdNewAbove, for as long as that lasted | engine.js CONFIG.plan.holdRelease { afterDays: 2, facts: 2 }, newFactHold, buildSession; dashboard.js ".plan-hold" line | engine.unit "V3-01: the hold on new facts is bounded..."; data.browser "V3-01: the grown-up page says when new facts are being slowed" | Partly stated. The data.browser "V3-01 note" check is among the 10 round-2 checks that fail on the old files. The report does not say that the V3-01 unit test was run on the old tree | Verified |
| V4-05 | P2, regression | Dashboard tables squeezed on phones; headers and numbers split | `.dash { overflow-wrap: anywhere }` also applied inside tables, so a cell's minimum width fell to one letter | arcade.css: `.dash table, .recover table` wrap normal; nowrap on table cells and grid cells; `.dash-head h1` minimum width | visual.browser "V4-05 + V2-05" | Yes. Soft-assertion run on the before copy: dashboard tables and row labels 27 checks fail (plus 4 timeouts); negative control with the old rule injected | Verified |
| V4-02 | P2 | Focus ring yellow-only on buttons, keys and game cards; R-20 test wrongly passes | `:focus-visible` and `.btn/.key/.game-card` have the same specificity and the buttons come later, so their own box-shadow replaced the ring's dark bands | arcade.css: ring box-shadow `!important`; coach card and pinned foot rings; `.cell:focus-visible { z-index: 2 }`; `.table-scroll` outer ring | visual.browser "R-20 + V4-02" (ringsOnScreen, from rendered pixels) | Yes. 20 ring checks fail on the before copy; negative: the round 1 rule injected fails | Verified; W2-01 follow-up |
| V1-05 | P2 | Coach picture labels 8.8 to 9.3 px and dots 5.8 to 7.2 px on landscape phones | Tall arrays and the turnaround picture are scaled to a 110 to 120 px height limit | visuals.js arrayViz, turnViz, skipViz, groupsViz; arcade.css picture height limits | visual.browser "V1-05" loop; visual.unit "V1-05: on a phone held sideways..." and "V1-05: dots are still counted one by one..." | Yes. Landscape pictures: 58 checks fail on the before copy; negative with the 120 px limit | Partly: W2-02 (corrected round 3, verified), X-01 (round 4) |
| V2-01 | P3 | One cap of 40 covers all assessment kinds; daily checks crowd out tests | store.compact kept the newest 40 assessments of all kinds together | store.js CAPS (assessments 40 for daily checks only; tests 200, testItems 5200), compact; dashboard.js one line above the Assessment table | data.unit "V2-01: daily checks are capped on their own..." | Yes. "All six new data unit tests fail on the pre-round-2 tree" | Partly: W1-01 (corrected round 3, verified) |
| V4-06 | P3 | Racers: reload mid-round resets cars but keeps the question count | A reload built a new scene (every car at the start) while the round kept its question count | scene-racers.js save, load; play.js saves standing and streak; app.js freeRun.scene, current.scenes.racers; store.js normalize | play.unit "V4-06:" (3 tests); play.browser "V4-06: nine misses, a reload before question 10..." | Yes. 4 of the browser checks fail on the pre-round-2 files; the unit test "shows the old win directly" | Verified |
| V4-08 | P3 | A slow but fully accurate child can lose at the opt-in arcade pace | Not stated. Neither round 2 report lists V4-08 as an item | No correction stated under this id. The logic report's V4-06 test covers one part ("all right ... including arcade pace at 20 s where the old resumed round lost") | play.unit comment only: "(V4-06, V4-08's 'resumed round')" above the V4-06 tests; no test named V4-08 | Not stated | Not corrected: disclosed (opt-in arcade pace) |
| V3-09 | P3 | One repeated fact still wins a race and trophy; reload of a one-fact address earns 10 stars each time | Not stated as a cause; the report gives the new rule | play.js correct, app.js freeSource.peek: a repeated named fact moves the game like a helped answer; first-answer stars once a day per named fact | play.browser "V3-09: one fact answered ten times..." and "V3-09: ... pays 10 stars the first time that day and 2 for each reload", plus a negative case | Yes. "First two fail on the old files" | Verified; W1-04 follow-up (round 3, verified) |
| V1-01 | P3 | Skip, Tab, type 45, Enter: box becomes "451", nothing sent | assess.js onKey: a pad key focused by Tab took Enter even when digits were typed | assess.js onKey, onKeyUp | play.browser tabSuite ("V1-01 and its two notes"), assessment part and timed round | Yes. "With the old assess.js 16 checks fail" | Verified; W1-02 follow-up |
| V1-02 | P3 | Restored trophy with a non-number date stored as 0 and disappears | Not stated by the engineer. Verifier: 0 is read as "not earned" | store.js normalize: an earned trophy's date is at least 1 | data.unit "V1-02:..." | Yes. Fails on the pre-round-2 tree | Verified |
| V1-03 | P3 | Assessment row's per-minute and seconds kept from the file | Not stated by the engineer. Verifier: perMinute and seconds are kept as given while the score is worked out again | store.js normalize: seconds must agree with elapsedMs, perMinute recomputed when it does not agree | data.unit "V1-03:..." | Yes. Fails on the pre-round-2 tree | Verified |
| V1-04 | P3 | Focus falls to the page body when a damaged file replaces a pending question | Not stated | dashboard.js restorePanel: focus goes to the file chooser | data.browser "V1-04:..." | Yes. Listed among the 10 data browser checks that fail on the old files | Verified |
| V1-06 | P3 | "More" cue covers part of the last visible step | Not stated; fixed together with V4-01 | arcade.css: cue is a full-width solid strip that is part of the pinned foot | visual.browser, R-04 loop ("V1-06: the cue is a solid strip...") | Yes, with V4-01: pinned foot and cue 34 checks fail on the before copy | Verified |
| V2-03 | P3 | Back loops after a non-game address | Not stated by the engineer. Verifier: the redirect `go('#/')` adds a history entry | app.js freePlay: `location.replace('#/')` | data.browser "V2-03:..." | Yes. V2-03 x2 fail on the old files. Note: the "Back a third time" step was relaxed to accept either place | Verified |
| V2-04 | P3 | Second unreadable save overwrites the first set-aside copy; note missing until reload | Not stated by the engineer. Verifier: there is one aside key | store.js setAside, asideText, clearAside, reset, restore | data.unit "V2-04:" and "V2-04 note:"; data.browser "V2-04 note" | Yes. Unit V2-04 x2 fail on the pre-round-2 tree; browser V2-04 x3 fail on the old files | Verified |
| V2-05 | P3 | Row labels 10, 11, 12 wrap onto two lines on phones | Not stated; fixed by the nowrap of V4-05 | arcade.css: nowrap on `.grid th` | visual.browser, inside "V4-05 + V2-05" | Yes, counted with V4-05 (27 checks) | Verified |
| V2-06 | P3 | "Start fresh" cannot take effect while storage is full | Not stated by the engineer. Verifier: save() writes the tab marker first and that write fails | store.js save, startFresh | data.unit "V2-06:..." | Yes. Fails on the pre-round-2 tree | Partly: W1-03 (corrected round 3, verified) |
| V3-04 | P3, existed before | Picture descriptions "1 equal groups of 7", "1 rows of 7" | Not stated | visuals.js rowsOf, groupsOf helpers | visual.unit "V3-04:..."; visual.browser "V3-04 + V3-06" | Yes, with V3-06: 36 checks fail on the before copy | Verified |
| V3-05 | P3 | Audio constructor that throws is retried on every key press | Not stated by the engineer. Verifier: `broken` is set only when a context was made and then failed | audio.js unlock: retried after 2 s, 4 s, 8 s, never after the 4th failure | play.unit "V3-05:..." | Not stated for this test | Verified |
| V3-06 | P3 | Turnaround picture label cut off for 1 x n on a phone | Not stated by the engineer. Verifier: the label is centered over a one-dot-wide column | visuals.js: each array sits in a slot as wide as its label; groups picture at least as wide as its label | visual.unit "V3-06:..."; visual.browser "V3-04 + V3-06" | Yes, with V3-04: 36 checks | Verified |
| V3-07 | P3, existed before | "mastered" toast replaced after 400 ms when a trophy toast follows | Not stated by the engineer. Verifier: toasts share one box and one live region | play.js showToast: toasts take turns, 2.6 s each | play.browser "V3-07:..." | Yes. V3-07 x2 fail on the old files | Partly: W1-05 (corrected round 3, verified) |
| V3-08 | P3 | Reveal voice wording differs from the card for a skip-count strategy | Not stated | strategies.js skip (saySolved); play.js revealWords | play.unit "V3-08:..."; play.browser "V3-08:..." | Yes for the browser checks (V3-08 x2 fail on the old files); not stated for the unit test | Verified |
| V4-01 | P3 | Coach foot not pinned and no "More" cue at 400x480, 320x480, 455x256 | Not stated as a cause; the report says two `position: static` rules for the foot were removed | arcade.css: foot pinned in every layout except 455x256, where a cue is added on the card | visual.browser "R-14 + R-72" loop, extended to the smallest layouts | Yes: pinned foot and cue 34 checks fail on the before copy | Verified except 455x256 (disclosed) |
| V4-03 | P3 | Trophy toast covers the coach's first line for about 2.6 s on small screens | Not stated | arcade.css: while the coach is up the toast is fixed over the score chips | visual.browser "R-53 + V4-03" | Yes: 8 checks fail on the before copy | Verified; W2-06 follow-up |
| V4-04 | P3 | New digit face is heavier than surrounding sentence text | Not stated by the engineer. Verifier: digits are Fredoka at weight 500, words Atkinson at 400 | arcade.css: "Arcade Digits" at weight 400 to 500 takes the device's regular sans-serif, falls back to Fredoka 500 | visual.browser "V4-04" | Yes: 1 check fails on the before copy; a control shows the old face measures heavier | Partly: heavier digits remain on a device with none of the listed fonts (disclosed) |
| V4-07 | P3 | Storage-full strip covers the top of the play screen, including Pause | Not stated | arcade.css: strip has a fixed height (`--strip-h`) and `body:has(> .save-strip)` gets that padding | visual.browser "V4-07" | Yes: 30 checks fail on the before copy; negative with the old overlay rule | Verified; W2-04, W2-05 follow-ups |

Rows: 27.

Round 2 work without a V id (from the two engineer reports): "right on track" with 0 right on the Quick Check (app.js dailyDone, data.browser check, fails on old files); held Enter and Space on the skip button (assess.js, in the V1-01 suite); `?facts=13x13,abc,7x7` now reads the whole list (app.js freePlay, data.browser check, fails on old files); R-55 remainder (visual.browser "R-55 beyond the play screen", 5 checks fail on the before copy); weak tests R-20, R-22, R-53, R-59 strengthened; test gaps R-01 (two files), R-02 (real tab), R-03 (Tab onto pad key), R-40 (unit test now fails at the level assertion) filled.

## 6. Table 3: round 2 verification findings (W-ids), corrected in round 3 (`3571e4f`)

Verdicts from the round 3 verifier (`verification-round3.md`), who wrote no correction. "Fails without fix" is the
engineer's proof, re-checked by the verifier's own before/after runs on `b15a5d5`.

| ID | Sev | Finding | Root cause | Correction | Regression test | Fails without fix | Round 3 verdict |
|---|---|---|---|---|---|---|---|
| W2-02 | P2, regression | Coach picture partly hidden by the pinned foot at 568x320, 844x390 | Picture height set by media queries that could not know the real room | `play.js` `fitCoach()` sizes the picture to the room above the foot; compact landscape head | visual.browser "W2-02" (five-point hit test in R-24/V1-05 loops, portrait loop, rotation, negative) | Yes: 38 of 160 cards hidden on round 2 code | Verified: 1,728 cards at 8 sizes, 0 hidden, 0 covered, 0 product shown early |
| W2-07 | P2, pre-existing | Quiz keypad below the fold on small phones | `.quiz` one scrolling column at every size | `arcade.css` compact quiz column; pad beside the question in short landscape (refined in round 4, X-04) | visual.browser "W2-07" (7 sizes x part, timed, empty and typed; negative) | Yes | Verified: 20 sizes, everything on screen; larger screens identical |
| W2-09 | P3, regression | Restore-confirm table cut at 320 px | `nowrap` cells without a scroll box | Table in a scroll box, cells may wrap | data.browser "W2-09" | Yes (page 379 px wide) | Verified |
| W2-01 | P3 | Dark-only focus ring on marked grid cells | Cell outline rule beat `:focus-visible` | Yellow outline and dark border on those cells | visual.browser R-20 (both bands, all 4 cell states, dark-only negative) | Yes | Verified |
| W2-03 | P3 | No "More below" cue without scroll-driven animations | Cue was CSS `animation-timeline` only | `play.js` `moreCue()` sets `has-more` | visual.browser asserts no `animation-timeline` rule; class path | Yes | Verified by construction (not run in Firefox or Safari) |
| W2-04 | P3 | Storage strip covers the bar without `:has()` | Layout used `:has()`; fixed height clipped line 2 | `app.js` `paintSaveStrip()` sets `has-strip` and `--strip-h` | visual.browser class path at 320, 360, 421, 844 | Yes | Verified by construction |
| W2-05 | P3 | Strip cuts keys at 455x256; "Ready?" under strip at 320x256 | Layout ignored the strip on the shortest screens | Strip-aware short layouts (round 3); compact ready card under 300 px high (round 4) | visual.browser "W2-05" (measured after focus, negative) | Yes | Partly in round 3 (320x256 open); verified in round 4 |
| W2-06 | P3 | Three-line toast covers the coach at 320 px | 17 px toast in a 200 px slot | 14 px coach-phase toast on narrow screens | visual.browser "W2-06" (real no-voice toast, negative) | Yes | Verified |
| W2-08 | P3 | "All 24 answers" summary 26 px | Default `summary` size | 44 px target | visual.browser R-55 result screen | Yes | Verified |
| W1-01 | P3 | Timed rounds crowd out assessment parts; dashboard line untrue | One shared cap | `store.js` `CAPS` parts 60 / 1,296 answers, timed 110 / 3,750; `compact()` per kind; true sentence | data.unit "W1-01" (negative replays the shared cap) | Yes | Verified: 8 two-year histories, newest kept per kind, dashboard identical to untrimmed, largest 938 KB |
| W1-02 | P3 | Space on a focused quiz button with digits typed did nothing, silently | No rule for that case | `assess.js`: visible, announced hint "Press GO to send your answer, or clear it first." | play.browser tabSuite step 4 | Yes | Verified |
| W1-03 | P3 | "Start fresh" on a full store destroyed the only copy | `startFresh()` saved even when no copy could be kept | `store.startFresh(withoutCopy)`; `app.js` recovery question: save as file / erase for good / not yet | data.unit and data.browser "W1-03" (0, 5, 10 free; negatives 11, 60) | Yes | Verified: nothing changes until the erase is confirmed in words |
| W1-04 | P3, regression | Ten different named facts answered earlier that day treated as a drill | Any named fact answered alone earlier that day counted as a repeat | `repeat` means "earlier in this round"; new `paid` flag (saved as optional `namedPaid`) gives only the 2-star reward | play.browser and unit "W1-04" | Yes | Verified: 145 stars, streak, a win; V3-09 still fixed; `namedPaid` safe in both earlier versions |
| W1-05 | P3 | Queued toasts lost on a round's last question | End screen replaced the table first | `play.js` `earnToast()`, `app.js` `earnedList()` on end screens | play.browser "W1-05" | Yes | Verified |
| W1-06 | P3, test code | Unguarded `document.body` read in a test wait | Test code | All 23 reads made null-safe; coach-portrait check waits for the image | Suites | n/a | Verified (no flake in rounds 3 and 4) |

## 7. Table 4: round 3 verification findings (X-ids), corrected in round 4 (`fa2867a`), and open items (Y-ids)

Verdicts from the round 4 verifier (`verification-round4.md`), who wrote no correction.

| ID | Sev | Finding | Root cause | Correction | Regression test | Fails without fix | Round 4 verdict |
|---|---|---|---|---|---|---|---|
| X-01 | P2 | Coach labels 9.5 to 11.2 px on landscape phones 700 to 800 px wide | Two-column card from 700 px although it needs about 820 px | `arcade.css`: one-column card for landscape up to 819 px wide or under 380 px high | visual.browser "X-01" (5 sizes fresh, 39-size sampled sweep, negative) | Yes (fails at 720x360 12x12) | Verified: 1,080 cards at the five sizes and 3,888 across 162 sizes, 0 below the bar; desktop and tablet cards identical |
| X-02 | P3, pre-existing | At 390x420 the keypad could not be reached under the coach | `overscroll-behavior: contain` on the card | `overscroll-behavior: auto` where the page scrolls | visual.browser "X-02" (wheel, negative) | Yes | Verified for reachability (wheel at 6 sizes, touch at 5 of 6); first view unchanged (pad below the fold, no cue) |
| X-03 | P3 | Quiz with the strip at 320x568: skip cut 3 px | Compact quiz did not allow for the strip | Tighter gap with `has-strip` | visual.browser "X-03" (7 cases, negative) | Yes | Verified |
| X-04 | P3, made by round 3 | Compact quiz used where there was room (keys 60 to 46 px) | Fixed media query | `assess.js` measures and sets `is-tight` only when the roomy layout overflows | visual.browser W2-07 loop (adds Quick Check, 540x720, 560x780, resize edge) | Yes | Verified: 60 px keys where there is room; no oscillation over 30 resizes, 11 rotations, late fonts, the strip |
| X-05 | P3 | Dashboard sentence about kept assessments untrue for 8- and 12-part plans | Sentence assumed a plan size | Sentence states parts and answers | data.unit (4, 6, 8, 12-part plans) | Yes | Verified in the real page |

Open after round 4 (found by the round 4 verifier; **not corrected, disclosed**; the candidate was frozen here to stop
the cycle of small layout changes each producing new small layout findings):

| ID | Sev | Finding | Why it is left | Suggested correction |
|---|---|---|---|---|
| Y-01 | P3, made by round 4 | On windows 360 to 379 px high and about 900 px wide or more (a laptop browser window made very short), the one-column coach card hides the steps behind "More" in 21 to 24 of 24 cards; before round 4 picture and steps showed together | Labels and dots meet the bar there; every step is reachable with the "More below" cue; the size is unusual for this learner | Lower that media clause to about 349 px high, or keep two columns when the card is wide |
| Y-02 | P2/P3, pre-existing (identical in round 3; production not checked) | Quiz at 720x540 and 800x600: lower keypad rows below the fold (173 and 130 px) | No compact rule applies above 560 px wide; fixing it means another layout change after the freeze | Let the compact rules follow `is-tight` at any width |

Notes from the round 4 verifier without an id: while the keyboard Space hint shows, the quiz scrolls 16 px at 360x740
and 11 px at 540x720; at 780 to 819 px wide the coach foot can wrap to two lines on the reveal (picture stays whole).

## 8. Findings not corrected, and limits, with the justification

Status note: of the "Round 2 engineer limits" below, these were corrected later and verified: the missing "More" cue
without `animation-timeline` and the strip without `:has()` (W2-03, W2-04, round 3); the shared cap of 5,200 test
answers (W1-01, round 3: now 60 parts / 1,296 answers and 110 timed rounds / 3,750 answers); the toast over the chips
(W2-06, round 3). V1-05 and V4-01 at 455x256 (300% zoom) remain. The open Y-ids are in section 7.

### Original findings (from the register dispositions)

- R-21 Derby stadium mirrored beyond 16:9. "Disclose (already a listed limitation; the field's landmarks must stay put)".
- R-37 Test hooks and the ?tools clock ship; no adult gate. "Disclose (owner decision)".
- R-42 "Two days" met across midnight or by changing the clock. "Disclose (mastery rule is frozen by the owner)".
- R-58 (part) Goal chip unexplained; "question 29 of 29". "Fix the first; disclose the rest".
- R-63 (part) Failed picture and piece-by-piece swap outside the Derby jump and blank cards. "Fix the Derby jump and blank cards; disclose the rest". The visual verifier adds: "when only the stadium is late, the picture batter stands on the drawn field for one question". (A single retry of a failed picture was added all the same.)
- R-64 Derby at Relaxed pace still decides home run by answer time. "Disclose (design: a fast answer earns the bigger hit; nothing is lost by a slow one)".
- R-68 One long frame; full redraw when idle; pictures never released. "Disclose (measured 60 fps in play; memory not measured)".
- R-70 (part) The extra questions. "Fix the message; the extra questions are the missed facts coming back by design".
- R-71 Environments not exercised by any auditor. "Disclose".
- S-01 Division is not implemented. "Owner decision; not built in this cycle".
- R-28 (part, from the visual verifier, not a register disposition) The daily challenge in Racers still ends in the middle of a race: "The engineers documented this; the done screen of the daily does not show Place/Wins, so nothing untrue is shown."
- R-59 The original defect could not be reproduced by the verifier on the old code, so the correction is "not verifiable". Round 2 engineer: the strengthened check "does not fail on the old code: the verifier could not reproduce the old defect either."
- R-44 behavior change kept on purpose (play verifier): a miss on the very last practice question is not asked again that session.

### Round 2 engineer limits

- V4-08 A slow but accurate child can lose at arcade pace. No correction and no justification is stated under this id in either round 2 report. The verifier rated it P3 because "arcade pace is opt-in". Only the resumed-round case is covered, through V4-06.
- V1-05 at 455x256 (300% zoom): "NOT met ... The coach card is 207 px wide there; labels about 8.5 px, dots about 5.8. It was not in the list of sizes; meeting it would need another picture layout."
- V4-01 exception at 455x256: "the card is under 200 px high and the two-line foot would take half of it, so the foot is still not pinned there." A cue was added instead.
- "More" cue in browsers without `animation-timeline`: "Limit that existed before and remains ... browsers without animation-timeline show no cue. A cue for them needs a few lines in play.js (not my file)."
- V4-07 on older browsers: "needs :has(); an older browser shows the strip as before (over the top)."
- V4-04 limits: "a device with none of those fonts still gets Fredoka 500. Bold digits are unchanged (Fredoka 700, 1.26 times the bold reading font)."
- V4-03 side effect: the toast "covers the chips for its 2.6 s."
- V2-01 limit: "beyond 5200 kept answers in tests (heavier use than above) the oldest parts / timed rounds are let go."
- V2-06 limit: "a store on which every write fails whatever its size (not a quota) cannot start fresh; the screen stays."
- V2-04 limit: the two copies together must be under 3,000,000 characters; "over that the screen says no copy was kept".
- Faint copy of a tree or rock at the join of the racer backgrounds (note without an id, existed before): not edited. "Cause: the strip builder (assets.js ...) blends two different pieces of scenery ... A fix would be artwork whose two ends match, or a join placed where both ends are plain." The visual engineer did not own that file.
- Three test-only switches (aa-full, aa-manifest, aa-break): nothing changed, because the logic engineer found they "are NOT in the product"; they exist only in data.browser.
- Round 2 checks that do not fail on older code, by the engineers' own statement: the R-02 real-tab and R-01 two-files checks ("they fill a test gap, they do not fix a defect") and the R-59 rendered check.
- Round 2 runs not done, by the engineers' own statement: the logic engineer did not run the visual suites or the non-arcade browser suites, did not re-run the verifier's rollback script for the new saved fields, and after the last comment-only edit to data.browser ran only a syntax check.
- Documents left for the lead: the logic engineer says the product document and the remediation record still need the round 2 wording (see section E, item 6).

### Verifier observations with no correction

- "First Hit" trophy name appears in Galaxy and Racers (visual).
- Racers: 5 helped answers out of 10 can still be "YOU WIN THE RACE!" (visual).
- The fact tag over the ball covers the pitcher's face in three stadiums (visual, existed before).
- Disabled shop price contrast 2.10 (visual; disabled controls are exempt).
- "Free play" progress strip sits inside the bottom inset on a notched phone on its side (visual; not interactive).
- With 0 of 6 on the Quick Check no bonus stars are paid; "Owner's call" (data).
- R-26 limit: if boot.js and a module are both missing the page still says "Warming up" (data; "not a defect").
- Sessions: 500 rows is about 5.5 months and the table says nothing about it (data, under V2-01). The round 2 report mentions a line only above the Assessment table.
- Not exercised by any verifier: real phones and tablets, Safari, Firefox, a real screen reader, real sound output, a true back-forward-cache restore, a truly blocked-storage mode.

## 9. Complete regression results on the release candidate `fa2867a`

Run by the lead on 2026-12-19, one after another, on the candidate commit, with nothing skipped. These are the exact
commands CI runs (`ceaf83b` added the four audit suites to `npm run test:browser`, `npm run test:site` and both CI jobs).

| Command | Result |
|---|---|
| `npm test` (unit) | 588 tests: 588 passed, 0 failed, 0 skipped, 0 todo |
| `npm run proofread` | 50 data files and 81 code/page files, 0 findings |
| `npm run test:browser` (17 suites on the repository) | all passed. Arcade suites: `math-arcade` 688, `audit-data` 615, `audit-engine` 86, `audit-play` 195, `audit-visual` 1,451 checks. Other suites: December 7 homework 267, browser (home and site, exit 0), November 2 homework 220, November 9 homework 220, weekly labs 300, layout 81, simple learning (exit 0), November 30 homework 225, chapter 8 hub 75, projects 182, fraction championship 589, fraction flavors 728 |
| `npm run test:site` (builds `_site`, build verifier passes, then 17 suites on the built site) | all passed. Arcade: 679, 615, 86, 195, 1,451. Other suites as above (fraction flavors 730 on the built site) |

Not run on the candidate: nothing in the repository's test commands was left out. CI on the pull request runs the same
suites again (see the pull request).

Flakes seen during the work and how they were handled (no check was weakened to hide a product defect):
- "the coach portrait shows on a miss" (shared suite) failed once under heavy machine load because it did not wait for
  the image; round 3 made it wait for the image, then makes the same assertion.
- The R-02 real-tab wait and one R-26 wait read `document.body` during a reload; made null-safe (W1-06).
- Earlier, in round 1, an untimed-part rate check failed on a rounding boundary; it now compares within 0.06 per minute.

Independent verifiers also ran the suites themselves on every round (counts in each verification report).

## 10. Changes to existing tests (disclosed)

- `tests/math-arcade.browser.js`: correct-per-minute compared within 0.06 instead of exactly (round 1, rounding
  boundary); the mastery-grid check accepts a focusable scroll box (round 1, R-49 put the grid in one); clicks added for
  the new confirm steps; the Web Audio spy and end-of-run error assertions were strengthened (R-69); the coach-portrait
  check now waits for the image (round 3).
- `tests/unit/math-arcade.test.js`: requeue expectation for a miss on the very last practice question (R-44: it is no
  longer re-asked immediately; judged acceptable by the play verifier); storage key list includes `-unreadable`.
- Audit tests changed openly between rounds (each stated in the engineer reports): R-10 expectation for a 0% learner
  (`[0,0,2,0,0]` new facts on days 2 to 6, the bounded hold), R-40 rewritten for `named`, R-32 bound 1 MB and per-kind
  caps, R-54 waits for the next question. Verifiers found no assertion removed or loosened to hide a defect.

## 11. Changed-file inventory (`1fc7149` to `fa2867a`)

73 files changed, 10,588 lines added, 373 removed (including these audit documents).

- **Product code (17):** `games/math-arcade.html` (loads `boot.js`), and in `games/math-arcade/`: `app.js`,
  `arcade.css`, `assess.js`, `assets.js`, `audio.js`, `boot.js` (new), `dashboard.js`, `engine.js`, `play.js`,
  `rewards.js`, `scene-derby.js`, `scene-galaxy.js`, `scene-racers.js`, `store.js`, `strategies.js`, `visuals.js`.
- **Pictures (24, new):** `games/math-arcade/art/thumb-*.webp`, 160 x 112 shop thumbnails (R-25; 99,838 bytes for the
  Rewards screen instead of 6,840,492).
- **Build and CI (5):** `.github/workflows/pages.yml`, `package.json`, `scripts/build-site.js` (arcade page uses device
  voices only; thumbnail verification), `scripts/make-arcade-thumbs.py` (new), `scripts/math-arcade-simulate.js`.
- **Tests (11):** `tests/math-arcade-audit-{data,engine,play,visual}.browser.js` (new),
  `tests/unit/math-arcade-audit-{data,engine,play,visual}.test.js` (new), `tests/math-arcade.browser.js`,
  `tests/unit/math-arcade.test.js`, `tests/lib/arcade-sim.js`.
- **Documents:** `docs/audit/math-arcade/` (register, original reports, verification reports and findings, this record,
  `EVIDENCE-PACKAGE.md`), `docs/MATH-ARCADE.md` section 14, `docs/DECISIONS.md` D63, `STATUS.md`,
  `games/math-arcade/art/README.md`, `docs/screenshots/math-arcade/` (74 screenshots refreshed from the candidate).

Saved data: the storage key is unchanged (`studyscoop-math-arcade-v1`). New optional fields: `freeRun.scene`,
`current.scenes.racers`, `round.streak`, `namedPaid`, the counters `challengeDays` / `lastChallengeDay`, and a set-aside
key `studyscoop-math-arcade-v1-unreadable` used only when saved data cannot be read. Verified in both directions: data
written by production (`1fc7149` and the first release `7f4149c`) opens in the candidate with identical mastery,
stars, items, trophies, sessions and dashboard tiles; data written by the candidate opens in `1fc7149` with no error and
nothing lost, so a rollback is safe.

## 12. What was never tested

No real phone or tablet, Safari or Firefox (the `:has()` and `animation-timeline` fallbacks are proven by construction
only), real screen reader (the accessibility tree was read instead), real sound output or real device voices, a true
back-forward-cache restore, a truly blocked-storage (private) mode, real finger scrolling (CDP touch only), safe-area
insets on hardware, OS text scaling, forced colors, coach heights under 256 px. The child has not used the corrected
build. ChatGPT's independent external audit has not happened yet.
