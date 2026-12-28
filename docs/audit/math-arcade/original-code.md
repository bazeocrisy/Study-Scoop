# Math Arcade forensic audit: architecture, security/privacy, persistence (CODE-)

Audited commit: 95477d9 (branch feature/math-arcade-audit-corrections), read-only. Synthetic data only, fresh headless Chromium profiles.
All scripts, logs, payload files and screenshots are in `/tmp/claude-0/s/032174224354/scratchpad/audit/code/`.

Evidence files
- `t1-stale.mjs` (output pasted in CODE-02), `t2-import.mjs` -> `t2-import.log`, `t2-import.out.json`, `payloads/*.json`
- `t3-misc.mjs` -> `t3.log`; `t4.mjs` -> `t4.log`; `t5.mjs` -> `t5.log`; `size.mjs` (output in CODE-09); `gen-old.mjs` + `old/` (first production version 7f4149c) + `old-state.json`
- `site/` = output of `node scripts/build-site.js` (the page as it would be published)
- `shots/`: `stale-playing.png`, `import-xss_days_mastered.png`, `import-nickname_html.png`, `play-constructor.png`, `toast-wrong-fact.png`, `settings-over-rewards.png`, `corrupt-json-after-answer.png`

Line numbers are for files under `/home/user/study-scoop/games/math-arcade/`.

## Summary table

| ID | Sev | Title |
|---|---|---|
| CODE-01 | P1 | Restoring a damaged backup erases good progress, says "not a backup", and leaves the arcade stuck on "Warming up" for good |
| CODE-02 | P1 | A tab that lost ownership keeps working after Back / a hash change; the child plays and nothing is saved, with no warning |
| CODE-03 | P2 | HTML injection from a backup file into the dashboard (chart `aria-label`); script is stopped by the CSP, markup is not |
| CODE-04 | P2 | Saved data the page cannot read is thrown away silently (other schema) or leaves a permanent never-saves state (invalid JSON) |
| CODE-05 | P2 | Pausing (Esc, or the automatic pause when the tab is hidden) during a celebration starts the next question while paused: narration plays, answer time is under-recorded and credited as fast |
| CODE-06 | P3 | Restore validates only four top-level fields: wrong types and extra keys are accepted and saved |
| CODE-07 | P3 | "Mastered!" toast names the next fact when the child types ahead |
| CODE-08 | P3 | `#/play/constructor` (any Object.prototype name) crashes the game screen; the address text is copied into the save without limit |
| CODE-09 | P3 | The saved object grows without limit and is fully re-written on every answer (and every second in a test) |
| CODE-10 | P3 | Storage full: no warning while playing, wrong reason shown later, oversized restore reports success without saving |
| CODE-11 | P3 | The published page is not the tested page: the build injects `js/natural-voice.js`, which prefers online voices (spoken text goes to Google/Microsoft), contradicting "nothing is sent anywhere" |
| CODE-12 | P3 | Settings dialog stays on top of the next screen after a route change |
| CODE-13 | P3 | No error boundary / no timeout at start-up: a stalled picture list or any render error leaves "Warming up the arcade…" forever |
| CODE-14 | P3 | Practice minutes count for as long as a question is on screen (no idle cap in the games) |
| CODE-15 | P3 | An unfinished daily challenge from an earlier day is discarded without a session record |
| CODE-16 | P3 | Test hooks and the clock-shift tool ship in the page; the grown-up area (erase, restore) has no adult gate |
| CODE-17 | scope | Division is not implemented |

---

## CODE-01 (P1) Restoring a damaged backup erases progress and bricks the arcade

- Feature: Grown-up dashboard > "Restore from a backup file"; start-up.
- Expected: a file that cannot be used is refused and the existing progress is untouched; a usable file never leaves the app unable to start.
- Actual: `store.importText` checks only `schema === 1`, `facts` is an object, `days` truthy, `sessions` is an array, then replaces the in-memory data and saves it at once. The dashboard is drawn afterwards; when that drawing throws, the handler shows "That file is not a Math Arcade backup." although the old progress is already overwritten in storage. On the next load every route throws inside `route()`, the page stays on "Warming up the arcade…", and there is no way in the app to reach "Erase all progress" or restore again. Only clearing site data in the browser recovers it.
- Reproduce: seed any progress; open `#/grownups`; choose `payloads/sessions_null.json` (`{"schema":1,"facts":{},"days":{},"sessions":[null]}`); read the message; reload.
- Evidence (`t2-import.log`, real file input via CDP; "savedReplaced" = the previous progress with nickname "Tester" is gone from localStorage):

| payload | message shown | saved progress replaced | after reload |
|---|---|---|---|
| `sessions:[null]` | "not a Math Arcade backup" | yes | `#/`, `#/grownups` stuck on "Warming up", `TypeError: Cannot read properties of null (reading 'type')` |
| `facts:{"7x8":"hello"}` | "not a Math Arcade backup" | yes | `#/`, `#/grownups`, `#/daily` stuck; `#/play/derby` throws |
| `facts:{"7x8":{attempts:1,history:"zzz"}}` | "not a Math Arcade backup" | yes | `#/`, `#/grownups` stuck (`r.history.slice(...).every is not a function`) |
| assessment naming fact `99x99` | "not a Math Arcade backup" | yes | `#/grownups`, `#/assess` stuck |
| `goal:{startDay:"banana"}` | "not a Math Arcade backup" | yes | `#/grownups` stuck |
| `current:{day:today,done:false,index:0}` | none (looks successful) | yes | `#/` and `#/daily` stuck |
| `assessments:{}` / `plan:{parts:[]}` | none | yes | `#/assess` stuck |
| `days:{today:"x"}` | none | yes | game throws on every frame (41 errors in 1 s) |

- Root cause: `store.js:50` `valid()` is shallow; `store.js:86-91` replaces and saves before anything proves the data can be drawn; `dashboard.js:161` catches the render error and reports it as a refused file; `app.js:383-399` has no error handling around `route()`.
- Recommended correction: validate and normalise deeply before replacing (every fact id is one of the 144, every record field has the right type, arrays are arrays, numbers finite and non-negative, session/assessment rows well-formed, drop unknown keys); build the new state in a copy, prove it by running `summary`/`planStatus` on it, and only then swap and save; keep the previous save (for example under a `-before-restore` key) so a restore can be undone; add a start-up error screen with "Erase progress / Restore" instead of an endless "Warming up".

## CODE-02 (P1) A stale tab comes back to life and silently saves nothing

- Feature: two-tab ownership marker.
- Expected: once "Math Arcade is open in another tab" is shown, the tab stays stopped until reloaded.
- Actual: only the screen is replaced. `hashchange` still calls `route()`, so the browser Back/Forward button or any hash change redraws the normal screens. `store.save()` returns false while stale, so the child can play whole rounds and nothing is written. No warning is on screen. `freePlay` even draws the game over the stale screen when its own first `save()` is what discovers the loss of ownership.
- Reproduce: open the arcade, go Home > Rewards; open the arcade in a second tab; return to the first tab (stale screen); press Back; play.
- Evidence (`t1-stale.mjs`; the second arcade instance was a same-origin frame, which fires the same `storage` event as a second tab):
```
"staleShown": "true", "isStale": true,
"afterBack_hash": "#/", "afterBack_staleScreenStillShown": false, "afterBack_homeShown": true,
"inMemory": { "facts": 3, "stars": 32 },          <- three answers given in the stale tab
"savedFacts_after": null, "savedStars_after": null, <- nothing in localStorage
"anyWarningOnScreen": false
```
Screenshot: `shots/stale-playing.png`.
- Root cause: `app.js:36-43` draws the stale screen once; `app.js:383` `route()` and `app.js:397` never check `store.isStale()`.
- Recommended correction: make `route()` (and `screen()`/`startPlay`/`runQuiz` entry) return to the stale screen while `store.isStale()`; or have "stale" reload automatically when the tab becomes visible again.

## CODE-03 (P2) HTML injection from a backup file into the dashboard

- Feature: restore + dashboard charts.
- Expected: no string from a file reaches `innerHTML`.
- Actual: `dashboard.js:39` builds the chart SVG as an HTML string and puts each chart value, unescaped, into `aria-label`. For the first chart the value is `days[<day>].mastered` straight from the saved data (`dashboard.js:128`). A string there breaks out of the attribute. The page's CSP (`script-src 'self'`) blocked the inline handler, so no script ran; the markup itself is inserted, is stored, and returns on every visit to the dashboard.
- Reproduce: restore `payloads/xss_days_mastered.json`.
- Evidence (`t2-import.log`): `"injected": { "img": true, "link": "<a id=\"pwn2\" href=\"https://example.invalid/phish\">Tap here to fix your progress</a>", "meta": true, "scriptRan": false }` plus the browser log line "Executing inline event handler violates ... script-src 'self'". `shots/import-xss_days_mastered.png` shows the link "Tap here to fix your progress" inside the first chart. The nickname and all other strings are rendered as text (`nickname_html`: nothing injected).
- Root cause: string-built SVG with unvalidated data; no number check on day rows.
- Recommended correction: coerce chart values with `Number()` and skip non-finite ones; escape the label (visuals.js already has `esc`) or build the SVG with DOM calls; fix CODE-01's validation so `days[*]` fields are numbers.
- Other `html:` uses checked and safe (constants or numbers only): `app.js:86` game icons, `app.js:301` shop swatches (colours from `rewards.js`), `play.js:234` coach picture (numbers from the fact, text escaped), `play.js:250` coach face.

## CODE-04 (P2) Unreadable saved data is silently dropped, or leaves a permanent never-saves state

- Expected: data the page cannot read is kept aside and the grown-up is told.
- Actual A (schema other than 1, e.g. after a later version is rolled back): `load()` starts blank, shows nothing, and the first save overwrites the old value. Evidence `t3.log` `a_future_schema`: `"noticeShown": null, "originalStillThere": false`.
- Actual B (value that is not valid JSON): `JSON.parse` throws inside `load()`, so the tab never claims ownership; the home screen says "This browser is not saving progress (private mode or a blocked setting)", which is not the reason; the first save then finds no owner and marks the tab stale, and nothing is ever saved again on any later visit because the bad value is never replaced. Evidence `t3.log` `a_truncated_json` and `t4.log` `f_corrupt_json`: `"stale": true`, raw value unchanged after playing, reload, playing again.
- Root cause: `store.js:61-71` treats "cannot parse", "wrong schema" and "storage blocked" the same way; `claim()` is skipped on a parse error; `save()` (73-80) reads a missing owner as "another tab".
- Recommended correction: separate the three cases; copy an unreadable value to a `-unreadable-<time>` key before starting blank; claim ownership whenever storage works; tell the grown-up on the dashboard.

## CODE-05 (P2) Pause during a celebration: the next question starts while paused

- Feature: game table timers, pause, fluency data.
- Expected: nothing advances while paused; the time recorded for an answer is the time the question was on screen and unpaused.
- Actual: timers made by `later()` keep running while paused. After a correct answer, pressing Esc/Pause (or the automatic pause when the tab is hidden, `play.js:313`) lets `next()` run under the pause card: the next fact is set, its sound and narration play ("say: 6 times 7" after `hush()`), and `askedAt` is set while paused. `resume()` then adds the whole pause (which began before `askedAt`) to `pausedTotal`, so the answer time is too small, down to 0. A part intro due at that moment is skipped (`play.js:112`).
- Reproduce: free play, answer correctly, press Esc within about a second, wait, Keep playing, think 3 s, answer.
- Evidence (`t3.log` `b_pause_in_celebration`): paused in phase `judging/3x4`; 6 s later still paused but `asking/6x7`; sound log shows `sfx:pitch`, `say:6 times 7` while paused; after about 3000 ms of real thinking the record for 6x7 is `[..., "i", 729, "derby", 1, 42, 717]`, `level: 2` (known-on-sight jump), and the day's `fast` count went up.
- Root cause: `play.js:98` `later` is not pause-aware; `play.js:108-131` `next()` does not wait for resume; `play.js:275-281`.
- Recommended correction: when paused, hold `next()`/`teach()` until `resume()` (or make `later` pause-aware); in `resume()` only subtract pause time that falls after `askedAt`.

## CODE-06 (P3) Restore accepts wrong types and extra keys

Evidence (`t2-import.log`):
- `profile.stars: "5"`: after one correct answer the star count is the string `"510"` (`stars_string`).
- 200 extra keys under `facts` with `mastered:true`: home shows "All 144 facts mastered. Keep them strong with a little practice!" beside "0 of 144 facts mastered" (`junk_mastered_keys`); `masteredCount`/`seenCount`/`fluentCount` (`engine.js:149, 240, 148`) count every key, and the mastery trophies use that count.
- A top-level `"__proto__"` key becomes the prototype of the live data object (`store.js:82` `Object.assign`): `"dbInherited": "yes"`. `Object.prototype` itself is not polluted (checked).
- `1e999` becomes `Infinity`, then `null` when saved.
- `settings` values of any type are kept.
Root cause and correction: as CODE-01 (one schema-driven normaliser; iterate the 144 fact ids, not the object's keys; build with `Object.create(null)` or copy known keys only).

## CODE-07 (P3) "Mastered!" toast names the wrong fact

- Actual: the toast is scheduled 500 ms after the answer and reads `S.fact` when it fires (`play.js:197`); typing the next digit is allowed from 450 ms (`play.js:23, 147-151`) and moves `S.fact` on. In that window the toast (and the screen-reader live region) announces the next, unlearned fact as mastered.
- Evidence (`t5.log` `i_toast`): 6×7 became mastered; digit typed 460/470/480 ms later; toast: "⭐ 9 × 9 mastered!" in all three runs. `shots/toast-wrong-fact.png`.
- Correction: capture the fact in the closure (`const f = S.fact`).

## CODE-08 (P3) Game name from the address is looked up on a plain object

- `app.js:268` `if (!GAME_NAMES[game])` passes for `constructor`, `toString`, `__proto__`, etc. Evidence (`t3.log`): `#/play/constructor` -> `TypeError: scene.stats is not a function`, a half-built game screen whose heading reads "function Object() { [native code] }" (`shots/play-constructor.png`), and `freeRun.game = "constructor"` written to the save. `__proto__` leaves "Warming up".
- The whole query string is stored in `freeRun.query` (`app.js:242`): a 20,010-character address was saved as-is (`c2_query_saved_chars`). `query` is never read back.
- Correction: `Object.hasOwn(GAME_NAMES, game)`; drop `query` from the saved round.
- Checked and fine: `facts=` is limited to `[0-9x,]` and each id must be one of the 144; no address text reaches the DOM.

## CODE-09 (P3) Unbounded growth; full rewrite on every save

- Only `history` is capped (40). `sessions`, `assessments` (each keeps every item), `days`, and each fact's `indDays` and `runDays` grow for ever. Every save serialises and writes the whole object: after each answer, every 10 s in a game (`play.js:336`), every second in a test (`assess.js:72`).
- Evidence (`size.mjs`, real engine, one standard challenge + 3 free rounds a day, weekly assessment):
```
day 14    181 KB   day 30   315 KB   day 90    701 KB
day 180  1098 KB   day 365 1914 KB   day 730  3518 KB (facts 1646 KB, assessments 1148 KB, sessions 559 KB)
```
  Chrome allows about 5 million characters per origin, shared with the rest of Study Scoop; when it is reached saving stops (see CODE-10).
- Correction: cap or summarise `sessions`/`assessments`/`days`, keep only the last N `indDays`, save less often than once a second in tests.

## CODE-10 (P3) Storage full

- Evidence (`t3.log` `d_quota`): with storage full, an answer is not saved (`"nothing saved"`), nothing is shown in the game, and the home screen afterwards says "private mode or a blocked setting". `save()` returns `true` on a failed write (`store.js:77-79`).
- Restore of a 6 MB file (`huge_6mb`): no message, memory replaced, storage still holds the old progress; a reload brings the old progress back.
- Correction: return false on failure, tell the grown-up the real reason, refuse a restore that cannot be written.

## CODE-11 (P3) Published page differs from the tested page; online voices

- `scripts/build-site.js:171` adds `<script src="../js/natural-voice.js">` to every page not in `OWN_VOICE`; `games/math-arcade.html` is not in that list (`site/games/math-arcade.html` line 4). That script replaces `speechSynthesis.speak` and prefers voices that are not `localService` ("Online (Natural)", "Google US English"); its own header says "Online voices send the sentence being read to the browser's voice provider (Google or Microsoft)".
- The arcade's claims: `store.js:1` and `audio.js:2` "Nothing is sent anywhere"; `docs/MATH-ARCADE.md:45` "no network", rows 175/315/507 PASS "No network".
- What is spoken: only fact words, coach strategy lines and praise (`play.js:61, 129, 196, 237, 246`). The nickname is never spoken. So nothing identifying a child is sent; the claim is still inaccurate for the published page, and CSP does not govern speech.
- The default test run serves the repository, not the build (`tests/math-arcade.browser.js:12`, `--site` is optional).
- I ran the built page (`t4.log` `g_built`): no CSP or console errors, no off-origin requests, `naturalVoiceActive: true`. Headless Chromium has no voices, so the online-voice path itself was not exercised.
- Correction: owner decision: add the arcade to `OWN_VOICE` (local voices only) or correct the statements; run the browser suite against the built site in CI.

## CODE-12 (P3) Settings dialog survives a route change
`app.js:114` appends the dialog to `document.body`; `screen()` clears only `#arcade`. Evidence (`t5.log` `j_dialog`): hash `#/rewards`, `dialogStillOpen: true`, Rewards behind it (`shots/settings-over-rewards.png`). Reached with Back/Forward while the dialog is open. Correction: close overlays in `screen()`/`route()`.

## CODE-13 (P3) Start-up has no timeout and no error screen
`app.js:399` waits for the picture list before the first screen. With the request held open (CDP `Fetch`), after 8 s: "Warming up the arcade… | ready=" (`t5.log` `l_manifest_stalled_8s`). A failed request is handled (falls back to drawn pictures). Any exception in `route()` is an unhandled rejection with the same result (CODE-01). Correction: draw the first screen at once and load pictures alongside; wrap `route()`.

## CODE-14 (P3) Practice minutes have no idle cap in the games
`play.js:333-337` adds every frame to the day's `activeMs` while a question or the coach is showing and the page is visible, with no limit; the tests cap a question at 60 s (`assess.js:61`). A device left on a question with the screen awake keeps adding minutes (and saving every 10 s). Proven from the code, not run for hours. Correction: stop counting after about 60 s without a key press.

## CODE-15 (P3) Yesterday's unfinished daily challenge leaves no session record
`app.js:121-126`: when `db.current.day !== today()` a new session replaces the old one; the old tally is never pushed to `db.sessions` and the day's `sessions` count is not raised. The answers themselves are safe (saved per answer). Proven from the code. Correction: log the partial session (as free play does in `settleFree`).

## CODE-16 (P3) Test hooks and tools in the shipped page; no adult gate
`window.__arcade` (`app.js:396`), `window.__arcadePlay` including `pose()` which can pause the game (`play.js:358-360`), `window.__arcadeQuiz`; `#/grownups?tools` and the session-storage clock offset move the app's date for anyone who types them, and data written under a shifted date stays after "Back to the real date". "Erase all progress" and "Restore" are two taps from the home screen with no adult check. No data leaves the device through any of these. Owner decision.

## CODE-17 (scope) Division is not implemented
`engine.js:5-6, 50-56`: only `op: 'mul'` exists; `parseFact` accepts only `axb`. The owner's request names "multiplication and division facts 1–12".

---

## Checked and passed
- CSP: the inline style hash in `math-arcade.html:8` matches the `<style>` block (computed `f6wx41QLWVCuv357yabZHHmNZs8nG6zCsKj35JNSRVc=`). No `eval`, `new Function`, `document.write`, dynamic `import()`, `style=` attributes or inline handlers in the arcade. `innerHTML` only through `dom.js` `html:` (5 call sites, listed in CODE-03).
- Network: 45 requests on the source page and 35 on the built page across home, a game, rewards, tests and dashboard, all same-origin; one `fetch` (the picture list). `referrer` is `no-referrer`; no cookies; storage keys are the progress key and the tab marker only (plus the optional session clock key).
- Backup file: the whole saved object (facts, days, sessions, current, assessments, plan, assessRun, goal, freeRun, profile incl. nickname, settings). Nothing else.
- Build allowlist: `site/` holds `games/math-arcade.html`, 19 JS/CSS/JSON files and 40 pictures; `art/README.md`, `docs/`, `tests/` are not published; every picture in the manifest exists and no extra picture is present. The manifest's text fields (placement notes, art direction) are published; nothing sensitive in them.
- Migration from 7f4149c: data generated with that version's own engine (in-progress daily challenge with the coach open, timed round in progress, old records without the newer fields) loads on every route with no errors; the open coach question resumes as helped and is recorded "assisted"; old records are upgraded when read (`t3.log` `e_migration`).
- Two-tab marker, basic path: the first tab shows the stale screen and does not overwrite (until CODE-02's route change).
- Nickname/HTML strings from a file are rendered as text. Hash `facts=` is validated.
- Timers, animation frame, key/visibility listeners and the ResizeObserver are released in `close()` for both the game table and the tests (code review); late timers check `S.closed`.
- Storage full does not crash play.

## Not tested / limits
- Real speech voices (headless Chromium has none), Safari, Firefox, real private-browsing mode, a real second tab (a same-origin frame stood in for it), the back-forward-cache `pageshow` path.
- `scene-derby.js`, `scene-galaxy.js`, `draw.js`, `strategies.js`, `visuals.js` and `arcade.css` were skimmed, not read line by line; `scene-racers.js`, `app.js`, `play.js`, `assess.js`, `engine.js`, `store.js`, `dashboard.js`, `rewards.js`, `audio.js`, `assets.js`, `dom.js`, `clock.js`, `math-arcade.html` were read in full.
- CODE-14 and CODE-15 are proven from the code only.
