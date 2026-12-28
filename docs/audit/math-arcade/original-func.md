# Functional and workflow audit: Math Arcade (prefix FUNC-)

Auditor area: functional requirements and workflows, driven in a real headless Chromium with real mouse clicks, touch taps and key events.
Candidate under test: working tree at /home/user/study-scoop (read-only; nothing in the repository was changed).
All scripts, logs and screenshots are in /tmp/claude-0/s/032174224354/scratchpad/audit/func (scripts `t1.mjs` … `t12.mjs`, shared helpers `lib.mjs`, logs `t3.log t4.log t6.log t7.log t9.log`, screenshots in `shots/`, restore test files in `files/`).
Only synthetic data ("Tester One") in fresh browser profiles.

## Summary

Normal play is solid: no console error and no failed request occurred in any ordinary workflow (three games, daily challenge end to end, assessment, timed round, rewards, dashboard, back/forward, reloads, resizes, two tabs, blocked storage). Every error I saw came from damaged saved data or a hand-typed address.

Two findings are release-blocking in my view (FUNC-01, FUNC-02). Both silently damage a learner's record or progress.

| ID | Sev | One line |
|---|---|---|
| FUNC-01 | P1 | After "I don't know yet" is clicked once, every answer typed and entered with the Enter key is recorded as a skip (a miss) |
| FUNC-02 | P1 | Restoring a damaged backup says "not a Math Arcade backup" but has already overwritten the saved progress, and can leave the app stuck on "Warming up the arcade…" |
| FUNC-03 | P2 | In a game, after clicking "Hear it", 🔈 or the sound button, Enter no longer submits the typed answer (it re-presses that button) |
| FUNC-04 | P2 | Damaged saved data that passes the shallow check stops home / challenge / dashboard from rendering, with no way to recover in the page |
| FUNC-05 | P2 | Restore overwrites all progress the moment a file is chosen: no confirmation, no undo |
| FUNC-06 | P2 | Reloading (or going Back to) the "Challenge complete!" screen silently starts a new challenge; home then says "Keep Going … question 1 of 54" instead of "done" |
| FUNC-07 | P2 | Pausing during the celebration: the next question is asked and read aloud behind the pause card, and its answer time is under-recorded (3.0 s recorded as 0.7 s) |
| FUNC-08 | P3 | Settings dialog is not modal: Tab leaves it, it can be opened twice, it stays on top after a route change |
| FUNC-09 | P3 | `#/play/constructor`, `#/play/toString`, `#/play/__proto__` throw and leave a dead screen |
| FUNC-10 | P3 | Erase and Restore do not re-apply sound settings: button shows 🔊, engine stays muted |
| FUNC-11 | P3 | An unfinished daily challenge is thrown away at date rollover with no row in Session history |
| FUNC-12 | P3 | Home note says "question 67 of 67" while the learner is really in the Quick Check; merely visiting `#/daily` turns the button into "Keep Going" |
| FUNC-13 | P3 | Part intro is skipped (shown one question late) when the game is paused as a part ends |
| FUNC-14 | P3 | Nickname field keeps the unsanitized text and the dashboard heading does not update until the page is redrawn; restore bypasses nickname rules |
| FUNC-15 | P3 | "Start a new plan" discards finished assessment parts on one tap |
| FUNC-16 | P3 | On a 568×320 or 480×320 landscape screen the scene and the coach collapse to a 0–25 px strip (coach unreadable) |
| FUNC-17 | P3 | With storage full, the app marks itself "open in another tab" internally; Erase and Restore then do nothing |
| FUNC-18 | scope | Division is not implemented (documented); no division route, game or setting exists |

---

## Findings

### FUNC-01 (P1) Enter key records a typed answer as "skipped" after "I don't know yet" has been clicked
- **Affected feature:** Quick Check (end of every daily challenge), full assessment parts, timed fluency round.
- **Expected:** Typing an answer and pressing Enter submits that answer.
- **Actual:** Once the learner has clicked "I don't know yet" with a mouse (or tabbed to it), that button keeps keyboard focus. Digits still appear in the answer box, but Enter activates the focused button, so the question is stored as `answer: null` (skipped = a miss). This repeats for every following question. The quiz gives no right/wrong feedback, so the learner sees "Saved." and cannot tell. Each such miss resets the fact's run and removes mastery if the fact was mastered.
- **Reproduction:** `#/assess` → Start Part 1 → click "I don't know yet" once → for the next questions type the correct product on the keyboard and press Enter.
- **Evidence:** `t5.mjs` section A output: typed `10x7=70, 2x12=24, 4x7=28, 7x2=14, 9x5=45`; recorded `[{"id":"10x7","answer":null},{"id":"2x12","answer":null},{"id":"4x7","answer":null},{"id":"7x2","answer":null},{"id":"9x5","answer":null}]`, fact histories all `x:-1`. Also seen unplanned in the daily flow (`t3.log`): 8 correct answers typed, result "Quick Check 4 of 10", assessment `answered 5, skipped 5`. Screenshot `shots/60-quiz-typed-before-enter.png` (answer visible in the box just before Enter).
- **Root cause:** `assess.js:115` — for Enter/Space on a focused button that is not a pad key the handler returns and lets the browser click the button. The skip button never gives focus back.
- **Recommended correction:** In the quiz, Enter with digits typed must always submit the typed answer (handle Enter before the button branch, `preventDefault`), and blur the skip button after it is used. Add a browser regression test: click skip, then type + Enter, assert the stored answer.

### FUNC-02 (P1) Restoring a damaged backup reports rejection but has already overwritten progress, and can brick the app
- **Affected feature:** Grown-ups → Restore from a backup file.
- **Expected:** A file that cannot be used is rejected and the existing progress is untouched.
- **Actual:** A file that passes the shallow check (`schema:1`, `facts`, `days`, `sessions`) but is damaged inside is written over the saved progress first; the dashboard redraw then throws, and the page shows "That file is not a Math Arcade backup." The previous progress is gone. With some files (`facts: {"7x8":"junk"}`, `sessions:[null]`) home and the dashboard never render again ("Warming up the arcade…" forever), so the Erase button cannot be reached either. Recovery needs browser developer tools or clearing site data.
- **Reproduction:** With real progress saved, choose `files/junkfact.json` (`{"schema":1,"facts":{"7x8":"junk"},"days":{},"sessions":[]}`) in the restore field. Then open the arcade home.
- **Evidence:** `t6.log`: `RESTORE junkfact.json {"msg":"That file is not a Math Arcade backup.","facts":1,"nickname":"","stars":0}` (before: 8 facts, nickname "Tester One", 113 stars); walk `#/`, `#/daily`, `#/grownups` = NO-RENDER; `TypeError: Cannot create property 'id' on string 'junk' at upgrade (engine.js:107)`. Same pattern for `nullsession.json`. Screenshot `shots/76-after-restore-junkfact.png`.
- **Root cause:** `store.js:86-90` `importText` replaces memory and saves before anything checks that the data is usable; `store.js:50` `valid()` checks only four top-level keys; `dashboard.js:161` treats any later exception as "not a backup".
- **Recommended correction:** Validate and normalize deeply before replacing (every fact record an object with a known id, sessions/assessments arrays of objects, `current`/`plan`/`assessRun`/`freeRun` well-formed or dropped). Keep the old state and put it back if the first render fails. Only then save.

### FUNC-03 (P2) In a game, Enter stops submitting after clicking "Hear it", 🔈 or the sound button
- **Affected feature:** All three games, coach.
- **Expected:** Type the answer, press Enter, it is checked.
- **Actual:** After a mouse click on "🔈 Hear it" the button keeps focus. Typed digits show, but Enter replays the speech and does not submit; pressing Enter again repeats it. Same after the 🔈 "Hear the question" button. After the HUD sound button, Enter/Space toggles sound instead of submitting. The learner is stuck until they click GO or elsewhere. This hits exactly the moment a struggling child asked for help.
- **Reproduction:** `#/play/derby?facts=7x8` → answer 55 → coach opens → click "Hear it" → type 56 → Enter.
- **Evidence:** `t5.mjs` section B: `after Hear it click, typed 56 + Enter: phase retry input 56 … speech replayed [...]`; `Enter again: phase retry input 56 speech count + 2`; B2 `after 🔈 click … phase asking input 42`; B3 sound toggled true→false→true by Enter then Space, phase still `asking`. Screenshot `shots/61-play-enter-stuck-after-hear.png`.
- **Root cause:** `play.js:306-308` — same pattern as FUNC-01.
- **Recommended correction:** While a question is open, route Enter to submit whenever digits are typed, regardless of which non-dialog button has focus; or blur these helper buttons after click.
- **Related, not reproduced reliably:** once in automation Enter reached the just-hidden "Play ball!" intro button and re-asked the question without submitting (`t5b.mjs`); with any human-scale delay it did not happen (`t5c.mjs`). Same root cause; the fix above covers it.

### FUNC-04 (P2) Partly damaged saved data leaves screens that never render
- **Affected feature:** Loading saved progress (all screens).
- **Expected:** Unusable parts are repaired or dropped; the app always reaches a screen and can be reset.
- **Actual:** 12 of 27 damaged-but-schema-valid saves stop one or more routes with an uncaught TypeError and the text "Warming up the arcade…". There is no error screen and no reset offer. Wholly invalid data (bad JSON, wrong schema, arrays, numbers) is handled correctly by starting fresh.
- **Reproduction / evidence:** `t7.mjs`, `t7.log` lines `WALK LS …`. Failing cases and the dead routes: `fact-is-string` (home, daily, grown-ups, play), `fact-is-null` (home, grown-ups), `fact-partial` (grown-ups), `session-null` (home, grown-ups), `current-truncated` (home, daily), `current-bad-queue` (daily), `current-bad-game` (daily), `plan-empty-parts` (assess), `assessRun-truncated` (assess), `assessments-not-array` (assess), `freeRun-truncated` (daily, play), `goal-bad` (grown-ups). Screenshots `shots/80-ls-*.png`.
- **Root cause:** `store.js:50-58` shallow `valid`/`repair`; no try/catch around `route()` (`app.js:383-394`), so one exception leaves the loading text.
- **Recommended correction:** Deep repair on load (as FUNC-02), plus a guarded `route()` that shows a plain "Something went wrong" screen with "Back to the arcade" and a route to the two-step erase.
- **Severity note:** the browser writes this key atomically, so this needs an outside cause (a bad restore, an older build, a hand edit). The realistic path is FUNC-02.

### FUNC-05 (P2) Restore replaces everything immediately, with no confirmation and no undo
- **Affected feature:** Grown-ups → Restore.
- **Expected:** A destructive action asks first (Erase is two-step for this reason).
- **Actual:** Choosing a valid file, including an empty one, replaces all progress at once.
- **Evidence:** `t6.log`: `RESTORE minimal.json {"msg":"","facts":0,"nickname":"","stars":0}` from a state with 8 facts and 113 stars.
- **Root cause:** `dashboard.js:161` calls `store.importText` directly from the file input's change event.
- **Recommended correction:** Show what the file holds (facts practiced, mastered, date) and ask "Replace the progress on this device?" before importing.

### FUNC-06 (P2) Reload or Back on "Challenge complete!" starts a new challenge
- **Affected feature:** Daily challenge completion, home.
- **Expected:** Reloading the completion screen shows it again or goes home; home says today's challenge is done.
- **Actual:** The address is still `#/daily`; on reload `daily()` sees a finished session and builds and saves a new one, showing "Pick your game". Home then reads "Keep Going: Today's Challenge — You are on question 1 of 54." The same happens via browser Back after "Back to the arcade". The +50 stars and session row are kept (no data loss).
- **Reproduction:** Finish a challenge, press reload on the completion screen, then go home.
- **Evidence:** `t3.log`: `RELOAD on completion screen -> #/daily … Pick your game new session created? true`; `home after that: Keep Going: Today's Challenge | You are on question 1 of 54.` Screenshots `shots/31-daily-complete.png`, `32-reload-on-complete.png`, `33-home-after-complete-reload.png`.
- **Root cause:** `app.js:121` creates a session on any visit to `#/daily` when the current one is done; the completion screen has no address of its own.
- **Recommended correction:** Keep showing the completion screen for a finished session of today on `#/daily`; start a bonus challenge only from the explicit "Play a Bonus Challenge" button.

### FUNC-07 (P2) Pause during a celebration: question asked behind the pause card, answer time under-recorded
- **Affected feature:** Pause (button, Escape, and automatic pause when the tab is hidden), fluency data.
- **Expected:** Nothing advances while paused; time is measured from when the learner can see the question.
- **Actual:** Timers keep running while paused. The next question is asked and narrated under the pause card; after a miss the coach opens and speaks under it. Because the question's start time falls inside the pause, the whole pause is subtracted: an answer given 3.0 s after resuming was recorded as 726 ms (recall 713 ms) and counted as "fast". This inflates "Automatic facts" and average recall on the dashboard.
- **Reproduction:** `#/play/derby?facts=7x8,6x7` → answer 56 → press Escape within about a second → wait 4 s → Escape → wait 3 s → answer 42 → open 6 × 7 on the dashboard grid.
- **Evidence:** `t5.mjs` section C: `after 4s paused: phase asking fact 6x7 paused true narration while paused: ['6 times 7']`; `6x7 answered 3.0 s after resume; recorded history [["i",726,713]]`; C2 `coach visible under pause true spoken while paused: [...]`. Screenshot `shots/62-paused-next-question-asked-behind.png`.
- **Root cause:** `play.js:98` `later()` timers ignore `S.paused`; `play.js:124` sets `askedAt` and zeroes `pausedTotal` during the pause, then `play.js:278` adds the full pause.
- **Recommended correction:** Hold `next()` and `teach()` until resume (queue the pending step), or on resume clamp the pause credit to `now − max(pausedAt, askedAt)`.

### FUNC-08 (P3) Settings dialog is not modal
- **Actual:** Tab moves focus out of the dialog to the page behind; Enter on the settings button behind it opens a second dialog; changing route (Back/Forward or a link reached by Tab) leaves the dialog on top of the new screen. The pause card has the same focus leak (Tab reaches the pad and HUD behind it; they are inert while paused).
- **Evidence:** `t1.mjs`: tab sequence `D:… > D:BUTTON[close] > OUT:BODY > OUT:A#arcade > …`; `dialogs after Enter on settings button behind overlay 2`; `after hash->rewards dialogs still open 2`. Screenshot `shots/03-settings-over-rewards.png`. `t2` pause tab sequence.
- **Root cause:** `app.js:95-116` appends a div to `body` with no focus trap, no inert background, no guard against a second copy, and `screen()` (`app.js:45`) does not remove it.
- **Recommended correction:** Use `<dialog>.showModal()` or trap focus and set `inert` on the rest; close it in `route()`.

### FUNC-09 (P3) Object-property game names crash free play
- **Actual:** `#/play/constructor` and `#/play/toString` throw `scene.stats is not a function` and show an h1 reading "function Object() { [native code] }"; `#/play/__proto__` throws `SCENES[game] is not a function` and stays on "Warming up the arcade…". A junk `freeRun` is saved (it is discarded on the next home visit). Other bad addresses (`#/play/xyz`, `?facts=13x13`, `?facts=abc`, empty, `#/nope`, `#/%E0%A4%A`) are handled correctly.
- **Evidence:** `t1.mjs` HASH lines; screenshots `shots/04-hash-*.png`.
- **Root cause:** `app.js:268` `if (!GAME_NAMES[game])` reads inherited properties of a plain object.
- **Recommended correction:** `Object.hasOwn(GAME_NAMES, game)`.

### FUNC-10 (P3) Sound state not re-applied after Erase or Restore
- **Actual:** Mute, then erase: settings say `muted:false`, the in-game button shows 🔊 (`aria-pressed=true`), but the audio engine is still muted until a reload or a toggle. Same after a restore.
- **Evidence:** `t6.log`: `AFTER ERASE audio engine state vs settings: {"muted":true,…} settings.muted false`; `after erase in game: sound button 🔊 … audio log last [{"kind":"say",…,"muted":true}]`.
- **Root cause:** `audio.configure` runs only at load and from the settings controls; `dashboard.js:173` and `:161` do not call it.
- **Recommended correction:** Call `audio.configure(db.settings)` after reset and import.

### FUNC-11 (P3) Unfinished daily challenge vanishes at date rollover
- **Actual:** With a challenge part-done yesterday, today's "Start Today's Challenge" replaces it. The answered questions stay in the fact records and day totals, but Session history shows "No sessions finished yet." A challenge in its Quick Check at midnight loses the check. Finishing across midnight while the game stays open works (session is filed under the start day).
- **Evidence:** `t5.mjs` section D: `D after Start: new session true 2026-12-19 sessions logged [] days {"2026-12-18":{"attempts":4,"sessions":0}}`; `D session history table: No sessions finished yet.`
- **Root cause:** `app.js:121-126` overwrites `db.current` without logging it (free play does log an interrupted round).
- **Recommended correction:** Log the stale session as an unfinished daily row before replacing it.

### FUNC-12 (P3) Home progress note is wrong in two cases
- **Actual:** (a) After the practice part, home says "You are on question 67 of 67" although the learner is in, or about to start, the Quick Check. (b) Just opening `#/daily` (even via Back/Forward) creates a session, so home shows "Keep Going … question 1 of 54" for a challenge never started.
- **Evidence:** `t3.log` `home before check: … question 67 of 67`, `left check -> home: … question 67 of 67`; `t8.mjs` `after nav matrix: … current [0, '']`. Screenshot `shots/29-home-before-check.png`.
- **Root cause:** `app.js:72` clamps the index; `app.js:121`.
- **Recommended correction:** Say "Quick Check: question n of m" when the queue is finished; show "Keep Going" only when `index > 0` or a game is chosen.

### FUNC-13 (P3) Part intro skipped when paused as a part ends
- **Actual:** Pausing during the last warm-up celebration skips the "New Facts" intro; the first new fact is asked without it and the intro appears one question later.
- **Evidence:** `t5.mjs` C3: `after resume: phase asking part fresh intro card shown? false`; `next question: phase intro intro title New Facts at n 8`.
- **Root cause:** `play.js:112` `if (q.intro && !S.paused)`.
- **Recommended correction:** Covered by holding `next()` while paused (FUNC-07).

### FUNC-14 (P3) Nickname field and heading out of step with what is stored
- **Actual:** Typing `<img src=x onerror=alert(1)>` stores `img srcx onerr` (safe, rendered as text), but the field still shows the raw text and the dashboard sentence keeps "Your learner's" until the dashboard is redrawn. A restored file can carry a 240-character nickname with symbols and `stars: "lots"`; both are accepted (still rendered as text, no script runs).
- **Evidence:** `t6.log` nickname lines; `RESTORE badprofile.json`.
- **Root cause:** `dashboard.js:152` saves without writing the cleaned value back or redrawing; `repair()` does not apply the same rule.
- **Recommended correction:** Write the cleaned value back and redraw; clean nickname and coerce numbers in `repair()`.

### FUNC-15 (P3) "Start a new plan" has no confirmation
- **Actual:** One tap resets "Finished: 24 of 144 facts" to 0 (past results remain under Assessment scores).
- **Evidence:** `t4.log`: `before new plan … 24 of 144`; `after one click on new plan … 0 of 144 confirm dialog? false`.
- **Root cause:** `app.js:348`.
- **Recommended correction:** Two-step confirm when any part is finished.

### FUNC-16 (P3) Very short landscape screens hide the scene and the coach
- **Actual:** At 568×320 the stage is 25 px tall, at 480×320 it is 0 px; the coach card is a 24 px sliver and "Hear it" cannot be hit. From 640×360 up (667×375, 740×360, 800×360, 844×390) the side-by-side layout works.
- **Evidence:** `t10.mjs` output; screenshots `shots/87-landscape-coach-568x320.png`, `86-resize-568x320.png`.
- **Root cause:** the stacked layout is used below the landscape breakpoint and the pad takes the height.
- **Recommended correction:** Use the side-by-side layout for any landscape viewport under about 400 px tall, or let the coach overlay the dock.

### FUNC-17 (P3) Full storage is treated as "another tab"
- **Actual:** When `localStorage.setItem` throws (quota), the home warning "This browser is not saving progress" is shown and play continues in memory, which is fine. Internally the tab is flagged stale (`__arcade.stale() === true`, `body[data-stale]`), so Erase silently does nothing and Restore fails with "not a Math Arcade backup". Existing saved data is not damaged.
- **Evidence:** `t7.log`: `FULL home: … warn This browser is not saving progress … | stale true | body.stale true`. Erase/Restore outcome follows from `store.js:83` and `:89`; I did not click them in this state (code reasoning, not run).
- **Root cause:** `load()` skips `claim()` when the probe write throws, so `save()` (`store.js:76`) sees a foreign owner.
- **Recommended correction:** Treat a failed claim as "not persistent", not as stale.

### FUNC-18 (scope) Division is not implemented
The owner's request names "multiplication and division facts 1–12". The app has multiplication only: no division question appeared in any game, challenge, check, assessment or dashboard view, and no route or setting offers it. `engine.js:5-6` and the documentation state it is not built. Recorded as a scope gap, not a crash.

### Observations (not rated as defects)
- An all-wrong short challenge grows from 28 to 68 questions (each miss re-queues the fact, up to twice) and still ends with "🎉 Challenge complete! … right on track" with 0 right on the first try (`t9.log`, `shots/93-allwrong-complete-phone.png`). Works as coded; the product owner may want a gentler message or a cap.
- The first intro button says "Play ball!" in Math Galaxy and Multiplication Racers too.
- With sound off, "Hear it" and 🔈 do nothing and give no hint why.
- Backup blob URLs are never revoked (small leak per click).

---

## What I tested that passed

- **Home:** title, challenge button states (Start / Keep Going / Play a Bonus Challenge), mastery meter, plan line, three game cards, three tile links, nickname greeting.
- **Site nav:** "‹ Math" → `index.html#math` (which links back to the arcade), "Study Scoop Home" → `index.html#week`, browser Back returns to a working arcade; nav bar is hidden during play.
- **Settings:** sound on/off, volume (keyboard arrows to 0), narration, pace, motion each change the saved value at once and survive a reload; Escape and Done close; fits a 390×844 phone.
- **Free play, all three games:** full 10-question rounds by mouse on the pad, by keyboard, and by touch at 390×844; round-complete tiles match saved tallies; Play again; Save and leave logs a partial session; reload mid-round resumes; rapid enter/leave 15 times created no empty sessions.
- **Answer handling:** 3-digit cap, leading zeros, erase on empty, GO disabled when empty, letters/symbols ignored, Enter held with auto-repeat scores once, 50 scripted + 6 real GO clicks score once, 200 random pad taps cause one miss and no skipped question, typing while paused is ignored, typing during a celebration moves on and keeps the digit.
- **Coach:** first miss shows one strategy with "Your turn"; second miss reveals the worked answer; third and later show "Type the answer you see"; "Hear it" and 🔈 speak the expected lines (recorded speech stand-in); a miss then correct is stored as assisted, never independent; reload mid-miss comes back as a helped question.
- **Pause:** button and Escape, Keep playing, Switch game (daily), Save and leave, narration / relaxed-pace / volume controls take effect, simulated tab-hidden auto-pauses and stays paused.
- **Arcade pace:** 23 s idle causes no miss and no timeout; the late answer still counts as independent.
- **Daily challenge (standard, 54 → 67 questions with misses):** choose game, intro, reload at choose / intro / mid-question / mid-celebration / mid-miss, Back and Forward mid-play, switch Derby → Galaxy → Racers with progress kept, "Take a break", part intros, Quick Check intro, leave and resume the check, reload in the check, no feedback or coach in the check, burst GO counts once, completion screen numbers match the session row, +50 stars and trophy. Short size (28), all-wrong run, and a same-day bonus challenge all complete.
- **Show What You Know:** 6-part default and a new 12-part plan each cover 144 unique facts; part with right / wrong / skipped answers scores correctly; Save and leave, Back, reload, resume; start buttons disabled during a run; results, "See results", report list and mini grid; all-skip part.
- **Timed round:** ready gate, clock stopped until pressed, leave at the gate, reload keeps elapsed time and shows the gate again, hidden tab stops the clock, "End the round now" scores answers given, expiry ends the round and drops the half-typed answer, answering every item ends it.
- **Rewards:** nothing buyable at 0 stars (even a forced click is refused), buy deducts and equips, re-equip is free, triple-click buys once, cannot overspend, persists across reload, equipped items appear in the game.
- **Grown-ups:** tiles equal sums computed from the saved records; 144 grid cells with correct products; cell detail by mouse and keyboard; review list; session, plan and day tables; 5 charts; print button calls `window.print()` and print media hides controls; challenge length, recall goal (2/3/4/5 s), plan length (10/14/21/28), restart plan; backup file equals the saved state; good restore is exact; six plainly bad files are rejected with data intact; two-step erase with "Keep it".
- **Edges:** Back/Forward through 10 routes each way and a 20-step spam; reload on every route; resize through six sizes mid-game with the pad always fully visible; rotate mid-animation; two tabs (two same-origin frames): the older one stops, cannot overwrite, and "Play here instead" takes over; blocked storage and a throwing `getItem` play in memory with the warning shown; phone and tablet pages have no horizontal overflow.
- **Console and network:** zero errors and zero failed requests in all of the above (the only failed request in my logs was caused by a mistake in my own script).

## What I could not test, and why
- **Real sound output and real browser speech:** headless; I checked the app's audio log and a recording stand-in for speech only.
- **Two real browser tabs:** the harness drives one page; I used two same-origin iframes, which exchange the same storage events. bfcache restore of a stale tab was not exercised.
- **Real tab hiding / screen lock:** simulated by overriding `document.hidden` and firing `visibilitychange`.
- **Real midnight:** simulated with the built-in testing clock and by shifting `Date.now` in the page.
- **A truly full disk quota:** simulated by making `setItem` throw.
- **The actual print dialog and printed page:** only the call and the print-media styles.
- **Real devices, Safari, Firefox, a Chromebook:** Chromium only.
- **A full 144-fact assessment and a full 3-minute timed round played by hand:** parts of 12 and seeded short clocks were used instead.
- **Mastery over several days:** only one rollover was exercised here; mastery rules belong to another auditor's area.
