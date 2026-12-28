# Math Arcade: handoff for independent audit (D60, corrections D61, release candidate D62, internal audit D63)

Status (2026-12-19):

- **In production:** the D62 release candidate, merged by the owner as commit `1fc7149` (pull request 110), live at
  https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html. It carries the defects found by the internal audit.
- **Corrected candidate, not published:** the internal audit's corrections (D63) are on branch
  `fix/math-arcade-internal-audit`, candidate commit `fa2867a`, awaiting ChatGPT's independent external audit and the
  owner's release decision. **Section 14 and `docs/audit/math-arcade/EVIDENCE-PACKAGE.md` are the current review
  packet.** Sections 11 to 13 describe D61 and D62 as delivered then; where section 14 differs, section 14 is current.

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

Not built: division (the engine keeps an `op` on every fact and fact ids are open for it). Final artwork: all 40 pictures installed (sections 9 and 13).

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
| `node scripts/math-arcade-simulate.js` | Prints the simulation tables in section 13.6 (seeded, so the same every time). |
| `node tests/math-arcade.browser.js` | Real headless Chrome, about 690 checks. Add `SS_SHOTS=<folder>` for screenshots; `--site _site` to test the built site. |
| `npm run test:all` | Everything: unit, every browser suite on the repository, then on the built site. |

Results for the first version are in section 7, for the D61 corrections in section 11, and for the release candidate (current) in section 13.7.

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

The current list is in section 13.9.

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

Total: 40 slots, **all 40 installed** (18 in D61, 22 in D62). Section 13.2 lists every file with its size and the
placement numbers the games use. Pictures are fetched when first needed. If one fails to load, the game draws that slot
by code and carries on.

## 10. Screenshots

In `docs/screenshots/math-arcade/` (all `.webp`). The list is in section 13.8.

## 11. Independent-audit corrections (D61)

This section is the record of the D61 delivery (18 pictures installed at the time). Section 13 has the current state.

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

Release candidate (D62): section 13.10.

Corrections (D61): revert that pull request's merge commit; production returns to `7f4149c`. Progress saved while
the corrections were live still opens in the older version (it ignores the added fields).

First version (D60): revert the merge commit `7f4149c`. The change is the page, its folder, its tests and docs, three allowlist lines in
`scripts/build-site.js`, one link in `js/views/math.js`, and the test registrations. Saved progress stays harmlessly in
the browser under its own key.

## 13. Final release candidate (D62)

The owner's request: integrate the 22 remaining pictures beside the 18 already installed (40 in all) as working game
art, fix the independent reviewer's three layout findings, keep the learning rules exactly as they are, audit
everything again, and hand over one packet. **Nothing here is merged or published.** Production stays at `7f4149c`
until ChatGPT's independent audit is complete and the Product Owner approves the pull request.

Evidence keys: U = `tests/unit/math-arcade.test.js`, P = `tests/unit/math-arcade-plan.test.js`, B-x = section x of
`tests/math-arcade.browser.js` (real headless Chrome, real taps and keys), SIM = `node scripts/math-arcade-simulate.js`,
S = a screenshot in `docs/screenshots/math-arcade/` (WebP). All browser tests start from a fresh browser profile and
write only synthetic data; no real learner's progress was opened, changed or unlocked.

### 13.1 What changed

| Area | Change |
|---|---|
| Artwork | The 22 delivered files were copied unchanged into `games/math-arcade/art/` and their manifest status set to `installed`. The 18 earlier files are byte-for-byte untouched. 40 of 40 slots now show artwork. |
| Home Run Derby | Each stadium has its own mound and plate (`FIELDS` in `scene-derby.js`); the pitcher stands on the mound, the batter beside the plate, and the pitch and strike zone are worked out from them. Each jersey sheet has its own size, foot line and four hand positions (`SHEETS`); the bat is drawn from the hands in every frame, behind the batter where the pose needs it. On a narrow screen the scoreboard, hit targets and fireworks move into what is visible. |
| Math Galaxy | Each ship has its own blaster tip and engine nozzle (`SHIPS`); the beam leaves the tip and the flame leaves the nozzle. Backgrounds cover the screen and are never mirrored or repeated (`drawCover`). The next sector's background is fetched before the jump. |
| Multiplication Racers | Each car has its own wheel centers and wheel size (`WHEELS`); every car is set down so its tires touch the road. Spinning three-spoke wheels. Paint recolors only the light body pixels; each car lists `noTint` boxes that protect the driver and helmet. Backgrounds scroll as one continuous strip, cross-faded where the scenery repeats, scaled so the scenery ends at the road; a second sun or moon is removed from alternate repeats (`drawStrip`). |
| Portrait and narrow screens | `play.js` enlarges the scene to fill the stage height and shows the part around the players and the question (each scene's `focus`, at least 800 of the 1600 scene units), instead of a small strip with empty space above it. Start lights, the fact sign, the sector sign and the scoreboard follow the visible area. |
| Home, phone | Game-card pictures keep their 4:3 shape at 132 px wide beside the text instead of being stretched into a tall strip. |
| Rewards shop | Stadiums, bats, jerseys, ships, cars and tracks show a thumbnail of the real picture. Paint colors and blasters have no picture slot and keep their drawn swatches. |
| When a picture cannot load | The scene, the game card and the coach each fall back to the code-drawn version and play continues (B-P). |
| Downloading | Pictures are fetched the first time they are needed, not all at once. Home fetches 4 files; a first Derby game 5 more (about 1.4 MB), Galaxy 4 (0.8 MB), Racers 5 (0.7 MB), measured in the browser. For up to 1.5 seconds while they arrive the stage shows its plain backdrop, so the scene does not switch looks. |
| Learning engine | **No change.** `engine.js`, `strategies.js` and `store.js` are identical to the D61 commit (`git diff 95dccc8 -- games/math-arcade/engine.js games/math-arcade/strategies.js games/math-arcade/store.js` is empty). |
| Tests | Browser test sections V (all 40 slots in play, unlock and equip), W (the reviewer's layout findings at 360, 390 and 844 x 390) and P (failed pictures) are new or rewritten; a backup and restore test through the real file input was added (K2); three checks that could fail by timing or rounding were made steady (free-play order now counts the nearly-there facts the D61 rule also brings forward; a timed-round rate allows a last-digit rounding difference; the coach fallback is waited for). The simulation report now prints end-of-plan counts, lapses and longer plans. |

### 13.2 The 40 pictures

All 40 are in `games/math-arcade/art/`, with the pixel size the manifest states (U checks every file). "New" = delivered
for D62; "First" = installed in D61. Scene coordinates are in the 1600 x 900 scene space.

| # | Slot | File | Pixels | KB | Set | Where it is used, and how it is placed |
|---|---|---|---|---|---|---|
| 1 | `arcade-hero` | `arcade-hero.webp` | 1600 x 900 | 187 | First | Home screen hero panel, behind the title and Start button |
| 2 | `card-derby` | `card-derby.webp` | 800 x 600 | 75 | First | Home game card (4:3; 132 px wide beside the text on a phone) |
| 3 | `card-galaxy` | `card-galaxy.webp` | 800 x 600 | 78 | First | Home game card, as above |
| 4 | `card-racers` | `card-racers.webp` | 800 x 600 | 69 | First | Home game card, as above |
| 5 | `coach` | `coach.png` | 512 x 512 | 310 | First | Round portrait in the coaching panel; fetched when coaching first opens |
| 6 | `derby-stadium-sandlot` | `derby-stadium-sandlot.webp` | 1600 x 900 | 314 | First | Default stadium. Mound (895, 500), plate (590, 775) |
| 7 | `derby-stadium-city` | `derby-stadium-city.webp` | 1600 x 900 | 261 | New | Unlockable stadium. Mound (830, 525), plate (780, 800), batter stands 290 left of the plate |
| 8 | `derby-stadium-night` | `derby-stadium-night.webp` | 1600 x 900 | 269 | New | Unlockable stadium. Mound (915, 515), plate (650, 795), batter stands 230 left |
| 9 | `derby-stadium-dome` | `derby-stadium-dome.webp` | 1600 x 900 | 265 | New | Unlockable stadium. Mound (870, 525), plate (760, 805), batter stands 280 left |
| 10 | `derby-batter-blue` | `derby-batter-blue.png` | 2048 x 512 | 577 | First | Default jersey, 4 frames. Drawn 420 high, feet at row 485 of 512; hands (186,190) (264,262) (366,240) (352,158) |
| 11 | `derby-batter-red` | `derby-batter-red.png` | 2048 x 512 | 725 | New | Unlockable jersey, 4 frames. Drawn 384 high, feet at row 502; hands (162,172) (141,224) (355,218) (308,150) |
| 12 | `derby-batter-green` | `derby-batter-green.png` | 2048 x 512 | 659 | New | Unlockable jersey, 4 frames. Drawn 384 high, feet at row 502; hands (175,176) (250,266) (348,226) (318,146) |
| 13 | `derby-batter-gold` | `derby-batter-gold.png` | 2048 x 512 | 779 | New | Unlockable jersey, 4 frames. Drawn 384 high, feet at row 502; hands (175,176) (280,267) (350,240) (325,130) |
| 14 | `derby-pitcher` | `derby-pitcher.png` | 1536 x 512 | 447 | First | Pitcher, 3 frames, 240 high, feet on the stadium's mound; the ball leaves the hand |
| 15 | `derby-ball` | `derby-ball.png` | 256 x 256 | 85 | First | The pitched and batted ball |
| 16 | `derby-bat-wood` | `derby-bat-wood.png` | 500 x 88 | 17 | First | Default bat. Derby bat, drawn from the batter's hands at the angle of each swing frame (its filled part scaled to 236 x 64) |
| 17 | `derby-bat-bolt` | `derby-bat-bolt.png` | 500 x 88 | 53 | New | Unlockable bat. Derby bat, drawn from the batter's hands at the angle of each swing frame (its filled part scaled to 236 x 64) |
| 18 | `derby-bat-flame` | `derby-bat-flame.png` | 500 x 88 | 52 | New | Unlockable bat. Derby bat, drawn from the batter's hands at the angle of each swing frame (its filled part scaled to 236 x 64) |
| 19 | `derby-bat-gold` | `derby-bat-gold.png` | 500 x 88 | 45 | New | Unlockable bat. Derby bat, drawn from the batter's hands at the angle of each swing frame (its filled part scaled to 236 x 64) |
| 20 | `galaxy-bg-sector-1` | `galaxy-bg-sector-1.webp` | 1600 x 900 | 64 | First | Galaxy sector background; covers the screen, never mirrored or repeated |
| 21 | `galaxy-bg-sector-2` | `galaxy-bg-sector-2.webp` | 1600 x 900 | 65 | New | Galaxy sector background; covers the screen, never mirrored or repeated |
| 22 | `galaxy-bg-sector-3` | `galaxy-bg-sector-3.webp` | 1600 x 900 | 96 | New | Galaxy sector background; covers the screen, never mirrored or repeated |
| 23 | `galaxy-bg-sector-4` | `galaxy-bg-sector-4.webp` | 1600 x 900 | 102 | New | Galaxy sector background; covers the screen, never mirrored or repeated |
| 24 | `galaxy-bg-sector-5` | `galaxy-bg-sector-5.webp` | 1600 x 900 | 91 | New | Galaxy sector background; covers the screen, never mirrored or repeated |
| 25 | `galaxy-ship-comet` | `galaxy-ship-comet.png` | 720 x 540 | 307 | First | Default ship, drawn 360 x 270. Blaster tip (700, 322), engine (44, 300) in picture pixels |
| 26 | `galaxy-ship-falcon` | `galaxy-ship-falcon.png` | 720 x 540 | 283 | New | Unlockable ship. Tip (710, 317), engine (70, 292) |
| 27 | `galaxy-ship-viper` | `galaxy-ship-viper.png` | 720 x 540 | 347 | New | Unlockable ship. Tip (698, 296), engine (22, 300) |
| 28 | `galaxy-ship-titan` | `galaxy-ship-titan.png` | 720 x 540 | 357 | New | Unlockable ship. Tip (712, 345), engine (52, 326) |
| 29 | `galaxy-asteroid` | `galaxy-asteroid.png` | 512 x 512 | 348 | First | The asteroid carrying each question; spins |
| 30 | `racers-bg-meadow` | `racers-bg-meadow.webp` | 3200 x 900 | 134 | First | Default track. Scenery ends at row 545; repeats every 3200 px |
| 31 | `racers-bg-desert` | `racers-bg-desert.webp` | 3200 x 900 | 152 | New | Unlockable track. Scenery ends at row 672; repeats every 1600 px; second sun removed from alternate repeats |
| 32 | `racers-bg-city` | `racers-bg-city.webp` | 3200 x 900 | 284 | New | Unlockable track. Scenery ends at row 690; repeats every 1600 px; second moon removed from alternate repeats |
| 33 | `racers-bg-rainbow` | `racers-bg-rainbow.webp` | 3200 x 900 | 236 | New | Unlockable track. Scenery ends at row 612; repeats every 1600 px |
| 34 | `racers-car-zip` | `racers-car-zip.png` | 560 x 280 | 149 | First | Default car, painted. Wheels at x -70 and 72, y -4, radius 27; driver box protected from paint |
| 35 | `racers-car-bolt` | `racers-car-bolt.png` | 560 x 280 | 136 | New | Unlockable car, painted. Wheels at x -68 and 75, y -16, radius 29; driver box [245, 30, 100, 95] protected |
| 36 | `racers-car-rumble` | `racers-car-rumble.png` | 560 x 280 | 158 | New | Unlockable car, painted. Wheels at x -61 and 71, y -1, radius 30; driver box [240, 55, 88, 80] protected |
| 37 | `racers-car-rocket` | `racers-car-rocket.png` | 560 x 280 | 119 | New | Unlockable car, painted. Wheels at x -69 and 71, y -19, radius 26; driver and helmet box [205, 22, 122, 100] protected |
| 38 | `racers-rival-1` | `racers-rival-1.png` | 560 x 280 | 143 | First | Rival car in its own colors. Wheels at x -70 and 67, y -2, radius 27 |
| 39 | `racers-rival-2` | `racers-rival-2.png` | 560 x 280 | 164 | First | Rival car. Wheels at x -75 and 70, y -4, radius 27 |
| 40 | `racers-rival-3` | `racers-rival-3.png` | 560 x 280 | 156 | First | Rival car. Wheels at x -76 and 76, y -3, radius 27 |

Total 9.4 MB on disk (first 18: 3.7 MB; new 22: 5.7 MB). Customization slots without artwork by design of the
40-slot manifest: 4 car paints (a recolor of the car picture) and 3 blasters (a beam color), both drawn by code.

Checked in the running games (B-V): the equipped stadium, jersey and bat are the ones in play and all five Derby
pictures show; the mound is beyond the plate and the bat meets the ball beside the plate in all four stadiums; the four
swing frames show for each jersey; a correct answer still scores and a wrong one still opens the coach. In Galaxy each
of the four ships and five sectors shows, the beam starts at the ship's tip, and the left and right halves of the
sector 3 screen differ (not mirrored). In Racers each car and track shows, a paint changes the car's color, and the
road scrolls. Through the Rewards screen on synthetic stars: buying, equipping, reloading the page and starting a game
shows the newly equipped pictures. Seen in screenshots as well as measured: S `art-derby-*`, `art-swing-*`,
`art-galaxy-*`, `art-racers-*`, `art-car-paints`, `rewards-art`, `unlocked-*`.

### 13.3 The independent reviewer's findings

| Finding | Status | What was done | Evidence |
|---|---|---|---|
| Mobile home page: game-card pictures cropped into tall, narrow strips | Fixed | The picture keeps 4:3 at 132 px wide | B-W at 360 and 390 px (each card picture's shape is 4:3 within 2% and it is no taller than 110 px); S `before-home-phone` and `home-360`, `home-390` |
| Portrait play: a lot of unused space | Fixed | The scene fills the stage height and shows the area around the players | B-W: the gap above or below the scene is at most 6% of the stage at 360 and 390 px in all three games, 796 to 1610 scene units are visible, the players are on screen, keys are at least 44 px; S `before-phone-racers` and `portrait-360-*`, `portrait-390-*` |
| Galaxy backgrounds: mirrored planet seams | Fixed | Galaxy backgrounds are scaled to cover and never mirrored or repeated | B-V (pixel comparison of the two halves on a wide screen in sector 3); S `art-galaxy-*`, `landscape-galaxy`, `desktop-galaxy` |
| New pictures: alignment, clipping, distortion, scroll seams, animation | Fixed where found | Found by looking at screenshots and corrected: batter standing on the mound in the three center-plate stadiums; follow-through bat hidden behind the head; ship and asteroid cut off in portrait; start lights over the fact sign in portrait; the Rocket Racer's helmet taking the paint color; two suns or moons on screen; hard lines where race scenery repeats; scenery cut off by the road | S as listed in 13.2; remaining soft spots are in 13.9 |

### 13.4 Requirement-by-requirement compliance

PASS = shown by the evidence named. NOT VERIFIED = could not be checked in this environment. No item is marked PASS on
the strength of a calculation alone where a screenshot was asked for.

| # | Requirement (owner's request) | Result | Evidence |
|---|---|---|---|
| 1.1 | All 40 pictures implemented; the 18 earlier ones preserved | PASS | U manifest test (40 files on disk, 40 installed, real pixel sizes); B-V "all 40 pictures are loaded", no failed request; `git diff 95dccc8 --stat -- games/math-arcade/art` shows only added files |
| 1.2 | Package's placement guide, proposed manifest, inventory and QA report followed | PASS | Statuses merged into the current manifest (not replaced); the guide's approximate anchors were used as the start and then corrected against screenshots (13.2) |
| 1.3 | Four stadiums, four batter uniforms, four bats, pitcher and batter animation | PASS | B-V Derby loop; S `art-derby-sandlot/city/night/dome`, `art-swing-blue/red/green/gold` |
| 1.4 | Five galaxy environments, four ships | PASS | B-V Galaxy loop; S `art-galaxy-1-comet` to `art-galaxy-5-comet` |
| 1.5 | Four race environments, four player vehicles, three competitors | PASS | B-V Racers loop; S `art-racers-*` |
| 1.6 | Wheel position and spin, vehicle colors, expressions, special effects | PASS | S `art-car-paints` (three new cars in four paints; drivers and helmets keep their colors), `art-racers-*`; B-V paint and scroll checks. Characters' expressions are those in the delivered pictures |
| 1.7 | Unlocking, equipping and persistence of rewards | PASS | B-V Rewards part (buy with synthetic stars, equip, reload, play); B-I; U rewards test |
| 1.8 | Pictures are interactive game assets; equations and effects stay dynamic | PASS | Questions, scoreboard, signs, beams, flames, wheels, sparks and fireworks are drawn by code over the pictures; no picture contains words or numbers (manifest rule) |
| 2.1 to 2.4 | Reviewer's findings | PASS | 13.3 |
| 2.5 | Judged from rendered screenshots, not only layout arithmetic | PASS | Every screenshot named in this section was opened and looked at; the defects listed in 13.3 were found that way |
| 3.1 | All 144 facts and all calculations correct | PASS | U "all 144 ordered facts", "every coaching strategy is mathematically true" (547 strategies, 1,232 equations) |
| 3.2 | Active recall (typed answers, no multiple choice) | PASS | B-B, B-E, B-F |
| 3.3 | Adaptive practice, spaced retrieval, retention checks | PASS | U adaptive and spaced-repetition tests; P unused-room and retention tests; B-L, B-Q |
| 3.4 | Instructional feedback after a miss | PASS | B-C; S `derby-coach`, `derby-coach-2`, `phone-coach` |
| 3.5 | Independent and assisted answers kept apart | PASS | U "each answer is counted in the right place", "assisted answers never count toward mastery"; P open-coaching test |
| 3.6 | Accuracy and fluency reported separately | PASS | P fluency tests; B-K; S `dashboard` |
| 3.7 | 14-day scheduling works | PASS for a learner who answers correctly; see 13.6 for everyone else | P; SIM |
| 3.8 | Mastery standard unchanged, not lowered | PASS | P "the mastery rule itself is unchanged" (3 independent answers, 2 days, 1 in mixed practice, in a row); engine files identical to D61 |
| 3.9 | Dashboard accuracy | PASS | B-K (every tile, all 144 cells, day rows and counts compared with the engine run on the saved data) |
| 3.10 | Previously saved progress intact | PASS | P "progress saved by the first version opens unchanged"; the storage key and record shape did not change in D62; equipped items are stored by the same ids |
| 4.1 | Smooth animation | PASS in headless Chrome; NOT VERIFIED on a real phone | 16.7 ms average and 16.8 ms worst frame over 180 frames in each game at 390 x 844 and 1366 x 768 on the test machine |
| 4.2 | Satisfying correct answers, supportive coaching | PASS | B-B, B-C, B-U; S `derby-hit`, `galaxy-hit`, `derby-coach` |
| 4.3 | Sound and narration controls | PASS for the controls and what is asked of the browser; sound by ear NOT VERIFIED | B-J |
| 4.4 | Large controls | PASS | B-N, B-W (keys at least 44 px) |
| 4.5 | Consistent art and typography; age-appropriate | PASS by review of the screenshots | S (all) |
| 4.6 | Responsive desktop, tablet, phone | PASS | B-N, B-W; S `desktop-*`, `laptop-*`, `tablet-*`, `tablet-wide-*`, `portrait-*`, `landscape-*` |
| 4.7 | Keyboard and reduced motion | PASS | B-B (keyboard play), B-A, B-O |
| 4.8 | No unreadable equations, overlapping controls or needless instructions | PASS at the tested sizes | B-N, B-W overlap checks; S |
| 5 | Twelve-part self-audit, with real browser interaction | Done | 13.5 |
| 6 | One consolidated packet | Done | This section and the pull request description |
| 7 | Release gates | Met except the two that belong to others | CI result and merge state are on the pull request; ChatGPT's audit and the owner's approval are outstanding, so nothing is merged |

### 13.5 Forensic self-audit

| # | Audit | Result | What was checked |
|---|---|---|---|
| 1 | Requirements compliance | PASS, with the NOT VERIFIED items in 13.9 | 13.4 |
| 2 | Functional | PASS | In a real browser: correct, incorrect and assisted answers, repeated misses, pause, refresh and resume (also mid-coaching), finishing a session, rewards, assessment, timed round, backup and restore through the real file input (B-K2: the file equals the saved records; a wrong file is refused; restoring into an emptied browser brings every record back), erase, two tabs, blocked storage (B-A to B-U) |
| 3 | Mathematical | PASS | 144 facts; every strategy line true; assessment covers each fact once; scores equal the answers (U) |
| 4 | Educational logic and mastery | PASS | Mastery rule unchanged and re-derived from history in simulation (P); lapses remove mastery (U, P, B-L) |
| 5 | UI and visual | PASS at the tested sizes | Screenshots reviewed at 360 x 740, 390 x 844, 844 x 390, 768 x 1024, 1024 x 768, 1366 x 768, 1920 x 1080 |
| 6 | Artwork integration | PASS | 13.2 |
| 7 | Gameplay and animation | PASS | B-B, B-E, B-F, B-U, B-V (swing frames, beam, scroll, wheels) |
| 8 | Mobile and tablet | PASS in emulated sizes; real devices NOT VERIFIED | B-N, B-W |
| 9 | Accessibility | PASS for keyboard, labels, live feedback, focus, reduced motion, touch sizes; screen reader NOT VERIFIED | B-A, B-B, B-O, B-W |
| 10 | Performance | PASS on the test machine; real phone NOT VERIFIED | On-demand downloads (B-V: home fetches 4 pictures, a first Derby game only its own 5); frame times in 4.1; tint and strip canvases are built once and reused |
| 11 | Persistence and privacy | PASS | One storage key plus two small markers, no network requests off the site, no names, no tracking (U "keeps to Study Scoop rules"; B-O; site build verifier) |
| 12 | Regression | PASS | 13.7 |

### 13.6 Mastery simulations, reported as they came out

A simulated learner plays one daily challenge a day through the real engine. Each row is 30 seeded runs; three numbers
are lowest / average / highest. "End of the plan" is the count on the last day, after any mastered fact that was later
missed has lost its mastery. Run `node scripts/math-arcade-simulate.js` to reproduce.

| Learner and schedule | Mastered at the end of the plan | Runs ending with all 144 | Runs that reached 144 on some day | Highest count on any day | Mastered facts later missed (lapses) | Automatic at the 3-second goal, at the end | Shortest session (questions) |
|---|---|---|---|---|---|---|---|
| Perfect, standard, 14 days | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 8 to 8) | 144 / 144 / 144 | 0 / 0 / 0 | 144 / 144 / 144 | 64 |
| Perfect, short, 14 days | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 14 to 14) | 144 / 144 / 144 | 0 / 0 / 0 | 144 / 144 / 144 | 34 |
| Perfect, standard, misses days 4 and 9 | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 10 to 10) | 144 / 144 / 144 | 0 / 0 / 0 | 144 / 144 / 144 | 64 |
| Perfect, standard, misses days 2, 5, 6, 10 and 13 | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 12 to 12) | 144 / 144 / 144 | 0 / 0 / 0 | 144 / 144 / 144 | 64 |
| Perfect, short, misses days 4 and 9 | 115 / 117 / 119 | 0 of 30 | never | 115 / 117 / 119 | 0 / 0 / 0 | 115 / 117 / 119 | 34 |
| Perfect but slow (6 s to start typing), standard | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 8 to 8) | 144 / 144 / 144 | 0 / 0 / 0 | 0 / 0 / 0 | 64 |
| Perfect but slow (9 s), standard | 144 / 144 / 144 | 30 of 30 | 30 of 30 (day 8 to 8) | 144 / 144 / 144 | 0 / 0 / 0 | 0 / 0 / 0 | 64 |
| 95% first-try accuracy, standard | 137 / 140.3 / 143 | 0 of 30 | 4 of 30 (day 8 to 13) | 141 / 142.7 / 144 | 10 / 19 / 28 | 138 / 140.8 / 144 | 64 |
| 90% first-try accuracy, standard | 129 / 137.3 / 142 | 0 of 30 | never | 137 / 140.1 / 143 | 21 / 31.8 / 41 | 130 / 138.2 / 142 | 64 |
| 80% first-try accuracy, standard | 123 / 130.3 / 138 | 0 of 30 | never | 130 / 134 / 138 | 26 / 42.7 / 57 | 123 / 131.2 / 139 | 67 |
| 70% first-try accuracy, standard | 119 / 123.9 / 130 | 0 of 30 | never | 122 / 125.9 / 131 | 21 / 36 / 47 | 119 / 124.2 / 132 | 73 |
| 90% accuracy, standard, misses days 4 and 9 | 131 / 137.6 / 143 | 0 of 30 | never | 138 / 139.8 / 143 | 15 / 22.1 / 27 | 133 / 138.2 / 143 | 64 |
| 90% accuracy and slow (6 s), standard | 129 / 137.3 / 142 | 0 of 30 | never | 137 / 140.1 / 143 | 21 / 31.8 / 41 | 0 / 0 / 0 | 64 |
| 90% first-try accuracy, short | 114 / 120.7 / 129 | 0 of 30 | never | 114 / 120.7 / 129 | 0 / 2.5 / 6 | 114 / 120.7 / 129 | 34 |
| 80% first-try accuracy, short | 82 / 96.4 / 110 | 0 of 30 | never | 82 / 96.4 / 110 | 1 / 4 / 8 | 82 / 96.4 / 110 | 35 |

Longer plans for learners who make mistakes (standard sessions, every day):

| Learner and schedule | Mastered at the end of the plan | Runs ending with all 144 | Runs that reached 144 on some day | Highest count on any day | Mastered facts later missed (lapses) | Automatic at the 3-second goal, at the end | Shortest session (questions) |
|---|---|---|---|---|---|---|---|
| 90% accuracy, 21 days | 131 / 136.7 / 142 | 0 of 30 | never | 138 / 140.7 / 143 | 55 / 66.3 / 83 | 132 / 137.6 / 142 | 64 |
| 90% accuracy, 28 days | 133 / 137 / 142 | 0 of 30 | never | 140 / 141.1 / 143 | 85 / 100.6 / 117 | 134 / 137.9 / 142 | 64 |
| 80% accuracy, 21 days | 120 / 129.4 / 136 | 0 of 30 | never | 133 / 135.3 / 139 | 85 / 97.5 / 114 | 120 / 130.2 / 138 | 67 |
| 80% accuracy, 28 days | 125 / 129.2 / 135 | 0 of 30 | never | 134 / 136 / 140 | 138 / 152 / 161 | 125 / 130.3 / 135 | 67 |

Day by day, standard sessions, seed 1 (perfect learner, then a 90% learner):

| Day | Questions | New facts | Facts started | Mastered (perfect) | Mastered (90%) |
|---|---|---|---|---|---|
| 1 | 64 | 24 | 30 | 0 | 0 |
| 2 | 64 | 20 | 50 | 30 | 23 |
| 3 | 64 | 20 | 70 | 47 | 37 |
| 4 | 64 | 20 | 90 | 69 | 56 |
| 5 | 64 | 20 | 110 | 90 | 72 |
| 6 | 64 | 20 | 130 | 110 | 83 |
| 7 | 64 | 14 | 144 | 130 | 103 |
| 8 | 64 | 0 | 144 | 144 | 127 |
| 9 | 64 | 0 | 144 | 144 | 136 |
| 10 | 64 | 0 | 144 | 144 | 137 |
| 11 | 64 | 0 | 144 | 144 | 139 |
| 12 | 64 | 0 | 144 | 144 | 138 |
| 13 | 64 | 0 | 144 | 144 | 137 |
| 14 | 64 | 0 | 144 | 144 | 136 |

What this shows, plainly:

- A learner who answers every question correctly masters all 144 facts by day 8 with Standard sessions, with two
  missed days (day 10), and with five missed days (day 12). Answering slowly does not change mastery; it only keeps the
  facts out of the "automatic" count.
- Short sessions finish only on day 14 for a perfect learner, and do **not** finish if two days are missed (115 to 119).
- A learner who makes mistakes does **not** reach 144 within 14 days in any run at 90%, 80% or 70% first-try accuracy,
  and 4 runs in 30 at 95% touched 144 on one day and then fell back. The rule that causes this is deliberate and
  unchanged: a miss on a mastered fact removes its mastery until it is earned again.
- Longer plans do not close the gap for a learner whose accuracy stays the same forever: at 90% the count levels off
  near 137, at 80% near 130. A simulated learner never improves; a real learner who learns the missed facts will do
  better than these rows, but that has not been measured.
- So "all 144 in 14 days" is a target the plan is built to make possible, not a promise. The dashboard reports a
  learner who is behind the plan as behind.

### 13.7 Test results for this candidate

| Check | Result |
|---|---|
| `npm test` (all unit tests) | 524 pass, 0 fail |
| `npm run proofread` | 0 findings |
| `node scripts/build-site.js _site` | Verified: approved files only, every reference resolves, data valid, no personal names |
| `node tests/math-arcade.browser.js` (repository) | 683 checks passed |
| `node tests/math-arcade.browser.js --site _site` (built site, as it would be published) | 674 checks passed (the failed-picture section needs the repository server) |
| `npm run test:all` (every suite, repository then built site) | Every suite passed, run as its two halves. Repository (`npm run test:browser`): homework weeks 267 / 220 / 220 / 225, site 300, weekly lab 300, layout 81, focused learning 21, Chapter 8 hub 75, projects 182, Fraction Championship 589, Fraction Flavors 728, Math Arcade 683. Built site (`npm run test:site`, one complete run, exit 0): site 302, homework 220 / 220 / 225 / 267, weekly lab 300, layout 81, focused learning 21, Chapter 8 hub 75, projects 182, Fraction Championship 589, Fraction Flavors 730, Math Arcade 674. The single command stopped twice at the Math Arcade repository step on a check that fails by timing (the three made steady in 13.1); after those fixes that step was run again on its own (683) and the built-site half was run complete. CI runs the whole sequence again on the pull request |
| CI on the pull request | See the pull request's checks for the head commit |

### 13.8 Screenshots

In `docs/screenshots/math-arcade/` (81 WebP files, from the test run on this candidate, synthetic data):

- Before and after: `before-home-phone`, `home-360`, `home-390`; `before-phone-racers`, `portrait-360-racers`, `portrait-390-racers`.
- Home and flow: `home`, `home-phone`, `daily-intro`, `quick-check`, `daily-done`, `pause`, `assessment-result`, `rewards`, `rewards-art`, `dashboard`, `dashboard-plan`, `dashboard-phone`.
- Default games: `derby-ask`, `derby-hit`, `derby-coach`, `derby-coach-2`, `galaxy-ask`, `galaxy-hit`, `racers-ask`.
- Every unlockable picture in play: `art-derby-sandlot/city/night/dome`, `art-swing-blue/red/green/gold`, `art-galaxy-1-comet`, `art-galaxy-2-falcon`, `art-galaxy-3-viper`, `art-galaxy-4-titan`, `art-galaxy-5-comet`, `art-racers-meadow-zip`, `art-racers-desert-bolt`, `art-racers-city-rumble`, `art-racers-rainbow-rocket`, `art-car-paints`, `art-coach`, and on a phone `unlocked-derby-city-small`, `unlocked-derby-dome-phone-pose2`, `unlocked-galaxy-viper-s3-small`, `unlocked-racers-bolt-desert-small`.
- Sizes: `portrait-360-*` and `portrait-390-*` (phone upright), `landscape-*` (844 x 390), `phone-*`, `phone-wide-*`, `tablet-*` (768 x 1024), `tablet-wide-*` (1024 x 768), `laptop-*` (1366 x 768), `desktop-*` (1920 x 1080), each for derby, galaxy, racers and the coach.
- A picture that fails to load: `art-missing`.

### 13.9 Remaining limitations and what is not verified

Not verified (nobody has done these; they need a person and a device):

- Sound and narration by ear. The tests confirm what the page asks the browser to play, not how it sounds.
- A real phone, tablet or Chromebook. All sizes were emulated in headless Chrome on a test machine; frame rate, touch
  feel and download time on the learner's own device are unknown.
- A screen reader.
- A real session with the learner, including whether the games hold the learner's interest and whether the coaching helps.
- The owner's private preview inside the Claude viewer (13.11).

Known and left as they are:

- Imperfect learners do not finish in 14 days (13.6). Short sessions leave no room for a missed day.
- Race scenery repeats about every 1600 scene units; the join is cross-faded, so a soft blended band passes by rather
  than a hard line, and on Rainbow Speedway two rainbows can be on screen together on a wide screen.
- Home Run Derby on a screen wider than 16:9 still fills the sides with a dimmed mirror of the stadium (the field needs
  its landmarks to stay put). Galaxy no longer mirrors.
- The pitcher holds one pose while the ball waits for an answer.
- Paint colors and blasters are drawn by code (no picture slots).
- All pictures together are 9.4 MB; a game fetches only what it shows, but the Rewards screen fetches the full-size
  picture of each shop item as it scrolls into view, including the large backgrounds.
- A picture that arrives more than 1.5 seconds late appears in place of the code-drawn version mid-scene.
- Progress lives in one browser on one device (dashboard > Save a backup file moves it). Two tabs: the newest owns saving.
- Print report and Save a backup file need a normal browser tab.

### 13.10 Rollback

- Before merging: nothing to roll back; production is `7f4149c`.
- After merging: revert the pull request's merge commit. Production returns to `7f4149c` (the first version, with
  code-drawn pictures). Progress saved by the candidate still opens there: the older version ignores the added fields,
  and an equipped item it knows by the same id simply shows its drawn version.
- To drop only the 22 new pictures while keeping the D61 corrections: set their `status` back to `pending` in
  `games/math-arcade/asset-manifest.json`; the games draw those slots by code again with no other change.

### 13.11 Candidate and preview

- Branch `feature/math-arcade-audit-corrections`, pull request https://github.com/bazeocrisy/Study-Scoop/pull/110.
- Candidate code commit: `0d63862` (the 22 pictures are the commit before it, `851aedd`). The commit after it adds
  only this document, `docs/DECISIONS.md`, `STATUS.md` and the art folder's README; it changes nothing that is
  published. The pull request's head is that last commit.
- To review the exact candidate in a browser without publishing anything:
  `git fetch origin feature/math-arcade-audit-corrections`, `git checkout 0d63862`, `npm run serve`, then open
  `games/math-arcade.html` at the address it prints. `node scripts/build-site.js _site` builds the same files that a
  merge would publish.
- A private preview of commit `0d63862` (the arcade page and its folder only, with the page's security header removed
  and the two site links replaced by a "preview" label so it can run alone) was created for the Product Owner in
  their Claude account. It is visible to the owner only, is not part of GitHub Pages, and keeps its practice data apart
  from the real site. It ran when served locally; how it behaves inside the Claude viewer was not checked (Print and
  Save a backup file are not expected to work there).
- No GitHub Pages setting was changed and `main` was not touched.

## 14. Internal forensic audit and corrections (D63)

Full record: `docs/audit/math-arcade/` (`EVIDENCE-PACKAGE.md` for the 13 deliverables, `REMEDIATION.md` for defect to
correction to test to verification traceability, the original audit reports, the defect register and every
verification report, each committed before the corrections it led to).

What changed for the learner and the grown-up, compared with sections 4 and 13:

- **Saved progress:** a backup file is checked in full before anything changes and replacing asks first; unreadable
  saved data is set aside with a recovery screen instead of being lost; a tab that lost saving ownership stays stopped;
  a full device storage shows an "out of room" strip; history is capped per kind (about the latest 60 assessment parts
  and 110 timed rounds, older ones let go, the dashboard says so) to stay under 1 MB at two years.
- **Learning rules (section 4):** the mastery rule, Leitner intervals and how levels rise in ordinary play are
  unchanged (proven against production's engine: 1,371,068 answers, 0 differences). New: in a round whose facts were
  named in the address (`?facts=`), a fact repeated the same day rises at most once that day and earns 2 stars; while
  more than 24 missed facts (12 in short sessions) wait, new facts are held, but at most for 2 days before 2 new facts
  are added, and the dashboard says when new facts are slowed. Daily practice is always 54 questions (28 short). A
  missed fact never comes back as the very next question; a miss on the last practice question is not asked again
  that session.
- **Coaching:** no strategy shows or says the product before the reveal; times-one and 5 x b hints were rewritten.
  527 strategies and 1,219 equations are now checked (the figures 547 and 1,232 in sections 11 and 13 are from before).
- **Play:** pause and a hidden tab hold every step; Enter always sends a typed answer; Hear speaks even with sound off;
  the arcade uses device voices only, so nothing is sent off the device; races are decided by answers, not chance.
- **Layout:** the coach fits small and sideways phones with the whole picture, a pinned "Your turn" and Hear, and a
  "More below" cue; the quiz keypad stays on screen on small phones; contrast, focus rings, touch targets and reduced
  motion were corrected.
- **Simulations (replaces the table in 13.6; `node scripts/math-arcade-simulate.js`, 30 seeded runs, mastered at day
  14, lowest / average / highest):** perfect, standard: 144 by day 8; perfect, short: 144 by day 14; 95%: 137 / 140.4 /
  143; 90%: 130 / 137.2 / 141; 80%: 124 / 130.9 / 138; 70%: 117 / 123.5 / 131; 50%: 41 / 58 / 73; 20%: 0 / 0.8 / 3;
  0%: 0. Short sessions: 90%: 113 / 121 / 128; 80%: 83 / 94.5 / 111; 50%: 18 / 30.2 / 45.
- **Open and disclosed:** Y-01 (coach steps behind "More below" on very short wide windows), Y-02 (assessment keypad
  partly below the fold at 720 x 540 and 800 x 600), V4-08 (a slow accurate child can lose at the opt-in arcade pace),
  and the original "Disclose" items, including division not built (S-01).
- **Rollback:** before merging, nothing to roll back (production is `1fc7149`). After merging, revert the merge
  commit; data saved by the candidate opens in `1fc7149` with nothing lost (verified with really played data in both
  directions).

## 15. Division and Basketball Shootout (D64)

Branch `feature/math-arcade-division-basketball`. Built at the owner's request; not published until the owner approves.

- **Two operations.** Home has a Multiplication / Division choice, remembered in the settings. The existing engine takes
  the operation; nothing was rebuilt. Division uses all 144 ordered facts from the multiplication tables
  (dividend = a x b, divisor a or b, quotient the other; a and b from 1 to 12), with ids such as `56/7`. No remainders,
  decimals, fractions or division by zero.
- **Long division notation** everywhere a question is asked (four games, daily challenge, Quick Check, assessment,
  timed round): the dividend inside the bracket, the divisor outside on the left, the answer box above. Shared code:
  `games/math-arcade/question.js`. The horizontal "56 ÷ 7" appears only in coach text and screen-reader labels
  ("56 divided by 7").
- **Division coaching:** fact family (7 x ? = 56, ? x 7 = 56, 56 ÷ ? = 7, 56 ÷ 7 = ?), missing factor (count by 7s),
  equal groups (56 dots in 7 groups), with special first strategies for dividing by 1 and dividing a number by itself.
  As for multiplication, the answer appears only on the second miss.
- **Separate records:** division has its own facts, plan, daily challenge, sessions and assessments, saved as an optional
  `div` field under the same storage key. The same mastery rule and review intervals apply. Multiplication records are
  unchanged. Stars, the shop, trophies and settings are shared. The mastery trophies (Dozen Master to Multiplication
  Master) count multiplication facts only.
- **Practice choice:** free play can be "all tables, mixed" or one table (multiplication: facts containing that number;
  division: that divisor). A one-table round gives no mixed-practice credit. The daily challenge always follows the plan.
- **Grown-up dashboard:** a Multiplication / Division switch; division grid rows are divisors and cells show dividends;
  printing includes both reports.
- **Math Racers:** "Multiplication Racers" is shown as "Math Racers" for both operations (internal id `racers`).
- **Basketball Shootout** (`hoops`, `games/math-arcade/scene-hoops.js`), built on the same scene interface: a correct
  answer is a swish (2 points, streak up); a wrong answer rolls off the rim, then the coach; a helped answer is a recovery
  shot off the backboard (1 point, assisted record, 2 stars, no independent credit, no records). Scoreboard: points,
  baskets made / attempted, streak, best. Records (best streak, most baskets in a round, baskets on your own) and two
  trophies (Nothing but Net, Hot Hand) use the existing counters. Shop: 4 courts, 4 jerseys, 4 basketballs (one of
  each free). No timing skill; reduced motion, pause and the hidden tab behave as in the other games. The court, hoop,
  ball and the Black player characters are drawn in code until final art is supplied: 11 picture slots are listed as
  `pending` in `asset-manifest.json` (`card-hoops.webp` 800 x 600; `hoops-court-gym/park/arena/championship.webp`
  1600 x 900; `hoops-hoop.png` 640 x 1120 transparent; `hoops-player.png` 2560 x 640 transparent, 5 frames;
  `hoops-ball-classic/flag/glow/gold.png` 128 x 128 transparent). Install as for the other games (see `art/README.md`).
- **Rollback:** production (`e55b993`) opens saved data from this version with no error and multiplication intact, but
  it drops the division records and the Basketball Shootout shop items the next time it saves. Stars are kept.
- **Tests:** `tests/unit/math-arcade-division.test.js` (division facts, strategies true for all 144, separate records,
  migration, rollback), `tests/math-arcade-division.browser.js` and `tests/math-arcade-hoops.browser.js` (both in
  `npm run test:browser`, `npm run test:site` and CI). Existing suites changed only where the fourth game or the rename
  made a count or name wrong (game cards 3 to 4, picture slots 40 to 51 with 11 pending, free items 8 to 11, shop
  picture items 24 to 32, one division id format).

