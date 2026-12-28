# Math Arcade internal audit: performance, reliability, game mechanics, animation, audio, test quality

Auditor area: PERF. Commit audited: 95477d9 (working tree at /home/user/study-scoop, read-only; nothing in the repository was changed).
Environment: headless "Chrome for Testing 158" driven over CDP through tests/lib/harness.js, 4 CPU cores, local static server (no compression, HTTP/1.1), synthetic data in fresh profiles.

Everything below was produced by the scripts in this folder (`/tmp/claude-0/s/032174224354/scratchpad/audit/perf/`); each finding names its script and log.

## Limits of this audit (read first)

- **I cannot hear.** Audio was checked through `__arcade.audioLog`, spies on `AudioContext` / oscillator / buffer-source `start()`, the master gain value and a recording `speechSynthesis` stand-in. Loudness, clipping, how the voice sounds and whether Chrome's real voice drops a line were not tested.
- **Headless Chrome rasterises the canvas on the CPU (no GPU).** Frame-rate numbers under throttling are therefore pessimistic for a real device and should be read as relative, not as a prediction for a given Chromebook. The code-level consequences of slow frames (PERF-04) are real regardless.
- No real phone, tablet, Chromebook, Safari or Firefox was used. Tab hiding was simulated (overriding `document.hidden` + dispatching `visibilitychange`, and skewing `performance.now()`), not done with a real background tab.
- Image / canvas (GPU) memory was not measured, only the JS heap, DOM nodes, listeners, timers and object counts. The picture-memory figures in PERF-13 are computed from the manifest, not measured.
- GitHub Pages serves gzip over HTTP/2; my server does neither. Byte counts are uncompressed sizes; pictures are already compressed so those are accurate, JS/CSS (about 350 KB raw) would be roughly a quarter of that on Pages.
- Division is not implemented (documented scope fact). The owner's request mentions division 1-12; recorded here only as a scope note, it is outside my area.

## Existing test suites, run once each, unmodified

| Command | Result | Log |
|---|---|---|
| `npm test` | 524 tests, 524 pass, 0 fail, 0 skipped, exit 0 | `npm-test.log` |
| `node tests/math-arcade.browser.js` | "683 checks passed", exit 0 | `browser-test.log` |

(Both ran while another of my measurements was running; they still passed.)

---

## Findings

### PERF-01 (P2) Pause and a hidden tab do not stop what is already scheduled: the next question, its sounds and narration, and the coach all arrive behind the pause card, and that question's answer time is recorded too short
- **Affected:** play.js (all three games), pause button, Escape, tab switch; fluency data; Derby home runs.
- **Expected:** While paused (or while the tab is hidden, which pauses) nothing new happens: no new question, no sound, no speech; and time away is not counted in or out of the answer time.
- **Actual:**
  - Pause within the celebration of a correct answer: about 1 to 2.6 s later the next question is asked *under* the pause card: `sfx:pitch` / `whoosh` / `engine`, `sfx:unlock` (trophy) and the narration "6 times 7" are all issued while `paused: true`.
  - After "Keep playing", answering that question recorded `ms = 0` and recall time `0` in the fact history (`[…, "i", 0, "derby", 1, 42, 0]`) in all three games. Recall 0 counts as a "fast" answer for the fluency numbers and makes the Derby hit a home run.
  - Pause right after a wrong answer (before the coach opens): the coach opens under the pause card and its strategy is read aloud while paused (`speak: "Seven is five and two more. Break 7 into…"`).
  - The same path runs when the tab is hidden during a celebration (`onVisible` calls `pause()`), so a child who answers and switches tabs gets the next question spoken from a background tab.
- **Reproduce:** `#/play/derby?facts=7x8,6x7` → type 56, GO → press ⏸ within about 1 s → wait 4 s (state shows `phase: "asking", fact: "6x7", paused: true`) → Keep playing → type 42, GO → look at `facts['6x7'].history`.
- **Evidence:** `t3-pause.mjs` → `t3-pause.log` (section `A_pauseDuringCelebration`, all three games), `t10-misc.mjs` → `t10-misc.log` ("pause after wrong"), screenshots `shots/pause-derby-during-celebration.png`, `shots/pause-after-wrong.png`.
- **Root cause:** play.js:98 `later()` timers are plain `setTimeout`s that `pause()` (258-274) never holds; `next()` (108-131) and `teach()` run regardless of `S.paused`. `next()` sets `S.askedAt = now; S.pausedTotal = 0` while paused, then `resume()` (278) adds `now - S.pausedAt` where `pausedAt` is *earlier* than `askedAt`, so `ms = now - askedAt - pausedTotal` (172) is short by the time between the pause and the new question (negative, clamped to 0 by engine.js:194). `audio.hush()` is called once at pause, but later `audio.say` / `audio.sfx` calls are not gated on the pause.
- **Recommended correction:** Make `later()` pause-aware (hold the remaining time on pause, re-arm on resume), or have `next()` / `teach()` defer while `S.paused` and run from `resume()`. In `resume()` clamp with `S.pausedTotal += now - Math.max(S.pausedAt, S.askedAt)`. Add a browser test: pause during judging, assert no `say`/`sfx` log entries and unchanged `count` until resume, and a sane `ms` afterwards.

### PERF-02 (P2) The Rewards page downloads 5.3 to 5.9 MB of full-size artwork to show small thumbnails
- **Affected:** `#/rewards` (the shop).
- **Expected:** A shop of about 160 × 112 px swatches costs tens of kilobytes; on a phone connection it is usable in a few seconds.
- **Actual:** 16 pictures / 5,311 KB at 390 × 844 and 20 pictures / 5,873 KB at 1366 × 768 (page total 5.7 to 6.2 MB). Every swatch `<img>` points at the game asset itself: 2048 × 512 batter sheets (576 to 779 KB each), 1600 × 900 stadiums, 3200 × 900 track strips, 720 × 540 ships. On the slow-3G profile (400 kbit/s, 400 ms) only 8 of the pictures (1.3 MB) had arrived 60 s after the page was shown; the full set needs roughly two minutes. For comparison a game screen is 1.1 to 1.8 MB.
- **Reproduce:** Fresh profile, open `games/math-arcade.html#/rewards`, read `performance.getEntriesByType('resource')`.
- **Evidence:** `t1-load.mjs` → `t1-load.log` rows `rewards` (cpu 1, both sizes; cpu 4 slow3G).
- **Root cause:** app.js `swatch()` uses `art.url(<game asset>)` for the thumbnail (`loading="lazy"` only delays the off-screen ones; scrolling the page loads all of them).
- **Recommended correction:** Ship small thumbnail files (or one sprite) for the shop, or keep the existing code-drawn SVG swatches on the shop and show the artwork only for the equipped item.

### PERF-03 (P2) The whole arcade waits for `asset-manifest.json`; if it hangs, or parses to an unexpected shape, the page stays on "Warming up the arcade…" forever with no message
- **Affected:** start-up of every route (app.js last line `art.loadManifest().then(route)`), assets.js `loadManifest`.
- **Expected:** Pictures are optional ("with a slot pending the games draw their own"). A slow, hung or malformed manifest should never stop the home page or a game, and a failure to start should tell the learner something.
- **Actual (measured):**
  - manifest 404 → fine (code-drawn game starts). HTML returned with status 200 → fine.
  - manifest delayed 8 s → nothing but "Warming up the arcade…" for 8 s (first question only after about 9.5 s), although every script had already loaded.
  - manifest connection hangs → "Warming up the arcade…" indefinitely (still there at 6 s; there is no timeout).
  - manifest is valid JSON of another shape (`{}`, `{"assets":null}`, `[]`, an array with a `null` entry) → uncaught `TypeError: manifest.assets is not iterable` (assets.js:15) / `Cannot read properties of null (reading 'status')` (assets.js:16), the promise rejects, `route` never runs, page stuck on "Warming up the arcade…" forever.
  - Related: if one module fails or hangs (tested `scene-racers.js` 404 and hang) the page also stays on "Warming up the arcade…" with no error text and no retry.
- **Reproduce:** Serve the site with the manifest request held open (or returning `{}`), open any arcade route.
- **Evidence:** `t7-late.mjs` → `t7-late.log` keys `manifest_*`, `module404`, `moduleHang`; screenshots `shots/manifest-hang.png`, `shots/manifest-emptyObject.png`, `shots/module404.png`.
- **Root cause:** assets.js:11-19: the `try` covers only `fetch` + `json()`; the loop over `manifest.assets` is outside it and unvalidated; no `AbortController`/timeout; app.js makes the first render depend on that promise and has no `.catch`. The HTML's loading line has no timeout fallback.
- **Recommended correction:** Validate (`Array.isArray(manifest.assets)`, skip non-objects) inside the `try`; race the fetch against a short timeout (2 to 3 s) and start with code-drawn scenes, adopting the manifest when it arrives; `loadManifest().catch(() => {}).then(route)`; after about 10 s of "Warming up…" show "Something did not load. Check the connection and reload."

### PERF-04 (P2) When frames take longer than 50 ms, practice time is under-counted and the animations run in slow motion and are cut off
- **Affected:** play.js frame loop: practice time on the grown-up dashboard (`days[].activeMs`, session `activeMs`), all scene animation.
- **Expected:** Practice time equals the time a question or the coach was on a visible screen, whatever the frame rate. A celebration finishes before the next question.
- **Actual:** Measured over 10 s of a question being on screen:

  | Screen | CPU throttle | Game | fps | Practice time counted |
  |---|---|---|---|---|
  | 1366 × 768, DPR 1 | 1× | Derby | 59.9 | 100 % |
  | 1366 × 768, DPR 1 | 6× | Racers | 21.5 | 95 % |
  | 1024 × 768, DPR 2 | 4× | Derby | 16.7 | 83 % |
  | 1024 × 768, DPR 2 | 4× | Racers | 14.2 | 72 % |
  | 1366 × 768, DPR 2 | 4× | Racers | 11.0 | **56 %** |

  In the slow rows the home-run ball was still in flight (`ballShown: true`) and the turbo flame still on (`turbo 0.19 to 0.23`) when the next question replaced them, because the next-question timer is wall-clock while the animation advances by the clamped `dt`.
- **Reproduce:** `Emulation.setDeviceMetricsOverride` 1366 × 768 DPR 2, `Emulation.setCPUThrottlingRate` 4, `#/play/racers`, leave one question up for 10 s, compare the change in `__arcade.data().days[...].activeMs` with the wall time.
- **Evidence:** `t9-slowframes.mjs` → `t9-slowframes.log`.
- **Root cause:** play.js:328 `dt = Math.min(0.05, …)` (a sensible clamp for animation) is reused at 334-335 as the measure of practice time (`add = dt * 1000`), so every frame longer than 50 ms loses the excess. `later(Math.max(500, out.ms), next)` (210) is real time; scenes integrate the clamped `dt`.
- **Caveat:** The fps values come from software canvas rendering; how often a real low-end Chromebook drops below 20 fps was not measured. The accounting error itself needs only frames over 50 ms.
- **Recommended correction:** Count practice time from the real elapsed time (cap a single gap at, say, 1 s to ignore sleeps) separately from the animation `dt`; let scenes take several clamped sub-steps for a long frame so animation keeps real-time pace. Optionally lower the canvas resolution (cap DPR at 1.5, or 1 when frames are slow).

### PERF-05 (P2) Multiplication Racers: a 10-question free-play round ends in the middle of the race whenever the learner misses two or more questions; the race is never finished or won
- **Affected:** Racers free play (round end, "Wins", Checkered Flag / Racing Champion trophies).
- **Expected:** A round ends with a race result. A learner who needs practice can still finish, and sometimes win, a race.
- **Actual:** The race is 1000 units; a first-try answer is 100 (+10 per streak tier), a miss + helped answer is 20 + 50 = 70. With 3 helped answers my real-browser round ended at 910 of 1000: the end screen says "Round complete! … Place 1st · Wins 0" with no finish line, no "YOU WIN" and no win counted. "Play again" builds a new scene, so the race restarts from 0. Simulation of the scene module (5,000 rounds each): a race finishes inside the 10-question round in 100 % of rounds with 0 or 1 miss and in **0 %** of rounds with 2 or 3 misses. With no miss the race finishes on question 9 and question 10 is the first question of "Race 2", which is then abandoned. (In the daily challenge the queue is long enough for races to finish.)
- **Reproduce:** `#/play/racers`, miss any two questions (answer them after the coach), finish the round.
- **Evidence:** `t2-mech.mjs` → `t2-mech.log` (racers rows: `me` 910 at the end, `end.text` "Place 1st / Wins 0"), `t8-racers-sim.mjs` → `t8-racers-sim.log`, screenshot `shots/mech-racers-relaxed-off-end.png`. The existing browser test computes `over` for this round (tests/math-arcade.browser.js:232-233) but never asserts it.
- **Root cause:** `RACE.questions` (scene-racers.js:6) equals free play's `ROUND = 10` (app.js) only for a perfect run; assisted answers are worth less than a tenth of the race, and race state lives in the scene, which is recreated for every round.
- **Recommended correction:** Either end the race with the round (on the last question decide the place from the positions and show the finish), or size the race so 10 answers always reach the line (for example the finish at the distance of 10 helped answers, rivals scaled to match), or carry the unfinished race into "Play again".

### PERF-06 (P3) Late pictures: the scene changes its look, and its landmarks move, in the middle of a question; pending pictures show blank boxes
- **Affected:** all three games and the home page on slow connections.
- **Expected:** The scene either waits for its pictures or keeps one consistent look for the question.
- **Actual:** play.js:354 holds a plain backdrop for at most 1.5 s. Pictures took 7.6 to 11 s on the 4G profile and 25 to 39 s on slow 3G, so the learner sees: plain colour (1.5 s) → the code-drawn stand-in scene → the artwork popping in piece by piece. Measured in Derby with pictures 4 s late: the mound moves from x = 1075 to 895, the hitting zone from [540, 640] to [619, 645] and the pitched ball jumps (741 → 685) when the stadium arrives; in Galaxy the blast origin moves. With only some pictures late the scene mixes styles (photo-like stadium with the stick-figure batter and pitcher). On the home page the three game-card pictures are empty white boxes until they arrive (the drawn card is used only on *error*). When a picture request hangs: the coach face stays an empty image, and every later game start shows the 1.5 s blank backdrop again (`inFlight` never returns to 0). A picture that failed once is not requested again until the page is reloaded.
- **Reproduce:** Delay every `/art/` response 4 s (or use Network.emulateNetworkConditions slow 3G) and open `#/play/derby`.
- **Evidence:** `t7-late.mjs` → `t7-late.log` (`late4s_*`, `mixed_derby`, `never_*`, `never_home`), `t1-load.log` (`settledMs`), screenshots `shots/late-derby-0.5s.png`, `late-derby-2s.png`, `late-derby-arrived.png`, `late-derby-mixed-hit.png`, `never-home.png`, `never-derby-coach.png`.
- **Root cause:** assets.js draws each picture as soon as it is ready, per picture; scene geometry (`field()`, `place()`, `points()`) switches with `art.has(...)`; play.js's hold is a fixed 1.5 s; `<img>` fallbacks are wired to `onerror` only.
- **Recommended correction:** Switch a scene to artwork only between questions and only when the whole set for that scene is ready; give card/coach images the drawn picture as their background until `load`; add a timeout that treats a hung picture as failed.
- **Passed:** with pictures missing, late or never arriving, all three games stayed playable (correct answer → hit / blast / boost, coach works) with no script errors.

### PERF-07 (P3) Home Run Derby at "Relaxed: no clock" still lets the clock decide the result
- **Expected:** At relaxed pace thinking time never changes the outcome.
- **Actual:** A correct first-try answer after 21 s gives "BASE HIT! +1 run"; the same answer within 1 s gives "HOME RUN! +2 runs", at relaxed pace as well as arcade pace. Home runs feed the run score and the Slugger trophy (25 home runs).
- **Evidence:** `t10-misc.log` lines "derby relaxed answer after 21 s / within 1 s"; play.js:188 `fast: independent && ms < FAST_MS` is not conditioned on `settings.pace`; scene-derby.js:71 `homer = tier >= 1 || fast`.
- **Recommended correction:** At relaxed pace decide the home run from the streak only (or make every independent hit a home run), or change the setting's wording.

### PERF-08 (P3) Racers at arcade pace: an all-correct but slow learner usually loses, and a random factor decides close races
- **Actual:** Simulation of scene-racers.js (20,000 races each): all answers correct at up to 15 s each → 100 % wins in both paces; all correct at 20 s each (arcade) → 31.5 % wins, 68.5 % second place. Rival speed also has `0.9 + Math.random() * 0.2` per question, so identical answers can end in different places (3 misses in 10: 99.5 % win / 0.5 % second; every other question missed: 1.9 % win).
- **Evidence:** `t8-racers-sim.log`; scene-racers.js:60-61.
- **Assessment:** The arcade drag is disclosed ("the action keeps moving"); recorded because "the race is decided by the math" (file header) is not strictly true at the margins. Correct answers always produced a boost and never a miss (see passes). Recommended: remove the random term or seed it per race so the same answers give the same place.

### PERF-09 (P3) Derby: after a miss, the helped answer's ball reappears behind the batter and passes through the batter to the bat
- **Actual:** The missed ball flies past to x = 170 (plate at 590) and is hidden; on the helped correct answer it is shown again at x = 170 and travels 170 → 606 in about 0.12 s before the bunt. Frame trace `[shown, x, swing]`: `[0,170,1] [1,233,.08] [1,295,.15] … [1,606,.52]`.
- **Evidence:** `t10-misc.log` ("derby miss then helped"), `shots/derby-assist-50ms.png`. scene-derby.js:68-69 (`from` is the old ball position).
- **Recommended correction:** For the retry, pitch a new ball (or start the helped hit from the pitch position / hitting zone).

### PERF-10 (P3) audio.js: two unguarded failure paths (found with stand-in APIs only)
- **Actual:**
  1. `ctx.resume()` (audio.js:27) returns a promise that is never caught. With a context whose `resume()` rejects, every key press produced an uncaught `NotAllowedError` (13 console errors in one short round). The game itself kept working.
  2. If the `AudioContext` is constructed but a later set-up call throws (I made `createBuffer` throw), the `catch` sets `ctx = null` without closing it, and the next key press builds another one: 10 presses → 10 open contexts.
- **Evidence:** `t4-audio.mjs` → `t4-audio.log` keys `c_resumeRejects_suspended`, `c_createBufferThrows_afterCtx`.
- **Status:** Confirmed only with stubs; not reproduced with an unmodified browser.
- **Recommended correction:** `ctx.resume().catch(() => {})`; in the `catch`, `try { ctx && ctx.close(); } catch {}` and remember the failure so it is not retried on every key.

### PERF-11 (P3) With sound off, the "Hear the question" and "Hear it" buttons do nothing and say nothing
- **Actual:** Muted, both buttons were pressed: 0 lines spoken, no visual hint. (`say(..., { force: true })` overrides the narration switch but not mute, which is reasonable; the missing feedback is the finding.)
- **Evidence:** `t4-audio.log` `b_muted.spoken: 0`; audio.js:79.
- **Recommended correction:** Hide or dim the buttons while muted, or show "Sound is off" when pressed.

### PERF-12 (P3) One long frame when the pictures first appear, and one at the Galaxy sector warp
- **Actual:** Long tasks at the first frames with artwork: 56 to 70 ms unthrottled; 186 to 338 ms at 4× CPU; 295 to 435 ms at 6× CPU (Racers and Derby worst). Galaxy's sector-warp question had an 83 to 100 ms frame at 4×/6× CPU. Otherwise play was smooth at the phone size: 60 fps at 1× and 4×, p95 33 ms at 6×.
- **Evidence:** `t6-frames.mjs` → `t6-frames.log` (`ltFirst5`, `q8`).
- **Root cause:** assets.js builds the tinted car (`tinted`, a per-pixel loop that runs `skip.some(...)` for every painted pixel), the joined 3040 × 900 / 2880 × 900 track strip (`stripOf`, with `getImageData` in `eraseDisc`) and the bat bounds (`trimOf`) synchronously inside the first `draw`; the next sector's background is fetched early (`art.want`) but decoded on first draw.
- **Recommended correction:** Build these once before the first question (or in idle time), and call `img.decode()` on prefetched backgrounds.

### PERF-13 (P3) The scene is fully redrawn 60 times a second even when nothing is happening, on a canvas of up to twice the device pixels; decoded pictures and helper canvases are kept for the life of the page
- **Actual:** At the 1366 × 768 size the same round ran at p50 33 ms (4× CPU) and p50 50 ms (6× CPU) with 11 to 19 s of long tasks per round; at DPR 2 (canvas 2048 × 1132 or 2732 × 1132) 11 to 17 fps at 4× CPU (software rendering, see limits). The loop redraws the full background every frame while a question simply waits. Memory: the JS heap is flat (see passes), but pictures are never released: all 40 slots decode to about 136 MB (Derby 42, Galaxy 34, Racers 48), plus about 10 MB per track strip and 0.6 MB per car/paint tint that has been used. A learner who tries every item in one sitting approaches that total. **Suspected, not confirmed** as a real-device problem: picture memory was computed from the manifest, not measured.
- **Evidence:** `t6-frames.log` (desktop rows), `t9-slowframes.log`, assets.js (`images`, `tints`, `strips` maps are never cleared).
- **Recommended correction:** Skip or slow the redraw while the scene is idle at relaxed pace, cap the canvas at DPR 1 to 1.5, drop cached strips/tints for equipment that is no longer equipped.

### PERF-14 (P2) Test quality: the browser suite stops checking for script errors after section O
- **Actual:** `eq(b.errors, [], 'no script or console errors')` and the failed-request check run once, at tests/math-arcade.browser.js:669-670. The sections that run after it — Q (14-day plan), R (accuracy/fluency), S (free play after interruption), T (two tabs), U (pacing and round goal) and W (layout findings) — never look at `b.errors`; only V (line 961) and P (line 1052) check their own slice. A script error thrown in those sections would not fail the suite unless it also broke an asserted value.
- **Recommended correction:** Assert `b.errors` and `b.failures` once at the very end (allowing the deliberate 404s of section P), or after every section.

### PERF-15 (P3) Test quality: loose, dead and timing-sensitive checks
- tests/math-arcade.browser.js:232-233: `over` is computed for the first Racers round and never asserted (dead check; it would have shown PERF-05).
- :841 `expect(gap < 2700, …)` and :865 `expect(secs < 30, …)` compare wall-clock time measured from Node. For Derby the celebration being timed is 2450 ms (a fast first answer is a home run: 2100 + 350), leaving about 250 ms for polling and scheduling. **Suspected flaky under CI load, not observed** (it passed in my run).
- :486 "and effects are silent" reads `audioLog[].muted`, which is the setting itself copied into the log (audio.js:9). It cannot fail when mute is ignored by the sound code. A real check is possible (see `t4-audio.mjs`: no oscillator/buffer `start()` while muted, master gain 0).
- :202, :664 and similar read particle counts after a fixed `b.wait(120/150)`; they hold today because particles live at least 0.4 s.
- The `prefers-reduced-motion` check (section O) asserts only `particles === 0` for one Derby answer; Galaxy and Racers under reduced motion are not asserted.
- tests/unit/math-arcade.test.js and math-arcade-plan.test.js: the assertions I read are specific (exact counts, exact histories, seeded runs); I found none that is vacuous. They cover engine.js, strategies.js, rewards.js, visuals and the manifest only.

### PERF-16 (P2) Test quality: behaviours with no automated test
None of the following is exercised by `npm test` or `tests/math-arcade.browser.js` (checked by reading the files and grepping for the relevant hooks):
1. Pause or a hidden tab **during a game** (only the timed assessment has a visibility test, :420-424); pause during a celebration or before the coach (PERF-01).
2. "A wrong answer never produces a hit" in Galaxy and Racers scenes; Derby's base hit versus home run; a race that is lost; Galaxy's arcade "bump".
3. Start-up when the manifest is slow, hung or malformed, or a module fails (PERF-03); pictures that arrive late (only 404s are tested, section P).
4. Sound with `AudioContext` or `speechSynthesis` missing or throwing; that muting really silences output; that narration is cancelled on a route change.
5. Slow frames / practice-time accounting (PERF-04); long sessions (leaks).
6. No unit tests exist for play.js, the three scene modules, audio.js, assets.js or store.js. The scene modules import only draw.js and rewards.js and can be unit-tested in Node as they are (`t8-racers-sim.mjs` does exactly that).

---

## What I tested that passed

**Game mechanics (t2-mech.mjs, 12 full rounds: 3 games × relaxed/arcade × full/less motion; 120 correct answers, 36 wrong answers, frame-traced through `__arcadePlay.state()`):**
- Every correct answer produced the hit / blast / boost: Derby runs +1 or more, swing reached 1, `crack` sound, banner; Galaxy `blasted` +1, asteroid hidden for the whole celebration, `boom` sound; Racers `turbo > 0`, +100 (first try) or +50 (helped), banner. 0 exceptions.
- No wrong answer produced one: Derby runs and home runs unchanged, no banner, sounds `whoosh, miss, oops`; Galaxy `blasted` unchanged, asteroid stayed, 0 particles, the wide beam passes above the rock; Racers `turbo` 0, rivals did not move, +20 only. (My script first flagged Derby "particles 92" after a wrong answer; those are the previous home run's fireworks still fading because the script answers within 200 ms, not a hit.)
- Nothing random changes whether a correct answer hits: the only `Math.random()` calls in the scenes are cosmetic (landing spot, particle spread, asteroid height) and the Racers rival speed (PERF-08).
- Racers place shown always equals 1 + the number of rivals ahead; perfect answers win in 100 % of 20,000 simulated races up to 15 s per answer.
- Galaxy: 8 blasts → sector 2 with the "SECTOR 2" banner; sector saved in `counters.sectors`. At arcade pace the asteroid stops at the shield after 20 s; the answer still counts as independent and still blasts (never a penalty). Note: `shields` counts down 3 → 0 and then has no effect and is not shown anywhere (dead state, not a defect).
- All 12 rounds ended on "Round complete!" with consistent totals (7 of 10 first try with 3 helped).
- Less motion: no particles, same outcomes, 3× faster transitions.
- Screenshots: `shots/mech-<game>-<pace>-<motion>-{correct0,correct4,wrong,end}.png` (48 files; I looked at Derby correct/wrong, Galaxy correct, Racers correct).

**Hidden tab and clocks (t3-pause.mjs):** hiding the tab while a question is up pauses the game and it stays paused with the pause card on return; 10 simulated minutes away added only the visible time to the answer (`ms` 1558) and to practice time (+1.5 s); hidden during the coach → the coach is still there and the answer is "assisted"; an hour's sleep with no visibility event recorded the answer capped at 60,000 ms and added no practice time. Escape on the daily intro card pauses and returns to the intro.

**Audio (t4-audio.mjs, by log and spies):** no `AudioContext` before a gesture (0 on home and on a direct game link; exactly 1 created on the first tap, state `running`, and still 1 at the end of the session); mute → master gain 0, 0 sound nodes started, 0 lines spoken; un-mute restores 0.7; volume slider drives the master gain and the utterance volume; narration off → no automatic lines, the Hear button still speaks; route change and pause each call `speechSynthesis.cancel()`; game fully playable with no errors when `AudioContext` is missing, when its constructor throws, when `speechSynthesis` is missing, when `speak`/`cancel` throw and when `SpeechSynthesisUtterance` is missing. One correct answer started 15 sound nodes, at most 6 at once. Skipping a celebration leaves the cheer playing about 1 s into the next question (minor, by design). On a direct link the first question's narration is requested before any gesture (a real browser may drop that one line).

**Leaks (t5-leak.mjs):** 210 questions in 21 rounds across the three games (with misses and coach), then 30 game switches with Rewards and dashboard visits: JS heap 1.60 MB after 30 questions → 1.84 MB after 210 → 2.08 MB at the end; DOM nodes back to about 94 to 123; 0 animation-frame callbacks per second outside a game (the loop stops); 0 live timers; window/document listeners net unchanged (4); one AudioContext; one canvas per game start plus 4 cached helper canvases; saved data 78.5 KB with all 144 facts (history is capped), serialising it takes 0.34 ms; no errors.

**Loading (t1-load.mjs):** see table. CPU throttling had almost no effect on time to first question; the network did. "Warming up the arcade…" is shown while loading.

| Screen (390 × 844) | Requests | Total KB (raw) | Picture KB | Ready, no throttle | 4× CPU + 4G | 4× CPU + slow 3G | 6× CPU + slow 3G |
|---|---|---|---|---|---|---|---|
| Home | 28 | 758 | 408 | 0.3 s | 2.8 s (pictures 5.4 s) | 9.0 s (18.7 s) | 8.9 s (18.4 s) |
| Derby, first question | 28 | 1772 | 1439 | 0.2 s | 2.7 s (11.3 s) | 9.0 s (39.4 s) | 9.0 s (39.5 s) |
| Galaxy, first question | 27 | 1117 | 784 | 0.2 s | 2.9 s (7.7 s) | 8.8 s (25.8 s) | 9.0 s (25.9 s) |
| Racers, first question | 28 | 1078 | 745 | 0.3 s | 2.9 s (7.6 s) | 8.9 s (24.9 s) | 9.1 s (25.2 s) |
| Rewards | 40 | 5661 | 5311 | 0.1 s | not run | 8.9 s (pictures not finished at 60 s+) | not run |
| Assessment / Grown-ups | 24 | 350 | 0 | 0.1 to 0.2 s | not run | not run | not run |

Desktop (1366 × 768) unthrottled: same bytes; Rewards 44 requests / 6,223 KB. Of the roughly 9 s on slow 3G, about 8 s is the 17 unbundled script modules + CSS + fonts + manifest loading in dependency order (350 KB raw, less with gzip on Pages).

**Frames (t6-frames.mjs, a full 10-question round, arcade pace, full motion):** phone size: 60 fps at 1× and 4× CPU in all three games, including Racers with the paint tint and scrolling strip, the Galaxy warp and Derby fireworks; p95 33 ms at 6×. Desktop size 1×: 60 fps. Desktop size at 4× and 6×: see PERF-13.

## Not tested, and why
- Sound as heard, clipping, real voices: no audio output.
- Real devices, Safari/iOS (audio "interrupted" state, memory limits), Firefox: only headless Chrome available.
- A real background tab (timer throttling, `requestAnimationFrame` suspension) and `Page.setWebLifecycleState` freeze/resume: simulated with events and a skewed clock instead.
- GPU/image memory and tracing-based paint cost: not measured.
- Daily-challenge play was used only for the intro/Escape check; the mechanics runs used free play with fixed facts.
- The timed assessment's clock: left to the existing tests (they passed); not re-audited here.
- Tab-key / screen-reader behaviour, layout and math content: other auditors' areas.

## Files in this folder
Scripts: `lib.mjs`, `t1-load.mjs`, `t2-mech.mjs`, `t3-pause.mjs`, `t4-audio.mjs`, `t5-leak.mjs`, `t6-frames.mjs`, `t7-late.mjs`, `t8-racers-sim.mjs`, `t9-slowframes.mjs`, `t10-misc.mjs`. Logs: the matching `*.log`, plus `npm-test.log`, `browser-test.log`. Screenshots: `shots/`.
