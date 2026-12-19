# Round 2 verification: logic (verify2/logic)

Code under test: b15a5d5. "Before": 672dfcc (round 1). Production baseline: 1fc7149. Copies: `base/` (1fc7149), `r1/` (672dfcc), `new/` (b15a5d5 archive), `site/` (built from the checkout).
All scripts and logs are in this folder. Written item by item.

## 1. V0-01 frozen review rule

### 1a. Own engine differential (`diff-engine.mjs`, log `logs/diff-engine-UTC.log`)
1fc7149 engine.js and b15a5d5 engine.js loaded as modules; every `submit()` call given to both with identical arguments.
- A, plan-driven: 360 histories (2 sizes x 10 accuracies 100% .. 0% x 14/21/30 days x 6 seeds): daily challenge with requeues, a second challenge the same day (half the seeds), 0 to 3 ordinary free rounds a day built with the page's own logic (pickNext, a miss returns 4 later, mixed = freeMixed), assessment parts, 30-question timed rounds, blanks, non-number answers, days off, second wrong tries, helped answers.
- B, fuzz: 300 streams x 400 answers on a pool of 2 to 7 facts (heavy same-day repetition), every flag random, time jumps over midnight; the new engine is also given `named` = undefined/false/0/1/'yes'/null/'true'/{} (none strictly true); whole state compared after EVERY answer.
- Result (UTC): 1,371,068 answers, **0 differences** (fact record, day row and return value after every answer; whole state 127,171 times). 91,108 same-day independent repeats occurred, the level rose in 69,522 of them (the rest were at the top level), so the frozen "every independent answer raises the level" path was really exercised. Ordinary free play: 0 questions without mixed credit.
- Control: with `named: true` the same comparison does differ (4 same-day answers: old level 4, new level 1), so the script can fail.
- Constants: `CONFIG.mastery`, `intervalsDays`, `knownOnSightLevel/Ms` identical; whole CONFIG identical apart from the added `plan.holdNewAbove` / `plan.holdRelease`; `meetsMastery` source identical.
- Same result in three time zones (UTC, America/Chicago, Pacific/Auckland): 1,371,068 answers, 0 differences each.

### 1b. Real page, arguments logged (`page-log.mjs`, `logs/page-log-newlog.log`)
A copy of b15a5d5 in `newlog/` with only `engine.submit` wrapped to record its arguments and the record before/after. Real key events. Fresh profile: ordinary free play in Derby, Galaxy, Racers (every third question missed, coach, helped answer; one reload mid-round), a whole standard daily challenge (69 practice questions with requeues, parts warmup/missed/again/fresh/mixed) + Quick Check (wrong and skipped answers), two more ordinary free rounds the same day, one 24-question assessment part.
- 179 submit calls. Replayed one by one on 1fc7149's engine from the same record: **0 differences**. `named === true`: 0 calls (the property is sent by play.js, always `false`; assess.js does not send it). Free-play calls without `mixed: true`: 0 (1fc7149's page sent `mixed: true` for all free play). 33 same-day independent repeats, level rose in all 33.
- No page errors.

### 1c. Can ordinary play send `named === true` by accident? (code reading, app.js freeSource / play.js submit / store.normalize)
- play.js sends `named: mode === 'free' && S.q.named === true`; the daily source never sets `named`; assess.js never sends it; engine tests `named === true` strictly (1, 'yes', 'true', {} are ordinary play: fuzz B).
- `st.named` is set only when a question is taken from `st.first` (the address list). A missed named fact that comes back 4 questions later is NOT named (frozen rule applies to it).
- One path worth knowing (not a defect of the frozen rule, noted): a round started with `?facts=...` and left half-way is resumed when the child opens the same game WITHOUT the address the same day (`old.game === game && !first.length`); the rest of the address list is then still asked as named questions. It is the same address round carried on, so the once-a-day limit is the intended one.
- "Play again" after an address round starts an ordinary round (`freePlay(game)` with no list): not named.

## 2. V3-01 bounded hold (`hold-sim.mjs`, `logs/hold-sim.log`)
- Strong learners: 210 runs (100% .. 70%, both sizes, 15 seeds, 30 days): state and plans identical to the same engine with the release switched off (0 differ), 0 held days; and the plan built by b15a5d5 equals the plan 672dfcc's `buildSession` builds from the same state on all 6,300 days. 65%, 60%, 50% standard: also 0 differences from 672dfcc. Differences begin only where the hold is active (35% and below; short at 50%: 2 of 450 days).
- Struggling learners, 60 days, 10 seeds (facts started at day 60; longest run of practice days with no new fact), new vs release off:
  standard 35%: 88..126 vs 70..90, run 2 vs 57; 20%: 88 vs 50, 2 vs 58; 0%: 68 vs 30, 2 vs 59; "25 facts always wrong, the rest right": 68 vs 30 started, 43 vs 5 mastered; short 0%: 58 vs 20; short "13 stuck": 58 vs 20 started, 45 vs 7 mastered.
- Never more than 2 practice days in a row without a new fact in any run; pattern 0,0,2,0,0,2 (days off do not count as waited days; a second challenge the same day releases nothing more: 0 new facts from 20 second challenges).
- Review not starved: on held days the share of due reviews asked is the same with and without release (standard 35%: 6091/6603 vs 6308/6658; 20%: 3164/3164 vs 3122/3122). Session length constant (54 / 28) on every day; no session failed to build or end.
- Nothing new saved: state keys, day-row keys and record keys equal 1fc7149's. Old data whose day rows lack `seen`, no day rows, `days: null`: no error, held, release 0.
- Dashboard note: see browser check below (2b).

## 3a. V2-01 caps by kind (`caps.mjs`, `logs/caps.log`): PARTLY
- 672dfcc on a year of one check a day + a part every 2 weeks + a timed round a week: kept 3 of 27 parts and 5 of 53 timed rounds. b15a5d5: 27 of 27, 53 of 53, 40 checks. Two years, also with 3 checks a day: 53/53, 105/105, 40 checks. Order kept. Size of the list about 267 KB at the cap.
- Still fails (W1-01): parts and timed rounds share one cap of 5200 answers. A child who plays the timed round every day (40 answers) and a part every two weeks keeps only 10 of 27 parts after one year (oldest part kept: day 238); with 25 answers a day 14 of 27. With a 70-answer weekly timed round the oldest part kept after two years is day 294. Timed rounds now crowd out full-assessment parts the way daily checks did, and the new dashboard line says "Full-assessment parts and timed rounds stay in this list", which is then not true.

### 1d. The two REAL pages side by side (`page-pair.mjs`, `logs/page-pair-standard.log`)
1fc7149 and b15a5d5 pages, fresh profile each, `Math.random` held constant so both make the same choices, the same answer policy typed with real keys: an ordinary free round (Derby, some facts missed first), a whole standard daily challenge (63 questions) + Quick Check (wrong and skipped answers), two more ordinary free rounds the same day (Galaxy, Racers).
- Both versions asked the same questions in the same order in all five stages (10 / 63 / 10 / 10 / 10).
- 53 facts answered; records differing in attempts, firstCorrect, independentCorrect, incorrect, assisted, streak, level, nextReview, runDays, indDays, runMixed, mixedCorrect, mastered, lastKind or the kind/answer history: **0**. Level spread identical ({1:6, 2:28, 3:18, 4:1}). Only time fields differ (rtTotal, recall..., timestamps), as two real runs must.

- Short session size (`logs/pp-short.out`): the same five stages (10 / 34 / 6 / 10 / 10 questions), same questions in the same order on both versions, 43 facts, **0** differing records, level spread identical ({1:10, 2:24, 3:9}).

### 1e. Engineers' regression test (tests/unit/math-arcade-audit-engine.test.js)
Run in copies of the old trees (`t-base/`, `t-r1/`): "frozen rule: ... answer by answer" and "frozen rule: a daily challenge raises a fact once for every independent answer" PASS on 1fc7149 and FAIL on 672dfcc (`1 !== 2`); the R-40 named test fails on 1fc7149 at the level assertion (`5 !== 2`), no longer at a missing function. The frozen test checks behavior after every answer with a frozen copy of the rule and a digest made by 1fc7149; it is a real test.

**V0-01: VERIFIED.** Mastery constants and the interval table unchanged (read and compared programmatically).

### 2b. Dashboard note (`misc.mjs` section hold-note, `logs/misc-repo-run1.log`, screenshot `shots/hold-note-repo.png`)
Seeded synthetic states, real grown-up page: 25 missed / standard -> note "New facts are slowed while 25 missed facts get extra practice..." (number equals the engine's missed group); 24 missed -> no note; short: 13 -> note, 12 -> none; 13 missed on standard -> none; 30 missed but every fact already started -> none (nothing is being held). After one of the 25 was answered alone in real play (24 left): the note is gone. With two held practice days behind: `release 2` and the challenge the page builds that day contains new facts. Truthful in every case tried.
**V3-01: VERIFIED.** Engineers' unit test fails on 672dfcc. The changed R-10 expectation ([0,0,0,0,0] -> [0,0,2,0,0]) is the new rule, stated openly.
Judgement for a third-grader: at 35% the release lets some learners reach 126 started facts in 60 days against 70..90 before, with similar mastery (2..36 vs 4..36); the missed group therefore grows for the weakest learners. 2 facts every third practice day is modest and the "stuck on a fixed set" learner gains greatly (43 vs 5 mastered), so I think the choice is right; the owner may want the numbers.

## 3b. V4-06 Racers reload (`racers.mjs`, `logs/racers-repo.log`, `logs/racers-r1.log`): VERIFIED
Real keys, ordinary free play, b15a5d5:
- Nine misses, reload, one right: cars exactly where they were after the reload (me 630, rivals 648/720/792, 4th), end "Place 3rd, Wins 0", counters.wins 0, no Checkered Flag. Identical to the no-reload reference.
- Reload during the coach after each of nine misses (my extra case), then one right: 4th place, no win. (The small push a miss gives is not saved until the question is finished, so this child ends slightly behind the no-reload child: 450 vs 630. Not exploitable, harmless.)
- All ten right with a reload before any answer, after question 1, 5, 9, after every question, three reloads in a row: standing and streak identical across every reload; always "Place 1st, Wins 1", Checkered Flag, streak trophies (streak 10 kept).
- Reload during the celebration of question 4: resumes at question 5 with the standing, wins. Reload during the celebration of question 10 (after the win): the win and trophy are already counted (wins 1); the next thing shown is a new round (the "Round complete" screen is skipped; same as before, not new).
- Saved round without `scene` and `round.streak` (as older versions wrote it): resumes at question 5, no error, cars at the start, streak 0, round can be finished. Nonsense in the new fields ("x", negative, NaN, wrong rival count): ignored, no error. Hand-edited large-but-valid numbers (me 3000, streak 1000) are used as given (bounded): only reachable by editing storage or a backup file, where trophies can be edited directly anyway.
- Daily challenge in Racers: 7 right, reload: question, streak 7 and standing identical; saved as `current.scenes.racers` and `current.round.streak`.

## 3c. V3-09 repeated-fact address rounds (`named.mjs`, `logs/named-repo.log`, `logs/named-r1.log`): VERIFIED for the finding, with one side effect (W1-04)
| Case | 672dfcc | b15a5d5 |
|---|---|---|
| `?facts=7x8` x10, Racers | stars 10,2,2..; **1st, Wins 1, Checkered Flag** | stars 10,2,2..; 4th, Wins 0, only First Hit |
| same, Derby | HR 10, counters.homeRuns 10 | HR 1, homeRuns 1 |
| same, Galaxy | counters.asteroids 10 | asteroids 1 (the end screen still says "Blasted 10") |
| `?facts=7x8` opened 4 times, first answer | 10,10,10,10 | 10,2,2,2; level stays 2 |
| ten different named facts, fresh learner | stars 10,10,12,..., streak 10, 1st, Wins 1 | identical |
| ten different named facts, each already answered alone earlier that day | full stars, streak 10, win, HR 10 | **2 stars each, streak 0, 4th place, HR 0, "correct" +0** |
The last row is W1-04 below. Learning record in every case: all ten answers recorded (attempts 10, independent 10), level 2, not mastered.

## 4. Smaller findings

### V1-01 quiz keys (`quiz.mjs`, real key and mouse events; `logs/quiz-repo.log`, `logs/quiz-r1.log`): VERIFIED
Assessment part and timed round, both the same:
- 672dfcc: skip (mouse), Tab, type the answer, Enter: nothing stored (the Enter pressed pad key "1"; with focus on GO "121" was stored). Reproduced.
- b15a5d5: stored as typed. Digits typed + Tab onto pad key 1 / 9 / erase / GO + Enter: always the typed answer is sent. Nothing typed + Tab to 7 + Enter types 7, Space types 7; Enter held (4 repeats) sends once. Enter held (5 repeats) on a Tab-focused "I don't know yet" with nothing typed: exactly one skip; Space held: one skip. Enter held with digits: one answer, the next question untouched. Shift+Tab counts as keyboard movement. Mouse click on skip with digits typed still skips.
- Space on "I don't know yet" with a digit typed: nothing happens, as decided. **There is no feedback at all** (nothing on screen changes, nothing is announced; screenshot `shots/quiz-space-skip-repo-part.png`). Enter on that same focused button then stores the typed digit as the answer, not a skip. The same holds for "Save and leave": with a digit typed, Space does nothing and Enter sends the digit instead of leaving. See W1-02.
- Regression test (play browser `tabSuite`): real keys, the verifier's steps, fails on the old assess.js. Good.

### V1-02, V1-03 (`store-test.mjs`, `logs/store-test-new.log` / `-r1.log`): VERIFIED
- V1-02: old: "yesterday", true, {}, [], -5, "0", "2026-01-01" became 0 and vanished on the second read. New: all become 1 and stay; null / 0 / NaN stay "not earned"; a real date is kept.
- V1-03: old kept 1,000,000,000 per minute. New: recomputed to 10 (10 right in 60 s); seconds that contradict elapsedMs are recomputed; no rate under 5 s; negative or text rates recomputed; a day is the upper bound; a rate that is right within rounding (10.05) is kept, 10.2 is corrected.

### V1-04 (`misc.mjs` restore-focus, real file chooser through CDP): VERIFIED
A good file (question shown, focus on its heading), then a damaged file: old: focus on BODY; new: focus on the file chooser, message "That file is not a Math Arcade backup.", question withdrawn.

### V2-03 (`misc.mjs` back): VERIFIED
`#/` -> `#/rewards` -> `#/play/pong` (also `constructor`, `__proto__`): lands on home; Back: old stays on home (loop), new goes to `#/rewards`; Back again goes on to home. No errors.

### V2-04 (`store-test.mjs`): VERIFIED
Old: each unreadable save replaced the copy. New: first copy stays at the front, the later one after a separator line; a third replaces the second only; loading the same again changes nothing.

### V2-06 (`store-test.mjs`): PARTLY
- With 40 characters or more free: Start fresh works, the old text is moved aside, notice says a copy is kept. (Old: main entry stayed the unreadable text, the recovery screen came back.)
- With the store completely full (0 or 5 characters free, i.e. less than the 11 characters the longer name of the aside entry needs): `startFresh()` returns true, the main entry becomes fresh progress, and **the unreadable text is stored nowhere**, notice null. The engineer's statement "starting fresh never destroys it" is not true here; their test leaves 60 characters free. The screen did say beforehand "There was no room to keep a second copy, so save the old data as a file first if you want to keep it", so the grown-up was warned. See W1-03.
- A very small unreadable text (30 chars) on a full store: Start fresh reports success but the fresh progress does not fit; the recovery screen returns on the next load (harmless, as before).

### V3-05 (`misc.mjs` audio): VERIFIED
An AudioContext constructor that throws: old: 28 tries for 28 key presses (58 in all). New: 1 try, then one more after 2 s, 4 s, 8 s, then never (4 in all). The game goes on.

### V3-07 toasts (`misc.mjs` toasts): PARTLY
- One answer that masters a fact and earns a trophy: old: "mastered!" at 550 ms replaced by the trophy at 950 ms. New: "mastered!" at 550 ms, trophy at 3150 ms. Fixed.
- The last question of a free round (ten right in Racers: "Unstoppable" and "Checkered Flag" earned on the same answer): "Unstoppable" shows at 950 ms, the round-complete screen replaces the table at 2650 ms, and the Checkered Flag toast (queued for 3550 ms) is never shown. On 672dfcc only the first trophy was shown as well, so this is not a regression, but "every trophy earned gets its own toast" is not true on a round's last question; a queued "Round goal met" toast is dropped the same way (on 672dfcc it replaced the trophy and was seen). See W1-05.

### V3-08 reveal voice (`misc.mjs` reveal-voice): VERIFIED
Skip-count reveals 2x6, 10x4, 3x8: old voice "Count by 6, 2 times: 6. What comes next? 2 times 6 equals 12." New: "Count by 6, 2 times: 6, 12. 2 times 6 equals 12.", the same numbers as the card. A groups strategy (5x7) unchanged.

### The 0-of-6 line (`daily.mjs`, `logs/daily-repo.log`): VERIFIED
Whole short challenge with real keys, three endings. 0 of 6 wrong and 0 of 6 skipped: "You finished all the practice. The Quick Check was hard today. Those facts will come back, and the coach will help you with them." + "No bonus stars this time..."; 6 of 6: "Day 1 of 14 · 20 of 144 facts started · right on track" + bonus. Screenshots `shots/daily-done-repo-*.png`.

### `?facts=13x13,abc,7x7` (`misc.mjs` facts-address): VERIFIED
Old: the list stopped at the first bad entry (first question was not 7x7). New: 7x7 is asked; `%2C` works; empty entries ignored; entries with a space, upper case or decimals are skipped (not half-read); 200 entries are cut to 144; "abc" alone is an ordinary round.

### Test-only switches: VERIFIED
`aa-full`, `aa-manifest`, `aa-break` appear only in tests/math-arcade-audit-data.browser.js (injected by the test into its own browser); not in games/ and not in the built site. The only storage switch the product reads is the documented testing clock (`studyscoop-math-arcade-clock`, in 1fc7149 too).

### The plan asks the same fact twice in one challenge: not a repeat (`daily.mjs`)
In each short challenge 8 facts were asked a second time; each second answer earned full stars with the streak bonus (20), the streak ran 1..28 unbroken, counters.correct 28. Ordinary play is not treated as a repeat.

### Existing tests
`git diff 672dfcc b15a5d5` on tests/math-arcade.browser.js, tests/unit/math-arcade.test.js, the plan test and the simulator: no change. Removed lines in the audit tests are exactly the ones the engineer lists (R-10 expectation, R-40 rewrite, R-32 bounds, one null-safe wait).

## 5. Rollback and migration (`gen.mjs`, `cross.mjs`; states `state-base.raw.json`, `state-new.raw.json`; logs `logs/cross-*.log`)
Progress really played with real keys on each version (two days by the documented testing clock): day 1 a free Derby round with misses and the whole short challenge in Galaxy with its Quick Check; day 2 two free rounds, a shop purchase (City Park, 150 stars), a 24-question assessment part with wrong and skipped answers, today's challenge left in Racers after 8 questions and a free Racers round left after 5. Both: 43 facts, 14 mastered, 4 sessions, 2 assessments, 6 trophies, 9 items.

**Written by b15a5d5 (with `freeRun.scene`, `current.scenes.racers`, `round.streak`), opened in 1fc7149:** no page error, no failed request. Fact records changed by loading: 0 of 43; mastered 14 -> 14; stars, owned items, equipped, trophies, counters, sessions, assessments, day rows, goal, plan, settings all identical. Home and the 11 dashboard tiles read exactly as in b15a5d5 (mastery 10% 14 of 144, 43 practiced, 85% first try 88 of 104, 88 / 7, retention 3 of 4, ...). Both rounds in progress resume at the right question (free 6 of 10, challenge 9 of 28; cars at the start and streak 0, as 1fc7149 always did). After one answer in each and a save: nothing lost or shrunk, the unknown fields are carried along untouched. That save opened in b15a5d5 again: no error, records intact; the race standing is one question stale (the old version did not move it), harmless.

**Written by 1fc7149, opened in b15a5d5:** no page error. Fact records changed by loading: 0 of 43; mastered 14 -> 14; stars, items, equipped, trophies, sessions (same content), assessments, day rows, goal, plan, settings identical; the 11 dashboard tiles identical to what 1fc7149 shows for the same data. Only change: the counters gain `challengeDays: 1` and `lastChallengeDay` (the round 1 R-43 migration, as verified in round 1). Rounds in progress resume at question 6 of 10 and 9 of 28 with cars at the start (no saved standing), no error, and from the next answer the standing is saved.
Verdict: rollback and migration hold with the new optional fields.

## New findings (prefix W1-)

**W1-01 (P3) Full-assessment parts are now crowded out by timed rounds; the new dashboard line is then untrue.** `store.CAPS.tests / testItems` is one cap for parts and timed rounds together (200 rows, 5200 answers). `caps.mjs`: one timed round a day with 40 answers and a part every two weeks: after one year 10 of 27 parts are kept (oldest kept part: day 238); 25 answers a day: 14 of 27; a 70-answer weekly timed round: after two years the oldest part kept is day 294. The dashboard says "Full-assessment parts and timed rounds stay in this list." Expected: parts (at most 6 x 24 answers per full assessment, rare) capped apart from timed rounds, or wording that says how much is kept. V2-01 is therefore PARTLY.

**W1-02 (P3) Quiz: a dead key with no feedback.** With a digit typed, Space on a Tab-focused "I don't know yet" or "Save and leave" does nothing: no message, no sound, nothing announced, focus stays on the button (`quiz.mjs` step 5/6, `shots/quiz-space-skip-repo-part.png`). Enter on the same button then stores the half-typed digit as the answer (step 5b) and, on "Save and leave", does not leave. A keyboard child who typed "4", changed their mind and tabbed to "I don't know yet" cannot skip or leave by keyboard until the digit is erased, and nothing says so; in the timed round the clock keeps running. Safe for the record (nothing is thrown away), but not understandable. Suggested: let Space/Enter on these two buttons press them (the child chose the button on purpose with Tab), or show one line ("Erase your answer first, or press Enter to send it").

**W1-03 (P3) "Start fresh" on a completely full device destroys the unreadable data without a copy.** `store.startFresh()`: when no copy fits, the main entry is removed and the text is written to the aside entry, whose name is 11 characters longer; if fewer than 11 characters are free that fails, the text is put back, and the code goes on to save the fresh progress over it (`store-test.mjs`: free 0 and free 5: "main entry now fresh progress; old text still stored somewhere: false; notice null"). The comment and the engineer's report say the text is never destroyed and the recovery screen stays; the unit test leaves 60 characters free and so never reaches this path. The recovery screen did warn "no room to keep a second copy, so save the old data as a file first". Expected: when the text can be neither kept nor moved, return false and stay on the recovery screen (as the last branch already does for a write that throws).

**W1-04 (P3) An address round of ten different facts is treated as a drill when those facts were answered alone earlier the same day.** `app.js freeSource.peek`: `repeat` is true for a named fact whose last answer today was independent, wherever it was answered. `named.mjs` N6: ten different facts by address after they were answered alone earlier that day: every answer earns 2 stars, streak stays 0, Derby gives ten bunts (HR 0), the race is lost (4th of 4) although all ten answers were right and alone; 672dfcc gave full stars and the win. The claim "ten different named facts unchanged" holds only for facts not yet answered alone that day. A grown-up who sends the documented address for the day's hard facts after the daily challenge gets a child who answers everything right and comes last. Learning records are right (all recorded; level not raised, by the named rule). Suggested: keep the once-a-day star rule, but only call it a drill (small push, no win) when the same fact repeats within the round.

**W1-05 (P3) Queued toasts are dropped on the last question of a free round.** Toasts now take turns of 2.6 s; the round-complete screen arrives 2.6 s after the last answer, so the second toast of the last question is never shown (`misc.mjs`: ten right in Racers: "Unstoppable" shown, "Checkered Flag" never; a "Round goal met" toast behind a trophy is lost the same way, where 672dfcc showed it). The trophies and stars are still awarded and visible on the Rewards page. V3-07 is therefore PARTLY. Suggested: show what is still queued on the round-complete screen, or hold the screen until the queue is empty.

**W1-06 (P3, test code) The new R-02 real-tab check can stop the data browser suite.** tests/math-arcade-audit-data.browser.js line 944 waits on `document.body.dataset.ready` while the page reloads; with the machine busy `document.body` is null for a moment and the wait throws ("Cannot read properties of null (reading 'dataset')"). Seen once in my runs (first run on the repository, other scripts running at the same time). It is the same fault the engineer made null-safe in the R-26 wait; 18 more waits in that file read `document.body.dataset` unguarded.

Notes without an id:
- Galaxy's end screen says "Blasted 10" after a ten-times-one-fact address round while the trophy counter rose by 1 (the scene counts its own shots). Harmless.
- Racers: a reload while the coach is open loses the small push the miss gave (not saved until the question is finished): 9 misses each followed by a reload end at 450 instead of 630. Not exploitable.
- A round started from `?facts=` and left half-way is carried on, still as "named" questions, when the same game is opened without the address the same day.
- docs/MATH-ARCADE.md does not describe the address-named exception, the bounded hold or the history caps, and docs/audit/math-arcade/REMEDIATION.md (named in VERIFICATION-FINDINGS.md) is not in b15a5d5.

## 6. Regression runs (my own runs; logs `logs/npm-test.log`, `logs/suite-*.log`, `logs/suites.summary`)
| Run | Result |
|---|---|
| `npm test` | 584 tests, 584 pass, 0 fail (61 s) |
| `node tests/math-arcade.browser.js` (repo) | 688 checks passed |
| `tests/math-arcade-audit-data.browser.js` (repo) | **1st run stopped** at line 944 (test code, W1-06; other scripts of mine were running); reruns 2 and 3 alone: 588 passed each |
| `tests/math-arcade-audit-engine.browser.js` (repo) | 86 passed |
| `tests/math-arcade-audit-play.browser.js` (repo) | 169 passed |
| built site (`site/`, built into this folder): the same four | 679 / 588 / 86 / 169 passed |
Working tree of the repository clean afterwards (`git status`). Visual suite and non-arcade suites not run (not in my area).
Real-input play: three whole short daily challenges (Derby, Galaxy, Racers; 28 questions + 6 check each; `daily.mjs`), a whole standard challenge (63 and 69 questions; `page-pair.mjs`, `page-log.mjs`), and whole free rounds in all three games (`page-log.mjs`, `page-pair.mjs`, `racers.mjs`, `named.mjs`): no page error in any of them.

## Verdicts
| ID | Verdict |
|---|---|
| V0-01 | VERIFIED |
| V3-01 | VERIFIED |
| V2-01 | PARTLY (W1-01) |
| V4-06 | VERIFIED |
| V3-09 | VERIFIED (side effect W1-04) |
| V1-01 | VERIFIED (usability W1-02) |
| V1-02, V1-03, V1-04 | VERIFIED |
| V2-03, V2-04 | VERIFIED |
| V2-06 | PARTLY (W1-03) |
| V3-05, V3-08 | VERIFIED |
| V3-07 | PARTLY (W1-05) |
| 0-of-6 line, `?facts=` list, no test-only switches | VERIFIED |
| Rollback / migration with the new fields | VERIFIED |

## Not tested
Real phones/tablets, Safari, Firefox, a screen reader, real sound; the daily-challenge real-page comparison relies on `Math.random` held constant (so one path through the plan per size); the Quick Check itself was not put through the V1-01 key suite (assessment part and timed round were; same code); the rollback test opened the new save in 1fc7149 only (not in 672dfcc); the two-copy "set aside" text and the per-kind caps were not opened in 1fc7149 in a browser; the engineers' play/data browser regression checks were judged by reading and by my own old/new runs, not re-run against old files by me (unit engine tests were: `t-base/`, `t-r1/`).
