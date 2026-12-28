# Round 2 independent verification: visual (code b15a5d5; before 672dfcc "r1"; baseline 1fc7149 "old")

Folder: (working folder) verify2/visual (scripts *.mjs, logs *.log, screenshots shots/).
Copies of the three commits made with git archive in old/, r1/, new/. Synthetic data only (states/hist.json, nickname "Tester").

## 1. V4-05 dashboard tables on phones: VERIFIED
Script dash.mjs, log dash-{old,r1,new}.log, sheets shots/S-dash320.png, S-dash414.png. History: 144 facts, 12 practice days
with 3-digit numbers, 30 sessions, 24 assessments (states/hist.json).
- r1 (672dfcc): words broken over lines in tables: 722 at 320, 438 at 360, 304 at 390, 235 at 414, 12 at 768
  (numbers "18", "36", "144", "108" split; headers up to 11 lines, e.g. "Independent"). Tables squeezed to the box width.
- new: 0 split words at 320/360/390/414/768 in all six tables (plan, days, sessions, assessments, mastery grid, fact
  history). Tables keep natural width (plan 715, days 713, sessions 770, assessments 724, history 616 px) inside a box
  with role=region, a label ("Plan, day by day. Scroll sideways to see all of it."), tabindex 0, overflow-x auto.
  Page sideways scroll 0 at every width. Real ArrowRight keys scroll the focused box (240 px after 6 presses), a real
  touch drag scrolls it (about 290 px) and the page does not move sideways. Only multi-line header left: "Correct per
  minute" (3 lines, between words, fine).
- old (1fc7149): tables not squeezed, no word splits, but no scroll box at all (tables 429 to 621 px in a 320 px page,
  cut off). New is better than both.
- Remark (not a defect of the fix): nothing but the cut-off column shows that a table scrolls sideways (no edge shadow;
  scrollbars are overlay on phones). The label says it only to a screen reader.
- Test judgement: the "V4-05 + V2-05" block measures real line boxes per word, scrolls with a real key, and has a
  negative control. Real test. Weak point: its history is 4 answers, so few rows; my richer history gave the same result.

## 2. V4-02 focus ring: VERIFIED (one small leftover, W2-01)
Script focus.mjs (own PNG decoder, no engineer code), logs focus-new.log, focus-r1.log, data focus-*.json, zoom sheet
shots/Z-focus.png (looked at), single crops in focus/.
Method: a real Tab key press first (keyboard modality), then for each control a screenshot without and with focus. On a
line through each of the four sides (at 30/50/70%) I look for a NEW run of yellow (#fde047) of 2 px or more with a dark
run (luminance < 0.035) of 2 px or more touching it. So both bands are required, on every side.
- Screens: home (fresh, rich), settings, rewards, assessment, result, timed gate, quiz, dashboard with tools and a fact
  open, daily chooser, daily intro, play asking + coach for all three games, pause, recovery; at 390x844, 1024x768,
  844x390, 320x568. 44 kinds of control (links, .btn, .btn-go, .btn-small, .btn-huge, .btn-quiet, .btn-danger, every
  keypad key, Hear, Pause/Sound, game cards as links and as buttons, tile links, selects, checkboxes, radios, slider,
  text and file inputs, summary, coach card, table boxes, grid cells, fact links).
- r1 (672dfcc), 390 and 1024 only: 185 of 422 controls fail (all .btn kinds, keys, cells, table boxes, coach card).
- new: 844 controls measured, 813 pass on all four sides. Typical profile: 2 dark, 3 yellow, 3 dark going outward.
  The 31 that do not pass are two things only:
  a) 11 table boxes taller than the screen: top/bottom are off-screen, left/right pass. Not a defect.
  b) W2-01 (below): 20 measurements of mastery-grid cells that are "automatic" (dashed inner outline) or selected.
- Light and dark: white cards (rewards, dashboard, coach card, settings) show dark+yellow+dark; dark dock/top bar show the
  yellow band between the control's dark edge and the dark background (yellow on navy about 12:1).
- Coach card: ring is inside the card (yellow 3 px along the border, dark 3 px inside it), visible on all sides incl.
  along the pinned foot at 390 and 844x390.
- Not measured: the GO key (disabled while the box is empty, so not focusable in my states); the skip link.
- Test judgement (R-20 rewrite, `ringsOnScreen`): a real test now. It compares two screenshots so the button's own
  shadow cannot count, has two negative controls, 11 screens x 2 sizes. Limits: one control per kind (so it cannot see
  W2-01, which depends on a cell's state), "3:1 change on 2 px" accepts a ring of one colour (dark only), which is why
  W2-01 passes it; 844x390 and 320 are not in it.

### W2-01 (P3, existed before in another form) grid cells marked automatic or selected: ring has no yellow band
`.cell.is-fluent { outline: 2px dashed ... }` and `.cell[aria-pressed="true"] { outline: 4px solid ... }` are more
specific than `:focus-visible`, so a focused automatic/selected cell keeps its own outline and only gets the 8 px dark
shadow. On the white dashboard that is still clearly visible (dark on white), but it is one colour, not the two-colour
ring. Evidence: focus-new.log lines "button.cell ... [...dd..DDDDDDDD...]" (no Y), shots/Z-focus.png row 3, second
picture. Fix: `.cell:focus-visible { outline: 3px solid var(--sun); outline-offset: 2px; }` after those rules.

## 3. V1-05 (R-24) coach pictures on phones: sizes VERIFIED; but a new defect comes with the fix (W2-02)
Scripts coachinj.mjs (all 144 facts x every strategy x reveal off/on = 1054 pictures, put into a real coach card at each
size), coachreal.mjs (real play, real pad clicks: `big` = 12x12, 9x12, 12x11, 11x11 missed 5 times at 8 sizes; `all` =
all 144 facts missed once at 390x844; `varied` = 20 facts, 2 misses, r1 and new). Logs coachinj-*.log, coachreal-*.log.
Smallest label (font px as drawn) and smallest dot (diameter px), all 1054 pictures:

| size | r1 label / dot | new label / dot | new: labels < 11.5 / dots < 8 |
|---|---|---|---|
| 667x375, 568x320, 640x360, 683x384 | 8.8 / 5.8 | 13.0 / 8.6 | 0 / 0 |
| 844x390 | 9.3 / 5.5 | 11.7 / 8.1 | 0 / 0 |
| 320x568 | 11.4 / 6.8 | 13.8 / 9.5 | 0 / 0 |
| 360x740 | 12.4 / 7.7 | 15.2 / 10.0 | 0 / 0 |
| 390x844 | 12.4 / 8.2 | 15.2 / 10.0 | 0 / 0 |
| 400x480, 320x480 | 8.0 / 5.3 | 12.3 / 8.1 | 0 / 0 |
| 455x256 | 7.4 / 4.4 | 8.9 / 6.2 | 446 / 240 (engineer disclosed: not met) |
| 768x1024 | 14.6 / 8.7 | 17.6 / 12.2 | 0 / 0 |
| 1024x768, 1366x768 | 16.7 / 9.9 | 20.0 / 13.2 | 0 / 0 |

- Real play agrees with the injected sweep for the four largest facts in every strategy they get (distributive, known,
  skip, array, commutative): labels 12.0 to 18.3 px, dots 8.3 to 12.7 px at the 8 named sizes.
- Labels cut off sideways: r1 91 pictures (e.g. "1 group of 1 = 1" 36 px outside), new 0. Label/label and label/dot
  overlaps: 0 in both. (My "clipped" count in the logs also lists line boxes that poke 2 to 8 px above/below the picture;
  those are empty parts of the line box, I checked the screenshots: no glyph is cut.)
- Product before the reveal: 0 of 527 non-revealed pictures hold the product (text or aria-label), for facts without a
  factor 1. Real play, all 144 facts, first miss: reveal flag false every time, and the product is in no card text,
  picture text, aria-label or live region (x1 facts aside, where the product is one of the factors and the card ends
  "1 x 7 = ?").
- Countable? Dots are 8 px or more, but the turnaround picture now packs them tighter: gap between dots 1.1 to 1.4 px
  on phones (r1: 2.1 to 3.2 px). I looked at 844x390 9x12 zoomed (shots/Z-844.png): dots are still separate, rows can
  be counted, but 12x11 = 132 dots in each array is not something an 8-year-old counts one by one anyway.
- Test judgement (R-24 rewrite): the browser "V1-05" loop measures rendered sizes at the five landscape sizes for 3
  facts on every miss and has a negative control; the unit test covers all 144. Real tests. Gap: neither checks that
  the picture is visible whole at first view (see W2-02); the unit test models the box, not the card.

### W2-02 (P2, regression against 672dfcc) on phones held sideways the bigger picture is cut off by the pinned foot
At 844x390 and 568x320 the picture is now taller than the room between the card's head and the pinned foot + "More
below" strip. At first view the bottom of the picture is hidden and its lower label is sliced through:
- 568x320: 20 of 20 pictures of the four big facts are partly hidden (up to 62 of 146 px; 9x12 shows 6 of its 10 rows
  and half of "take away 1 row of 12"). r1: 1 of 20 (12 px).
- 844x390: 15 of 20 (up to 47 px; 12x12 "Break 12 into 10 and 2" shows the 10 blue rows only, the 2 orange rows and
  "2 x 12 = 24" are under the strip; 11x11 loses its 11th row). r1: 2 of 20.
- 320x568: 3 of 20 (11 px). 667x375, 640x360, 683x384, 360x740, 390x844: 0.
Evidence: shots/S-cut.png (new left, r1 right), shots/Z-844.png, shots/S-coach-568.png; numbers from
coachreal-{r1,new}-big.json (picture bottom against foot top minus the 24 px strip).
The child can scroll the card (the strip says "More below"), so nothing is unreachable, but a picture whose point is
"12 rows = 10 rows and 2 rows" shows only the 10 at first, and a child who counts rows gets the wrong number. In r1 the
same pictures were whole (but with 9 px labels). Suggested: limit the picture to the free height (card as a flex column
with the picture `min-height: 0; flex-shrink: 1`, or a container query), or at these sizes put the picture beside the
steps only when it fits; then re-measure labels.

## 4. V4-01 / V1-06 coach foot and "More below" cue: VERIFIED where a browser supports it; fallback has no cue
Script small.mjs, logs small-{r1,new,noat}.log, sheets shots/S-small-a.png, S-small-b.png. Facts 12x12, 7x8, 1x7, misses 1
and 2, sizes 400x480, 320x480, 360x480, 320x568, 455x256, 320x256, 480x320, 439x300, 568x320.
- r1: foot static (not pinned) at 400x480, 320x480, 360x480, 455x256, 320x256, 439x300: Hear and the try line off-screen
  in 36 of 36 cards.
- new: foot sticky at every size but 455x256 (disclosed). Hear + try line on screen at once in all cards at 400x480,
  320x480, 360x480, 320x568, 480x320, 568x320. Cue ("More below", full-width white strip, part of the foot) has
  opacity 1 whenever steps are hidden and 0 at the end of the scroll; a real mouse wheel scrolls the card and not the
  page. At the end every step is visible above the foot.
- 455x256: foot scrolls with the steps; cue sticks to the card's bottom and goes at the end; Hear/try line reachable.
- 320x256 and 439x300 (page-scrolling layout): the card is 280 px high, taller than the screen, so the pinned foot and
  its cue are below the fold until the page is scrolled. The page visibly continues, and everything is reachable.
  Acceptable for 400% zoom; "pinned" does not mean "on screen" there.
- V1-06: the cue no longer floats over a step. A line of text can still be sliced by the strip's top edge
  (e.g. "So 9 x 12 = 108." at 844x390), which reads as "there is more".
- Cost of pinning: at 400x480/320x480 no step is visible at first (0 of 3), only the picture and the foot; r1 showed
  2 steps but no foot. With the cue that is acceptable.
- Fallback without `animation-timeline` (copy of the code with the two `@supports` rules removed, folder noat/; this is
  what Firefox and Safari before 26 show): foot still pinned everywhere, cue never shown (0 of 54 cards). The only hint
  that the card scrolls is a sliced line of text and a thin scrollbar (overlay, usually invisible, on phones). The
  hidden part is often the step that carries the strategy ("2 x 12 = 24", "120 + 24 = ?"). Same as r1 for those
  browsers (r1 also had its cue behind `@supports`), so not a regression, but the fix does not reach them: W2-03.
- Test judgement: the R-04 and "R-14 + R-72" loops test position, visibility and the cue's computed opacity at the
  right sizes. Real tests, but they can only pass in a browser with scroll-driven animations; nothing tests the fallback.

### W2-03 (P3) no "More below" cue in browsers without scroll-driven animations
Steps: any browser without `animation-timeline` (or remove the two `@supports (animation-timeline: scroll())` rules),
844x390 or 400x480, miss 12x12 once. Expected: a hint that steps are hidden. Actual: none (shots/small/noat-*-top.png).
Fix: a few lines of script (IntersectionObserver or a scroll listener toggling a class on the card) as the fallback.

## 5a. V4-07 "Not saving" strip: VERIFIED at normal sizes (leftovers W2-04, W2-05)
Script strip.mjs (storage made to fail by a throwing `setItem`, then a real answer), logs strip-{r1,new,nohas}.log, sheets
shots/S-strip-a.png, S-strip-b.png. Sizes 320x568, 360x740, 390x844, 414x896, 420x800, 421x800, 568x320, 667x375,
844x390, 768x1024, 1024x768, 1366x768 (+ 320x256, 455x256); screens play, coach, pause, home, settings, dashboard,
rewards, timed-round gate. 112 screen states per version.
- r1: 81 of 112 states have a control or heading under the strip (Pause, Sound, all chips, "Study Scoop Home", "Settings").
- new: nothing under the strip in 111 of 112 (the one: W2-05). Strip is 44 px (2 lines) up to 420 px wide and 28 px (1
  line) from 421 px; whole message inside it in all 112; body padding equals the strip height; pad still whole on play
  at every normal size (568x320: 1 px over, not visible).
- Test judgement: the "V4-07" block makes storage fail for real and has a negative control. Real test. It does not
  include 455x256 or the timed gate, and nothing tests a browser without `:has()`.

### W2-04 (P3) without `:has()` the strip is worse than in round 1 on narrow phones
Copy with the four `:has()` rules removed (folder nohas/; what Safari before 15.4 and Firefox before 121 show): the strip
still lies over the top bar (as in r1) and, because its height is now fixed at 28 px with `overflow: hidden`, the second
line of the message ("grown-up.") is cut off at 320 and 360 px (24 states with clipped text; r1: 0). Evidence
shots/strip/nohas-320x568-play.png. Fix: default `min-height: 28px; height: auto`, fixed height only inside the
`:has()` rules.

### W2-05 (P3) 455x256 (300% zoom) with the strip: the bottom row of keys is cut by 7 px; 320x256: "Ready?" is under it
The play screen starts 28 px lower but keeps its height, and the page cannot scroll in this layout: keys 9, delete, 0, GO
show 37 of 44 px (shots/strip/new-455x256-play.png; pad bottom 263 of 256). At 320x256 the timed-round card (270 px) is
taller than what is left under the strip and its heading "Ready?" lies under the strip (shots/strip/new-320x256-quiz.png).
Both need storage to be full and 300 to 400% zoom at once.

## 5b. V4-03 toast while the coach is up: VERIFIED (one rare leftover, W2-06)
Scripts toast.mjs (a real "First Hit" trophy, next question missed at once, sampled every 60 ms; 11 sizes; Derby and
Racers), toast2.mjs (the longest toast texts put into the real toast element during a real coach: content simulated,
CSS real). Logs toast-new.log, toast-r1.log.
- r1: the toast lies over the coach card in 6 of 11 Racers cases (844x390: rect y 59..109 over the card).
- new: 11 of 11: over no part of the coach card, Pause, Sound, question or pad. It sits on the score chips: Stars,
  Streak and Round-goal chips are 72 to 100% hidden and the second chip row about a third hidden, for what is left of
  its 2.6 s (about 1.1 s in my runs). Not harmful: the child is reading the coach, nothing there can be pressed, and the
  streak chip has just gone to 0 anyway. On 768 px and wider only part of two chips is covered.
- In Derby the next pitch comes after the home-run scene, so the toast is gone before a miss is possible (0 of 11).
- Test judgement (R-53 + V4-03, R-22): now earns a real trophy and samples the real toast. Real test.

### W2-06 (P3) a three-line toast still reaches the coach's first line at 320 px
At 320 px the toast is 200 px wide. "This device has no voice. The words are on the screen." (shown when Hear it is
pressed in the coach on a device without speech) and "Round goal met: ..." take three lines: y 6..79, card top 63, so
the kind-word line is covered for 2.6 s (title and steps are not). Also at 455x256 (y 4..57, card top 56, 1 px).
Measured by putting those texts into the real toast (toast2.mjs); not reproduced with a real voiceless device.

## 5c. V4-04 digit weight: PARTLY (fixed where a listed font exists; bold digits and the fallback are as before)
Script digits.mjs (ink of "123456789" drawn on a canvas in the app's font against the reading font's own digits),
zoom shots/Z-digits.png.
- r1: regular digits 1.41 times the ink of the reading font's digits. new on this machine (Liberation Sans answers
  `local("Arial")`/"Liberation Sans"): 1.05. Digits against letters, ink per width: r1 1.56, new 1.10 (the reading
  font's own: 1.09). Looks even in the dashboard paragraph text.
- No listed local font (copy with the `local()` names removed, folder nolocal/): 1.41, i.e. exactly the round-1 look.
  Which real devices that is I cannot test here; Android has Roboto, Apple has Helvetica/Arial, Windows Arial, Chrome OS
  Arimo/Noto, so it should be rare. Note the digit shapes now differ by device (Arial on one, Roboto on another).
- Bold digits unchanged: 1.26 times the bold reading font and 10% narrower (Fredoka 700). In bold sentences ("Day 14
  of 14. Facts started: 144 of 144") the digits are still visibly blacker and rounder than the letters.
- Test judgement: "V4-04" measures ink with a control for the old face. It passes only where a listed font is
  installed (true here); on a machine without one it would fail rather than pass falsely. Fine.

## 5d. V2-05 grid row labels: VERIFIED
misc.mjs: r1 at 320/360/390/414: labels 10, 11, 12 on two lines, row heights 40 and 48. new: all 12 on one line, all
rows 44 px. Test (inside the dashboard block): real line count and equal heights. Real test.

## 5e. V3-04 / V3-06 words and labels for 1 x n, n x 1: VERIFIED
misc.mjs. All 1054 strategy/picture texts (title, steps, say, solved, final, picture texts, aria-label) searched for
"1 rows / 1 groups / 1 equal groups": r1 105, new 0. Real play of 1x7, 7x1, 1x12, 12x1, 1x1, 1x2, four misses each, at
320x568, 390x844, 667x375, 844x390: r1 72 lines with a wrong plural or a label cut off sideways ("7 x 1 =" with the 7
missing; "1 group of 7 = 7" 11 px outside); new 0. New texts: "1 group of 7", "7 groups of 1" (aria "7 equal groups of
1"), "1 row of 7 is the same amount as 7 rows of 1". Sheet shots/S-1xn.png. Tests (browser "V3-04 + V3-06", two unit
tests): measure the rendered label box against the picture and read the real words. Real tests.

## 5f. R-55 targets of 44 px: PARTLY (one control left: W2-08)
Sweep metrics (screens.mjs: 41 states x 8 sizes = 328 states on new) + touch.mjs (real touches on labels).
- Every link, button, select, summary and input (by its label) is 44 x 44 or more in all 328 states, except W2-08.
  Named leftovers of round 1 now measure: fact links 44 (were 22), selects 44, slider 44, grid cells 44.
- Real touches at the far end of the label text and 3 px inside the label's top and bottom edges switch every checkbox
  (settings and pause card, 320x568, 390x844, 844x390, 1024x768) and select every unselected radio; the slider moves.
  (One 4th-in-a-row touch on "Read questions aloud" in settings did not register in my script at any size while the
  first three did, and the same label on the pause card took all four; hit testing at that point returns the label, so
  I count it as a quirk of my rapid taps, not a defect.)
- Test judgement ("R-55 beyond the play screen"): measures real boxes on 9 screens x 4 sizes, real touch on a label,
  negative control. Real test, but its screen list has no result screen, which is where the leftover is.

### W2-08 (P3) "All 24 answers" on the assessment result is 26 px high
`.result details > summary` at every size (292x26 at 320 px ... 1024x26). Steps: #/assess with a finished part, "See
results". Evidence: sweep-new/metrics-*.json ("small"), sweep-new/v390-assess-result.png. Fix: the same
`min-height: 44px; display: flex; align-items: center` the recovery screen's summary already has.

### W2-07 (P2, existed before in 1fc7149 and 672dfcc; not in the register) quiz keypad is below the fold on small phones
Found while testing the strip, then checked without it on all three versions (quizstrip.mjs, quizplain.mjs): in the
timed round and assessment quiz the screen is one scrolling column. At 320x568 keys 7 8 9 are cut by 15 px and delete,
0, GO and "I don't know yet" are off-screen (GO 83 px below). On phones held sideways (568x320, 844x390) the whole
keypad is below the question card, so the child must scroll down to type and back up to read, in a timed round.
390x844, 768+, 1024x768 are fine. Evidence shots/S-quizrun.png, shots/strip/quizrun-*-plain.png. Not caused by round 2.

## 6. Whole-app regression sweep, b15a5d5 against 672dfcc
Scripts screens.mjs (41 states x 8 sizes = 328 states per version: home fresh/rich, settings, daily chooser, intro 1 and
2, break, pre-check, daily quiz, completion, each game asking/typed/hit/coach 1/coach 2/(coach 3)/pause, assessment in
progress, quiz, list, result, result open, timed gate, timed running, rewards fresh/rich, dashboard, fact detail,
tools), newscreens.mjs (recovery, stale tab, storage full in play and home, module error, hung picture list; 8 sizes),
restore.mjs (restore-confirm with a real file, 8 sizes), holdprint.mjs (the "new facts are slowed" note; print).
Sizes 320x568, 360x740, 390x844, 844x390, 768x1024, 1024x768, 1366x768, 1920x1080. Comparison cmp.py -> cmp.log.
- Console errors: 0. Failed requests: 0 (both versions; all scripts in this report ended with `errors []`).
- Page sideways scroll: none in any of the 328 states. New small targets: none. New clipped text: none.
- Everything that differs between r1 and new in geometry (cmp.log, 90 lines): dashboard page height (tables no longer
  squeezed: 11322 -> 7120 px at 320), 153 small targets fixed per phone dashboard, and coach cards (taller picture; at
  844x390 three cards that fitted now scroll by 9 to 19 px; at 320x568 scroll grows from 4 to 43 px). Play bar, stage,
  dock, pad and key boxes are identical in every state. Sheets looked at: shots/S-sweep320.png, S-sweepland.png,
  S-sweepdesk.png, S-new320.png, S-var-*.png.
- 20 varied facts before/after (coachreal.mjs varied; 390x844 and 667x375, misses 1 and 2; 80 cases): no label or dot
  got smaller, no overlap, no picture more hidden. At 390x844 most cards look the same; tall arrays and turnarounds
  are larger. At 667x375 pictures and labels are clearly larger, at the price of one step fewer visible above the foot
  (r1 showed two steps, new shows one plus "More below").
- "New facts are slowed while 57 missed facts get extra practice. A few new facts are still added every few days. ..."
  shows on the dashboard when the hold is on (synthetic state states/hold.json), 18 px, inside the page at all five
  sizes tried, and is in the print. Not shown when no facts are unstarted. (Wording/logic is the logic verifier's.)
- Print (print media emulated at 1024 and a real PDF, shots/print-new-hold.pdf, 6 pages, sheet shots/S-print.png):
  buttons, top bar and settings are hidden, tables print at full width with no scroll box (overflow visible), the hold
  note prints. Only blemish: the mastery grid can break across two pages (row 12 alone on the next page); r1 not
  compared for that.
- Restore-confirm: fine from 360 px up. At 320 px: W2-09.
- Stale tab, recovery, error, hung picture list, storage-full home: no overflow, no small targets, text readable.

### W2-09 (P3, regression) restore comparison table is cut off at 320 px
With `white-space: nowrap` now on `.table td` and no scroll box around `.restore-table`, the table is 296 px in a 292 px
card: "Sat, Dec 19" in the last column is cut and the page becomes 325 px wide on a 320 px phone. r1: 262 px, fits.
Evidence shots/restore-new-320x568.png, restore.mjs output. Fix: wrap it in the same scroll box, or let its cells wrap.

## 7. Test suites
All on b15a5d5, run from the repo and against a site built into my folder (`node scripts/build-site.js .../site`; the
repo's _site was not written; `git status` clean before and after).

| run | result |
|---|---|
| tests/math-arcade.browser.js, repo, run 1 | FAILED at "derby city: the coach portrait shows on a miss" (line 936) |
| same, run 2 | 688 checks passed |
| same, built site | 679 checks passed |
| tests/math-arcade-audit-visual.browser.js, repo, run 1 | 1156 checks passed |
| same, run 2 | 1156 checks passed |
| same, built site | 1156 checks passed |

- The one failure is a flake in an existing check, not in the product: line 935-936 waits for the phase "retry" and
  in the next statement requires the coach `<img>` to be `complete` with its natural width, without waiting for the
  picture to load. Run 1 ran while my own browser scripts were loading the 4-core machine. The file
  tests/math-arcade.browser.js is byte-identical in 672dfcc and b15a5d5, so nothing was weakened in round 2. A third
  run, alone on the machine, is recorded at the end of this report.
- Judgement of the rewritten tests:
  - R-20: real now (two screenshots per control, own-shadow cannot count, two negative controls). Accepts a
    one-colour ring and tests one control per kind: it cannot see W2-01.
  - R-59: the added check is a genuine rendered-pixel fact (draw calls reduced to solid pixels, with a control that
    the stadium is seen past the edge). It still cannot be shown to fail on old code, because the original defect does
    not reproduce there; the engineer says so. Real test of the present state, not a proof of a fix.
  - R-53 and R-22: real now. A trophy is earned by a first right answer, nothing is injected; R-22 samples the
    transform and opacity six times and times the toast.
  - R-55: real, with a real touch and a negative control; misses the result screen (W2-08).
  - R-24: real for sizes (5 landscape sizes, 3 facts, every miss, negative control; unit test over all 144). Does not
    check that the picture is on screen whole (W2-02).
- Third run of tests/math-arcade.browser.js, alone on the machine: 688 checks passed (3 min 25 s). So 1 flake in 3 repo runs, under load only.

## Verdicts
| id | verdict | note |
|---|---|---|
| V4-05 | VERIFIED | 0 split words at 320 to 768 (r1: 722 at 320); labelled focusable scroll boxes; page never scrolls sideways. Side effect W2-09 |
| V4-02 (R-20) | VERIFIED | 813 of 844 controls pass on all four sides with both bands; rest = boxes taller than the screen and W2-01 |
| V1-05 (R-24) | PARTLY | sizes met everywhere but 455x256 (disclosed); but pictures are now cut by the pinned foot on 844x390 and 568x320 (W2-02) |
| V4-01 | VERIFIED | foot pinned at all sizes but 455x256 (disclosed); no cue without scroll-driven animations (W2-03) |
| V1-06 | VERIFIED | cue is a strip on the foot, no longer over a step |
| V4-07 | VERIFIED | 111 of 112 states clear (r1: 81 covered); leftovers W2-04, W2-05 |
| V4-03 (R-53) | VERIFIED | never over the coach card or a control; hides score chips for about 1 s, harmless; W2-06 for three-line toasts at 320 |
| V4-04 | PARTLY | regular digits 1.41 -> 1.05; bold digits unchanged (1.26); no listed font = round-1 look |
| V2-05 | VERIFIED | |
| V3-04, V3-06 | VERIFIED | 105 wrong plurals -> 0; 72 clipped/wrong lines in real play -> 0 |
| R-55 | PARTLY | all controls 44 px except the result screen's "All 24 answers" summary, 26 px (W2-08) |
| R-22 | VERIFIED (test only was in scope) | test now earns a real toast |
| R-59 | NOT VERIFIABLE HERE | new check is real but the old defect does not reproduce on old code |

## New findings
W2-01 P3 automatic/selected grid cells: focus ring is dark only. W2-02 P2 regression: coach picture cut by the pinned
foot on phones held sideways. W2-03 P3 no "More below" cue without `animation-timeline`. W2-04 P3 without `:has()` the
strip message is clipped at 320/360 and still covers the bar. W2-05 P3 455x256 + strip: bottom key row cut 7 px;
320x256: "Ready?" under the strip. W2-06 P3 three-line toast reaches the coach's first line at 320. W2-07 P2 (existed
before, not in the register) quiz keypad below the fold at 320x568 and on all phones held sideways. W2-08 P3 result
summary 26 px. W2-09 P3 regression: restore table cut at 320 px. Flaky existing check at math-arcade.browser.js:936.

## Not tested
Real phones/tablets, Safari, Firefox (fallbacks were imitated by removing the CSS rules, not run in those browsers), a
real screen reader, a device with no voice and a device with none of the listed fonts (both imitated), the GO key's and
skip link's focus ring, touch scrolling of the coach card (mouse wheel only), print from a phone-width page, r1 print.
