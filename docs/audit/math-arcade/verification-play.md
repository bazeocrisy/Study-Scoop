# Independent verification: play logic, audio, learning engine (prefix V3-)

Verified: commit 672dfcc (checkout /home/user/study-scoop) against baseline 1fc7149 (copy in `old/`), and the built
site (`site/`, made with `node scripts/build-site.js`). Read-only on the repository. All scripts, logs and screenshots
are in this folder. Synthetic data only.

Status of this file: complete.

## Verdict for every assigned R-id

| R-id | Verdict | One line |
|---|---|---|
| R-11 | VERIFIED | Old: Enter after Hear or the sound button presses that button again, a tabbed pad key is dead. New: fixed in all three games, with real keys. |
| R-07 | VERIFIED | Old: 6 of 36 pause trials change state, speak or play while paused. New: 0 of 780 trials in free play and daily challenge, three games. |
| R-47 | VERIFIED | Stored answer time right to 20 ms across pauses and hidden tabs; the next question never starts early; part intro never skipped (131 of 131). |
| R-27 | VERIFIED | Practice time at 100 ms frames: old 49%, new 99 to 101%; at 500 ms old 10%, new 100%. |
| R-35 | VERIFIED | 100 s without input: old counts 100 s, new 59.8 s; key, click or touch starts the count again. |
| R-30 | VERIFIED | Toast names the fact just mastered ("6 × 7 mastered!"), not another one. |
| R-41 | VERIFIED | Recall time after erasing digits: old about 0.3 s, new the full time (about 2 s), game and assessment. |
| R-18 | VERIFIED | Accessibility tree: the question is announced ("Question N of 24: a times b"); old was empty. |
| R-56 | VERIFIED | The reveal is announced with the answer ("7 times 8 equals 56. Now type 56."). |
| R-60 | VERIFIED | Hear speaks with sound off; Hear is visible and 44x44 at 10 landscape sizes. |
| R-67 | VERIFIED | Old: 14 unhandled errors and 14 leaked audio contexts. New: 0, one opened and one closed. Leftover V3-05. |
| R-34 | VERIFIED | Device voices only, on source and built site; the built arcade page has no `js/natural-voice.js`, 26 other pages still do. |
| R-16 (pause part) | VERIFIED on new | Page behind the pause card is inert, Tab stays in the card, one card only. Old not measured again by me. |
| R-57 (focus part) | VERIFIED | Focus on the game at start, back on the Pause button after resume. |
| R-08 | VERIFIED | Own sweep of 144 facts: old 40 facts give the answer in the first hint; new 0 in 527 strategies and 0 in the real page. |
| R-38 | VERIFIED | Times-one hints end in a question and read sensibly. |
| R-39 | VERIFIED | 5 x b is counted by 5s; mathematics true in every strategy. |
| R-09 | VERIFIED | Old: 1,777 of 16,170 sessions short. New: 0, also on 6,000 random states. |
| R-10 | PARTLY | Hold works and releases, no deadlock, review not starved. But no upper limit (V3-01), and old vs new is not byte-identical for a perfect learner. |
| R-44 | VERIFIED | Old: 26,279 back-to-back repeats. New: 0. Last-question miss not asked again: acceptable. |
| R-40 | VERIFIED | Level rises at most once a day; no mixed credit for one repeated fact; mastery identical on 120,000 answers; constants unchanged. Leftover V3-09. |
| R-15 | VERIFIED | Old: 5,195 black pixels in the city sky at 1366x768. New: 0 on city, desert, meadow at three sizes over a full scroll; screenshots viewed. |
| R-26 (assets part) | VERIFIED | 16 kinds of bad or slow picture list: old hangs on 9 of them, new always reaches home and plays. |
| R-63 (retry part) | VERIFIED | A failed picture is asked for once more after 5 s (Derby: at the next pitch); old never. |

Simulation: `node scripts/math-arcade-simulate.js` on new gives output identical to `fix-engine/sim-after.md`; the old script on the old tree matches `sim-before.md` except the rows the new script adds.

## R-11 Keyboard in games: VERIFIED

Script `b-keys.mjs` (real CDP key and mouse events), logs `keys-old.log`, `keys-new.log`, all three games.

| Step | Old | New |
|---|---|---|
| Click Hear (real mouse), type 56, Enter | not submitted; "7 times 8" spoken again | submitted, nothing re-spoken |
| Click sound button, type 42, Enter | sound toggled back on, nothing recorded | answer recorded, sound stays off |
| Tab to pad key 8, Space; Tab to 1, Enter | input stays empty | input "8" then "81", still asking |
| Tab to GO, Space | GO never reached | submits once |
| Click pad 1, click pad 0, keyboard Enter (the decision) | sends 10 | sends 10 (a clicked pad key does not capture Enter) |
| Click pad 1, then Tab to key 6, Enter | Enter submitted "1" | Enter types 6 ("16"): Tab turns the pad into keyboard mode |
| Held Space on a tabbed key (3 auto-repeats) | n/a | one digit only |
| Held Enter with an answer typed (4 auto-repeats) | one record | one record |
| Focus on Pause button, nothing typed, Enter | pauses | pauses (a button with nothing typed behaves as a button) |
| Focus on Pause button, answer typed, Enter | submits | submits |
| Coach open, click "Hear it", type the answer, Enter | "Hear it" pressed again, no record | recorded as assisted, no extra speech |

Decision check (clicked pad key does not capture Enter): correct for a child. Clicking 5, 6 and pressing Enter sends 56.
The state is reset by Tab, so a keyboard user is not affected. Residual, not a defect: Space on a clicked pad key types
that digit again (ordinary button behavior).

Engineer's test (`tests/math-arcade-audit-play.browser.js` section R-11): real key events, checks state and saved
history, covers Hear it, Hear the question, sound, Tab + Space/Enter, GO, click-then-Enter. Sound. It covers Derby
only; my run covers Galaxy and Racers too with the same result.

## R-57 focus part: VERIFIED

Old: `document.activeElement` is BODY when a game starts and after Escape-resume. New: `MAIN#arcade` at start; after
Escape-resume focus returns to the control that had it (Pause button); when the coach opens focus stays on the main
region. Same in all three games (`keys-*.log`, fields `focusAtStart`, `C_focusAfterEscResume`, `H_focusWhenCoachOpens`).

## R-08, R-38, R-39 Coach text: module sweep VERIFIED

Own sweep `s1.mjs` (log `s1.log`), written without the engineer's test logic: for every strategy of all 144 facts it
reads title, spoken line, every step and the text labels and aria-label of the unrevealed picture, and looks for the
product as a number, as a number word ("fifty-six"), and for times-one facts (where the product is also a factor) for
a statement of the result ("is just 7", "number: 7", "= 7"). It also evaluates every equation in every line, the skip
lists, the final line, and counts the dots and hops in each picture.

| | Old | New |
|---|---|---|
| Strategies | 547 | 527 |
| Places where the answer is shown or said before the reveal | 167 in 144 facts | 0 |
| Facts whose FIRST strategy (the one shown on a first miss) leaks | 40 (17 skip-count + 23 times-one) | 0 |
| Wrong mathematics | 0 | 0 |
| Pictures with a wrong number of dots or hops | 0 | 0 |

New text, read for a third grader:
- 1 x 7: "Times one keeps the number. 1 x 7 means 1 group of 7. Multiply by one and the number stays the same. 1 x 7 = ?"
  Second miss: turnaround ("7 x 1 = 7"). Third: "Count the one group ... 1 group of 7 is 7." Clear, and no "7 = 7".
- 7 x 1: same first hint; then turnaround, then "Count by 1s, 7 times: 1, 2, 3, 4, 5, 6, ?". Clear.
- 1 x 1: no turnaround offered (correct).
- 5 x 8: "5 x 8 is the same as 8 x 5. Count by 5s, 8 times: 5, 10, ... 35, ?" Voice stops at 35 and asks "What comes next?".
- 5 x 5 and n x 5: no turnaround line (not needed). 5 x 1 uses the times-one hint.
All correct and clear. Note on R-38: "the number stays the same" is a rule, not the answer; the child still has to say
which number. That is the engineers' decision and I agree with it.

Small leftovers (P3, existed before, not introduced): picture descriptions for screen readers read "1 equal groups of 7"
and "1 rows of 7 is the same amount as 7 rows of 1" (V3-04).

Engineer's unit tests (R-08/R-38/R-39 in `tests/unit/math-arcade-audit-engine.test.js`): all three fail on the old
code for the right reason (run in `old/`: the R-08 test fails on a leak, R-38 on "is just 1", R-39 on the skip list).

## R-09 Daily challenge never short: VERIFIED

`e1.mjs` (log `e1.log`): own page-like simulation (miss, requeue, coached retry, Quick Check), 21 accuracies
(0 to 100% in 5% steps) x 25 seeds x 2 sizes x 16 days, some runs with missed days: 16,170 sessions per engine.

| | Old | New |
|---|---|---|
| Sessions not 54 / 28 practice questions | 1,777 (smallest 24 standard, 12 short; from 35% accuracy down) | 0 |

Extra: 6,000 sessions built from 3,000 random hand-made states (any number of facts seen, any miss rate): 0 short.
Corner states: blank 54/28; all 144 mastered and not due 54/28; all 144 missed 54/28 (old 24/12), made of 27 / 14
different facts each asked twice. No duplicate inside any Quick Check.

## R-44 No back-to-back repeats: VERIFIED

Same 16,170 simulated sessions, the asked order including requeues and the Quick Check:

| | Old | New |
|---|---|---|
| Same fact or turnaround twice in a row | 26,279 (in 11,056 sessions; 707 at the practice-to-check boundary) | 0 |

Also 0 in the 6,000 random-state sessions as built.

Behavior change: a miss on the very last practice question is not asked again that session. In the old code it came
straight back as the next question (an echo: the child retypes the number just shown). In the new code the child is still coached to the
answer on that question, the fact stays in the "missed" group, and it is first in line the next day. One question per
session at most. I judge this acceptable and better than the echo. The existing unit test for the old behavior was
changed to the new behavior (not weakened: it now asserts both the second-to-last case and the last case).

## R-10 Hold new facts: PARTLY (see V3-01)

What holds:
- Threshold: with 24 (standard) / 12 (short) missed facts new facts still come; with 25 / 13 none are asked in any part.
- No deadlock for a learner who then answers correctly: backlog of 25 clears in 1 day, 60 in 2 days, 100 in 5 days,
  144 in 9 days (standard); short: 25 in 1 day, 40 in 3, 60 in 6 (`e1.log`, "backlog ... then perfect").
- Review is not starved: with 60 mastered-and-due, 50 missed, 34 unseen, the new session asks 11 retention checks
  (old 8) and 22 missed facts (old 12), 0 new (old 20).
- A learner with nothing in the missed group is untouched by the hold itself: new engine with the hold on vs the hold
  switched off gives byte-identical sessions and final state in 60 of 60 perfect-learner runs (`e2.log`).

The "byte-identical to before" claim is NOT true against the old engine:
- Old vs new for a perfect learner, 240 runs: final saved state identical in 0, question lists identical every day in 0.
- The cause is not the hold. Day 1 is identical; from day 2 the order differs (R-44 `separate`), and from day 4 the
  selection differs because review dates differ (R-40: level rises once a day).
- What IS the same: all 8,640 facts are mastered on the same n-th answer (3rd in 8,376, 4th in 264), 8,636 on the same
  day (2 a day earlier, 2 a day later), and every perfect-learner row of the simulation table is identical.
- The engineer's test proves "hold on vs hold off", not "new vs old". The wording should be corrected in the
  remediation record.

Effect, reported honestly (`e1.log`, `e2.log`, `sim-new.md`):
- 70% accuracy and above, and learners who improve with practice ("typical", "struggling +5% per look"): the hold
  never acts. No difference.
- Flat 50%: standard no hold days; short 39 of 420 days held, facts started 70 to 144 (avg 135) of 144 in 14 days.
- Flat 40% standard, 28 days: started 120 (old 144), mastered 49.8 (old 24.1). Better.
- Flat 40% short, 28 days: started 55 (old 144), mastered 17.9 (old 30.1). Worse.
- Flat 20% and below: started 50 (standard) / 25 (short) of 144 in 14 days; mastered about 0 either way.
- Slow learner (+2% per look, short): all facts started on day 35 on average instead of day 13; mastered at day 28: 89 vs 83.

`node scripts/math-arcade-simulate.js` rerun: output identical to `fix-engine/sim-after.md` (diff empty). The old
script on the old tree matches `sim-before.md` except for the rows the new script adds. Mastered counts for 70% and
above move by less than one fact on average between before and after.

## R-40 Repeats: engine part VERIFIED

- Identical answer streams fed to old and new `submit()` (400 streams, 120,000 answers, random misses, help, days):
  mastery result, streak, run days and mixed count differ on 0 answers; no record field differs except `level` and
  `nextReview` (37,463 answers). `meetsMastery` source is identical. Constants identical: mastery 3/2/1 consecutive,
  intervals 0,1,2,4,7,14, known-on-sight 2 / 8 s, session sizes, requeue gap and limit.
- Level, 4 answers a day for 4 days: new 2222 3333 4444 5555; old 2345 5555 5555 5555.
- Daily play, engine choosing the questions, 14 days: average mastered old vs new 144.0/144.0 (100%), 140.6/140.5
  (95%), 137.3/137.4 (90%). At the moment of mastery the unbroken run is 3 answers (or 4) in the same proportions in
  both engines, never fewer, always on 2 days with 1 mixed.
- FLAG (required by the brief): the Leitner interval table is unchanged, but the way a fact climbs it changed on
  purpose: at most one step a calendar day. A new fact answered three times on day 1 used to end the day at the
  7-day level; it now ends at the 2-day level. This is the register's stated correction for R-40, it does not touch
  the mastery rule, and its measured effect on mastery counts is under one fact. The owner should know it is a
  scheduling change, not only a repeat-farming fix.

Engineer's tests: `R-40: the same fact again...` asserts level, review date, run counts and mastery on day 2; good.
On the old tree it fails at its first line because `E.freeMixed` does not exist, so the old-code failure does not by
itself show the level defect; the assertions after it would (old level is 5, not 2: see my table).

## New findings (details)

### V3-01 (P2, design) The hold on new facts has no upper limit
- Feature: daily challenge, `CONFIG.plan.holdNewAbove` (R-10 fix).
- Actual: a learner who stays stuck on more than 24 (standard) / 12 (short) facts never meets another new fact in the
  daily challenge. `e1.log`: a learner who cannot yet answer 25 specific facts but is perfect on everything else has
  started 50 of 144 facts after 60 days (old: 144 by day 8) and mastered 25 (old 119). Short size with 13 stuck
  facts: 36 started after 60 days. Free play does not help: `pickNext` always returns a missed fact while any exist.
- Likelihood: the tables come in the order 1, 2, 10, 5, 11, 3, 4, 6, 9, 7, 8, 12. A child stuck on 13 facts from the
  6, 9 and 7 tables in short sessions would not reach the 8s and 12s. Learners who improve with coaching are not
  affected (models in `e2.log`), so this needs a child who makes no progress on a set of facts for weeks.
- Nothing tells the grown-up that new facts are being held.
- Recommendation: release the hold after a few held days in a row, or let one or two new facts through each day, and
  say on the dashboard that new facts are waiting. Owner decision on the numbers.

### V3-04 (P3, existed before) Picture descriptions with wrong plurals
"1 equal groups of 7", "1 rows of 7 is the same amount as 7 rows of 1", for 1 x n facts (`visuals.js` aria-labels).


## R-34 Device voices only: VERIFIED

`b-audio.mjs` (logs `audio-old.log`, `audio-new.log`, `audio-site.log`): a stand-in `speechSynthesis` with a chosen
voice list, run on the old source page, the new source page and the built site. Each run: question read aloud, a
miss, the coach, "Hear it", a correct answer.

| Voices on the device | Old | New source page | Built site |
|---|---|---|---|
| Online default + online "Natural" + one device voice | no voice set (browser default, here the online one) | Device English only | Device English only |
| Same, with the shared voice script forced onto the page | Microsoft Aria Online (Natural) on every line | silent, game plays on, Hear shows "This device has no voice. The words are on the screen." | same |
| Online voices only | no voice set | silent, toast on Hear | same |
| Device Spanish + online English | no voice set | silent (a Spanish voice is not used for English) | same |
| Device British + online US | no voice set | Device British | same |
| Voice that does not say where it runs | no voice set | silent | same |
| No voices | no voice set | silent, toast | same |
| Novelty device voice + plain device voice | no voice set | plain device voice | same |

No off-site request in any run. Built site (`site/`): 29 pages, 26 include `js/natural-voice.js`, 3 do not:
`games/math-arcade.html`, `games/fraction-championship.html`, `games/fraction-flavors.html` (the last two were
already excluded before). The arcade page's scripts are `math-arcade/app.js` and `math-arcade/boot.js` only; the only
arcade file that names the shared script is a comment in `audio.js`.

Limit of this test: with the shared script forced on AND a device voice present, the arcade stays silent in my
stand-in because the stand-in is not a real `SpeechSynthesis` object; in a real browser the code calls the browser's
own `speak` directly. Either way no online voice is used. Real voices cannot be exercised in headless Chrome.

Engineer's tests (unit R-34, six tests): five fail on the old code, one is a control that passes on both (it shows
the shared script would pick the online voice). Good tests.

## R-67 Audio failure handling: VERIFIED (one small leftover, V3-05)

Stand-in `AudioContext` variants, 14 key presses and two sound-button clicks each:

| Failure | Old | New |
|---|---|---|
| `resume()` always rejects | 14 unhandled rejections, 14 script errors | 0 and 0 |
| `createGain` throws after the context is made | 14 contexts opened, 0 closed | 1 opened, 1 closed, not tried again |
| `createBuffer` throws | 14 opened, 0 closed | 1 opened, 1 closed |
| `resume()` throws; oscillator throws; no Web Audio at all | no errors | no errors |
| Constructor itself throws | 14 attempts | 14 attempts (V3-05) |

The game played on in every case (2 answers recorded). Same result on the built site.

### V3-05 (P3) A constructor that throws is retried on every key press
`audio.unlock()` sets `broken` only when a context was made and then failed. When `new AudioContext()` itself throws,
nothing is left open and nothing is reported, but the constructor is called again on every key and click (14 of 14).
No leak and no error; only wasted work on a device without sound. Fix: set `broken` in that case too.

## R-08, R-38, R-39 in the real page: VERIFIED

`b-coach.mjs` + `coach-check.mjs` (data `coach-new.json`, 390x844, Math Galaxy): every one of the 144 facts was
missed three times in the real page and then answered. Captured each time: coach heading, kind line, every step, the
"Your turn" line, the picture's text and description, the screen-reader live region, the toast, the banner, every
line sent to speech, and what "Hear it" speaks.

- First miss, all 144 facts: the answer appears in 0 places (card, picture, live region, speech, "Hear it").
  First strategies met: 79 known-fact hints, 48 break-apart, 17 skip-count.
- Second miss, all 144 facts: the card shows "a x b = product", the voice says "a times b equals product", and the
  live region carries the same sentence. (My checker's 17 "degenerate line" hits are false alarms: it matched the
  tail of "7 x 1 = 7".)
- Third miss: "You can do this. Type the answer you see." for all 144. Records: three misses then one assisted, never
  independent.
- No script errors.
- Screenshots looked at: `shots/new-coach-1x7-first.png`, `-1x7-reveal.png`, `-5x8-first.png`, `-7x1-*`, `-5x12-*`.
  The cards are readable on a phone, the last step is highlighted as the question, and the picture for 5 x 8 shows
  eight hops of +5 ending in "?".

### V3-06 (P3) Turnaround picture: the revealed answer is cut off for 1 x n
On the second miss of 1 x 7 the turnaround picture's right-hand label reads "7 x 1 =" with the 7 missing
(`shots/new-coach-1x7-reveal.png`): the label is centered over a one-dot-wide column and runs past the picture's edge.
The answer is still shown twice in the steps below ("7 x 1 = 7", "So 1 x 7 = 7."), so nothing is wrong or hidden,
it only looks unfinished. The drawing code is unchanged from before, but the turnaround is now the second strategy
for 1 x n, so every second miss on a 1 x n fact shows it. Fix: widen the picture or anchor that label at its end.

## R-30 Mastered toast: VERIFIED

`b-misc.mjs` (logs `misc-old.log`, `misc-new.log`). 6 x 7 seeded one answer short of mastery; answered, then the next
digit typed 455 to 700 ms later (the game moves on to 9 x 9).
- Old: toast and live region read "9 x 9 mastered!" (typed 467 and 483 ms after the answer).
- New: "6 x 7 mastered!" while the question on screen is already 9 x 9; the accessibility tree shows the same text.

Observation (existed before, V3-07, P3): when a trophy is earned on the same answer, the trophy toast replaces the
"mastered" toast 400 ms after it appears (toasts are scheduled at 500, 900 and 1300 ms and share one box and one
live region). A screen reader is likely to drop the first message.

## R-41 Recall time after erasing: VERIFIED

| Case | Old (answer ms / recall ms) | New |
|---|---|---|
| Game: digit, erase, think 1.5 s, answer | 1949 / 292 | 2095 / 2047 |
| Game: on-screen erase twice (1.0 s and 0.8 s pauses), then answer | 2214 / 263 | 2429 / 2374 |
| Game: type 4, 3, erase the 3, think 1.2 s, type 2 (answer still starts with the first 4) | 1568 / 320 | 1625 / 359 (by design: the sent answer began with that 4) |
| Assessment: digit, erase, think 1.5 s, answer | 1847 / 319 | 1905 / 1876 |

`state().keyMs` goes back to "not set" after the erase in the new code and stays at the first key in the old code.

## R-18 and R-56 Live-region announcements: VERIFIED (read from the accessibility tree)

Chrome's accessibility tree (`Accessibility.getFullAXTree`), nodes with role status:
- R-18, assessment. Old: the status node stays empty for questions 1 to 4. New: "Question 1 of 24: 5 times 7",
  then "Question 2 of 24: 5 times 9", "Question 3 of 24: 9 times 2", and after "I don't know yet"
  "Question 4 of 24: 11 times 9". Role status, live polite, atomic. Never says right or wrong.
- R-56, coach. First miss, both versions: strategy without the answer ("... 40 + 16 = ?"). Second miss, old:
  "Skip count by 8. Count by 8s, 7 times: 8, 16, 24, 32, 40, 48, ?" (answer missing although the card shows it).
  New: "... 8, 16, 24, 32, 40, 48, 56 So 7 x 8 = 56. 7 times 8 equals 56. Now type 56." Third miss also carries it.
  After the right answer: "Correct. 7 times 8 is 56."
- In a game the question is announced ("7 times 8") in both versions.

Wording note (V3-08, P3): on the reveal the VOICE for a skip-count strategy says "Count by 8, 7 times: 8, 16, 24, 32,
40, 48. What comes next? 7 times 8 equals 56." while the card shows the list up to 56. Correct, a little odd: the
voice asks and answers in one breath. The reveal could read the solved list instead.

## R-60 Hear with sound off; Hear in landscape: VERIFIED

- Sound off. Old: "Hear the question" and "Hear it" speak nothing and show nothing. New: each press speaks that one
  line at volume 0.7 ("7 times 8"; the coach's strategy line); nothing is read by itself while muted; the sound
  setting stays off. Narration off with volume 0: nothing automatic, Hear speaks at 0.6.
- No device voice: toast "This device has no voice. The words are on the screen." (see R-34).
- Landscape. Old: the Hear button is `display: none` at 667x375, 740x360, 844x390, 915x412, 932x430, 640x360,
  1024x500, 812x375 (all three games where tried). New: visible, 44 x 44, inside the screen, not covered, at all ten
  sizes tried (those eight plus 568x320 and 480x320), with every pad key on screen and no sideways scroll, while
  asking and with the coach open; the coach's "Hear it" is on screen at all ten.

## R-16 Pause is modal: VERIFIED (new code; the old behavior is taken from the auditors' reports)

New code, real keys and real mouse: focus moves to "Keep playing"; hud, stage and dock are `inert`; the card is a
dialog with `aria-modal` and a label; 14 Tab and 8 Shift+Tab presses never leave the card; a digit and Enter typed
while paused change nothing; a real click where pad key 9 sits lands on the overlay and types nothing; a second
pause request does not open a second card; the accessibility tree lists only "Keep playing" and "Save and leave" as
buttons; Escape resumes and returns focus to the Pause button with the typed digit kept; Enter on "Keep playing"
resumes without submitting. The same holds for the part intro card in the daily sweeps (below): nothing is asked or
spoken behind it.
My old-code run of this block stopped on a script error of mine, so I did not re-measure the old behavior here.

## R-40 in the browser: VERIFIED, one leftover (V3-09)

`#/play/racers?facts=7x8` ten times, all answered 56. Old (auditor): streak 10, mixed 10, level 5, review 13.5 days,
145 stars, streak trophies. New: record streak 10, mixed-practice credit 0, level 2, next review tomorrow-plus-one,
not mastered, 43 stars, best streak 1, counted "correct" once. Two facts alternating do earn mixed credit (each is
asked after a different fact). Ordinary free play: all ten questions marked mixed, as before.

### V3-09 (P3) One repeated fact still wins a race
In that run the race was won and the "checkered flag" trophy awarded (trophies: first-hit, checkered; races 1,
wins 1). Repeats no longer feed stars, streaks or the answer counters, but they still drive the car. Only reachable
by typing a `?facts=` address. Fix if wanted: a repeat gives the helped-answer push, not the full boost.

## R-07 and R-47 Pause and hidden tab: VERIFIED

Scripts: `b-pause.mjs` (sweep), `b-pause2.mjs` (extra attacks). Logs: `pause-<old|new>-<game>-<mode>.log`, `pause2-new.log`.

Method. For each trial the script answers a question (right or wrong), then pauses at a chosen moment after the answer, either with the Pause button or by hiding the tab (the page's visibility is switched and the event fired), holds the pause for a time during which the clock is also pushed forward, and resumes. While paused it records phase, question, counter, coach card, banner, live region, audio log, speech calls and scene. After the resume it checks the stored answer time and recall time against the visible unpaused time measured in the page, and the time until the next question.

Old code (derby, free play, 300 ms steps, 36 trials): 6 trials break the invariants. While paused the phase moves from judging to retry, the coach card opens, "oops" is played and the hint is spoken, or the game moves to the next question; the counter and banner change. This matches the auditors' description.

New code:

| Game | Mode | Step | Trials | Trials with a violation | Sounds or speech while paused | Largest error in stored time |
|---|---|---|---|---|---|---|
| derby | free play | 100 ms, 0 to 4200 ms | 172 | 0 | 0 | 20 ms |
| galaxy | free play | 100 ms | 172 | 0 | 0 | 11 ms |
| racers | free play | 100 ms | 172 | 0 | 0 | 12 ms |
| derby | daily challenge | 200 ms | 88 | 0 | 0 | 13 ms |
| galaxy | daily challenge | 200 ms | 88 | 0 | 0 | 12 ms |
| racers | daily challenge | 200 ms | 88 | 0 | 0 | 12 ms |

The pause moments covered the phases asking, judging (celebration), and retry with the coach card, for right and wrong answers. The next question never started early (shortest wait 448 ms for an expected 450 ms).

Part boundary (last question of the warm-up, 100 ms steps, galaxy 43 trials, racers 43 trials): the part intro was shown in every trial of each game and was never skipped. My script flagged 12, 11 and 7 trials, all the same case: the tab was hidden while the part intro card was already on screen. In that case no pause card is added. I judge this correct, not a defect: the intro card already waits for the child, no question is on screen and no clock runs (stored times in these trials are right to 14 ms). Escape on the intro card does show the pause card, and a second Escape returns to the intro with the question counter unchanged.

Extra attacks on new code, all three games (`pause2-new.log`): keys and a click while paused do nothing (typed answer unchanged, nothing spoken); hiding the tab twice after a miss with ten minutes added to the clock leaves the coach closed until the resume, and only one pause card exists; reloading the page while paused in the coach returns the same fact with history "x41, a42" and the help mark; a ten-minute sleep inside the celebration gives a normal time for the next question (831 to 866 ms). "Take a break" on the intro makes the three page regions inert and the intro is not shown a second time after the break. No script errors.

Regression test: the engineers' tests for this pass on new; the unit tests fail on old (8 of 10; one of the two that pass is a control). They test behavior (state while paused, stored time), not implementation.

## R-27 Practice time at slow frame rates: VERIFIED

Script `b-time.mjs` (logs `time-old.log`, `time-new.log`). The page's frame callback is replaced by a timer so frames arrive every N ms; I then measure how much practice time is stored for 6 s of real play.

| Frame interval | Old: share of real time counted | New |
|---|---|---|
| native | 100% | 100% |
| 60 ms | 82% | 100% |
| 100 ms | 49% (all three games 49 to 50%) | 99 to 101% |
| 250 ms | 19% | 96% |
| 500 ms | 10% | 100% |
| 900 ms | 5% | 90% |
| 1500 ms | 3% | 67% |
| coach card open, 400 ms frames | 12% | 100% |

New code counts real time up to a gap of 1 s between frames; a longer gap counts as 1 s. That limit is the stated design (it also stops a frozen tab from counting) and I agree with it. A device that draws less than one frame a second is not usable anyway.

## R-35 Idle limit of 60 s: VERIFIED

Real time, no input for 100 s after one key press (`b-idle.mjs`): old counts 100.1 s; new counts 59.8 s and stops; a key press starts the count again (5.0 s more after 5 s).

With the clock run 50 times faster on new code (`b-time.mjs`, all three games): 200 s idle counts 58.6 to 59.8 s; a further 100 s counts 0; a real key, a real mouse click and a real touch each start counting again (about 29.5 s for 30 s); a second idle period again stops at 60 s after the last input; nothing is counted while paused; day total and free-run total are equal. The limit also applies while the coach card is open.

Note: a script call to `element.click()` does not count as activity, only real pointer, touch and key events do. For a child this is the right behavior. A child who only listens to a long hint for more than 60 s without touching anything loses the time after 60 s; no hint is that long.

Regression test: the engineers' unit test for the idle limit fails on old and passes on new.

## R-15 Midnight City black disc: VERIFIED

Script `b-art.mjs r15` (logs `art-old-r15.log`, `art-new-r15.log`; screenshots `shots/*-r15-*.png`, contact sheets `shots/sheet-new-*.png`). Each track is equipped, a race is opened, and the sky (top 45% of the canvas) is scanned for pure black pixels while the background scrolls.

Old: city at 1366x768 has 5,195 black pixels at the start (box x 1250 to 1313, y 38 to 132 on the canvas); at 2560x1080 13,148 at the start and up to 24,767. At 390x844 nothing in the first 12 s (the auditor saw it enter after about 31 s). Desert and meadow: 0.

New: 71 samples for each track and size while the background moved 13,600 to 21,400 scroll units, more than one full period of the strip (9,099 to 10,259): city, desert and meadow 0 black pixels at 390x844, 1366x768 and 2560x1080. Rainbow shows 1 to 13 single dark pixels spread over the whole width (part of the picture, not a disc). I looked at the screenshots of all four tracks at the three sizes (seven frames each across the scroll): one moon in the city sky, no disc, no hole, no half moon.

Observation, existed before, not a defect of this fix: where the strip is cross-faded (160 px) a tree or a rock shows as a faint transparent copy for a moment (`shots/zoom-city-seam.png`). P3 cosmetic; I did not give it an id because the auditors' UX report covers background seams.

Regression test: the engineers' pixel test fails on the old tree (run from `old/`), passes on new.

## R-26 Picture list (assets part): VERIFIED

Script `b-art.mjs r26` with my own server that answers the request for `asset-manifest.json` in 16 different ways (logs `art-old-r26.log`, `art-new-r26.log`).

| Picture list answer | Old | New |
|---|---|---|
| normal | home in 0.3 s, plays | home in 0.5 s, plays |
| never answers | stuck on "Warming up the arcade…" for ever | home after 2.9 s, plays |
| answers after 5 s | home after 5.4 s | home after 2.8 s, plays; pictures appear when the list arrives (4 home pictures loaded at 6 s) |
| answers after 1 s | 1.5 s | 1.4 s |
| 404, 500 with HTML, broken JSON, empty | plays (drawn art) | plays |
| `{}`, `[]`, `null`, `5`, `"text"`, `{"assets":null}`, `{"assets":{…}}` | stuck on the loading screen, TypeError | plays, no error |
| list with junk entries (null, numbers, missing file, bad address, `__proto__` id, wrong types) | stuck, TypeError | plays, no error |

In every new case a question could be answered in the Derby and no script error was logged.

## R-63 Retry of a failed picture (retry part): VERIFIED

Script `b-art4.mjs` (and `b-art.mjs r63`). The server fails the first request for one background picture and answers the later ones.

Old: one request, never asked again in any game; the drawn fallback stays for the whole session.

New: Galaxy and Racers ask again 5.1 s after the failure and the picture appears. Derby asks again at the next pitch after the 5 s (in my run at 10.2 s, after the first answer); with no answer at all for 26 s it does not ask again, by design of the scene ("pictures that arrive are taken up at the next pitch"). Acceptable: the picture comes back as soon as the child answers. When the picture always fails it is requested twice in total and then left alone; the game keeps running with drawn art, no script errors. The coach face (an `<img>`) falls back to the drawn face and is a picture again at the next coach card after the retry.

## Judgement of the engineers' regression tests

- Unit tests run on the old tree (test files copied into my `old/` copy only): `math-arcade-audit-engine.test.js` 9 of 9 fail; `math-arcade-audit-play.test.js` 8 fail and 2 pass (one of the two is a control). On the new tree 19 pass, 0 fail.
- Browser tests on the old tree: `math-arcade-audit-play.browser.js` reported 48 failed checks in the part that ran inside my 115 s limit (R-07, R-11, R-57 among them); `math-arcade-audit-engine.browser.js` stops at its first R-08 check ("the voice does not say 40 on a first miss"). I did not run them to the end on old.
- The tests check behavior (what is on screen, spoken, stored), not internal variables, with one weakness: the R-40 unit test fails on old at a missing function before it reaches the assertions about the level.
- Changes to existing tests: the `requeue` test was changed to the new rule (a miss on the last question is not re-asked). That is a change of expected behavior, stated openly, not a weakening. Other edits add checks. I found no existing test that was loosened to make it pass.

## New defects and regressions (all)

| Id | Severity | Summary |
|---|---|---|
| V3-01 | P2 (design) | The hold on new facts (R-10) has no upper limit: a child stuck on more than 24 (12 in short sessions) facts never meets a new fact, and nothing tells the grown-up. |
| V3-04 | P3, existed before | Picture descriptions for 1 x n: "1 equal groups of 7", "1 rows of 7". |
| V3-05 | P3 | When the audio constructor itself throws it is tried again on every key press (14 times in my run); harmless but wasteful. |
| V3-06 | P3 | Turnaround picture: the revealed label "7 × 1 =" is cut off for 1 x n facts on a phone. |
| V3-07 | P3, existed before | The "mastered" toast is replaced after 400 ms when a trophy toast follows. |
| V3-08 | P3 | Reveal for a skip-count strategy: the voice wording is longer than the card; clear but not identical. |
| V3-09 | P3 | Answering one fact again and again gives no learning credit (correct) but still wins a race and its trophy. |

No regression of old behavior was found in the assigned area. No P0 or P1.

Flag, as VERIFY.md asks: the mastery rule (3 independent, 2 distinct days, 1 mixed, consecutive) and the Leitner constants are unchanged, but the way a level rises is changed on purpose by R-40: a fact's level now rises at most once a day. On 120,000 identical answers no mastery result differs; only level and next-review date do (37,463 differences). Also: old and new plans are not byte-identical for a perfect learner (see R-10).

## Engineering decisions: right for a third grader?

- First miss gives a hint without the answer; the answer comes at the second miss with a "Now type 56" step: right.
- A miss on the very last question is not asked again in that session: acceptable. The fact is marked missed and comes first the next day; asking it again would mean a repeat directly after the coach, which R-44 forbids.
- No voice on the device means silence plus one notice, with all words on screen: right; an online voice for a child product is the larger risk.
- Hold on new facts while many are weak: right in principle; the missing upper limit is V3-01.
- Level at most one step a day: right for learning (spaced days), but it slows the Leitner ladder; the owner should know.
- Idle limit of 60 s and a 1 s limit per frame for practice time: right.
- No pause card when the tab is hidden on a part intro: fine, the intro waits anyway.

## What I could not test here

- Real device voices, real audio output, real screen readers (I read the accessibility tree and a recording stub of `speechSynthesis`; the stub is not a real voice object).
- Real phones and tablets, real touch hardware, a real sleeping device (I moved the clock and fired visibility events).
- R-16 on the old code was not measured again by me (my script stopped there); old behavior is taken from the auditors' report.
- The engineers' browser tests on the old tree were not run to the end.
- Old code at 390x844 for R-15 beyond the first 12 s.

## Note on the commit tested

At the end of my work the checkout stood at ceaf83b, one commit after 672dfcc. `git diff --stat 672dfcc ceaf83b` shows only `.github/workflows/pages.yml` and `package.json` (the audit suites added to the test commands and CI). The game code, tests and build script I tested are identical to 672dfcc. I did not review that CI change.
