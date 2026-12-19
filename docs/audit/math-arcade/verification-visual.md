# Independent verification: layout, scene and accessibility presentation (verifier "visual", prefix V4-)

Baseline (old): commit 1fc7149, copy in `old/`. New: commit 672dfcc in /home/user/study-scoop. Headless Chromium, fresh
profile per run, synthetic data, deviceScaleFactor 1. All scripts, logs and screenshots are in
`(working folder) verify/visual/` (scripts `*.mjs`/`*.py`, logs `*-old.log`/`*-new.log`,
screenshots `shots/`, `focus/`, `contrast/`, contact sheets `sheets/`, sweep `sweep-old/`, `sweep-new/`).

(This file is written incrementally; sections below are added as each finding is finished.)

## Part 1: verdict per finding

### R-14 + R-72 short viewports: VERIFIED, with one remaining gap (V4-01)
- Ran `short.mjs old|new` (three games, ask / first miss / second miss, at 568x320, 480x320, 512x384, 455x256, 320x256
  plus my extra sizes 683x384, 640x300, 440x300, 439x300, 600x480, 600x481, 400x480, 700x300, 844x390), `short2.mjs`,
  `t3.mjs` (real touch drag, wheel, keyboard).
- Old (`short-old.log`): 568x320 stage 25 px, coach box 16 px; 480x320, 512x384, 455x256, 320x256 stage height 0 and
  3 to 9 pad keys off-screen with no scrolling (455x256: only 1, 2, 3 reachable). Reproduced.
- New (`short-new.log`, `sheets/short-new-a.png`, `sheets/short-new-b.png`): at every size the stage is 204 to 426 px
  tall, every key, Pause, Sound and Hear is reachable (320x256 by page scroll) and at least 44 px, none is covered.
  A full question was answered with real key events after scrolling at each size.
- Extra cases: the breakpoints 439/440 px wide and 480/481 px high switch layouts cleanly. Touch drag
  (Input.dispatchTouchEvent), mouse wheel and ArrowDown on the focused card all scroll the coach card.
- Remaining gap, new finding V4-01 (below): in the two "too small" layouts (height at most 480 px in portrait or
  under 440 px wide; and height at most 300 px on its side) the coach's foot is no longer pinned, so the first view of
  the coach hides the last step, "Now type it" and Hear, and the "More" cue is not on screen.
- Regression test (tests/math-arcade-audit-visual.browser.js "R-14 + R-72"): measures real boxes; fails on old. Fair.

### R-19 contrast: VERIFIED
- `contrast.mjs` + `contrast.py`: each text is photographed with and without its glyphs (color made transparent), the
  rendered text color is taken from the glyph cores and compared with every pixel behind the text.
- Old: hero kicker median 3.0 to 3.3 (min 1.7), note 3.2 to 3.5, meter label 2.7 to 3.4, small green button 3.30,
  locked trophy text rendered (121,131,146) = 3.84. Reproduced.
- New, 390 px and 1366 px, fresh and with data: kicker 10.5 to 10.8 (min 9.5), note 13.4 to 13.7, meter 16.6 to 17.0,
  plan line 14.8 to 15.6, small green button 5.02 (shop prices and assessment Start), locked trophy name 17.85 and
  description 7.1 to 7.6. Nothing under 4.5. Disabled price buttons 2.10 (was 1.81; exempt, still hard to read).
- Regression test: computed from styles, worst case over white and black; fails on old. Fair (not pixel based).

### R-22 reduced motion: VERIFIED
- `motion.mjs old|new`: a real trophy ("First Hit") is earned by answering in Racers and Derby; toast and banner are
  sampled every 90 ms for 6 s and again two questions later, in four set-ups.
- Old: device setting: toast still opacity 1 after 12 s (never leaves); in-app "Less motion": banner runs the `pop`
  scale animation (5 to 10 distinct transforms). Reproduced.
- New: device setting and in-app setting: banner and toast use `show-still`, transform `none` throughout, banner gone
  at about 1.5 s, toast visible 1.0 to 3.5 s and opacity 0 afterwards. Device setting + "full motion" chosen in the
  arcade: lively animation, as designed. No setting: unchanged.
- Regression test: adds the class by script instead of earning a trophy, but reads real computed animation and waits
  for the toast to leave; fails on old. Acceptable.

### R-28 / R-65: see the Racers section after R-66

### R-20 focus ring: PARTLY (see V4-02)
- `misc.mjs focus`: real Tab key presses on home, settings, rewards, assessment, quiz, dashboard, play, coach, pause,
  daily intro and game chooser; the focused control is photographed at 2x (`focus/new-*.png`, `sheets/focus-new.png`).
- Old: one 4 px yellow outline everywhere. Reproduced (yellow on white).
- New: the rule is `outline: 3px yellow` plus `box-shadow: 0 0 0 2px ink, 0 0 0 8px ink`. The dark band shows only on
  controls that have no box-shadow of their own: sliders, checkboxes, links, the "For Grown-ups" tile, dashboard cells,
  the Sound and Pause buttons. Every `.btn`, `.btn-go`, `.btn-small`, `.key` and `.game-card` sets its own
  `box-shadow` (the 3 to 7 px "pressed" edge), which replaces the focus shadow. Measured computed styles while focused
  with the keyboard: shop price button `box-shadow: rgb(22,101,52) 0 3px 0 0` only; assessment Start, quiz keys,
  coach "Hear it", pause "Keep playing", intro "Play ball!", daily game cards: the same, no ink band.
  So on white screens most buttons still get a yellow-only ring (1.3:1 against white), and it is now 3 px, not 4 px.
- Regression test judged: weak. It reads the list of colors in `outline-color` + `box-shadow` and passes when any of
  them has 3:1 against the page. For a `.btn` the dark color it finds is the button's own drop edge, not a focus
  ring, and the "two colors" check on rewards passes because the third Tab stop there is a link, not a button. It
  cannot fail for the controls that are still wrong.

### R-23 safe-area insets: VERIFIED
- `misc.mjs safe` with Emulation.setSafeAreaInsetsOverride: landscape 844x390 (left 47, right 47, bottom 21),
  portrait 390x844 (top 47, bottom 34), and my extra case landscape with a left inset only; 16 screens each; every
  visible control, heading, chip, question line and coach card is compared with the safe box.
- Old: Pause at x 8 to 48, study bar links at x 25 and right edge 819, Back, Print, quiz "Save and leave" at x 25 and
  y 12, coach card and Hear at x 8 to 29, question line right edge 834, pause "Save and leave" below the screen.
  Reproduced.
- New: nothing is outside the left, right or top insets on any screen in the three set-ups (`misc-new.log`, lines
  "safe"). One leftover, cosmetic: in landscape play the "Free play" progress strip sits 8 px from the bottom
  (y 355 to 382 with a 21 px bottom inset); it is not interactive.
- Regression test: measures boxes under the same override; fair.

### R-50 banner vs fact sign: VERIFIED
- `misc.mjs racers`, screenshots 380 ms after a right answer at 390x844, 768x1024, 844x390, 1366x768, 320x568
  (`sheets/racers-hit.png`). Old: "TURBO BOOST!" drawn across the yellow sign at 390 and 768 (unreadable). New: the
  sign is taken down while the banner shows and is back for the next question, all sizes.
- Side effect to know: the question is not in the scene for about 1.3 s after each answer (it is still in the dock).

### R-58 "YOU" marker: VERIFIED
- Same screenshots: a yellow "YOU" tag with a pointer sits over the learner's car at every size, also in the round
  screenshots of the e2e runs. On a 320 or 390 px phone the tag is about 9 px tall text; readable, small.

### R-53 toasts above the coach: VERIFIED, small leftover (V4-03)
- `misc.mjs toast`: a real "Trophy: First Hit" is earned, the next question is missed at once, and the screen is
  photographed while coach and toast are both up (`sheets/toast-new.png`, `shots/toast-*`).
- Old: toast at the bottom of the stage, behind the dimmed coach layer / under the card (390: y 442 to 482 behind the
  overlay; 844x390 and 320x568: inside the card's box, hidden).
- New: toast is drawn on top, at the top of the stage, fully readable at 390x844, 1366x768, 844x390, 320x568, 568x320.
- Leftover: at 844x390, 320x568 and 568x320 the toast lies over the top of the coach card for its 2.6 s and covers the
  coach's first line ("Nice shot. Here is a way to think about it."). The strategy title and steps stay readable.
- Regression test: injects the toast by script and compares z-index and boxes; it does not earn a trophy. Fair.

### R-59 portrait framing: NOT VERIFIABLE HERE (the old defect did not reproduce; new is fine)
- `derby.mjs frame`, `pitch.mjs`: four stadiums at 360x740 and 390x844, at rest and during the pitch
  (`sheets/frame-390.png`, `sheets/pitch-right-edge.png`).
- Old: in my runs the pitcher is fully inside the right edge in all four stadiums at both sizes, at rest and in the
  throwing frame (closest: Sandlot at 390). I could not reproduce the cut-off pitcher the auditor reported.
- New: the view moved 6 to 28 scene units; batter and pitcher are fully in view in all eight cases.
- Pre-existing, unchanged: in City Park, Friday Night Lights and Champions Dome the white fact tag over the ball
  covers the pitcher's face while the ball waits.
- Regression tests (browser and unit): they compare `view` with `players`, a span that comes from the same formula the
  camera uses, so "centered" is true by construction; no pixel of the pitcher is looked at. Weak.

### R-61 swing frame 2: VERIFIED (cosmetic note)
- `derby.mjs pose`: four jerseys x two bats, frames 0 to 3 at 1366x768, cropped and doubled (`sheets/pose2-wood.png`,
  `sheets/pose2-gold.png`).
- Old: blue, green, gold: the bat lies low behind the body, its handle 30 to 40 px from the fists. Reproduced.
- New: the bat is drawn in front, with its knob on the fists, for all four jerseys. Note: the handle is painted over
  the hands (the fists do not wrap it), which reads as "held" at game size.
- Regression test: reads canvas pixels along the handle for the red grip tape; real, fails on old.

### R-66 helped-answer ball path: VERIFIED
- `derby.mjs ball`: miss, then the right answer; ball position traced every frame (Sandlot and Dome).
- Old: ball re-appears at x 233 (Sandlot; batter stands at about 380, plate 590) and flies through the batter.
- New: a new pitch from the pitcher's hand: x 773 down to 626 (Sandlot), 756 to 720 (Dome); the lowest x while the
  ball is shown is at the hitting zone, never behind the batter.

### R-28 Racers free-play round ends with the race: VERIFIED for free play; daily still ends mid-race; one cheap win (V4-06)
- What I ran: `racesim.mjs` (the real `scene-racers.js` of each commit driven in Node over all 1024 miss patterns of a
  10-question round, relaxed and arcade pace, slow and fast answers, resumed rounds, daily of 29 questions) and
  `e2e.mjs` (the browser, pad clicks and real key events, rounds with 0 to 10 misses, read from the screen and from
  saved data). Logs: racesim-old.log, racesim-new.log, e2e-old.log, e2e-new.log.
- Old (reproduced): with 0 misses the race is over at question 9 and question 10 starts a second race that is thrown
  away; with misses at Q3 and Q7, or 3 misses, the end screen says "Place 1st, Wins 0". In the simulator the round
  ends on a finished race only for 0 to 1 misses.
- New: in all 1024 patterns, both paces, any answer time, the race is over exactly on question 10. Browser, 11 rounds:
  0 to 5 misses "YOU WIN THE RACE!", Place 1st, Wins 1, saved `counters.wins` 1, Checkered Flag trophy;
  6 to 7 misses 2ND PLACE, 8 to 9 3RD, 10 misses 4TH, Wins 0; tiles always match the banner.
- Does an all-right child always win at relaxed pace? Yes (1150 against the best rival's 792), also after a resumed
  round. Up to 4 misses always win; 5 misses win in 6 of 252 patterns; 6 or more never.
- Arcade pace with slow correct answers: 20 s per answer, all right: wins, but by 6 units of 1150 (1150 vs 1144).
  With one helped answer at 20 s the child never wins (2nd or 3rd). At 15 s one miss wins in 4 of 10 positions.
  A round resumed after a reload (streak back to 0) at 20 s per answer, all right: 2nd or 3rd place. So at arcade
  pace a slow but perfectly accurate child can lose; arcade pace is opt-in, so I rate this P3 (V4-08).
- Daily challenge: races end every 10 questions (wins shown at Q10 and Q20 in the browser); a 29-question short
  challenge ends 9 questions into the third race, which is dropped without a word. The engineers documented this;
  the done screen of the daily does not show Place/Wins, so nothing untrue is shown.
- Attack that worked (V4-06, P3): miss 9 questions, reload before question 10, answer it right: the scene is rebuilt
  with every car at the start, the one right answer puts the child ahead, "YOU WIN THE RACE!", Wins 1 is saved and
  the Checkered Flag trophy is awarded (e2e-new.log, line "9 misses, then reload"). Same cause in the simulator:
  a resumed round keeps `left` but not the race positions.
- Engineers' tests: unit test covers 0 to 10 misses, the old failure, resumed round, daily and second race: good.
  Browser test plays two full rounds from the screen: good. Neither covers the reload reset above nor arcade pace
  with slow answers.

### R-65 nothing random decides a race: VERIFIED
- Old: the same answers 200 times gave 200 different final positions (rival speed used Math.random).
- New: the same answers give one outcome in 200 runs; the only `Math.random` left in `scene-racers.js` is the turbo
  flame flicker (drawing only). Engineers' test compares repeated runs and stubs Math.random: adequate.

### R-51 game words: VERIFIED
- Old: every game said "Nice swing at it." and "Play ball!". New (e2e-new.log daily lines, real runs): first daily
  button is "Play ball!" (Derby), "Blast off!" (Galaxy), "Start your engine!" (Racers); coach says "Nice shot."
  in Galaxy and "Nice try." in Racers (sweep-new/v390-galaxy-coach1.png, v390-racers-coach1.png).
- Left over (not in the fix): the first trophy is still called "First Hit" in every game. Engineers' test reads the
  real screen: good.

### R-52 digits: VERIFIED, with a side effect (V4-04)
- Old: slashed zero in the reading font next to plain zeros in the heading font. New: plain zero on home, HUD,
  quiz, coach, done screen, dashboard, restore table (sheets/digits.png, sheets/ns-390.png).
- Side effect V4-04 (P3): the digit face is Fredoka at weight 500, the words around it Atkinson at 400, so numbers
  inside sentences look bold ("About 15 to 20 minutes", "0 of 144 facts mastered"); at 11 to 13 px the "4" with its
  open top reads less clearly ("144", "14-day"). Not a blocker; a matter of taste a designer should look at.
- Engineers' test checks the middle of the zero by pixels with a control: good.

### R-54 score chips: VERIFIED
- `misc.mjs hud` (misc2-*.log). Old: 320 px three rows, bar 111 px, labels 12 px; at 360x740 the bar grows from 76
  to 111 px when the star count gets long, which moves the stage. New: bar and stage top identical with 0, 99999
  and 1234567 stars, before and after an answer, in all three games: 59 px (320), 60 (360, 390), 55 (844x390,
  568x320), 58 (768x1024, 1366x768); at most two rows; no chip cut; labels 14 to 15 px, values 15 to 18 px.
- Engineers' test uses 9999 stars only; mine with 7 digits also holds.

### R-55 touch targets: VERIFIED on the play screen; PARTLY for the register's wider list
- Sweep metrics at 8 sizes: no play-screen control under 44 px in new (old: Pause and Sound 40x40 on a phone on its
  side). Still small elsewhere: pause-card checkboxes 26x26 (their labels are larger and clickable), volume slider
  34 px high, dashboard fact links 22 px high, dashboard grid cells 40 px on phones (were 24), assessment plan
  `select` 129x26, the native "Choose File" button.
- Engineers' test covers the play screen only, as the fix does.

### R-62 pause card on a phone on its side: VERIFIED
- `misc.mjs pause` at 844x390, 667x375, 568x320, 740x360, 480x320, free play and daily (with "Switch game").
- Old: overlay content 455 to 554 px in a 320 to 390 px screen; "Save and leave" (and in daily also the volume and
  pace controls) below the screen. New: overlay content equals the screen height in all 10 cases, card inside
  (for example 40..280 of 320), every button in view. Screenshots: sheets/sw-land.png.
- Engineers' test covers three sizes in free play only; daily with the third button also fits.

### R-63 late pictures: VERIFIED for the parts fixed
- `late.mjs`: pictures delayed 4 s, stadium only delayed 4 s, delayed 2.5 s. Old: mound jumps 1075 to 895, hitting
  zone 540 to 619, ball 733 to 636 in the middle of a pitch; home cards blank white. New: nothing moves during the
  first question, the second question uses the pictures; home cards show colored placeholders (sheets/late.png).
- Left as disclosed: when only the stadium is late, the picture batter stands on the drawn field for one question.

## Part 2: regression sweep of the whole app (new code, compared with old)

### What was run
- `screens.mjs`: 41 screens x 8 sizes (320x568, 360x740, 390x844, 844x390, 768x1024, 1024x768, 1366x768, 1920x1080)
  on old and on new: 328 screenshots each in `sweep-old/` and `sweep-new/`, layout numbers in `metrics-*.json`,
  old/new differences in `sweep-metrics.txt`. Screens: home (fresh, returning), each game asking / typed / after a
  hit / coach first and second miss (Derby also third) / pause, daily choose / intro / second intro / break /
  quick check / done, assessment (start, quiz, in progress, result, result open), timed round (gate, running),
  rewards (fresh, rich), dashboard (plain, fact detail, tools), settings.
- `newscreens.mjs`: the new screens at the same 8 sizes (`newscreens/`, 64 screenshots): damaged-data recovery,
  "open in another tab", restore confirmation, storage full (in play and on home), "could not start" (a module
  that fails to load), and a picture list that never answers.
- `gal.mjs`: every unlockable look in play, old and new (`gal-old/`, `gal-new/`): 4 stadiums with 4 bats and 4
  jerseys; 4 ships x 5 sectors; 4 cars x 4 paints over the 4 tracks; phone, phone on its side, desktop (Racers:
  phone and side), plus the moment after a hit on the phone.
- `e2e.mjs`: complete rounds with real input at 390x844: one free-play round of 10 per game with real key events,
  one complete short daily challenge per game (29 questions, 3 parts, 6-question Quick Check, done screen).
- Both sweeps, the new-screen run and the complete rounds ended with 0 console errors and 0 failed requests.

### Results
- No page scrolls sideways on any new screen at any of the 8 sizes. No clipped or overlapping control found on the
  screens viewed (contact sheets in `sheets/`: sw-v320, sw-v390-a/b/c, sw-land, sw-tab, sw-tabl, sw-desk, sw-hd,
  ns-320, ns-390, ns-land, ns-desk).
- Complete rounds (e2e-new.log): Derby 10 questions "8 of 10", Runs 20, HR 8; Galaxy 10 questions, Sector 2,
  Blasted 10; Racers 10 questions, YOU WIN, Place 1st, Wins 1; saved sessions match the screen. Daily, each game:
  29 game questions + 6 check questions, "Challenge complete!", Questions 29, Right on the first try 28, Quick
  Check 6 of 6, +50 star bonus, "Challenge Accepted" trophy; saved session asked 29, firstCorrect 28, assisted 1.
- New screens: all fit at every size with no sideways scroll; texts are plain and calm ("Nothing has been erased",
  "Play here instead", "Replace the progress on this device?" with a file/device comparison table).
  The recovery screen and the restore box use the browser's own small "Choose File" button (about 22 px high).
- Rewards shop on tall full-page screenshots shows grey track swatches: the same in old and new (pictures below
  the fold load lazily; they appear when scrolled to). Not a regression.

### Regressions and new defects found in the sweep
See V4-05 (phone dashboard tables) and V4-07 (storage-full strip covers the top of the HUD) below.
- Unlockable looks (`gal.mjs`, 144 screenshots per commit, 0 errors): all 4 stadiums/bats/jerseys, 4 ships in all 5
  sectors, 16 car/paint combinations over the 4 tracks draw correctly on phone, phone on its side and desktop;
  nothing clipped or misaligned; no look is worse than old (sheets/gal-derby-new.png vs gal-derby-old.png,
  gal-galaxy-new.png, gal-racers-new.png, gal-racers-wide.png, gal-racers-old.png). Unchanged from old: in City,
  Night and Dome on a phone the small fact tag sits over the pitcher's head; the four race cars overlap at the start.

## New defects and regressions

| Id | Sev | What | Repro | Evidence |
|---|---|---|---|---|
| V4-05 | P2, regression | Phone dashboard (320 to 390 px): the "Plan, day by day" and "Day by day" tables are squeezed into the screen by `.dash { overflow-wrap: anywhere }`; column headers break letter by letter ("Prac/tice/d", "Mi/nu/te/s", "In/de/pe/nd/en/t") and numbers split across lines ("108" as "10/8", "144" as "14/4", "100%" as "10/0%"). Old scrolled sideways with whole numbers. A split number in a progress report can be misread. | Seeded progress, `#/grownups` at 390x844 | sweep-new/v390-dash.png, sweep-old/v390-dash.png, sheets/dash390.png, sheets/digits.png |
| V4-02 | P2 | R-20 focus ring is two-tone only on controls without their own shadow. `.btn`, `.btn-go`, `.btn-small`, `.key`, `.game-card` keep their own `box-shadow`, so on white cards the ring is the 3 px yellow outline alone (about 1.3:1 against white): shop price buttons, assessment Start, quiz keys, coach "Hear it", pause "Keep playing", intro "Play ball!", daily game cards. | Tab to those controls | focus/new-*.png, sheets/focus-new.png, misc-new.log |
| V4-01 | P3 | In the smallest layouts (height up to 480 in portrait or width under 440: 320x480, 360x480, 400x480, 439x300, 320x256; and 455x256) the coach's foot is not pinned: the first view hides the last step, "Now type it" and "Hear it" with no "More" cue. Everything is reachable by scrolling. | Miss once at 400x480 | shots/short2-400x480-coach2.png, sheets/short2.png |
| V4-03 | P3 | A trophy toast now sits on top of the coach and covers its first line for about 2.6 s at 844x390, 320x568, 568x320. | Earn a trophy on a helped answer | sheets/toast-new.png |
| V4-04 | P3 | New digit face is heavier than the text around it; numbers in sentences look bold, small "4" reads less clearly. | Home, dashboard | sheets/digits.png |
| V4-06 | P3 | Racers: reloading in the middle of a free-play round puts every car back at the start but keeps the question count; 9 misses, reload, one right answer gives "YOU WIN THE RACE!", Wins 1 saved, Checkered Flag trophy. | `e2e.mjs` "9 misses, then reload" | e2e-new.log |
| V4-07 | P3 | The new "Not saving: this device is out of room" strip is fixed at the top and covers the top of the play screen: half of the Pause and Sound buttons at 390 px and wider (28 px), and at 320/360 px (two lines, 49 px) the Pause button and the whole first row of chips (stars, streak, goal). Taps pass through, so Pause still works, but the child cannot see it. It also covers the "Math" back link and "Study Scoop Home" on home. | Make localStorage full, answer a question | newscreens/storage-full-play-320x568.png, -390x844.png, strip.mjs output |
| V4-08 | P3 | Racers at arcade pace: a child who answers everything right but slowly (20 s each) wins by only 6 units of 1150; with one helped answer never wins; after a resumed round finishes 2nd or 3rd with all answers right. Arcade pace is opt-in. | racesim.mjs | racesim-new.log |

Observations, not defects: on a phone on its side with a notch the non-interactive "Free play" progress strip sits
inside the 21 px bottom inset; a disabled shop price has contrast 2.10 (was 1.81; disabled controls are exempt).

## The engineers' regression tests in my area
- Strong (read real screens or real scene code, would fail on old): R-14/R-72, R-19 (pixel contrast), R-23, R-28
  (unit and browser), R-65, R-50/R-58 (pixels), R-51, R-52 (pixels with control), R-54, R-62, R-63, R-66.
- Weak: R-20 counts the button's own shadow color as the dark ring and its third Tab stop on Rewards is a link,
  so it passes while V4-02 exists. R-59 compares the frame with a span computed from the same formula (cannot
  fail). R-53 and R-22 inject a toast rather than earning one. R-55 looks at the play screen only.
- Changes to the older test files that I read are legitimate (none loosened in my area).

## Decisions worth a second look for a third grader
- Mastery rule constants are unchanged (3 independent, 2 days, 1 mixed, consecutive) and the review intervals are
  unchanged ([0,1,2,4,7,14]). Flagged as required: two behaviours around them did change on purpose (MATH-06):
  the review level now rises at most once a calendar day, and a free-play answer earns "mixed" credit only when the
  previous question was a different fact (`engine.js` `sameDayRepeat`, `freeMixed`). The coordinator should confirm
  the math verifier covered these.
- Racers: 5 helped answers out of 10 can still be "YOU WIN THE RACE!". Kind, but a win then says little.
- Daily challenge in Racers ends in the middle of the third race with no word about it.
- "First Hit" trophy name appears in Galaxy and Racers.

## Not tested
- Real phones and tablets, Safari and Firefox (everything ran in headless Chrome with emulated sizes and insets).
- Screen readers. Visible scrollbars (the harness hides them), so "is it obvious the coach scrolls" rests on the
  "More" cue alone.
- Real OS-level text scaling, forced colors, print.
- The 1920x1080 and 1024x768 sweeps were viewed as samples (12 and 8 screens), the other sizes more fully; the
  numeric layout checks cover all 328 screens.
