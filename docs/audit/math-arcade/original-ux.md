# UX / responsiveness / accessibility / artwork audit: Study Scoop Math Arcade

Auditor area: child UX, responsive layout, accessibility, artwork integration. Read-only on the repository. All evidence is in
`/tmp/claude-0/s/032174224354/scratchpad/audit/ux/` (scripts `*.mjs`, screenshots `shots/`, unlockables `gal/`, contact sheets `sheets/`,
raw metrics `metrics-*.json`, logs `a11y-out.txt`, `a11y2-out.txt`, `blob.log`). Headless Chromium, fresh profile, synthetic data only, deviceScaleFactor 1.

## Summary

29 defect findings: P0 0, P1 1, P2 12, P3 16, plus 1 scope note (UX-30). No browser console errors or failed requests in any run.
The most important: the coach (the teaching step after a wrong answer) is cut off on small phone viewports, so the
strategy, the revealed answer and "Hear it" are hidden inside a tiny scrolling box.

| ID | Sev | Title |
|---|---|---|
| UX-01 | P1 | Coach panel cut off on small phones (375x553, 360x560, 360x612, 320x568): strategy steps, revealed answer and "Hear it" hidden |
| UX-02 | P2 | Play screen collapses on short viewports outside the landscape rule (568x320, 512x384, 455x256, 320x256): no scene, coach invisible, keypad rows unreachable |
| UX-03 | P2 | Midnight City track draws a solid black half-disc in the sky (NaN in `eraseDisc`) |
| UX-04 | P2 | Dialogs are not modal: focus leaves them, Escape stops working, Settings stays on top of a game or another screen |
| UX-05 | P2 | A focused number-pad key cannot be pressed with the keyboard (Space does nothing, Enter submits instead) |
| UX-06 | P2 | "Skip to the arcade" link navigates to Home (hash router treats `#arcade` as a route) |
| UX-07 | P2 | Assessment / Quick Check / timed round: a new question is not announced to screen readers and cannot be heard |
| UX-08 | P2 | Text contrast below WCAG AA: home hero text over the picture, small green buttons, locked trophies |
| UX-09 | P2 | Focus ring is yellow on white/light screens (about 1.3:1): nearly invisible on quiz, rewards, assessment, dashboard, dialogs |
| UX-10 | P2 | Derby stadiums are mirrored at both sides on any stage wider than 16:9, including 1366x768: twin spectators, trees, light towers |
| UX-11 | P2 | Reduced motion: toasts never go away; the in-app "Less motion" setting does not calm the CSS banner animation |
| UX-12 | P2 | Safe-area insets ignored left/right/top although `viewport-fit=cover` is set: Pause sits under the notch in landscape |
| UX-13 | P2 | Coach pictures on phones: labels 6 to 10 px tall, picture about 75 px wide |
| UX-14 | P3 | Dashboard on phones scrolls sideways as a whole, settings text and buttons clipped; page over 8,000 px tall |
| UX-15 | P3 | Racers: "TURBO BOOST!" banner drawn over the fact sign (portrait phone and tablet) |
| UX-16 | P3 | Baseball wording in the space and racing games ("Play ball!", "Nice swing at it") |
| UX-17 | P3 | Body font has a slashed zero; child-facing numbers such as "10 x 7 = 70" and "0 of 144" show it |
| UX-18 | P3 | Trophy / mastered / goal toasts are hidden behind or under the coach panel |
| UX-19 | P3 | HUD chips wrap to 2 or 3 rows and re-wrap mid-game, resizing the scene |
| UX-20 | P3 | Touch targets under 44 px (landscape Pause/Sound 40, "All answers" 26, plan select 26, file input 27, dashboard cells 24, fact links 22) |
| UX-21 | P3 | Small text: chip labels 12 to 13 px, dashboard tables 13 px, cell marks 11 px |
| UX-22 | P3 | When the coach reveals the answer, the live region still announces the unsolved steps ending in "?" |
| UX-23 | P3 | Page title never changes; Results has two h1; focus drops to body when a game starts |
| UX-24 | P3 | Child clarity: no marker for "your car"; round-goal chip unexplained; "question 29 of 29" when only the Quick Check is left |
| UX-25 | P3 | Portrait framing: pitcher cut by the right edge (City Park, Champions Dome); bottom-lane car under the progress bar; ship tail on the left edge |
| UX-26 | P3 | "Hear the question" button removed in landscape phone layout |
| UX-27 | P3 | Swing frame 2 of 4: bat handle does not meet the hands for the blue, green and gold jerseys |
| UX-28 | P3 | Pause dialog needs scrolling in landscape phone to reach "Save and leave" |
| UX-29 | P3 | "For Grown-ups" has no gate: a child reaches "Erase all progress" (two taps) |
| UX-30 | scope | Division is not implemented (documented as not built) |

---

## Findings

### UX-01 (P1) Coach panel cut off on small phones
- Feature: coach after a wrong answer, all three games, portrait phones.
- Expected: the strategy title, picture, all steps, "Your turn / Now type it" and "Hear it" visible without scrolling, or an obvious way to see them.
- Actual: the coach lives inside the stage (`.coach { position:absolute; inset:0 }` in `.stage`). On a phone the HUD (76 to 111 px) and the dock (about 323 px) leave a stage of 139 to 213 px, but the card needs 193 to 255 px. The card becomes a scroll box with no visible scrollbar or hint. After a second miss the revealed answer ("So 7 x 8 = 56", "Now type it") is below the fold; the third-miss message says "Type the answer you see" while no answer is on screen.
- Measured (`small.mjs` output; stage height / card content height vs visible height / what is visible):

| Viewport (typical device) | Stage | Coach content vs box | Final step | "Now type it" | Hear it |
|---|---|---|---|---|---|
| 375x553 (iPhone SE 2/3 in Safari) | 151 px | 208 to 249 vs 127 | hidden | hidden | hidden |
| 360x560 | 161 px | 193 to 246 vs 137 | hidden | hidden | hidden |
| 360x612 (360x740 phone with browser bars) | 213 px | 193 to 246 vs 189 | visible | hidden | hidden |
| 320x568 | 139 px | 204 to 255 vs 115 | hidden | hidden | hidden |
| 384x512 (768x1024 tablet at 200% zoom) | 109 px | 197 to 251 vs 85 | hidden | hidden | hidden |
| 390x664 (iPhone 12-15 in Safari) | 260 px | fits, except Galaxy 9x6 first strategy 252 vs 236 | visible | visible | visible |
| 390x844, 360x740 (no browser bars) | 341 to 440 px | fits | visible | visible | visible |

- Repro: viewport 375x553, `#/play/derby?facts=7x8`, type 1, GO; then 1, GO again.
- Evidence: `sheets/small.png`, `shots/sm-se2-derby-coach1.png`, `sm-se2-derby-coach2.png`, `sm-a360b-racers-coach2.png`, `shots/v320-derby-coach1.png`, `sheets/v320-play.png`; `metrics-v320.json` (COACHSCROLL).
- Root cause: `arcade.css` `.coach`/`.coach-card { max-height:100%; overflow:auto }` sized to the stage; the existing test (B-W) checks 360x740 and 390x844 full-height viewports only, which are taller than what a phone browser shows.
- Recommended: on narrow screens let the coach cover stage + question area (or the whole screen above the keypad), or collapse the keypad/shrink the dock while coaching; at minimum drop the picture beside the steps and guarantee the try line and final step are in view (scrollIntoView). Add tests at 375x553 and 360x560.

### UX-02 (P2) Play screen collapses on short viewports that miss the landscape rule
- Feature: play layout; WCAG 1.4.4 (200% zoom) and 1.4.10 (reflow).
- Expected: usable at 200% zoom on supported devices and on small landscape phones.
- Actual: the side-by-side layout needs `max-height:520px and min-width:600px`. Short viewports narrower than 600 px get the portrait stack: 568x320 leaves a 25 px stage and a 16 px coach box; 512x384 (1024x768 at 200%), 455x256 (1366x768 at 300%) and 320x256 (400%) leave no stage at all, the coach card is 24 px tall behind the dock, and the dock is taller than the screen with `overflow:hidden` on body, so at 455x256 only keys 1 to 3 are reachable (GO, 4 to 9, 0 are off-screen with no scrolling). 683x384 (1366x768 at 200%) works.
- Repro: viewport 512x384, `#/play/derby?facts=12x12`, answer wrong: nothing visible changes.
- Evidence: `a11y2-out.txt` lines "ZOOM ..." (stage null, dock bottom 413 > 256), `sheets/zoom.png`, `shots/zt200-coach1.png`, `shots/z300-ask.png`, `shots/sm-se1land-derby-coach1.png`.
- Root cause: `.play { position:fixed; grid-template-rows:auto minmax(0,1fr) auto }` gives the stage whatever is left (possibly 0); the landscape media query excludes widths under 600 px.
- Recommended: choose the side-by-side layout by aspect/height alone (for example `max-height:520px and orientation:landscape`), give the stage a minimum height and let the dock shrink (smaller keys, 6-column pad), and allow scrolling as a last resort.

### UX-03 (P2) Midnight City: black half-disc in the sky
- Feature: Multiplication Racers, Midnight City track (450 stars).
- Expected: the second moon is removed cleanly from alternate repeats.
- Actual: a solid black half-circle about 100 scene units in radius is painted in the sky, next to a sliver of moon. Visible at the start of every race on wide screens (1366x768: pure-black area 5,139 px at x 72 to 134; 1920x1080 same) and drifting through on a phone and tablet (390x844: enters at the right edge after about 31 s; 768x1024: after 30 s, 3,992 px).
- Repro: equip `track-city`, open `#/play/racers` at 1366x768.
- Evidence: `sheets/city-blob.png`, `sheets/racers-tracks-hd.png`, `gal/racers-city-*.png`, `shots/blob-desk-city.png`, `shots/blob-v390-city.png`, `blob.log`. Desert (the other `once` track) shows no black area in 90 s.
- Root cause: `assets.js:170-185 eraseDisc` with `TRACKS['track-city'].once = [1410,172,100]` (`scene-racers.js:27`). `stripOf` makes the strip `2 x (1600-160) = 2880` px wide and erases a disc centered at `1440+1410 = 2850`, so the disc (2750 to 2950) runs past the canvas edge. `avg(b + 3, y)` then samples no pixels (`n = 0`), returns NaN, and `Math.round(NaN)` stored in the pixel array is 0: black. The moon also straddles the 160 px cross-fade zone, so part of it survives.
- Recommended: clamp the right sample column to the canvas (or wrap to the strip start), guard `n === 0`, and handle a landmark that lies in the blend zone. Add a pixel test for pure-black sky on every `once` track.

### UX-04 (P2) Dialogs are not modal
- Feature: Settings, part intro, Pause/Break, timed "Ready?" dialogs; keyboard and screen-reader use.
- Expected: `aria-modal="true"` dialogs keep focus inside, Escape closes, the dialog goes away when the screen changes.
- Actual (a11y.mjs / a11y2.mjs):
  - Tab leaves every dialog into the page behind it (Settings: 6th Tab reaches body, then the nav links and game cards; intro: 1st Tab; pause: 5th Tab reaches Pause, Sound, pad keys).
  - Settings: once focus is behind the dialog, Escape no longer closes it (the key handler is on the dialog element).
  - With Settings open, Enter on a game card behind it starts the game with the Settings dialog still covering it (`shots/a11y-settings-over-game.png`).
  - Browser Back with Settings open changes the screen but the dialog stays on top (`shots/a11y-settings-after-back.png`); opening Settings again stacks a second dialog whose radio buttons share names with the first, so one set shows nothing selected (`sheets/focus.png` top).
- Root cause: `app.js settingsDialog` appends the overlay to `document.body`, never removes it on route change, listens for Escape on the dialog only; no dialog traps focus or makes the background inert.
- Recommended: use `<dialog>.showModal()` or set `inert` on the rest of the page, trap Tab, listen for Escape on window, remove the dialog in `screen()`/`route()`.

### UX-05 (P2) Focused number-pad keys do not work from the keyboard
- Feature: number pad in games and assessments (keyboard-only, switch access).
- Expected: Space or Enter on a focused key presses that key.
- Actual: with focus on key "5": Space gives input "" (nothing); Enter gives input "" and is treated as GO. Typing digits directly on a keyboard works.
- Evidence: `a11y-out.txt`: "Space on focused pad key 5 -> input: \"\"", "Enter on focused pad key 5 -> input: \"\" phase: asking".
- Root cause: `play.js onKey` (and the same code in `assess.js`): for a pad button it calls `preventDefault()` on Enter and Space (cancelling the click) and then handles only digits, Backspace and Enter-as-GO.
- Recommended: when `e.target.dataset.k` is set and the key is Enter or Space, call `press(e.target.dataset.k)`.

### UX-06 (P2) Skip link goes to Home
- Expected: "Skip to the arcade" moves focus to the main area of the current screen.
- Actual: on `#/rewards` (same for assess, grown-ups, daily menu) activating it sets the hash to `#arcade`; `route()` does not know the path and renders Home. During play the link is the first Tab stop but Enter is swallowed by the game's key handler, so it does nothing.
- Evidence: `a11y2-out.txt`: "SKIP on rewards -> hash #arcade screen now: home"; `app.js:383-392`.
- Recommended: handle the click in script (`preventDefault(); root.focus()`), or make the router ignore non-route hashes.

### UX-07 (P2) Assessment questions are silent for screen-reader users
- Expected: each new question is announced (the games do this: live region "7 times 8", "Correct. 7 times 8 is 56.").
- Actual: in `runQuiz` the question (`.q-fact`) is not in a live region and is never spoken; after an answer the only announcements are the typed digits (the `output`) and "Saved.". There is no "Hear the question" button in the quiz. A blind or non-reading child cannot take the Quick Check that ends every daily challenge.
- Evidence: `a11y-out.txt`: "quiz: fact 1x5 -> 9x1 LIVE: [q-ans: 9, quiz-saved: Saved.]", "quiz question in a live region? false"; `assess.js:26-44`.
- Recommended: add a polite live region with "Question 7 of 24: 9 times 1" and a Hear button (narration setting respected).

### UX-08 (P2) Contrast below WCAG AA
Computed from styles, and for text over the hero picture from the rendered pixels with the text hidden (`hero.mjs`).

| Where | Text | Ratio | Needed |
|---|---|---|---|
| Home hero note, 19 px regular white over picture | "About 15 to 20 minutes..." | median 3.2 to 3.5, min 2.6 | 4.5 |
| Home mastery meter, 17 px bold white | "0 of 144 facts mastered" | median 2.7 to 3.1, min 2.2 (text shadow helps a little) | 4.5 |
| Home hero kicker, yellow 18 to 24 px bold | "Multiplication facts 1 to 12" | median 2.9 to 3.3, min 1.7 | 4.5 (3 at 24 px) |
| Home plan line, 17 px bold, desktop | "Day 1 of 14..." | median 4.3, 53% of pixels under 4.5 | 4.5 |
| `.btn-small.btn-go` white on #16a34a, 17 px bold | shop prices "150", assessment "Start", "Keep going" | 3.30 | 4.5 |
| Locked trophy description, #475569 at opacity .75 | "Answer 100 facts correctly." | 4.03 | 4.5 |
| Disabled price buttons (opacity .5) | exempt as disabled, but 1.84 is hard to read for the price a child is saving toward | 1.84 | n/a |

- Evidence: `a11y2-out.txt` "CONTRAST ..." lines; hero numbers printed by `hero.mjs`; `shots/hero-notext-*.png`.
- Recommended: darken the hero picture behind text (scrim) or raise its dimming, use #15803d or darker for small green buttons, remove the opacity on locked trophy text.

### UX-09 (P2) Focus ring invisible on light screens
- `:focus-visible { outline:4px solid #fde047 }` everywhere. On the dark play screen it is clear. On white or #f8fafc (quiz, rewards, assessment, results, dashboard, all dialog cards) yellow against the background is about 1.3:1 (WCAG 2.4.11 / 1.4.11 ask 3:1).
- Evidence: `sheets/focus.png` (key 3 focused in the quiz), `shots/a11y-focus-rewards.png`.
- Recommended: two-tone ring (dark inner, yellow outer) or a dark ring on light surfaces.

### UX-10 (P2) Derby stadium mirrored at the sides
- Expected (same class as the earlier reviewer's Galaxy finding, reported as fixed): no mirrored duplicates.
- Actual: `assets.js drawWide` fills the space beside the 16:9 picture with a mirrored copy. The stage is wider than 16:9 at 1366x768 (1366x566), 1920x1080 and 2560x1080. At 1366x768 the seam is 180 px from each edge: the left tree is symmetric about its trunk and two identical men in caps sit side by side; on ultrawide whole stands, light towers (City Park, Friday Night Lights) and banners (Champions Dome) appear twice and the infield chalk forms extra mirrored diamonds.
- Evidence: `shots/desk-derby-ask.png`, `shots/ultra-derby-ask.png`, `sheets/derbyfull2.png`; `assets.js:122-134`.
- Recommended: cover-scale the stadium like Galaxy (crop top/bottom around the field anchors) or extend with a neutral blurred/dimmed fill instead of a mirror.

### UX-11 (P2) Reduced motion: toasts stick; in-app setting incomplete
- With `prefers-reduced-motion: reduce`, `.toast.pop { animation-fill-mode:none; opacity:1 }` and nothing ever clears the toast, so "Trophy: First Hit" (or "7 x 8 mastered!", "Round goal met") stays on the scene for the rest of the round (still opacity 1 two questions and 8+ s later), over the cars/field.
- The in-app "Less motion" setting sets canvas `reduced` but CSS animations are keyed only to the OS media query: banner still runs `pop 1.5s` scale animation.
- Passed: canvas motion does stop (racers scroll delta 0 in 1 s; particles off).
- Evidence: `a11y2-out.txt` "reduced: ..." lines, `shots/rm-racers-next.png`, `shots/rm-racers-q3.png`.
- Recommended: clear the toast on a timer and in `next()`; put a `data-reduced` attribute on `.play` from `reducedMotion(settings)` and key the CSS to it.

### UX-12 (P2) Safe-area insets ignored
- `viewport-fit=cover` is set, but only `.hud` top and `.dock`/`.quiz` bottom use `env()`. Emulated iPhone landscape (insets left/right 47, bottom 21): Pause button at x 8 to 48 (under the notch/rounded corner), HUD padding `4px 8px`, GO key right edge 805 of 844, landscape dock padding `6px 10px` (bottom inset dropped). Menus: Settings gear right edge 819 of 844. With a top inset of 47 (standalone/full-screen portrait) the quiz "Save and leave" starts at y 12 and the Study Scoop bar at y 10.
- Evidence: `misc.mjs` output (in this report: values above), `Emulation.setSafeAreaInsetsOverride`.
- Recommended: add `env(safe-area-inset-left/right)` to `.hud`, `.dock`, `.quiz`, menu containers; top inset to `.quiz` and `.ss-bar`; or remove `viewport-fit=cover`.

### UX-13 (P2) Coach pictures too small on phones
- The array / skip-count picture is the teaching aid, but at 320 to 390 px wide it is drawn about 70 to 110 px wide; its labels ("5 x 8 = 40", "+8", "12 x 11") render 6 to 11 px tall (`metrics-v3*.json` svgTiny). Evidence: `shots/v390-derby-coach1.png`, `v390-derby-coach2.png`.
- Recommended: stack the picture above the steps on narrow screens at full card width, or hide in-picture labels there (the steps repeat them).

### UX-14 (P3) Dashboard on phones
- At 320 to 390 px the wide tables stretch `.dash` (overflow-x:auto on the whole panel) to about 411 px+, so everything scrolls sideways together and settings labels/buttons are clipped ("Start the plan again today (progress..." x 14 to 411 on a 390 screen). Page height exceeds 8,000 px. Evidence: `sheets/v360-dash-crops.png`, `metrics-v390.json` (off:).
- Recommended: wrap each table in its own scroll container.

### UX-15 (P3) Racers banner over the fact sign
- On a correct answer in portrait phone (390) and tablet (768x1024) "TURBO BOOST!" is drawn across the yellow fact sign; both become unreadable for about a second. Evidence: `sheets/v390-play.png` (racers-hit), `sheets/tab-play.png`. Recommended: place the banner below the sign in Racers or hide the sign text during the banner.

### UX-16 (P3) Baseball wording outside Derby
- Daily first intro button is always "Play ball!" (`play.js intro`), confirmed in Math Galaxy; coach encouragement "Nice swing at it." appears in Galaxy and Racers (`strategies.js:143`). Evidence: `misc.mjs` output "galaxy daily intro button: Play ball!", `sheets/v390-play.png` (galaxy-coach1).

### UX-17 (P3) Slashed zero in child-facing numbers
- Body font Atkinson Hyperlegible draws 0 with a slash. Children see "0 of 144 facts mastered", "About 15 to 20 minutes", "To practice next time: 10 x 2", result lists "10 x 7 = 70". Third graders are taught the plain 0. Questions, keypad and coach steps use Baloo 2 (plain 0). Evidence: `shots/v320-home-fresh.png`, `sheets/v390-menus.png`. Recommended: use the display font (or `font-feature-settings` / a plain-zero face) for numbers in child screens.

### UX-18 (P3) Toasts hidden by the coach
- "Trophy: First Hit" appears 0.9 s after a correct answer; if the next question is missed quickly it sits dimmed behind the coach overlay or clipped under the card. Evidence: `sheets/v390-play.png`, `sheets/desk-play.png` (galaxy-coach1).

### UX-19 (P3) HUD chips wrap and shift the layout
- 320 px: three chip rows, HUD 111 px (stage only 139 px). 844x390: a chip wraps to a second row when the star count gains a digit, HUD grows from 48 to 72 px and the scene resizes mid-game (`sheets/land-play.png` galaxy-hit, racers-hit; `small.mjs` ipland stage top 48 vs 72).

### UX-20 (P3) Touch targets under 44 px
- Landscape phone Pause and Sound 40x40; results "All 24 answers" summary 26 px tall; assessment plan select 128x26; restore file input 27 px tall; dashboard grid cells 24x24 on phones; "Facts needing review" links 22 px tall. All number-pad keys are at least 44 px (50 to 56 px typical, 44 in landscape). Evidence: `metrics-*.json` small:.

### UX-21 (P3) Small text
- Game score labels ("Runs", "HR", "Sector", "Blasted", "Place", "Wins") 12 to 13 px; dashboard table text 13 px; grid marks 11 px; at 320 px the in-scene signs (asteroid "12 x 12", scoreboard) are about 10 px because the scene is a 139 px strip.

### UX-22 (P3) Revealed answer not in the live region
- On the second miss the coach shows "So 7 x 8 = 56" but the live region says "Skip count by 8. Count by 8s, 7 times: 8, 16, 24, 32, 40, 48, ?" (`play.js teach`: `live.textContent` uses `s.steps`, not `s.solved`/`s.final`). With narration off a screen-reader user never hears the answer. Evidence: `a11y-out.txt` "LIVE after reveal".

### UX-23 (P3) Document structure
- `document.title` is "Math Arcade - Study Scoop" on every route; the assessment Results screen has two h1 ("Results" and the part label); when a game starts focus is on `body` (previous control removed, nothing focused); after "Round complete" focus is on `main` (fine).

### UX-24 (P3) Child clarity
- Racers: nothing marks which of four cars is the player's (the turbo flame is the only hint); at the start the player's car is partly covered by the orange rival.
- The round-goal chip shows only a target icon and "0/10"; its meaning ("Answer 7 on your own") is in a `title` tooltip and screen-reader text only.
- Home says "You are on question 29 of 29." when all questions are answered and only the Quick Check remains.

### UX-25 (P3) Portrait framing
- City Park and Champions Dome at 390 px: the pitcher is cut by the right edge (`sheets/derbyfull.png`). Racers portrait: the bottom-lane car's wheels are under the progress bar (`sheets/racers-v390.png`). Galaxy portrait: the ship's engine flame touches the left edge.

### UX-26 (P3) No "Hear the question" in landscape phone
- `.hear { display:none }` in the landscape rule; narration still plays automatically if enabled, but it cannot be repeated.

### UX-27 (P3) Swing frame 2
- In the second swing frame the bat is drawn low behind the body for the blue, green and gold jerseys while the hands are together at the chest; the handle ends about 30 to 40 px from the hands. Frames 1, 3 and 4 line up for all four jerseys and all four bats. Evidence: `sheets/derby-blue.png`, `sheets/derby-green-gold.png` (column 2); red is fine (`sheets/derby-red.png`).

### UX-28 (P3) Pause dialog in landscape phone
- At 844x390 the pause card is taller than the screen; "Save and leave" needs scrolling inside the overlay (`sheets/land-play.png`).

### UX-29 (P3) No gate on "For Grown-ups"
- The link is on the child's home screen; the dashboard exposes nickname, plan restart, restore, and "Erase all Math Arcade progress" behind one confirmation tap. Product decision to confirm; a simple gate (hold for 3 s, or a typed sum beyond 12 x 12) is common.

### UX-30 (scope) Division
- The owner's request names multiplication and division facts; the app has multiplication only (documented as not built). Recorded as a scope gap.

---

## What was tested and passed

- Screens captured and looked at (contact sheets in `sheets/`): home (fresh and with data), settings, daily choose / intro / second intro / break / pre-check / Quick Check / completion, three games asking / typed / after a hit / coach 1st, 2nd, 3rd miss / pause, free-play round complete, assessment menu / in progress / quiz / results (open) / timed gate / timed running, rewards (locked and affordable), dashboard / fact detail / tools. Viewports: 320x568, 360x740, 390x844, 844x390, 768x1024, 1024x768, 1366x768, 1920x1080, 2560x1080 (41 screens each, 369 screenshots, `metrics-*.json`), plus 375x553, 360x560, 360x612, 390x664, 568x320, 667x375, 740x360, 384x512, 683x384, 512x384, 455x256, 320x256.
- No horizontal page scroll on any screen at any of the nine viewports (dashboard inner scroll excepted, UX-14). The question line never overflows, including "12 x 12 = 144". The keypad never covers the question; all pad keys at least 44 px.
- At 360x740 and 390x844 full height, 768x1024, 1024x768, 1366x768, 1920x1080, 2560x1080, 667x375, 740x360, 844x390 the coach fits completely (one exception: Galaxy 9x6 at 844x390 needs 25 px of scroll).
- Unlockables in play: Derby 4 jerseys x 4 bats x 4 swing frames (Sandlot) and 3 other stadiums x 4 jerseys x 4 frames at 1920x1080, plus each stadium at 390, 844x390, 768, 2560: feet on the ground, pitcher on the mound, bat in hands in frames 1, 3, 4 (frame 2 see UX-27), no stretching. Galaxy 4 ships x 5 sectors at 1920x1080 and a rotation at 390, 844x390, 768, 2560: backgrounds cover without mirroring or seams, beam starts at each ship's tip (`sheets/galaxy-fire.png`), question readable on every sector. Racers 4 cars x 4 paints x 4 tracks at 1920x1080: wheels in the wells and on the road, drivers and helmets keep their colors; Meadow, Desert, Rainbow backgrounds show no seams in the frames captured (City: UX-03). Rewards thumbnails all load when scrolled into view (the blank ones in full-page screenshots are lazy loading, checked in `lazy.mjs`).
- Accessibility tree (CDP `Accessibility.getFullAXTree`) on 14 screens: every button, link, checkbox, radio, slider, select and text field has an accessible name; dialogs have role and label; progress bar has a label and value; canvas is hidden from the tree and the question / result / coaching are mirrored in a live region during games ("7 times 8", "Correct. 7 times 8 is 56.", strategy text); coach picture SVG has `role="img"` and a description; mastery grid cells have names like "7 times 8: Not started" and `aria-pressed`. `lang="en"`. One h1 per screen except Results.
- Keyboard: every home control reachable in a sensible order with a visible ring on dark backgrounds; Enter opens Settings and focus moves into it; closing with Done returns focus to the gear (read in code, `app.js settingsDialog`; not exercised); digits, Backspace and Enter work in games and quizzes without focusing anything; Escape pauses and resumes; intro, pause and timed dialogs put focus on their main button; route changes move focus to `main`.
- Not color alone: mastery states carry marks, result lists carry check/cross, the assessment mini-grid carries check/cross, equipped items say "Using".
- Timing: nothing times out in practice (Arcade pace idle 24 s: still asking, no miss); the timed round is optional, starts only on a button, and stops when the page is hidden.
- Reduced motion (OS and in-app): scene motion, particles and road scroll stop.
- Rotation during a question keeps the question and resizes the canvas.
- Wording: instructions are short; wrong answers get kind, non-punitive messages and a strategy; the second miss shows the full solution; no dead end found at supported phone sizes other than UX-01/UX-02.

## Not tested, and why

- Real devices, real touch, iOS Safari, Firefox, ChromeOS: only headless Chromium was available. Safe-area and small-viewport results are emulations.
- Real screen readers (VoiceOver, TalkBack, ChromeVox): judged from the accessibility tree and live-region mutations only.
- Actual audio output and speech quality: no sound device.
- Browser text-size-only zoom and Windows high-contrast mode.
- Scrolling backgrounds were sampled (6 frames over about 12 s per track on four viewports, plus a 90 s black-pixel watch on City and Desert); a full period of every track on every viewport was not watched, so a seam outside those frames is possible.
- Jerseys x bats x 4 frames were checked in the Sandlot only; the other stadiums were checked with a rotating bat per jersey (bat placement depends on jersey and bat, not stadium).
- Printing of the dashboard, the second-tab ("stale") screen and the blocked-storage warning were not looked at in this pass.
