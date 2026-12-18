# Math Arcade: handoff for independent audit (D60)

Status: **built and self-audited on branch `feature/math-arcade`; not merged and not published.** Publishing needs the
Product Owner's approval of the pull request (CLAUDE.md, docs/DEPLOYMENT.md).

## 1. Where it is

| | |
|---|---|
| Live URL after the pull request is merged | https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html |
| Entry in Study Scoop | Math > Math Fact Games > Math Arcade (first button) |
| Repository and branch | `bazeocrisy/Study-Scoop`, branch `feature/math-arcade` (commit `caa2578`, pull request https://github.com/bazeocrisy/Study-Scoop/pull/109) |
| Run it now, before merging | `git checkout feature/math-arcade`, `npm run serve`, open the printed address, then `games/math-arcade.html` |

Nothing is live until the merge: this project publishes only from `main`, and only the owner merges.

## 2. What was built

| Area | What is there |
|---|---|
| Shared learning engine | `games/math-arcade/engine.js`: all 144 ordered facts, a record per fact, spaced review, adaptive choice, mastery, session builder, assessment plan and scoring, dashboard numbers. Pure (no page, no storage). |
| Home Run Derby | Stadium, crowd, pitcher, batter, pitched ball carrying the fact, swing, hits and home runs with trails and fireworks, scoreboard, streak bonuses. Unlocks: 4 stadiums, 4 bats, 4 jerseys. |
| Math Galaxy | Ship with a pilot, approaching asteroid carrying the fact, energy blast, explosions, power-up rings, five space sectors with a warp between them. Unlocks: 4 ships, 3 blasters. |
| Multiplication Racers | Four-lane race against three rivals, turbo boosts, race map, finish line, places and wins. Unlocks: 4 cars, 4 paints, 4 tracks. |
| Coach after a miss | Kind acknowledgement, one strategy with a picture, try again; a second miss shows the full solution; the fact returns later and stays due. |
| Start Today's Challenge | Warm-up, Tricky Facts, New Facts, Mix-Up, then a no-hint Quick Check. Any game, switch games mid-way, breaks, resume after a refresh. Standard (about 15 to 20 minutes) or Short (about 8). |
| Assessment ("Show What You Know") | All 144 facts in a random plan of 4, 6, 8 or 12 parts; typed answers; no hints, choices or feedback until the end; untimed; optional 3-minute fluency round; report. |
| Rewards | Stars for correct answers (most for independent answers and streaks), 31 unlockables, 17 trophies. |
| Grown-up dashboard | 12 x 12 mastery grid with per-fact history, mastery %, daily accuracy, independent vs assisted, facts needing review, answer-time trend, daily minutes, sessions, assessment scores, 14-day view, print, backup and restore, two-step reset. |
| Sound | Effects made in the browser (no files), optional question narration and coach narration with the device voice, mute, volume. Everything works with sound off or unavailable. |
| Options | Relaxed pace (no clock, the default) or Arcade pace; less motion (follows the device or set by hand). |

Not built: division (the engine keeps an `op` on every fact and fact ids are open for it), final artwork (see section 8).

## 3. Architecture

One page, `games/math-arcade.html`, loads ES modules from `games/math-arcade/`. No build step, no dependencies, no network.

| File | Job |
|---|---|
| `engine.js` | The learning engine (rules below). The only place that decides right or wrong, independent or assisted, mastery and scheduling. |
| `strategies.js`, `visuals.js` | Coaching strategies worked out from the two factors, and their SVG pictures (array, equal groups, skip counting, turnaround). |
| `store.js` | The one saved object, browser `localStorage` key `studyscoop-math-arcade-v1`. Falls back to memory if storage is blocked. |
| `play.js` | The game table every game shares: question, number pad, keyboard, coach, score chips, pause, timing, the drawing loop. |
| `scene-derby.js`, `scene-galaxy.js`, `scene-racers.js`, `draw.js` | Canvas scenes. They only draw what `play.js` reports; they never judge an answer. |
| `assess.js` | The no-hint quiz used by the Quick Check, assessment parts and the timed round. |
| `dashboard.js` | Grown-up dashboard and printable report. |
| `app.js` | Screens and routes: home, daily challenge, free play, rewards, assessment. |
| `rewards.js`, `audio.js`, `assets.js`, `clock.js`, `dom.js` | Stars, shop and trophies; sound; artwork slots; the (testable) clock; DOM helpers. |

Every game, the Quick Check and the assessment call the same `engine.submit(...)` on the same saved object, so progress is
shared everywhere. The saved object holds `facts`, `days`, `sessions`, `current` (today's challenge), `assessments`, `plan`,
`assessRun`, `profile` (stars, unlocks, trophies, optional nickname) and `settings`.

Privacy: no sign-in, no analytics, nothing leaves the browser. The page carries no child's name; a grown-up may type a
nickname, which stays on the device. A strict Content Security Policy allows only this site's own files.

## 4. Learning rules (all in `engine.js`, `CONFIG`)

**Per-fact record:** attempts, first-try correct, independent correct, incorrect answers, assisted answers, response time
(count, total, last, best), last practiced, next review, review level, consecutive independent successes, the days and mixed
successes of the current run, mastered flag and date, lapses, and the last 40 answers (time, result, ms, game, mixed, answer given).

**Kinds of answer**
- *Independent*: correct on the first try, no coaching shown.
- *Incorrect*: any wrong answer (each wrong try is counted).
- *Assisted*: correct after coaching was shown for that question. Never counts toward mastery. Also applied when a page
  refresh interrupts coaching.

**Mastery** (`CONFIG.mastery`, configurable): at least **3** independent correct answers **in a row**, on at least **2**
separate days, with at least **1** of them in mixed practice. A miss or a helped answer resets the run. A mastered fact
keeps its review dates; a later miss removes mastery (counted in `lapses`) until it is earned again. Set
`consecutive: false` to count totals instead of a run.

**Spaced review:** after an independent answer the review level rises and the next review is 0, 1, 2, 4, 7 or 14 days away.
A brand-new fact answered correctly within 8 seconds starts at level 2. A miss or helped answer returns the fact to level 0, due now.

**Adaptive choice:** facts are sorted into missed (most-missed first), due (most overdue first), new (easier tables first,
order 1, 2, 10, 5, 11, 3, 4, 6, 9, 7, 8, 12), mastered and resting. Free play asks missed and due facts first, then new
ones, with about 1 in 10 a mastered review. Within a session a missed fact returns after 3 to 5 other questions, at most twice.

**Today's Challenge (standard / short):** warm-up 6 / 4 strongest facts; up to 12 / 6 missed facts; 20 / 10 new facts
(plus any unused "missed" room); 16 / 8 mixed (due reviews, about 20% mastered, and a second look at today's facts);
Quick Check 10 / 6. A reversed fact (7 x 8 and 8 x 7) is a separate fact with its own record; coaching may point to its turnaround partner.

**Research alignment:** typed recall with no choices (retrieval practice); expanding intervals (spacing); engine-driven
selection (adaptive difficulty); immediate feedback and a worked strategy after each miss; mixed parts and mixed
free play; no-hint assessment kept apart from practice; and the answer is the game action itself (swing, blast, boost),
after Habgood and Ainsworth's intrinsic integration.

## 5. Tests

| Command | What it covers |
|---|---|
| `npm test` | All unit tests, including `tests/unit/math-arcade.test.js` (20 tests). |
| `node tests/math-arcade.browser.js` | Real headless Chrome, 449 checks. Add `SS_SHOTS=<folder>` for screenshots; `--site _site` to test the built site. |
| `npm run test:all` | Everything: unit, every browser suite on the repository, then on the built site. |

Results on this branch are in section 7.

## 6. Testing it yourself

1. `npm run serve`, open `games/math-arcade.html`.
2. Ask for specific facts: `games/math-arcade.html#/play/derby?facts=7x8,6x7` (also `galaxy`, `racers`).
3. Miss 7 x 8 on purpose: the coach shows 5 x 8 = 40, 2 x 8 = 16, 40 + 16 = ?. Miss again for the full solution.
4. Two-day mastery: open `#/grownups?tools`, use "Pretend it is one day later" (this tab only), answer the fact again.
5. In the browser console: `__arcade.data()` returns a copy of the saved object; `__arcadePlay.state()` the current question and scene; `__arcade.audioLog` the sounds asked for.
6. Start Today's Challenge, refresh mid-question and mid-coaching, pause (Esc or the pause button) and switch games.
7. Grown-up dashboard: compare the tiles and tables with `__arcade.data()`; choose a fact in the grid; Print report.
8. Erase everything: dashboard > Erase all progress (two steps), or remove the `studyscoop-math-arcade-v1` key.

## 7. Forensic self-audit

Evidence: U = `tests/unit/math-arcade.test.js`, B = `tests/math-arcade.browser.js` (section letter), S = screenshots in `docs/screenshots/math-arcade/`.

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | All 144 facts exist once and are mathematically correct | PASS | U: products checked by repeated addition; B-K: every grid cell shows its product |
| 2 | Coaching math is correct for every fact and strategy | PASS | U: 800+ equations and every picture's dot count checked for all 144 facts |
| 3 | Per-fact tracking (all ten required fields) | PASS | U "each answer is counted in the right place"; B-C, B-K fact detail |
| 4 | Assisted answers are separate and excluded from mastery | PASS | U "assisted answers never count"; B-C (assisted 1, independent 0), B-G (refresh during coaching stays assisted) |
| 5 | Mastery needs 3 independent answers over 2+ days including mixed practice; configurable | PASS | U (five cases plus a changed config); B-D (four in one day not mastered, mastered next day) |
| 6 | Mastery is reassessed | PASS | U; B-L (a later miss removes mastery) |
| 7 | Spaced repetition | PASS | U (intervals 1, 2, 4, 7, 14 days; miss resets) |
| 8 | Adaptive practice prioritizes missed, due and unknown facts, with mastered review | PASS | U (groups, session parts, 400 free-play picks); B-G, B-L |
| 9 | Reversed facts practiced independently; commutativity used in teaching | PASS | U (7x8 and 8x7 separate records; turnaround strategy); B-D |
| 10 | Home Run Derby playable start to finish | PASS | B-B, B-C (a 10-question round to "Round complete"); S |
| 11 | Math Galaxy playable start to finish, sector progression | PASS | B-E; S |
| 12 | Multiplication Racers playable start to finish; math decides the race | PASS | B-F (boost sizes, all-correct race wins); S |
| 13 | Correct answers: animation, score, streak, stars | PASS | B-B, B-E, B-F |
| 14 | Incorrect answers: acknowledge, strategy, picture, retry, return later, schedule review | PASS | B-C (text, steps, 56 dots, second strategy, returns in the round, stays due) |
| 15 | No duplicate scoring from double taps or held keys | PASS | B-B (two clicks and two Enters score once); B-G (miss counted and requeued once) |
| 16 | Numeric input validation | PASS | U parseAnswer; B-B (letters ignored, three-digit limit, empty GO disabled) |
| 17 | Keyboard and touch controls | PASS | B-B keyboard; B-N real touch events on a phone viewport |
| 18 | Daily challenge: one button, personalized parts, choose game, quick check | PASS | B-A, B-G |
| 19 | Progress persists across refresh, sessions and games | PASS | B-G (resume same question, mid-coaching, switch Derby to Galaxy to Racers, check resumes) |
| 20 | Assessment: typed, random order, no hints or choices, untimed, optional timed, 144-fact plan, report | PASS | U (plan and scoring); B-H |
| 21 | Assessment results calculated correctly | PASS | B-H (20 of 24 = 83%, every item re-scored by its product) |
| 22 | Dashboard statistics match recorded gameplay | PASS | B-K (tiles, all 144 cells, fact detail, day rows, session and assessment counts compared with the engine run on the saved data) |
| 23 | Clicking a fact shows its history; printable report | PASS | B-K (rows equal recorded answers; print styles; a PDF is produced) |
| 24 | Audio: narration, feedback, effects, mute, volume; works without sound | PASS (logic) | B-J: narration and effect requests, mute, volume, play continues muted. Sound was not listened to by a person: NOT VERIFIED by ear |
| 25 | Reduced motion and untimed options | PASS | B-O (device setting followed, no particles); B-E (arcade pace moves the asteroid; relaxed is the default) |
| 26 | Phone, tablet and desktop layouts | PASS | B-N: 6 viewports x 3 games, all keys on screen and at least 44 px, question visible, coach fits; S |
| 27 | Storage blocked: still playable, clearly stated | PASS | B-M |
| 28 | No network, tracking or personal names; one storage key | PASS | U "keeps to Study Scoop rules"; B-O (no outside requests, no console errors) |
| 29 | Artwork slots documented and swappable without code changes | PASS | U manifest test; B-P (installed pictures load, pending ones are not requested) |
| 30 | Black representation in characters | PASS | Batter, pitcher, crowd, pilot, drivers and coach are drawn with brown skin tones; manifest requires it for final art; S |
| 31 | Existing Study Scoop features still work | PASS | `npm run test:all`: see results below |
| 32 | Performance on ordinary phones | NOT VERIFIED on a real device | Canvas capped at 2x pixel ratio, particle caps, loop pauses when hidden; tested only in headless desktop Chrome with phone viewports |
| 33 | 15 to 20 minute session length; engagement for an eight-year-old | NOT VERIFIED | Sized by question count (54 + returns + 10); needs a real session with the learner |
| 34 | Screen-reader use of the games | NOT VERIFIED with a screen reader | Labels, live announcements and keyboard paths exist and are tested as markup only |
| 35 | Live deployment | NOT DONE (by rule) | Publishing requires the owner's merge approval |

**Defects found and fixed during the audit**
- A question could overflow beside the number pad on portrait tablets: breakpoints changed (B-N now covers it).
- Score chips covered the stadium scoreboard: the score bar is now its own strip above the scene.
- Phone score chips lost their labels: icons and short labels added.
- The coach panel overflowed on phones: compact two-column layout.
- Race cars overlapped: lanes re-spaced and cars resized.
- A helped hit in Derby had no visible ball: fixed.
- An unknown fact id was accepted by the engine: now rejected (unit test).
- "Facts needing review" showed "missed 0, helped 0" for facts that were only due: now reads "due for review".

**Regression results (this branch):** `npm test` 511 pass, 0 fail. `npm run proofread` 0 findings. `node scripts/build-site.js` verified (approved files only, every reference resolves, no personal names). `node tests/math-arcade.browser.js` 449 checks passed on the repository and 445 on the built site (the artwork-install section needs the repository). `npm run test:all`: every other existing suite passed on the repository and on the built site (homework weeks 220 / 220 / 225 / 267, weekly lab 300, layout 81 and 300+, projects 182, Chapter 8 hub 75, Fraction Championship 589, Fraction Flavors 730). Its one failure was in the new arcade test on the built site: the test assumed a fact had never been helped before; the test now compares before and after, and passes on both. The complete `test:all` was not re-run from start to finish after that one-line test fix; the pull request's CI runs it again.

## 8. Known limitations

- Artwork is temporary: scenes and characters are drawn by code. 40 slots await final pictures.
- Installed 16:9 backgrounds are centered; on screens wider than 16:9 the scene's sky color fills the sides.
- Progress lives in one browser on one device. Use dashboard > Save a backup file to move it.
- Two tabs open at once can overwrite each other's progress (last save wins).
- Sound effects are synthesized and simple; narration quality depends on the device voice.
- Arcade pace never times an answer out: it only moves the action (and lets rivals gain a little in Racers).
- An unfinished challenge from an earlier day is replaced by a new one (its answers are kept in the fact records and daily totals).
- Items 24 and 32 to 34 above were not verified with a person, a real phone or a screen reader.

## 9. Artwork manifest

Source of truth: `games/math-arcade/asset-manifest.json` (file, size, ratio, transparency, format, placement, purpose, sprite
frames, layout notes, fallback, status). To install: save the file in `games/math-arcade/art/` with the exact name and size,
set its `status` to `"installed"`. Scenes use a 1600 x 900 space. No words, numbers or logos in any picture; human
characters are Black children and adults.

| Slots | Files (`games/math-arcade/art/`) | Size | Ratio | Transparent | Notes |
|---|---|---|---|---|---|
| Home hero | `arcade-hero.webp` | 1600 x 900 | 16:9 | No | Behind title and button; keep the center calm |
| Game cards (3) | `card-derby.webp`, `card-galaxy.webp`, `card-racers.webp` | 800 x 600 | 4:3 | No | Thumbnails |
| Coach | `coach.png` | 512 x 512 | 1:1 | Yes | Round portrait, shown at 64 px |
| Derby stadiums (4) | `derby-stadium-sandlot/city/night/dome.webp` | 1600 x 900 | 16:9 | No | No players; leave the scoreboard area clear (x 520-1080, y 22-218) |
| Derby batters (4) | `derby-batter-blue/red/green/gold.png` | 2048 x 512 | 4:1 | Yes | Sprite sheet, 4 frames of 512: ready, swing start, contact, follow-through; no bat |
| Derby pitcher | `derby-pitcher.png` | 1536 x 512 | 3:1 | Yes | Sprite sheet, 3 frames of 512 |
| Derby ball | `derby-ball.png` | 256 x 256 | 1:1 | Yes | |
| Derby bats (4) | `derby-bat-wood/bolt/flame/gold.png` | 500 x 88 | 125:22 | Yes | Flat, handle at left |
| Galaxy sectors (5) | `galaxy-bg-sector-1` to `-5.webp` | 1600 x 900 | 16:9 | No | No ships or rocks |
| Galaxy ships (4) | `galaxy-ship-comet/falcon/viper/titan.png` | 720 x 540 | 4:3 | Yes | Nose right, pilot visible |
| Galaxy asteroid | `galaxy-asteroid.png` | 512 x 512 | 1:1 | Yes | Spins; even lighting |
| Racers backgrounds (4) | `racers-bg-meadow/desert/city/rainbow.webp` | 3200 x 900 | 32:9 | No | Tiles left to right; top 540 px shows |
| Racers cars (4) | `racers-car-zip/bolt/rumble/rocket.png` | 560 x 280 | 2:1 | Yes | White or gray (tinted by paint); empty wheel wells |
| Racers rivals (3) | `racers-rival-1/2/3.png` | 560 x 280 | 2:1 | Yes | Final colors; empty wheel wells |

Total: 40 slots.

## 10. Screenshots

In `docs/screenshots/math-arcade/`: `home`, `home-phone`, `derby-ask`, `derby-hit`, `derby-coach`, `derby-coach-2`,
`galaxy-ask`, `galaxy-hit`, `racers-ask`, `daily-intro`, `quick-check`, `daily-done`, `assessment-result`, `rewards`,
`dashboard`, `phone-derby`, `phone-galaxy`, `phone-racers`, `phone-coach`, `phone-wide-derby`, `tablet-racers` (all `.png`).

## 11. Rollback

Revert the merge commit. The change is the page, its folder, its tests and docs, three allowlist lines in
`scripts/build-site.js`, one link in `js/views/math.js`, and the test registrations. Saved progress stays harmlessly in
the browser under its own key.
