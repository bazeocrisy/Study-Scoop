# Math Arcade: handoff for independent audit (D60, corrections D61)

Status, two parts:

- **In production:** the first version (D60) was merged with the owner's approval as commit `7f4149c` and is live at
  https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html. That is what a learner sees today.
- **Awaiting approval, not published:** the independent-audit corrections and the first 18 final pictures (D61) are on
  branch `feature/math-arcade-audit-corrections`. Everything in this document describes that branch unless it says
  "production". Section 11 is the corrections report. Publishing needs the Product Owner's approval of the pull request
  (CLAUDE.md, docs/DEPLOYMENT.md).

## 1. Where it is

| | |
|---|---|
| Live URL (production, commit `7f4149c`, without the D61 corrections) | https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html |
| Entry in Study Scoop | Math > Math Fact Games > Math Arcade (first button) |
| First version | Pull request https://github.com/bazeocrisy/Study-Scoop/pull/109, merged as `7f4149c` |
| Corrections | `bazeocrisy/Study-Scoop`, branch `feature/math-arcade-audit-corrections` (pull request https://github.com/bazeocrisy/Study-Scoop/pull/110) |
| Run the corrections now, before merging | `git checkout feature/math-arcade-audit-corrections`, `npm run serve`, open the printed address, then `games/math-arcade.html` |

The corrections are not live until the merge: this project publishes only from `main`, and only the owner merges.

## 2. What was built

| Area | What is there |
|---|---|
| Shared learning engine | `games/math-arcade/engine.js`: all 144 ordered facts, a record per fact, spaced review, adaptive choice, mastery, session builder, assessment plan and scoring, dashboard numbers. Pure (no page, no storage). |
| Home Run Derby | Stadium, crowd, pitcher, batter, pitched ball carrying the fact, swing, hits and home runs with trails and fireworks, scoreboard, streak bonuses. Unlocks: 4 stadiums, 4 bats, 4 jerseys. |
| Math Galaxy | Ship with a pilot, approaching asteroid carrying the fact, energy blast, explosions, power-up rings, five space sectors with a warp between them. Unlocks: 4 ships, 3 blasters. |
| Multiplication Racers | Four-lane race against three rivals, turbo boosts, race map, finish line, places and wins. Unlocks: 4 cars, 4 paints, 4 tracks. |
| Coach after a miss | Kind acknowledgement, one strategy with a picture, try again; a second miss shows the full solution; the fact returns later and stays due. |
| Start Today's Challenge | Warm-up, Tricky Facts, New Facts, Mix-Up, then a no-hint Quick Check. Any game, switch games mid-way, breaks, resume after a refresh. Standard (64 questions) or Short (34). Every day is full length (D61). Each round also has a small goal with bonus stars. |
| Assessment ("Show What You Know") | All 144 facts in a random plan of 4, 6, 8 or 12 parts; typed answers; no hints, choices or feedback until the end; untimed; optional 3-minute fluency round with a clock that counts only time on the question (D61); report with time and correct answers per minute. |
| Rewards | Stars for correct answers (most for independent answers and streaks), 31 unlockables, 17 trophies. |
| Grown-up dashboard | 12 x 12 mastery grid with per-fact history, mastery %, daily accuracy, independent vs assisted, facts needing review, answer-time trend, daily minutes, sessions, assessment scores, 14-day view, print, backup and restore, two-step reset. D61 adds the mastery plan (day by day against targets), accuracy and speed as separate numbers, retention checks, and settings for the speed goal and plan length. |
| Sound | Effects made in the browser (no files), optional question narration and coach narration with the device voice, mute, volume. Everything works with sound off or unavailable. |
| Options | Relaxed pace (no clock, the default) or Arcade pace; less motion (follows the device or set by hand). |

Not built: division (the engine keeps an `op` on every fact and fact ids are open for it). Final artwork: 18 of 40 pictures installed, 22 still drawn by code (section 9).

## 3. Architecture

One page, `games/math-arcade.html`, loads ES modules from `games/math-arcade/`. No build step, no dependencies, no network.

| File | Job |
|---|---|
| `engine.js` | The learning engine (rules below). The only place that decides right or wrong, independent or assisted, mastery and scheduling. |
| `strategies.js`, `visuals.js` | Coaching strategies worked out from the two factors, and their SVG pictures (array, equal groups, skip counting, turnaround). |
| `store.js` | The one saved object, browser `localStorage` key `studyscoop-math-arcade-v1`. Falls back to memory if storage is blocked. Only one tab may save at a time (a second key, `studyscoop-math-arcade-v1-tab`, holds a random tab id and no learner data). |
| `play.js` | The game table every game shares: question, number pad, keyboard, coach, score chips, pause, timing, the drawing loop. |
| `scene-derby.js`, `scene-galaxy.js`, `scene-racers.js`, `draw.js` | Canvas scenes. They only draw what `play.js` reports; they never judge an answer. |
| `assess.js` | The no-hint quiz used by the Quick Check, assessment parts and the timed round. |
| `dashboard.js` | Grown-up dashboard and printable report. |
| `app.js` | Screens and routes: home, daily challenge, free play, rewards, assessment. |
| `rewards.js`, `audio.js`, `assets.js`, `clock.js`, `dom.js` | Stars, shop and trophies; sound; artwork slots; the (testable) clock; DOM helpers. |

Every game, the Quick Check and the assessment call the same `engine.submit(...)` on the same saved object, so progress is
shared everywhere. The saved object holds `facts`, `days`, `sessions`, `current` (today's challenge), `assessments`, `plan`,
`assessRun`, `goal` (plan start day and length), `freeRun` (the free-play round in progress), `profile` (stars, unlocks,
trophies, optional nickname) and `settings`. Data saved by the production version opens unchanged; missing fields are filled in.

Privacy: no sign-in, no analytics, nothing leaves the browser. The page carries no child's name; a grown-up may type a
nickname, which stays on the device. A strict Content Security Policy allows only this site's own files.

## 4. Learning rules (all in `engine.js`, `CONFIG`)

**Per-fact record:** attempts, first-try correct, independent correct, incorrect answers, assisted answers, response time
(count, total, last, best), last practiced, next review, review level, consecutive independent successes, the days and mixed
successes of the current run, mastered flag and date, lapses, recall time (count, total, last), a "coaching open" time,
and the last 40 answers (time, result, ms, game, mixed, answer given, recall ms).

**Kinds of answer**
- *Independent*: correct on the first try, no coaching shown.
- *Incorrect*: any wrong answer (each wrong try is counted).
- *Assisted*: correct after coaching was shown for that question. Never counts toward mastery.
- *Coaching stays open (D61):* when the coach opens, the fact's record is stamped. Until that fact is next answered
  correctly, or 30 minutes pass (`helpWindowMs`), a correct answer to it is assisted wherever it is asked: after a
  refresh, in a new free-play round, in another game, in the daily challenge. Restarting cannot turn it into an independent answer.

**Mastery** (`CONFIG.mastery`, configurable): at least **3** independent correct answers **in a row**, on at least **2**
separate days, with at least **1** of them in mixed practice. A miss or a helped answer resets the run. A mastered fact
keeps its review dates; a later miss removes mastery (counted in `lapses`) until it is earned again. Set
`consecutive: false` to count totals instead of a run.

**Spaced review:** after an independent answer the review level rises and the next review is 0, 1, 2, 4, 7 or 14 days away.
A brand-new fact answered correctly within 8 seconds starts at level 2. A miss or helped answer returns the fact to level 0, due now.

**Adaptive choice:** facts are sorted into missed (most-missed first), due (most overdue first), new (easier tables first,
order 1, 2, 10, 5, 11, 3, 4, 6, 9, 7, 8, 12), mastered and resting. Free play asks missed and due facts first, then new
ones, with about 1 in 10 a mastered review. Within a session a missed fact returns after 3 to 5 other questions, at most twice.

**Today's Challenge (standard / short), D61:** a fixed 54 / 28 practice questions plus a Quick Check of 10 / 6, so 64 / 34
every day (plus any missed fact that returns). Parts: warm-up 6 / 4; up to 12 / 6 missed facts; new facts 20 / 10, more
when the plan is behind (pace = facts not yet started divided by the days left before `introduceByDay`) or when the
"missed" room is unused; Mix-Up takes every question that is left. Unused room is given, in this order, to: retention
checks of mastered facts (about 15% of Mix-Up), every fact approaching mastery (started, not mastered, including ones
whose review date has not arrived), a second look at today's new and missed facts, more new facts, more mastered checks.
The Quick Check prefers unmastered facts asked once today.

**Mastery plan (D61, `CONFIG.plan`):** 14 days by default (10, 14, 21 or 28 in the dashboard), every fact started by
day 8 (`introduceByDay`). Targets for day d: facts started = 144 x d / 8; mastered = 144 x (d - 1) / 13. The home screen,
the end-of-challenge screen and the dashboard report the plan day, facts started and mastered against the targets, and
retention checks kept. The plan sets pace and reporting only. It never changes what mastery requires.

**Accuracy and speed (D61, `CONFIG.fluency`):** kept as two separate things. *Accuracy* is independent first-try
answers. *Recall time* is the time to the first digit typed (measured), or, for old records, the answer time less 350 ms
per key. A fact is *automatic* when its last 3 answers were all independent and each recalled within the goal (3 seconds
by default; 2, 3, 4 or 5 in the dashboard). Speed is reported only: it never affects mastery, scheduling, stars or
untimed practice. A reversed fact (7 x 8 and 8 x 7) is a separate fact with its own record; coaching may point to its turnaround partner.

**Research alignment:** typed recall with no choices (retrieval practice); expanding intervals (spacing); engine-driven
selection (adaptive difficulty); immediate feedback and a worked strategy after each miss; mixed parts and mixed
free play; no-hint assessment kept apart from practice; and the answer is the game action itself (swing, blast, boost),
after Habgood and Ainsworth's intrinsic integration.

## 5. Tests

| Command | What it covers |
|---|---|
| `npm test` | All unit tests, including `tests/unit/math-arcade.test.js` (20 tests) and `tests/unit/math-arcade-plan.test.js` (13 tests: the two-week simulations, plan, speed, open coaching, old saved data). |
| `node scripts/math-arcade-simulate.js` | Prints the simulation tables in section 11 (seeded, so the same every time). |
| `node tests/math-arcade.browser.js` | Real headless Chrome, 552 checks. Add `SS_SHOTS=<folder>` for screenshots; `--site _site` to test the built site. |
| `npm run test:all` | Everything: unit, every browser suite on the repository, then on the built site. |

Results for the first version are in section 7; results for the corrections branch are in section 11.

## 6. Testing it yourself

1. `npm run serve`, open `games/math-arcade.html`.
2. Ask for specific facts: `games/math-arcade.html#/play/derby?facts=7x8,6x7` (also `galaxy`, `racers`).
3. Miss 7 x 8 on purpose: the coach shows 5 x 8 = 40, 2 x 8 = 16, 40 + 16 = ?. Miss again for the full solution.
4. Two-day mastery: open `#/grownups?tools`, use "Pretend it is one day later" (this tab only), answer the fact again.
5. In the browser console: `__arcade.data()` returns a copy of the saved object; `__arcadePlay.state()` the current question and scene; `__arcade.audioLog` the sounds asked for.
6. Start Today's Challenge, refresh mid-question and mid-coaching, pause (Esc or the pause button) and switch games.
7. Grown-up dashboard: compare the tiles and tables with `__arcade.data()`; choose a fact in the grid; Print report.
8. Erase everything: dashboard > Erase all progress (two steps), or remove the `studyscoop-math-arcade-v1` key.

## 7. Forensic self-audit of the first version (as delivered in D60)

Kept as the record of what was merged. Counts in this section are from that delivery; section 11 has the current ones.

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

- 22 of 40 pictures are still drawn by code, so an unlocked jersey, bat, car, ship, stadium, sector or track looks
  different in style from the installed art.
- The 18 installed pictures total 3.6 MB (the delivered files, unchanged), which is a noticeable first download on a slow phone connection.
- The pitcher sprite holds one pose while the ball waits for an answer.
- Progress lives in one browser on one device. Use dashboard > Save a backup file to move it.
- Two tabs: the newest tab owns saving; the older tab stops and says so. Progress is not merged between tabs.
- The two-week result is shown for a simulated learner who plays every day (section 11). A real learner who misses
  facts needs longer; Short sessions reach 144 only on day 14 with no room for a missed day.
- Coaching stays "open" for 30 minutes; after that a fresh correct answer counts as independent again.
- A link with `?facts=` always starts a new free-play round.
- Sound effects are synthesized and simple; narration quality depends on the device voice.
- Arcade pace never times an answer out: it only moves the action (and lets rivals gain a little in Racers).
- An unfinished challenge from an earlier day is replaced by a new one (its answers are kept in the fact records and daily totals).
- Sound by ear, a real phone or tablet, a screen reader and a real session with the learner are still not verified (items 24 and 32 to 34).

## 9. Artwork manifest

Source of truth: `games/math-arcade/asset-manifest.json` (file, size, ratio, transparency, format, placement, purpose, sprite
frames, layout notes, fallback, status). To install: save the file in `games/math-arcade/art/` with the exact name and size,
set its `status` to `"installed"`. Scenes use a 1600 x 900 space. A car entry may list `noTint` boxes (x, y, width,
height in picture pixels) that paint must not touch, such as the driver. No words, numbers or logos in any picture; human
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

Total: 40 slots. **Installed (18):** `arcade-hero`, `card-derby`, `card-galaxy`, `card-racers`, `coach`, `derby-ball`,
`derby-bat-wood`, `derby-batter-blue`, `derby-pitcher`, `derby-stadium-sandlot`, `galaxy-asteroid`, `galaxy-bg-sector-1`,
`galaxy-ship-comet`, `racers-bg-meadow`, `racers-car-zip`, `racers-rival-1`, `racers-rival-2`, `racers-rival-3`.
**Pending (22), still drawn by code:** stadiums city, night, dome; batters red, green, gold; bats bolt, flame, gold;
galaxy sectors 2 to 5; ships falcon, viper, titan; racers backgrounds desert, city, rainbow; cars bolt, rumble, rocket.

Placement as checked in screenshots: scoreboard area clear; pitcher's feet on the mound; batter's feet beside the plate;
the bat follows the hands in each of the four frames; wheels sit in the wheel wells; paint colors change the car body
only (the driver is protected by `noTint` and by tinting only light gray pixels); on screens wider than 16:9 a dimmed
mirror of the background fills the sides.

## 10. Screenshots

In `docs/screenshots/math-arcade/` (all `.webp`, taken on the corrections branch with the 18 pictures installed):
`home`, `home-phone`, `derby-ask`, `derby-hit`, `derby-coach`, `derby-coach-2`, `galaxy-ask`, `galaxy-hit`, `racers-ask`,
`pause`, `daily-intro`, `quick-check`, `daily-done`, `assessment-result`, `rewards`, `dashboard`, `dashboard-plan`,
`dashboard-phone`, `phone-derby`, `phone-galaxy`, `phone-racers`, `phone-coach`, `phone-wide-derby`, `phone-wide-galaxy`,
`phone-wide-racers`, `phone-wide-coach`, `tablet-racers`, and at 1366 x 768 and a 390 x 844 phone: `art-derby`,
`art-galaxy`, `art-racers`, `art-coach`, `art-phone-racers`.

## 11. Independent-audit corrections (D61)

The independent audit of production commit `7f4149c` confirmed the mathematics (144 facts, 547 strategies, 1,232
equations) and asked for six groups of corrections. All are on branch `feature/math-arcade-audit-corrections`.
Evidence: P = `tests/unit/math-arcade-plan.test.js`, U = `tests/unit/math-arcade.test.js`, B = `tests/math-arcade.browser.js`
(section letter), SIM = `node scripts/math-arcade-simulate.js`, S = screenshots.

### 11.1 What changed

| Priority | Finding | Correction |
|---|---|---|
| 1 Scheduling | Standard sessions fell from 64 to about 32 questions once new facts ran out; about 112 of 144 mastered in two weeks (46 for Short) | Sessions are a fixed length every day. Unused room goes to retention checks, facts approaching mastery (even before their review date), second looks, then more new facts. A configurable 14-day plan sets the pace for new facts and reports progress against targets each day. The mastery rule is unchanged (a unit test pins it). |
| 2 Accuracy and speed | One blended picture | Accuracy (independent first-try answers) and speed (recall time to the first digit; automatic = last 3 independent answers each within the goal) are tracked and shown separately. Goal is 2, 3, 4 or 5 seconds, set by a grown-up. Relaxed (untimed) play is unchanged and speed changes nothing but the report. |
| 3 Assessment timing | Clock ran on the wall clock: a refresh, a hidden tab or leaving ate time or skewed the rate | The assessment keeps its own clock that runs only while a question is showing on a visible page, saved about every second. A timed round never starts or restarts by itself ("Ready?" card). Answers after time is up are not counted. The report stores answered, unanswered, real elapsed time, and correct per minute = correct / actual minutes (not shown under 5 seconds). A grown-up can end a round early. |
| 4 Persistence | Refreshing during coaching, then restarting the question in free play, could score an independent answer; two tabs overwrote each other | Opening the coach stamps the fact; any correct answer to it is assisted until it is next answered correctly or 30 minutes pass, in every game and mode. Free-play rounds are saved and resume after a refresh. Only the newest tab can save; an older tab shows "open in another tab" and writes nothing. |
| 5 Gameplay | Review pacing, feedback and rewards | Each round has a goal chip (for example "Solve 7 on your own") worth 15 bonus stars, kept across a refresh. Typing the next answer skips the rest of a celebration after 0.45 seconds, so questions come faster for a quick learner. The answer is still the only game action. 18 final pictures installed; the 40-slot manifest is unchanged in shape. |
| 6 Audit and delivery | | This section, the tests, the screenshots and the pull request. |

### 11.2 Simulations (Priority 1)

A simulated learner plays one daily challenge a day for 14 days through the real engine (`tests/lib/arcade-sim.js`),
answering each question once, in order, with a seeded random game, at 2.2 seconds unless stated. Mastery is then
re-derived from each fact's saved history, independently of the engine's flag (P). 30 seeds per row.

| Learner and schedule | Runs | Fewest mastered | Average | Most | Day all 144 were mastered | Shortest session (questions) |
|---|---|---|---|---|---|---|
| Perfect, standard session, 14 days | 30 | 144 | 144 | 144 | 8 to 8 | 64 |
| Perfect, short session, 14 days | 30 | 144 | 144 | 144 | 14 to 14 | 34 |
| Perfect, standard, misses days 4 and 9 | 30 | 144 | 144 | 144 | 10 to 10 | 64 |
| Perfect, standard, slow answers (9 s) | 30 | 144 | 144 | 144 | 8 to 8 | 64 |
| 95% first-try accuracy, standard | 30 | 137 | 140.3 | 143 | 4 of 30 runs | 64 |
| 90% first-try accuracy, standard | 30 | 129 | 137.3 | 142 | 0 of 30 runs | 64 |
| 80% first-try accuracy, standard | 30 | 123 | 130.3 | 138 | 0 of 30 runs | 67 |
| 90% first-try accuracy, short | 30 | 114 | 120.7 | 129 | 0 of 30 runs | 34 |

One standard run, day by day (seed 1):

| Day | Questions | New facts | Facts started | Mastered |
|---|---|---|---|---|
| 1 | 64 | 24 | 30 | 0 |
| 2 | 64 | 20 | 50 | 30 |
| 3 | 64 | 20 | 70 | 47 |
| 4 | 64 | 20 | 90 | 69 |
| 5 | 64 | 20 | 110 | 90 |
| 6 | 64 | 20 | 130 | 110 |
| 7 | 64 | 14 | 144 | 130 |
| 8 | 64 | 0 | 144 | 144 |
| 9 | 64 | 0 | 144 | 144 |
| 10 | 64 | 0 | 144 | 144 |
| 11 | 64 | 0 | 144 | 144 |
| 12 | 64 | 0 | 144 | 144 |
| 13 | 64 | 0 | 144 | 144 |
| 14 | 64 | 0 | 144 | 144 |

Reading it: a perfect learner masters all 144 by day 8 on Standard and on day 14 on Short, in every one of the 30 runs,
and still does with two missed days. Days 9 to 14 of a Standard plan are retention checks. An imperfect learner does not
finish in 14 days (each miss restarts that fact's run of three over two days); the plan reports them as behind target
without lowering the bar. Slow answers do not change mastery, only the speed report.

### 11.3 Forensic self-audit of each correction

| # | Requirement | Status | Evidence |
|---|---|---|---|
| C1 | Mastery rule unchanged (3 in a row, 2 days, 1 mixed) | PASS | P "the mastery rule is unchanged"; U mastery cases untouched |
| C2 | Session no longer shrinks: 64 / 34 questions every day | PASS | SIM (shortest session column); P "capacity"; U session test |
| C3 | Unused capacity goes to overdue reviews, unmastered facts and facts approaching mastery | PASS | P "capacity allocation"; B-Q |
| C4 | Configurable 14-day plan with coverage targets, retention checks, daily progress report | PASS | P "plan status and config"; B-Q (home line, done screen, dashboard plan table, 10/14/21/28 setting, restart); S `dashboard-plan` |
| C5 | Perfect learner reaches 144 within 14 standard sessions, deterministically | PASS | P (30 seeds, mastery re-derived from history); SIM |
| C6 | Accuracy and automaticity tracked separately; configurable goal; typing time accounted for | PASS | P "fluency vs accuracy", "recall time"; B-R (own tiles, grid marks exactly the automatic facts, a stricter goal changes the automatic count and leaves mastery alone) |
| C7 | Untimed practice preserved; speed reported independently | PASS | P "fluency ... never changes mastery"; SIM slow-answer row (9-second answers, same mastery); relaxed pace is still the default (B-E) |
| C8 | Timed round: clock correct across refresh, hidden tab, leaving and resuming | PASS | B-H2 (clock stops while hidden and after leaving, resumes from the saved value behind a "Ready" card, never past the limit) |
| C9 | Unanswered questions and elapsed time reported truthfully; correct per minute from real time | PASS | B-H2 (time on an unanswered question is counted; when time is up the unanswered question is not scored; rate = correct / minutes on the clock; a round ended early reports its real time, not three minutes) |
| C10 | Untimed assessment time is time on questions | PASS | B-H (elapsed equals the sum of answer times within rounding) |
| C11 | Refresh during coaching cannot produce an independent success | PASS | P "open coaching"; B-S (refresh mid-coaching, then the same question again, then another game: assisted each time). The daily challenge uses the same engine check (P) |
| C12 | Free play recovers after an interruption | PASS | B-S (same round, same question and score after a refresh; the round is logged once as one session; an abandoned round is logged with what was answered). The limits of resuming (same game, same day, within 30 minutes) are in code and not separately tested |
| C13 | Two tabs cannot overwrite each other | PASS | B-T (older tab shows the notice, its answers write nothing, newer tab's progress intact, "Use this tab" reloads the saved progress); U storage-keys test |
| C14 | Math decisions stay frequent and meaningful | PASS (measured), NOT VERIFIED with a child | B-U (typing ahead moves to the next question and keeps the digit; each game's round has a goal; the goal pays once, even across a refresh). Whether it is more engaging needs the learner |
| C15 | 40-slot manifest preserved; 18 installed, 22 pending fall back | PASS | U manifest test (40 slots, files on disk = installed, real pixel sizes and transparency); B-V, B-P (no request for a pending picture) |
| C16 | Artwork placement notes | PASS by screenshot review | S `art-derby`, `art-galaxy`, `art-racers`, `art-coach`, `art-phone-racers`, `phone-wide-*`; U `noTint` |
| C17 | Existing learner progress not reset; old data opens | PASS | P "progress saved by the first version opens unchanged" (a record in the exact production shape). No code path resets progress except the existing two-step Erase |
| C18 | No network, tracking, names; storage limited to the arcade key and its two markers | PASS | U "keeps to Study Scoop rules", "one progress key"; build verifier |
| C19 | Sound by ear, real devices, screen reader, a real child session | NOT VERIFIED | Unchanged from section 7 |
| C20 | Deployment of the corrections | NOT DONE (by rule) | Needs the owner's approval of the pull request |

**Defects found and fixed during this audit**
- Round-goal progress was lost on refresh: now saved with the round.
- Home pictures were missing on a first visit (the page waited for a picture it had not asked for): fixed, with a fallback if a file fails.
- Car paint also recolored the driver: paint now touches only light gray pixels and skips `noTint` boxes.
- A blank strip showed beside 16:9 backgrounds on wide screens: mirrored fill.
- Bat and pitcher did not line up with the new sprites: per-frame hand positions; pitcher placed on the picture's mound.
- Existing tests that pinned the old session sizes (30 new facts, 16 mixed) were updated to the new fixed-length session; the mastery tests were not changed.

**Two decisions for the owner inside this change**
- A second small storage entry, `studyscoop-math-arcade-v1-tab`, holds a random tab id (no learner data). It is what makes the two-tab protection possible.
- The site test that forbids published PNG files now allows the transparent pictures listed in the arcade manifest (sprites need transparency).

### 11.4 Test results on this branch

| Check | Result |
|---|---|
| `npm test` (all unit tests) | 524 pass, 0 fail |
| `node --test tests/unit/math-arcade-plan.test.js` | 13 pass, 0 fail |
| `npm run proofread` | 0 findings |
| `node scripts/build-site.js` | Verified: approved files only, every reference resolves, no personal names |
| `node tests/math-arcade.browser.js` (repository) | 552 checks passed |
| `node tests/math-arcade.browser.js --site _site` (built site) | 548 checks passed (the artwork-install section needs the repository) |
| `npm run test:all`, one complete run, exit 0 | Every existing suite passed on the repository and on the built site: homework weeks 220 / 220 / 225 / 267, weekly lab 300, layout 81, projects 182, Chapter 8 hub 75, Fraction Championship 589, Fraction Flavors 726 and 728 (its count varies by a few with its random questions) |

The complete run was made before the last unit test (old saved data) and these documents were added; no page code
changed after it, and `npm test` was repeated afterwards (524 pass). The pull request's CI runs everything again.

## 12. Rollback

Corrections (D61): revert that pull request's merge commit; production returns to `7f4149c`. Progress saved while
the corrections were live still opens in the older version (it ignores the added fields).

First version (D60): revert the merge commit `7f4149c`. The change is the page, its folder, its tests and docs, three allowlist lines in
`scripts/build-site.js`, one link in `js/views/math.js`, and the test registrations. Saved progress stays harmlessly in
the browser under its own key.
