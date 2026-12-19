# Round 4 verification (verify4): commit fa2867a against 3571e4f (round 3) and 1fc7149 (production)

Independent verifier; wrote none of the corrections. Read-only on the repository; everything here is in
(working folder) verify4 (copies: new = fa2867a, r3 = 3571e4f, old = 1fc7149, by git archive).
Synthetic data only. The repository's own suites were NOT run (the lead runs them). One browser at a time.

## Item 1: X-01 coach pictures, phones on their side 700 to 819 px wide: VERIFIED (one new P3 side effect, Y-01)

Scripts: coach.mjs (round 3 verifier's, fresh open of every card, real touch typing of the answer), sweep4.mjs (resize in place).

| Run | Before (3571e4f) | After (fa2867a) |
|---|---|---|
| 720/740/760/780/800 x 360, fresh, 8 facts x 3 misses, derby (r3) | bad 16/16/13/11/5 of 24, labels 9.9..11.2, dots 6.8..7.7 (logs/coach-r3-x01fast.log) | - |
| same five sizes, fresh, 3 games x 24 facts x 3 misses = 1,080 cards | - | 0 bad, labels 13.0, dots 8.6, 0 hidden, 0 covered, 0 product leaks, touch typing leaves the coach every time (coach-new-x01.log) |
| sweep 560..1000 step 20 plus 699, 700, 819, 820 wide x 320, 360, 379, 380, 390, 412 high = 162 sizes x 24 cards = 3,888 | - | 0 bad, 0 leaks; lowest 11.7 px labels / 8.1 px dots at 820x380..412 (first two-column sizes, same as r3) (logs/sweep-new.log) |
| fresh open sample: 560x320, 640x360, 700x390, 699x412, 819x412, 820x412, 860x379, 860x380, 880x360, 900x320, 940x360, 1000x390, 1000x412 (312 cards) | - | 0 bad (logs/coach-new-fresh.log) |
| W2-02 sizes 320x568, 360x740, 390x844, 667x375, 568x320, 640x360, 683x384, 844x390 (192 cards, fresh) | 0 bad in round 3 | 0 bad, labels >= 12.4, dots >= 8.5 (logs/coach-new-w202.log): W2-02 still holds |
| 768x1024, 1024x768, 1366x768 (72 cards each side) | - | card, picture, foot, scroll, label and dot sizes identical to r3 in all 72 (0 differing) |

Looked at: sheets_x01_a.png (nine cards at 720..800 x 360: pictures whole, big, nothing over them, product only on the reveal).

Wide but short (the engineer's unmeasured range), fresh open, 24 cards each (logs/coach-*-wide.log, sweepwide-*.log):

| Size | 3571e4f | fa2867a |
|---|---|---|
| 920x340 | 6 bad, labels 10.1, dots 6.7; steps all visible | 0 bad, 13.0 / 8.6; 24 of 24 cards need a scroll to read the steps |
| 1000x320 | 17 bad, 8.3 / 5.5 | 0 bad, 13.0 / 8.6; 24 of 24 scroll |
| 1024x360 | 1 bad (11.9 / 7.8) ; 0 of 24 scroll | 0 bad, 13.0 / 8.6; 24 of 24 scroll |
| 1280x360 | 1 bad (11.9 / 7.8); 0 scroll | 0 bad; 24 of 24 scroll |
| 1366x370 | 0 bad (12.8 / 8.4); 0 scroll | 0 bad (13.0 / 8.6); 21 of 24 scroll |

Judgement (sheets_wide_1024.png, sheets_wide_1366.png): on the bar (labels, dots) the new state is better or equal everywhere.
For reading it is BETTER up to about 340 px high (r3 pictures were far too small), but at 360 to 379 px high and about
1000 px wide or more it is WORSE for the child: r3 showed the picture and all three steps at once (missing the bar by
0.1 to 0.2 px in 1 card of 24, or not at all at 1366x370); now only the first step shows, the working line
("120 + 24 = ?", "So 9 x 12 = 108.") is behind "More", and the card has wide empty margins beside the picture. See Y-01.

Regression test (visual suite "X-01 ..."): real. Five sizes opened fresh, a 39-size resize sweep with the rule's edges,
labels/dots/cut/whole/covered measured from the page, a negative that restores two columns. The engineer's log shows it
failing on the 3571e4f tree. Gap: nothing above 900 px wide, and it does not look at whether the steps are visible.

## Item 2: X-04 / W2-07 quiz layout and the measured `is-tight` switch: VERIFIED

Scripts: quiz.mjs (round 3 verifier's; real touch typing, delete, GO, skip, then the strip), tight.mjs (mine).

Before (3571e4f, round 3 verifier's quiz-new.log and my tight-r3.log): 360x740, 540x720, 560x780 had 46 px keys with room to spare.
After (logs/quiz-new.log, 11 sizes x part / timed / Quick Check = 33 runs):

| Size | Keys | Question | Result |
|---|---|---|---|
| 320x568 | 95x46 compact | 44 px | all on screen, no scroll |
| 360x640 | 108x46 compact | 44 | ok |
| 360x740 | 107x60 | 48 | ok |
| 390x844 | 110x60 | 48 | ok |
| 540x720, 560x780 | 110x60 | 65 / 67 | ok |
| 568x320, 667x375, 844x390 | 60x44 (own layout) | 40 / 47 / 52 | ok |
| 768x1024 | 110x60 | 92 | ok |
| 1366x768 | 110x60 | 120 | quiz scrolls 4 px (same as 3571e4f, nothing off screen) |

Same in all three kinds; with the strip (part and timed, sizes up to 900 wide) nothing cut, nothing to scroll.

The switch (logs/tight-new.log):
- Where it turns (resize in place, 4 px steps 820 -> 524 -> 820, 21 width/kind runs): compact from h <= 724..736 at 320..440 wide,
  716 at 480, 700..704 at 540..560 (Quick Check, shorter title: 704 at 430, 672 at 540). No hysteresis anywhere (same state going
  down and up). Exact edge at 320, 360, 390 wide: 728 roomy / 727 compact; 540 wide: 703 / 702; a fresh open gives the same state.
- Oscillation: 30 resizes back and forth over the edge: 0 wrong states, exactly 30 changes seen by frames; 1.5 s idle on the edge:
  0 changes, 0 class writes. Typing 144 and moving to the next question on the edge: no change. No ResizeObserver error in the console.
- Turning the phone (11 sequences x part / timed, two digits typed first): after every turn the layout equals a fresh open at that
  size, digits kept: 360x740 <-> 740x360, 320x568 <-> 568x320, 360x640 <-> 640x360, 390x844 <-> 844x390, 412x915, 375x667,
  540x720, 768x1024, and 360x740 > 360x640 > 640x360 > 740x360 > 360x740.
- Strip appearing (13 sizes x 2 kinds): at most one change, then still; nothing cut. 360x740, 360x760, 430x760, 540x720 turn compact
  under the strip (correct: the roomy layout no longer fits); 360x780, 390x844, 560x780 stay roomy.
- Space hint (keyboard): no layout change (as designed). While the two-line hint shows, the quiz can be scrolled by 16 px at 360x740
  and 11 px at 540x720 (0 in 3571e4f, which was compact there); every control stays on screen (skip button ends exactly at the
  bottom edge). Engineer disclosed it; keyboard on a phone-sized window only. Note, not a finding. 1024x768 / 1366x768: 31 px, same as r3.
- Harmless: the class is also set where no compact rule exists and the quiz overflows anyway (1024x768 by 4 px, 561 wide under 704 high).

Existing, not from round 4, outside the W2-07 sizes: 720x540 (a 540x720 screen turned) the quiz overflows by 173 px and the
lower keys are below the fold (no compact or sideways layout applies there: too tall for "on its side", too wide for compact);
320/360 wide at 524..536 high overflow up to 15 px.

Regression test: real. Quick Check added as third kind, 540x720 and 560x780 added, expected layout per size, negative, resize edge.
No old assertion removed (only the loop's size and kind lists grew). Gaps: no test of fonts arriving late, of the hint, or of a
strip arriving at a size other than 360x740.

## Item 3

### W2-05 remainder (320x256 with the strip): VERIFIED
item3.mjs G: timed round opened with the strip up, measured as first seen (nothing reset, focus where the app puts it), then real Enter.
- Before (3571e4f): 320x256 strip: layer scrolled 49 px, "Ready?" at 27..58 under the strip (0..40): heading NOT seen. Also scrolled
  (heading still visible) at 455x256 (11), 320x280 (25), 320x300 (5), 568x256 (12), and 320x256 without the strip (9).
- After: 320x256 strip: card 72..224, heading 80..106, button 159..212 (53 px high, 272 wide), scroll 0, focus on the button, Enter starts
  the clock. Same clean result at 455x256, 320x280, 320x300, 360x290, 568x256, 844x300, 1366x300, with and without the strip (22 runs).
- Edge: 320x301 with the strip (1 px above the rule) is as in r3: big card, layer scrolled 4 px, heading 72..103 and button 217..301
  both visible. Not a defect (the heading is only hidden below about 270 px, which the rule covers).
- Looked at: sheets_gate.png (r3 heading cut; new whole), sheets_gate_wide.png.
- Test: real. Measures after focus without resetting the scroll (the hole in round 3's check), whole card, button size, negative, 455x256.

### X-03 (quiz at 320x568 with the strip): VERIFIED
- Before (round 3 report): skip button cut by 3 px, quiz scrolls 11 px.
- After: quiz.mjs strip pass at 320x568 part and timed: nothing off screen, no scroll, 144 typed by touch. tight.mjs D: 320x568 and
  360x640 with strip: head 44, pad bottom 512 / 584, skip 560 / 632, over 0. All 13 sizes x 2 kinds clean (see item 2).
- Test: real (7 size/kind pairs, negative at 320x568). Gap: Quick Check with the strip is not covered (same component; my runs did not cover it either).

### X-05 (dashboard sentence): VERIFIED
item3.mjs S, real page: plan size chosen with the page's own select and "Start a new plan", 243 finished parts filed (engine scoring),
page reloaded, dashboard read.
- Sentence as rendered: "This list keeps about the latest 60 parts of the full assessment (fewer when the parts are long: 1296 answers
  in all), about the latest 110 timed rounds (fewer when the rounds are long: 3750 answers in all) and about the latest 40 daily Quick Checks. ..."
- 4 parts of 36: 36 kept (1296 answers); 6 of 24: 54 (1296); 8 of 18: 60 (1080 = 7.5 assessments); 12 of 12: 60 (720 = 5). Always the
  newest unbroken run; the table shows the same number of rows. Sentence true for all four (kept = min(60, floor(1296 / part size))).
- No sideways scroll at 320 wide (sheets_x02.png, last tile).
- Test: real for the store (real buildPlan, real compact, four sizes, exact expectations, negative). Weak spot: the wording is checked
  by matching the source text of dashboard.js, not the rendered page; fine for a freeze, my page run fills that gap.
- Leftover the engineer named: docs/MATH-ARCADE.md may still say "9 whole assessments" (not checked by me beyond his note).

### X-02 (390x420 coach, keypad reachable): VERIFIED for reachability (first view unchanged, as disclosed)
item3.mjs X, 6 sizes x 2 facts, each from a fresh open with one miss.
- Before (3571e4f): wheel on the card x5 and CDP touch drag x2: page stays at 0 at all six sizes; keys seen 0 (390x420, 360x420, 320x256) or 6.
- After: wheel on the card: card scrolls to its end, then the page: 12 keys on screen and pressable at 390x420, 360x420, 412x460, 320x480,
  390x480, 320x256; answer then typed by touch is taken. CDP touch drag (dispatchTouchEvent start / 12 moves / end, twice): same result at
  five sizes (12 keys); at 320x256 two drags moved the page 191 of 255 px (keys not yet whole; the screen is only 256 high, a third drag
  was not run; the wheel reaches them). So a finger drag DOES work in this browser (the engineer could not show it; his test uses the
  wheel only). Input.synthesizeScrollGesture does nothing here on either version, even on the plain page: not usable.
- Still true: at first view the pad is below the fold (0 keys at 390x420), with no cue that the page scrolls on. P3 leftover, disclosed.
- Test: real (wheel, 12 keys counted by hit test, negative with contain forced back). Gap: touch drag not in the suite.

Added after writing item 2 (logs/tightF-new.log, extra.mjs):
- Fonts arriving 3.5 s late (10 sizes around the edges): the end state always equals the normal one. At 540x712 and 540x720 the quiz
  opens compact with the fallback font and turns roomy once when the fonts arrive (one change, slow first load only). No lasting flicker.
- Quick Check with the strip: 320x568 (compact, pad 512, skip 560 of 568, no scroll), 360x740 (turns compact, fits), 568x320 fits.
- 720x540 and 800x600 overflow by 173 / 130 px on BOTH fa2867a and 3571e4f: see Y-02 (existing).

## Item 4: nothing else changed: CONFIRMED
`git diff 3571e4f fa2867a --numstat`: arcade.css (+29 -9), assess.js (+5), dashboard.js (+1 -1: the sentence), store.js (+2 -1: inside the
comment above CAPS only; the CAPS line is untouched), tests/math-arcade-audit-visual.browser.js (+111 -2), tests/unit/math-arcade-audit-data.test.js
(+29), plus two audit documents (docs/audit/math-arcade/VERIFICATION-FINDINGS-ROUND3.md, verification-round3.md: from commit 6118048, records only).
engine.js: no difference. play.js: not touched.
Test diffs: the only removed lines are the W2-07 loop's two headers, replaced by supersets (sizes + 540x720, 560x780; kinds + 'check'). No
assertion removed or loosened; the old W2-05 gate check is kept after the new stricter one. The mastery rule and Leitner levels are not touched.

## Item 5: whole-app sanity
- v2-screens.mjs (round 3 verifier's), 41 screens x 320x568, 390x844, 844x390, 768x1024, 1366x768 = 205 screens on each version: every
  measured number (page size, small targets, off-screen, tiny text, clipped text, play geometry, coach card scroll) identical to 3571e4f in
  202; the 3 that differ are the dashboard at 768 wide, 26 px taller (the longer sentence wraps once more). Console errors 0, failed requests 0
  on both. Looked at sheets_app_phones.png and sheets_app_wide.png: nothing broken.
- One short daily challenge at 390x844 with real keys (daily.mjs): 31 practice answers, 3 wrong on purpose (coach whole, no product at miss 1),
  Quick Check roomy with 60 px keys and no scroll, 6 questions (one wrong, one skipped by touch) -> 4 of 6, "Challenge complete!", session row
  written, 0 console errors, 0 failed requests.

## Verdicts
| Id | Verdict |
|---|---|
| X-01 | VERIFIED (with side effect Y-01 above 900 px wide) |
| W2-02 | still holds |
| X-04 / W2-07 | VERIFIED |
| W2-05 | VERIFIED |
| X-03 | VERIFIED |
| X-05 | VERIFIED |
| X-02 | VERIFIED (reachable by wheel and by touch drag; first view unchanged, disclosed) |

## New findings
- Y-01, P3, made by round 4. Coach card on wide, short windows (about 900 px wide or more, 360 to 379 px high; measured 1024x360, 1280x360,
  1366x370, also 920..1920 x 360..379). Expected: no worse than before. Actual: the one-column card hides the steps behind "More" in 21 to 24
  of 24 cards (0 before) with wide empty space beside the picture; before, picture and all steps were visible together and the picture missed
  the bar by at most 0.1 px labels / 0.2 px dots in 1 card of 24 (not at all at 370+). Under about 350 px high the new card IS the better one.
  Reproduce: 1024x360, #/play/derby?facts=12x12, one wrong answer; compare sheets_wide_1024.png. Root cause: the second clause of the new media
  query (max-height: 379px, no upper width). Suggested: limit that clause to max-height 349px or so, or keep two columns when the card is wide
  (for example min-width 900px and min-height 350px). Not urgent: such windows are rare (a big phone on its side with browser bars is the
  realistic case, and there the bigger picture is arguably right).
- Y-02, P2/P3, existing (same on 3571e4f; production not checked), not caused by round 4. Quiz at mid sizes that are neither "small upright"
  nor "on its side": 720x540 overflows 173 px, 800x600 130 px: the lower rows of the pad are below the fold until the quiz is scrolled.
  Reproduce: 800x600, #/assess, start a part. The measured switch sets `is-tight` there but no compact rule applies above 560 px wide.
  Suggested (after the freeze): let the compact rules apply wherever `is-tight` is set, whatever the width.
- Notes without id: while the keyboard Space hint shows, 360x740 scrolls 16 px and 540x720 11 px (0 in round 3; disclosed; nothing off
  screen). At 780 to 819 px wide the coach foot line uses the larger font and can wrap to two lines on the reveal (picture still whole).

## Could not test
- Real phones, Safari and Firefox (Chromium headless only); real finger scrolling (CDP touch events only); safe-area insets; real font loading on a slow network beyond the delayed-server run.
- The repository's suites (left to the lead), so "fails without the fix" for each new check rests on the engineer's logs plus my own before/after runs on the 3571e4f copy.
- Heights under 320 for the coach sweep; the built site (source tree served directly).
- W2-02 and the wide/desktop comparisons used 8 facts in one game (24 cards per size); only the five X-01 sizes had the full 216 cards.
