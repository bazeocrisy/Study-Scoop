# Independent verification P1: the four HIGH corrections (R-01, R-02, R-03, R-04)

Verifier folder: (working folder) verify/p1
New code: 672dfcc (checkout /home/user/study-scoop). Old baseline: 1fc7149 (`old/`), first production 7f4149c (`older/`).
All input in the browser checks below was real CDP key / mouse / touch input unless a line says otherwise.
(This file is written as each finding is finished.)

## R-03 Typed answers after "I don't know yet"  -- VERDICT: VERIFIED (one small new finding, V1-01)

Script: `r03.mjs` (logs `r03-old.log`, `r03-new.log`; screenshots `shots/r03-*.png`).

Old (1fc7149), auditor's steps, real mouse click on the skip button then five right answers typed + Enter:
all five stored as `answer: null` in the assessment part, the timed round AND the Quick Check; fact histories `x:-1`. Reproduced 3/3.

New (672dfcc), same steps: all five stored as typed, histories `i:<product>`, in all three places.

My extra cases on new (each in assessment part and timed round; a subset in Quick Check), all PASS:
- NumpadEnter with numpad digits; a wrong number is stored as that number (not a skip)
- skip then Backspace then type; type a digit, erase, type, Enter
- held Enter (key repeat x6) sends one answer and never touches the next question
- digits + Enter typed at once while "Saved." shows: dropped, never stored as a skip (the old question is still on screen for 180 ms, so this is right)
- touch tap on skip (touch emulation) then keyboard; touch-tapped pad digits then Enter; touch digits + touch GO
- skip, Shift+Tab (focus on "Save and leave"), type, Enter: typed answer stored, the test is NOT left
- Tab to the skip button, type, Enter: typed answer stored
- skip, "Save and leave", resume, type + Enter; skip, full page reload, resume, type + Enter
- finished part: screen "22 of 24 correct (92%) ... 2 skipped", saved assessment 22/24 skipped 2, recount from the saved answers 22 right / 2 skipped, dashboard shows "22 of 24"; the two "Facts to practice" are exactly the two deliberate skips
- Quick Check finished: 8 of 10 with exactly the 2 deliberate skips; timed-round clock continued from the saved time after leave/reload (no time gained)

Still fails / notes:
- **V1-01 (P3, new behaviour by design, but it contradicts the rule written in assess.js)**: mouse-click "I don't know yet" (focus now goes to the question line), press Tab ONCE (focus lands on pad key "1"), type 45, press Enter: the box becomes "451" and nothing is sent (with a 3-digit answer nothing happens at all). Same in the timed round ("10" -> "101"). Cause: assess.js onKey, `padKey && Enter` with `S.byKeyboard` presses the focused pad key instead of GO even when digits were typed on the keyboard. The comment above says "Enter with an answer typed ALWAYS sends that typed answer, whatever has focus". Nothing wrong is stored (not a data defect), but a child is stuck until they click GO. Suggested: when `S.input` is not empty and the last digit came from the keyboard, Enter = GO.
- Note (P3, same on old): with the skip button focused by Tab and nothing typed, HOLDING Enter skips about 3 questions in half a second (the browser's own repeat-click). Each is a recorded miss. `e.repeat` is ignored for typed answers but not for the button's native click.
- Note (P3): Tab-focused skip button + digits typed + Space = stored as skipped (the typed digits are thrown away). Enter in the same position sends the digits.

Regression test (tests/math-arcade-audit-play.browser.js, section R-03, `skipSuite` run in Quick Check, part, timed round): uses real key and mouse events, checks stored answers and fact history, includes negative cases (empty Enter does nothing, held Enter stores one answer, deliberate Tab+Enter/Space skip still skips). Step 2 of it is exactly the old defect, so it fails on old code (my old run shows the same stored nulls). It is a real behaviour test. It does not cover V1-01 (Tab onto a pad key with digits typed).

## R-01 (+R-29, R-12) Damaged backup files  -- VERDICT: VERIFIED

Scripts: `gen.mjs` (plays each version in the browser and takes that version's own `exportText()` -> `files/backup-{older-7f4149c,old-1fc7149,new-672dfcc}.json`), `payloads.mjs` (191 files in `files/p/` + the auditors' 36), `r01.mjs` (every file through the real file input; logs `r01-old.log`, `r01-new.log`, per-file results `r01-new.jsonl`, `r01-old.jsonl`), `r01x.mjs` (`r01x.log`: cancel, two files, double click, storage full, stale tab), `r01y.mjs` (`r01y.log`: what the screens say after odd-but-accepted files), `fuzz.mjs` (Node: 44,940 single-value mutations of the three real backups).

Old (1fc7149), auditors' 36 files + 10 of mine (run stopped there on purpose; 46 files): 31 files replaced the saved progress the moment they were chosen; 13 of those left routes dead afterwards (e.g. `func-junkfact`, `code-fact_record_string`: home, dashboard, daily, derby and racers never render; `sessions:[null]`: home and dashboard dead), several while saying "That file is not a Math Arcade backup." Both P1 reports reproduced.

New (672dfcc), all 191 files, each starting from real saved progress (18 facts, a daily challenge and a test in progress):
- 137 refused. For every one: a plain message, no "replace?" question, localStorage byte-identical right after choosing, after leaving the page (pagehide save) and after a reload; the page's own copy identical; then 9 routes opened after a full reload (home, dashboard, tools, rewards, assess, daily, three games) with no script error, no error screen, no stuck "Warming up". 0 failures.
- 54 accepted (all asked first; nothing changed until "Replace" was clicked with a real mouse click). For every one: what was stored equals `readBackup()` of the file computed separately in Node, memory equals storage, storage is stable after leaving, the comparison table and the dashboard match the file, all 9 routes open. 0 failures. (My one flag, a UTF-16 file being accepted, is Chrome decoding the BOM correctly: the restored data is right.)
- Refused, as they should be: truncated JSON at 1/25/50/90/99.9% and one brace short, trailing garbage, two objects, empty file, `null`, `[]`, `1`, `"str"`, `{}`, a PNG, schema "1" / 2 / 0 / -1 / null / 1.5 / 1e300 / missing, facts/days/sessions as array / null / string / missing, a fact record that is null / array / number, unknown fact keys (13x13, 0x5, " 7x8", 07x8), `__proto__` / `constructor` / `toString` as fact or day keys, history rows of the wrong shape, bad dates, a "mastered" fact without the evidence (one fact and all 144), sessions/assessments/plan/assessRun/current/freeRun/goal/profile/settings of the wrong shape at each level, 5 MB and 17 MB files, a 5 MB nickname, 100,000-deep nesting inside `facts`.
- Accepted with the note "Some values in the file were not valid ... They will be set right": numbers as text, "NaN"/"Infinity" text, negatives, 1e999, level 99, HTML nickname (stored as letters only), junk shop items, garbage settings. Accepted silently: future dates (2999) in days / sessions / goal / current, year 0000, 20,000 sessions (newest 500 kept), `__proto__` at top level and inside profile/counters/settings (ignored; `({}).polluted` stays undefined), duplicate keys, a 3 MB valid file.
- HTML in nickname, session id, game, assessment label, current.pending / trophies: never became an element on any of the 9 routes (`#pwn` absent, no script ran).
- A backup made by 7f4149c and one made by 1fc7149 (really played in those versions) restore; afterwards the test in progress resumes at "Question 7 of 24" and the daily challenge continues at question 4 (`r01y.log`).
- Cancel (mouse; Tab,Tab,Enter), Enter/Space right after choosing (focus is on the heading: nothing happens), leaving the page with the question open: nothing changes. A usable file followed by a damaged one withdraws the question. Two usable files then a DOUBLE click on Replace: the second file is restored once, no error.
- Storage full (filled to the quota) + a 3 MB backup: "There is not enough room on this device to restore that backup. Nothing was changed."; storage and page unchanged; arcade opens afterwards. Storage full + a tiny backup: restored (it is smaller than what it replaces).
- Tab that lost ownership without an event (marker changed underneath) + Replace: nothing written, the tab shows "open in another tab". A real second tab opening while the question shows: first tab stops, the Replace button is gone.
- Node fuzz: 44,940 mutations (20 bad values + deletion at every path of the three real backups): 12,904 refused, 32,036 accepted, 0 crashes (no exception other than the three plain messages), every accepted state passes summary / planStatus / groups / needsReview / buildSession, has no NaN, only the 144 facts, and no "mastered" fact that fails the mastery rule. The mastery rule and Leitner code are not touched by the restore path (a claimed-mastered record that does not meet `meetsMastery` makes the file refused).

Disagreement with the claim's wording: "any damaged part refuses the whole file" is true for wrong SHAPES, not for wrong VALUES. A wrong scalar (text for a number, a negative, a deleted field) is repaired and the file accepted with a general note. That is a reasonable choice and it is disclosed before "Replace", but the note does not say which values.

New, small:
- **V1-02 (P3)** A trophy whose date is not a number (for example `"first-hit": "x"` or `-1`) is restored as `0`, and on the next load it is dropped (0 is read as "not earned"): the trophy silently disappears one reload after the restore (`fuzz.mjs`: "not idempotent", 14 values).
- **V1-03 (P3)** An assessment row's `perMinute` and `seconds` from a file are kept as given while the score is worked out again: a file can make the dashboard show "1000000000" correct per minute (`r01y.log`, assessment-html-label-fake-score). Display only.
- **V1-04 (P3)** After a usable file is followed by a damaged one, keyboard focus is left on the page body (the refusal is announced by role=alert, but a keyboard user has to Tab from the top again).
- Note: schema 1.5 is reported as "from a newer Math Arcade"; a future "Last day practiced" shows without its year.

Regression tests: `tests/unit/math-arcade-audit-data.test.js` (R-01 x3, R-29 x2) and the R-01/R-12 section of `tests/math-arcade-audit-data.browser.js`. The browser test drives the real file input, compares the raw saved text byte for byte after each refusal and walks the screens after a reload; on old code those comparisons fail (old replaces on choose, as my old run shows). They test behaviour, not flags. Gaps: no storage-full restore in the browser test that I could find beyond the unit level, no "two files then Replace", no real second tab.

## R-02 A tab that lost ownership  -- VERDICT: VERIFIED

Scripts: `tabs.mjs` (two REAL tabs: `Target.createTarget` twice in the same browser context, each with its own DevTools websocket; they share localStorage and get real `storage` events), `r02.mjs` (logs `r02-old.log`, `r02-new.log`; screenshots `shots/r02-*.png`).

Old (1fc7149): tab A plays, goes to Rewards; tab B opens the arcade; A shows the stopped screen; browser Back in A: Home Run Derby starts again in A (`screen: play`, phase `asking`, 15 buttons), the answer typed there is accepted, body still carries `data-stale="true"` but no warning is on screen. Reproduced with real tabs.

New (672dfcc), 25 checks, all PASS:
- A stops when B opens; Back, Forward, Back again: still the stopped screen (one heading, one button, no game, no quiz, title "Open in another tab")
- 12 typed addresses (`#/`, `#/daily`, three games, `#/assess`, `#/rewards`, `#/grownups`, `?tools`, `#arcade`, nonsense, empty): stopped screen every time
- keys on the stopped screen (Esc, digits, Backspace, Space, letters): nothing changes in memory or storage
- A leaving the page (its pagehide save) writes nothing over B's newer answer
- reload of A: A is owner with the newest progress (3x3 and 5x5), B, which was mid-game, stops; typing an answer + Enter in B does nothing
- ping-pong: "Play here instead" 10 times alternately, one answer each turn, all three games: no answer lost (12 facts in storage at the end), the other tab stopped every time
- both tabs in the same activity: daily challenge, assessment part, timed round. The tab that was mid-question with a digit typed stops, its keys do nothing, nothing is written for 1.5 s (a running test clock would have saved), it cannot re-enter by address, and the owner continues the activity from what was saved
- a browser reload (not the button) of the stopped tab makes it the owner
- leaving the arcade page and coming Back by history: exactly one owner afterwards, newest progress kept
- owner tab closed: the stopped tab still offers "Play here instead"; one click and it has everything and saves again
- restore in a stopped tab: see R-01

Not verified here: a true back-forward-cache restore (`pageshow` with `persisted`). My history navigation re-ran the page instead (headless Chrome with DevTools attached does not use the cache), so the `pageshow` -> `checkOwner()` line is read, not exercised. Safari / Firefox storage-event timing not available.

Remark for a third-grader: the stopped screen has one large button, good. If the owner tab is closed the child still sees "open in another tab" although no other tab exists; the one button fixes it.

Regression tests: unit `R-02 (store)` and the R-02 section of `tests/math-arcade-audit-data.browser.js`. The second "tab" there is a same-origin iframe (it does fire a real storage event in the parent), then Back/Forward/typed addresses/marker changed with no event/"Play again"/visibility change, and the raw saved text is compared. The Back check is the old defect, so it fails on old code (as in my old run). Real behaviour, not a flag. Gap: no real second tab and no ping-pong; mine covers both and passes.

## R-04 (+R-24) Coach on small phones  -- VERDICT: R-04 VERIFIED; R-24 PARTLY (landscape phones)

Script: `r04.mjs` (logs `r04-new-{a,b,c}.log`, `r04-old.log`; one line of measurements per state in `r04-new.jsonl`, `r04-old.jsonl`; 300+ viewport screenshots in `shots/r04/`, contact sheets `sheet-*.png`).
Sizes: 320x568, 360x560, 375x553, 360x612, 390x844, 414x736, 844x390, 667x375, 568x320, and zoom-like 384x512 (768x1024 at 200%), 640x360, 683x384 (1366x768 at 200%).
Facts: 16 in Home Run Derby (9x3, 12x12, 9x12, 1x7, 5x8, 11x11, 7x8, 6x7, 2x6, 10x10, 3x9, 8x4, 12x1, 4x4, 6x12, 9x9), the first six also in Math Galaxy and Multiplication Racers. First miss, second miss (reveal) and third miss each. 1,008 coach states on new.
For each state my own measurement: every part (title, picture, each step, try line, Hear) either visible and hit-testable now, or made visible by scrolling the card only; keypad keys on screen, not covered, size; equation on screen. Then the right answer typed with REAL touch taps on the keypad as it stands, then the keypad layout on the next question.

Old (1fc7149), 320x568 and 375x553, 108 states: the try line and Hear were hidden in 108 of 108, no scroll cue, picture labels down to 3.7 px. Reproduced.

New, 1,008 states:
- unreachable parts: 0. Parts reachable only by scrolling the page: 0. Try line and Hear hidden: 0 (always pinned at the bottom of the card). Where steps are below the fold the card scrolls and a "More" pill shows (cue present in every such state).
- keypad: every key on screen, none covered, smallest key 44 px (landscape) / 45-46 px (folded). Folded order is `1 2 3 4 5 6 / 7 8 9 erase 0 GO`: reading order, erase and GO where they were relative to 0. Touch-typing the answer on the folded pad ended the coaching in all 336 runs. The pad was back to 3 x 4 on the next question (portrait). (My script's 76 "did not return" lines are a 1 px shift of the side dock in landscape between two questions, not the fold; checked in `dbg3.mjs`.)
- no script errors, no sideways scrolling.
- Screenshots looked at (contact sheets for 320x568, 375x553, 360x560, 360x612, 384x512, 568x320, 667x375, 844x390, three games): heading, coach face, picture, at least the first step, "Hear it" and "Your turn / Now type it: a x b = n" are all on screen at once; scrolled to the end, the green "So 12 x 12 = 144." step sits above the pinned line. In portrait the pictures are large (dots about 8 to 11 px, labels 11 to 15 px): a child can count 9 x 3 and read the skip-count hops. 12 x 12 as 144 dots is dense at any phone size but the strategy text carries it.

What still falls short (R-24, the picture size):
- **V1-05 (P2/P3)** On landscape phones and at 200% zoom on a laptop (667x375, 568x320, 640x360, 683x384, 844x390) the picture is capped at 110-120 px high. Measured: labels 8.8 px ("10 rows of 12 = 120", "take away 1 row of 12", "2 x 12 = 24"), dots 5.8 to 7.2 px. The engineers' own R-24 bar (labels >= 11.5 px, dots >= 8 px) is tested only at 320 and 390 px portrait and is not met in landscape. See `shots/r04/sheet-667.png`, `sheet-844.png`. An 8-year-old can read the steps (17-20 px) but not the small labels beside the array, and cannot count the 9 x 12 dots.
- **V1-06 (P3)** The "More" pill sits on top of the last visible line of text (for example over "9 groups is one group less." and over "So 11 x 11 = 121." at 844x390, over "12, 24, 36 ..." at 320x568). It hides part of a step until the child scrolls. Cosmetic, but it covers exactly the line being read.
- Note: at 414x736 the pad also folds to 2 x 6 although there is room (keys 61 x 46). Not wrong, just a bigger jump of the keys than needed. When the pad folds, every key moves under the child's finger (the "5" key becomes where "8" was); the order is sensible, so I judge it acceptable.

Regression test (tests/math-arcade-audit-visual.browser.js R-04, R-24; unit R-24): measurement-based at six sizes x three facts x two misses in Derby, plus Galaxy/Racers at three sizes, rotation, resume, third miss; it scrolls the card with real ArrowDown/PageDown keys and types the answer. It has a real negative control (it puts the old CSS back and checks that its own measurement then reports the defect). Good test. Gaps: R-24 size thresholds are checked only in portrait (so V1-05 is not seen); it checks geometry, not overlap of the "More" pill with text.

## Built site
`node scripts/build-site.js <my folder>/site` (nothing written to the repository). On the built site: `r03.mjs` gives the same 38 pass / 2 fail (V1-01) as the checkout (`r03-site.log`); `r01.mjs` on 7 key files (three P1 files of the auditors, a truncated file, `__proto__`, the two old-version backups) gives the same results (`r01-site.log`); `r02.mjs` with two real tabs: 25 pass, 0 fail (`r02-site.log`); `r04.mjs` at 375x553, six facts, three games, three misses (54 states): no unreachable part, try line and Hear always visible, keys fine (`r04-site.log`, `r04-site.jsonl`).

## Existing tests weakened?
`git diff 1fc7149 672dfcc -- tests/math-arcade.browser.js tests/unit/math-arcade.test.js`: additions for the new confirmation steps (restore-yes, new-plan-yes, plan-restart-yes), stronger audio and whole-run error checks. Two loosened assertions: (1) "correct per minute" changed from exact equality to within 0.06; (2) the "mastery grid is reachable" check now accepts a focusable scroll box. One changed expectation: a miss on the very last question of the queue is no longer re-queued (R-44). None concerns R-01 to R-04.

## Mastery rule and Leitner levels (flag requested by the brief)
- Mastery rule: `CONFIG.mastery` `{ independentCorrect: 3, distinctDays: 2, mixedCorrect: 1, consecutive: true }` and `meetsMastery` are unchanged between 1fc7149 and 672dfcc.
- **FLAG: Leitner behaviour HAS changed** (engine.js `submit`): the review level and next review date now rise at most once a calendar day ("sameDayRepeat": a second independent correct answer for the same fact on a day already in the run leaves `level` and `nextReview` alone). The interval table `[0, 1, 2, 4, 7, 14]` is the same. This is outside my four findings but the brief says to flag any change. Also new: `plan.holdNewAbove` (no new facts while more than 24 / 12 facts are in the missed group).

## New findings (summary)
| ID | Sev | What |
|---|---|---|
| V1-01 | P3 | Quiz: click "I don't know yet", press Tab once, type an answer, Enter: a "1" is added to the answer instead of sending it (focus is on pad key 1) |
| V1-02 | P3 | Restore: a trophy with a non-number date is stored as 0 and disappears on the next load |
| V1-03 | P3 | Restore: `perMinute` / `seconds` of an assessment row are taken from the file, not worked out again |
| V1-04 | P3 | Restore: focus falls to the page body when a damaged file replaces a pending question |
| V1-05 | P2/P3 | Coach picture on landscape phones / 200% zoom: labels 8.8 px, dots 5.8-7.2 px (R-24 not met there) |
| V1-06 | P3 | Coach: the "More" pill covers part of the last visible step |
| note | P3 | Held Enter on a Tab-focused "I don't know yet" skips about 3 questions; Space with digits typed on that button skips |

## Could not test
- Real devices, iOS Safari, Firefox, real fingers; a real back-forward-cache restore; real private mode. Only headless Chromium with emulated touch and sizes.
- Old-code tab and new-code tab side by side on one origin (a deploy while a tab is open): not built here.
- The old R-01 run was stopped after 46 of 191 files (machine load); the defect was already reproduced many times over.
