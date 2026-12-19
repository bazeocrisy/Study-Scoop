# Round 3 verification (verify3) — code 3571e4f, before b15a5d5 (r2), baseline 1fc7149 (old)

Trees: `verify3/new` (3571e4f), `verify3/r2` (b15a5d5), `verify3/old` (1fc7149), all `git archive` copies. Repo untouched.
Written item by item. Scripts and logs are in this folder (`*.mjs`, `*.log`, `logic/`, `shots/`).

## 1. W2-02 coach picture whole at first view — VERIFIED at the eight named sizes; one neighbouring band misses the size bar (X-01)

Script `coach.mjs` (own measurement, not the engineers'): real play, real pad clicks for the misses, real touch (CDP
touch events) to type the right answer at the end. Per card: picture rectangle against the card, the viewport, the pinned
foot and the "More below" strip (the strip has `pointer-events: none`, so it is computed, not hit-tested); every dot and
every label hit-tested at its centre; label px = font-size x scale; dot px = drawn width; all 12 pad keys on screen and
hit-testable; product absent from card text, picture, aria-labels and live regions at miss 1.

| | cards | picture partly hidden / covered | min label | min dot | product before reveal |
|---|---|---|---|---|---|
| 3571e4f, 8 sizes x 3 games x 24 facts (12x12, 9x12, 12x11, 11x11 + 20 others) x misses 1,2,3 | 1728 | **0** | 12.2 px (844x390) | 8.5 px | **0** |
| b15a5d5, 568x320 and 844x390 only, same script | 432 | 267 bad (up to 62 px / 81 px under the foot) | 11.8 | 8.3 | 0 |

Per size (3571e4f): 320x568 13.2/9.1; 360x740 15.2/10.0; 390x844 15.2/10.0; 667x375 13.0/8.6; 568x320 12.7/8.6;
640x360 13.0/8.6; 683x384 13.0/8.6; 844x390 12.2/8.5. Reveal comes at miss 2 (and 3) in every card, never at miss 1.
Touch-typing the answer left the coach in all 576 rounds (pad usable). No page error.

Looked at (Read tool): `shots/sheet-coach-568x320-big.png`, `shots/sheet-coach-568x320-var.png`, `shots/sheet-coach-320x568.png`.
12x12 shows 10 blue + 2 orange rows of 12, whole, above the foot, in Derby, Galaxy and Racers; dots are separate and
countable; labels readable. At 568x320 "More ▼" is a word at the right of the foot line. Verdict of the eye: an
8-year-old can count them.

Turning the phone with the coach open (`rot.mjs`, 320 measurements, a digit typed before turning, card scrolled before
turning in some): 390x844 <-> 844x390, 320x568 <-> 568x320, 667x375 -> 375x667 -> 683x384, 360x740 -> 640x360 -> 360x640,
1024x768 -> 768x1024 -> 568x320: picture whole and refitted every time, card back at its top, typed digit kept, answer
accepted after. 43 "bad" results, all at three sizes outside the eight: 740x360, 390x420, 844x300 (below).

Extra sizes, direct (`coach-new-odd.log` / `coach-r2-odd.log`, Derby, 8 facts x 3 misses each):
- 854x384, 896x414, 915x412, 932x430, 699x360, 412x915, 375x667, 414x896: 0 bad (b15a5d5: 16, 3, 4, 1 bad at the four landscape ones).
- **700 to 800 px wide x 360 high: picture whole, but labels 9.5 to 11.2 px and dots 6.6 to 7.7 px** -> X-01.
- 390x420 (a split-screen half): the whole number pad is below the screen and cannot be reached by touch; same in b15a5d5 -> X-02.
- 844x300: the foot is not pinned there (by rule), "Hear it" is below the fold; labels 10.7; same in b15a5d5. Not a phone size; noted only.

Regression test judged (visual suite "W2-02"): `whole()` measures the picture against foot + strip and hit-tests six
points, at 3 portrait sizes x 3 facts and inside the landscape loop; has a negative (a fixed 200 px picture is reported)
and a turn of the phone. It tests behaviour, and fails on b15a5d5 (I reproduced 267 of 432 hidden there with my own script).
Weakness: only sizes on the list; nothing at 700-800x360, where the size bar fails.

## 2. W2-07 quiz keypad on screen — VERIFIED

Script `quiz.mjs`: assessment part, timed round (clock started) and Quick Check (daily challenge fast-forwarded by
editing saved data), 20 sizes. Each of: leave button, title, clock, rule, count, question, answer box, skip and all 12
keys inside the viewport, hit-testable, no pair overlapping, no text cut, no scroll; then real touch: 1-4-4 shows "144",
delete x3 empties it, the right answer + GO moves on, "I don't know yet" by touch moves on.

| size | 3571e4f (part / timed / check) | b15a5d5 |
|---|---|---|
| 320x568 | ok, keys 95x46, pad ends 510 | 7 8 9 delete 0 GO and skip off screen, scrolls 161 |
| 360x640 | ok, 108x46, 582 | delete 0 GO and skip off screen |
| 360x740 | ok, 108x46 (were 107x60: see X-04) | ok |
| 390x844 | ok, identical rectangles to b15a5d5 | ok |
| 568x320 | ok, pad beside the question, 60x44 | whole pad off screen |
| 667x375 | ok | whole pad off screen |
| 844x390 | ok | whole pad off screen |
| 768x1024, 1366x768, 1024x768, 600x960, 412x915, 561x781 | every rectangle and font size identical to b15a5d5 (the 4 px scroll at 1366x768 / 1024x768 was there before) | |
| extra: 480x320, 740x360, 926x428, 540x720, 560x780 | ok | pad off screen at the landscape ones |
| extra: 320x480 | keys on screen (pad ends 471), "I don't know yet" below the fold (scrolls 49) | 4..GO off screen |
| extra: 439x300 | keys 4..GO off screen (window size no phone has; was worse) | all off |

Looked at: `shots/sheet-quiz-portrait.png`, `shots/sheet-quiz-land.png`: nothing overlaps; question, box and pad together.
With the "not saving" strip (my attack): 568x320, 667x375, 844x390, 360x640/740, 390x844 ok; at 320x568 the skip
button's last 3 px are below the screen and the quiz scrolls 11 px (keys all on screen) -> X-03.
No page error in either run.

Regression test judged (visual suite "W2-07"): 7 sizes x 2 kinds (part and timed), with a negative that restores the
old column, and a tablet edge. Real behaviour. Gaps: the Quick Check is not in the loop (same component; I measured it:
ok), typing is not done by touch there, and the strip case is not covered.

## 3. FROZEN RULE — VERIFIED (unchanged)

- `games/math-arcade/engine.js` is byte-identical in b15a5d5 and 3571e4f (`cmp`), so is rewards' star rule file apart from nothing (not in the diff).
- `logic/diff-engine.mjs` (round 2 verifier's differential, pointed at the new tree): 1,371,068 answers through 1fc7149's
  engine and 3571e4f's engine, **0 differences** (fact record, day row, return value after every answer; whole state
  127,171 times); 91,108 same-day independent repeats, level rose in 69,522. Control with `named: true` does differ
  (old level 4, new 1), so the script can fail. `CONFIG.mastery` {3 independent, 2 days, 1 mixed, consecutive},
  `intervalsDays` [0,1,2,4,7,14], knownOnSight identical; `meetsMastery` source identical. (`logic/logs/diff-engine.log`)
- `logic/page-log.mjs` on the real 3571e4f page with `engine.submit` wrapped (tree `newlog`): free rounds in three games
  (one reload mid-round), a whole standard daily challenge (70 questions + 10 check), more free play the same day, an
  assessment part; real keys. 181 submits replayed on 1fc7149's engine from the same record: **0 differences**;
  `named === true` in **0** calls (the property is present, false, in the 147 play calls); free-play calls without
  `mixed: true`: 0; 35 same-day independent repeats, level rose in all 35. No page error. (`logic/logs/page-log.out`)

## 4. W1-04 named rounds, V3-09, `namedPaid`, Galaxy count — VERIFIED

Script `logic/named3.mjs` (real keys, `Math.random` fixed), log `logic/logs/named3-new.out`.
- Before (b15a5d5, round 2 report N6 and the engineers' proof): ten different named facts already answered alone that
  day: 2 stars each, streak stuck, 4th place, 0 wins.
- After, the case as the finding states it: an ORDINARY free round first (ten facts answered alone, not named), then the
  same ten facts by address, in Racers, Derby and Galaxy: stars 10,10,12,27(12 + 15 round goal),12,14,14,14,16,16 = 145,
  streak 1..10, Racers 1st place / Wins 1, Derby 10 home runs, Galaxy Blasted 10 = counter +10, `correct` +10.
  Exactly the same star row as a fresh learner playing ten named facts (B1) and as the ordinary round itself: the normal rule.
- Same address a second time that day: 2 stars each (+15 goal), streak still 1..10, still a real race (1st, win),
  `correct` +0, levels unchanged (2222222222 -> 2222222222). Next day (clock +1 day): full stars again, `namedPaid` has the new day.
- V3-09 still fixed: `?facts=7x8` x10 in each game: stars 10,2,2,...(28), streak stays 1, Racers 4th / Wins 0, Derby HR 1,
  level 2 after ten answers (rises once), not mastered, `correct` +1. One-fact address opened four times: 10, 2, 2, 2 stars, level 2.
- Galaxy end count = counter: x10 same fact: "Blasted 1", counter +1; 4 distinct of 10: "Blasted 4", counter +4; ten different: 10 / +10.
- A named fact missed first and typed with help is not marked paid (`namedPaid` null), so its first-answer stars are still to earn.
- Damaged `namedPaid` in saved data ("x", 7, [], an impossible day, ids with rubbish, ids as a string): the page opens
  normally, no recovery screen; the value is dropped or cleaned ({day, ids: ["7x8"]}); stars untouched.
- What is saved (`logic/compat.mjs`): the same play on b15a5d5 and 3571e4f (free round, named rounds, a round left
  half-way, an assessment part left half-way): the only key paths 3571e4f saves that b15a5d5 does not are
  `.namedPaid.day` and `.namedPaid.ids[*]`; nothing else new, nothing removed.
- Data written by 3571e4f opened in 1fc7149 and in b15a5d5: home screen, no notice, no page error; facts, stars,
  counters, trophies, sessions, assessments, day rows, free round, plan all read identical. After the older page saves:
  1fc7149 keeps the unknown key as it is, b15a5d5 drops it; back in 3571e4f: 0 of 24 fact records changed, no error.
  (After b15a5d5 dropped it, a named fact is paid in full once more that day: harmless.)
- Test judged (play suite "W1-04" and the Galaxy check): behaviour, with a negative. Note: its "answered alone today"
  set-up should be an ordinary round, as the finding says; mine was, and it holds.

## 5a. W1-01 caps apart — VERIFIED (one wording leftover: X-05)

Script `logic/caps3.mjs`: own generator (85% accuracy, helped retries, skips, 1 challenge + 3 free rounds a day, real
`buildPlan` parts with the plan pointing at them, 730 days); every event goes to two states, one compacted every day (as
the app does on save), one never. Log `logic/logs/caps3-new.log`.

| two years of | parts kept | timed kept | checks | saved size |
|---|---|---|---|---|
| daily 40-answer timed + a 24-question part every 14 days | 52 of 52 | newest 93 of 730 | 40 | 929 KB |
| daily 15-answer timed + part every 14 days | 52 of 52 | newest 110 | 40 | 813 KB |
| daily 90-answer timed + part every 7 days | newest 54 of 104 (1296 answers) | newest 41 | 40 | 916 KB |
| weekly timed + 12-part plan (12 questions), a part every 3 days | newest 60 of 243 (**720 answers = 5 assessments**) | 104 of 104 | 40 | 905 KB |
| weekly timed + 8-part plan (18 questions), a part every 4 days | newest 60 of 182 (**1080 answers = 7.5 assessments**) | 104 of 104 | 40 | 927 KB |
| weekly timed + 4-part plan (36 questions) weekly | newest 36 (1296 = 9 assessments) | 104 of 104 | 40 | 932 KB |
| a part every day + weekly timed | newest 54 | 104 of 104 | 40 | 938 KB |
| a 12-question part every day + three 40-answer timed rounds every day | newest 60 | newest 93 of 2190 | 40 | 900 KB |

In every case: the kept rows of each kind are an unbroken run of the newest ones; neither kind lost a row to the other;
order kept; the saved object reads back clean; and against the never-trimmed twin `E.summary` (the dashboard numbers),
`E.latestAssessed`, mastered count, automatic count, plan coverage, every fact's mastery, level and due date are
identical. Size is under 1 MB in all of them (largest 938 KB; engineers' own heaviest 966 KB).
Before: under the shared cap only 10 to 14 of a year's 27 parts survived a daily timed round (round 2 report; engineers'
negative in the unit test reproduces it).
Dashboard sentence: true for timed rounds, Quick Checks, "none crowds out another", and for parts in 4-part and 6-part
plans. For 8-part and 12-part plans the row cap (60 parts) bites before the answer cap: 7.5 and 5 whole assessments,
not "about the latest 9" -> X-05.
Unit test "W1-01" judged: real `compact()` against an untrimmed twin, newest-kept and under-1-MB asserted, with a
negative. Sound. It only uses 24-question parts, so it does not see X-05.

## 5b. W1-03 Start fresh on a full store — VERIFIED

Module level (`logic/w103.mjs`, storage stand-in with a hard size): with 0, 1, 5, 9, 10 characters free `startFresh()`
returns false and every stored value is as before (old text still the main entry; still handed out by the file button);
only `startFresh(true)` erases it. With 11, 12, 30, 59, 60, 61, 500 free the text is moved aside and kept (fresh start
then cannot be written until there is room: "not saving" strip; unchanged behaviour); 2000+ free: copied and saved.
Same for a "newer" save and for a different earlier copy already set aside (then the question also comes at 11 and 60
free, because the aside slot cannot take the new text: still never silent). b15a5d5 with the same script: free 0 to 10
-> `startFresh()` true, old text stored nowhere (the defect).
Real page (`w103page.mjs`, own storage shim, 390x844 and 320x568, free 0/5/10/11/60): recovery screen says "Nothing has
been erased. There was no room to keep a second copy..."; Enter pressed three times on "Start fresh" (real keys) only
opens the question, focus on its heading, nothing erased; Escape and Space there do nothing; "Save the unreadable text
as a file" hands out exactly the old text and says so; "Do not start fresh yet" closes it, focus back on "Start fresh",
data intact; reload: still the recovery screen with the data; only "Start fresh and erase the unreadable data" erases,
then play saves normally. 11 and 60 free: no question, text kept aside. No page error.
The question (looked at `shots/w103/new-320x568-free0-ask.png`): red-bordered box, heading "There is no room to keep a
copy", plain words "erased for good and cannot be brought back", the safe button first and green, the erase button red,
the cancel last. Clear. (At 390x844 the three buttons are below the fold after the heading is focused; the dangerous
one cannot be hit by accident.)
Leftover, noted not counted: when the unreadable text is SHORTER than a fresh save (about 30 characters) and the store
is full, confirming the erase returns to home but the fresh start cannot be written, so the old text stays and the
recovery screen is back after a reload. Nothing is lost; it loops until room is made.
Tests judged (unit "W1-03", data browser "W1-03"): real quota, real page, file content checked, negatives at 11 and 60. Sound.

## 5c. The small ones

- **W1-05 queued toasts — VERIFIED.** `misc5.mjs`: a fast ten-fact Racers round with real keys (fresh learner, 320x568
  and 844x390). Toasts shown in play: First Hit, On Fire, Round goal met, Unstoppable; the end screen lists what had no
  time to show: "Trophy: Checkered Flag" (`role=status`, label "Just earned", 17 px, nothing cut). 4 trophies owned, 4
  said, none said twice. In the named-round runs a five-item list ("1 x 5 mastered!" ...) also showed whole. b15a5d5: no
  list (engineers' proof; the element does not exist there). Looked at `shots/sheet-misc.png`. Test judged: real round,
  asserts the trophy on the end screen and no repeat, negative present. The Quick Check intro path is in the code
  (`dailyCheck(toasts)`) and I saw it only through the whole-challenge run in section 6.
- **W2-06 toast over the coach at 320 px — VERIFIED.** `v2-toast2.mjs` (round 2 verifier's script): three-line toasts
  at 320x568 now y 3..57, card top 63 (was 6..79); 455x256: 4..43, card 55; no overlap of card, icons or question at
  320x568, 390x844, 568x320, 844x390, 1024x768, 455x256 with all four longest texts.
- **W1-02 Space hint — VERIFIED.** `misc5.mjs`, real keys, part and timed round, 1024x768, 320x568, 568x320: a digit
  typed, Space held (with auto-repeat) on "I don't know yet": nothing sent, digit kept, the line under the question
  shows "Press GO to send your answer, or clear it first." (`role=status`, `aria-live=polite`, 14 to 18 px, dark ink,
  inside the card, on screen, over nothing); the next digit key clears it; same on "Save and leave" (stays in the quiz);
  a tap on delete clears it; with the box empty Space presses the button; Enter with a digit typed sends the digit
  (documented rule); a click on the button after the hint skips. Note: at 1024x768 the quiz box scrolls 31 px while
  the hint shows (4 px without); everything stays visible.
- **W2-09 restore table — VERIFIED.** `v2-restore.mjs`: 320 px: table 262 px in a 292 px box, page not wider than the
  screen, no word split, no small target (was cut off, page 325 px); 360 to 1920 unchanged.
- **W2-01 focus ring on grid cells — VERIFIED.** `v2-focus.mjs` (pixel measurement, both bands required on four sides),
  1024x768 and 320x568: dashboard 40 controls each including automatic and selected cells: all cells pass (20 failed
  in round 2). The 5 "bad" rows left are the tall scroll boxes whose edges are off screen (measurement artefact already
  named in round 2). 422 controls measured in all. R-20 test now requires both bands and has a dark-only negative: sound.
- **W2-08 "All 24 answers" — VERIFIED.** 44 px high at 320, 390, 844x390, 1366; keeps its arrow; a real touch 3 px
  inside its top edge opens it and 3 px inside its bottom edge closes it.
- **W2-05 strip on very short screens — PARTLY.** `v2-strip.mjs`, 112 states: 455x256 play/coach/pause: pad ends at 255
  of 256 (was 263: bottom row cut) — fixed. **320x256 timed-round gate: "Ready?" is still under the strip** (heading
  y 27..58, strip 0..40; card 7..276; `shots/strip/new-320x256-quiz.png`, in `shots/sheet-misc.png` top right), the
  same as in round 2 (27..58 under 0..44). The gate is not an `.overlay`, so `align-items: safe center` does not reach it.
  Everything else: nothing under the strip in 111 of 112 states; 568x320 pad 1 px over as before.
- **W2-03 / W2-04 fallbacks — VERIFIED (by construction).** `arcade.css` and the arcade scripts contain no
  `animation-timeline`, no `@supports` for it and no `:has()` (grep on the 3571e4f tree; the `:has()` rules in
  `css/style.css` are the lessons' and style nothing in the arcade). The cue is the class `has-more` (measured: on when
  the card has more below, 159 to 211 of 216 cards on the short sizes, 0 on 360x740/390x844/844x390 where the card
  fits); the strip is `body.has-strip` + measured `--strip-h` (body padding equals the strip height in all 112 states,
  one or two lines, text never clipped). Not run in Firefox or Safari themselves (none here).

W1-05 on the daily path (`dailytoast.mjs`, the challenge's last question made the 100th answer alone): 3571e4f shows
"Trophy: Century Club" on the "Last part: Quick Check" screen (`role=status`, not cut at 320 px); b15a5d5 shows no list
and the trophy is never said.

## 6. Regression

| run | result |
|---|---|
| `npm test` | 587 tests, 587 pass, 0 fail |
| `node tests/math-arcade.browser.js` (repo) | 688 checks passed |
| audit-visual (repo) | 1305 checks passed |
| audit-data (repo) | 615 checks passed |
| audit-play (repo) | 195 checks passed |
| audit-engine (repo) | 86 checks passed |
| build into `verify3/site` | "Verified: only approved files, every reference resolves, data valid, no personal names." |
| built site: math-arcade.browser.js | 679 checks passed |
| built site: audit-visual / data / play / engine | 1305 / 615 / 195 / 86 checks passed |

Suites ran two at a time, with one or two of my own browsers beside them; each was run once; no failure, so no flake to name.

Whole-app sweep (`v2-screens.mjs`: 41 screen states x 320x568, 390x844, 844x390, 768x1024, 1366x768 = 205 states,
on 3571e4f and on b15a5d5): no page error, no failed request on either. Per state I compared targets under 44 px,
things off the side, text under 14 px, cut text and sideways scroll: 3571e4f has nothing that b15a5d5 does not have;
small targets went from 2 to 0 per size (the "All answers" summary, closed and open); no sideways scroll anywhere.
Looked at contact sheets of all 41 states at 320x568 (`shots/sw-v320-a/b/c.png`) and at 844x390 (`shots/sw-land-a/b.png`):
nothing clipped or overlapping. 390x844, 768x1024 and 1366x768 were compared by numbers only, not by eye.

Real-input play: a whole short daily challenge twice (Galaxy all right: 28 questions + 6 check, "Challenge complete",
+50 bonus; Derby with every check answer wrong: no bonus, the right message), a whole standard challenge (70 + 10),
free rounds in Derby, Galaxy and Racers (one reloaded mid-round), an assessment part: real keys; coach answers by real
touch in 576 rounds; quiz typing by real touch at 20 sizes. No page error in any.

## New findings

| ID | Sev | What | Evidence |
|---|---|---|---|
| X-01 | P2, existed in b15a5d5 (not made by round 3; round 3 made the picture whole there) | Coach picture on phones 700 to 800 px wide and 360 px high held sideways (360x720 to 360x800 phones, among them the listed 360x740 turned): the two-column card leaves the picture about 95 to 110 px of height: labels 9.5 to 11.2 px, dots 6.6 to 7.7 px, below the 11.5 / 8 bar in 16 or 17 of 24 cards at 700, 720, 740; 13 at 760; 11 at 780; 5 at 800. At 699 px wide (one column) and at 844x390 the bar is met. | `coach-new-odd.log`, `coach-r2-odd.log`, `rot-new.log`, `shots/sheet-coach-7xx360.png` (looked at: countable with effort, clearly smaller than on the narrower 683x384) |
| X-02 | P3, existed before | Play screen at 390x420 (half of a split screen): with the coach up the whole number pad is below the screen and the page does not scroll: no answer by touch (a keyboard still works). Same in b15a5d5. | `coach-new-odd.log` ("keys off/covered 12", "touch typing ... did not leave the coach"), `shots/sheet-390x420.png` |
| X-03 | P3 | Quiz at 320x568 with the "not saving" strip: "I don't know yet" ends 3 px below the screen and the quiz scrolls 11 px (keys all on screen). | `quiz-new.log`, `shots/sheet-quiz-land.png` bottom left |
| X-04 | P3, made by round 3 | The compact quiz rule (`max-width: 560px and max-height: 780px`) also applies where there was room: at 360x740 (and 540x720, 560x780) the keys went from 60 to 46 px high and the question from 48-67 px to 44 px, with about 60 px left empty under the pad. Still above 44 px and fully usable; only less generous than it could be. | `quiz-new.log` vs `quiz-r2.log`, `shots/sheet-quiz-portrait.png` (5th picture) |
| X-05 | P3 | Dashboard sentence "keeps the full-assessment parts of about the latest 9 whole assessments (1296 answers)" is true for 4- and 6-part plans only. The row cap of 60 parts bites first for the plans a grown-up can also choose: 8 parts (18 questions): 60 parts = 1080 answers = 7.5 assessments; 12 parts (12 questions): 720 answers = 5 assessments. | `logic/logs/caps3-new.log` |
| (W2-05 rest) | P3, not fixed | 320x256 with the strip: the timed-round "Ready?" heading is still under the strip. | `strip-new.log`, `shots/sheet-misc.png` |

Notes without an id: 844x300 coach foot not pinned (by rule; not a phone size); 320x480 quiz: keys on screen, skip
button below the fold; W1-03 loop when the unreadable text is shorter than a fresh save and the store is full (nothing
lost); 1024x768 quiz scrolls 31 px while the Space hint shows.

## Regressions
None found in behaviour or data. X-04 is the only thing made by round 3 that is (slightly) less good than b15a5d5.

## Not tested / limits
- No Firefox or Safari here: W2-03 / W2-04 are verified by the absence of the two CSS features, not in those browsers.
- No real phone, no real screen reader: touch is CDP touch events; "announced" means the text is put into a
  `role=status` / `aria-live=polite` element after it exists.
- Coach pictures: 24 facts per size in the main run (not all 144); the engineers report all 144 at three sizes.
- Sweep screenshots were looked at for 320x568 and 844x390 only; the other three sizes by numbers.
- The 1 MB bound was simulated (my generator and the engineers'), not measured on a device used for two years.
- Each suite was run once.
