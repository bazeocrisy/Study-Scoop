# Independent verification: saved data and app shell (verifier "data", prefix V2-)

Candidate: 672dfcc (branch fix/math-arcade-internal-audit). Baseline: 1fc7149 (copy in `old/`), first production 7f4149c (copy in `first/`).
Built site: `site/` (made with `node scripts/build-site.js`). All scripts, logs, JSON results and screenshots are in this folder.
Nothing in the repository was edited. Synthetic data only.

Status of this file: complete.

## Verdicts so far

| R-id | Verdict | Script / evidence |
|---|---|---|
| R-06 | VERIFIED (small notes V2-04, V2-06) | `t1-damaged.mjs`, `t1-damaged-old.json`, `t1-damaged-new.json` |
| R-13 | VERIFIED | `t5-daily.mjs` section A |
| R-46 | VERIFIED | `t5-daily.mjs` section B |
| R-36 | VERIFIED | `t5-daily.mjs` section C |
| R-70 | VERIFIED | `t5-daily.mjs` section D |
| R-43 + R-40 remainder | VERIFIED (with notes) | `t5-daily.mjs` D/E, `t6-rewards.mjs` |
| R-16 settings | VERIFIED | `t8-shell.mjs` R16 |
| R-17 | VERIFIED | `t8-shell.mjs` R17, `t8b.mjs` |
| R-31 | VERIFIED (one small new finding V2-03) | `t8-shell.mjs` R31 |
| R-32 | PARTLY (numbers identical; assessment history kept too short: V2-01) | `t4-caps.mjs` |
| R-45 | VERIFIED | `t9-misc.mjs` R45 |
| R-48 | VERIFIED | `t9-misc.mjs` R48 |
| R-57 | VERIFIED | `t9-misc.mjs` R57 |
| R-05 | VERIFIED | `t10-html.mjs` |
| R-26 (and the page's Content-Security-Policy on the built site) | VERIFIED | `t12-startup.mjs`, `t14-last.mjs` csp |
| R-33 | VERIFIED | `t11-storage.mjs`, `t14-last.mjs` restoreFull |
| R-49 | VERIFIED (cosmetic V2-05) | `t13-site.mjs`, `shots/dash-*` |
| R-25 | VERIFIED | `t13-site.mjs`, `shots/rewards-*` |
| Migration (1fc7149 and 7f4149c data into new code; new data back into 1fc7149) | VERIFIED | `gen-state.mjs`, `t2-migrate.mjs`, `t3-migrate-browser.mjs` |

## Details

### R-06 Unreadable or damaged saved data at load: VERIFIED (DONE)
Ran: the functional auditor's 27 damaged saves (t7.mjs list), the code auditor's 19 payloads used as saved data, and 9 of my own
(truncated real save, schema as text, schema 0, schema 99, facts as a list, one junk fact inside real progress, 3000-deep nesting,
a "done" challenge with no check, absurd numbers). 55 cases, each walked through 6 routes on old and new.
- Old: 12 of the auditor's 27 leave one or more routes on "Warming up" with a script error (same set the auditor listed); 6 more of the
  code payloads and my cases do the same; truncated JSON shows the wrong "open in another tab" screen; wholly unreadable data is
  silently replaced.
- New: 0 dead routes and 0 script errors in all 55 cases. Wholly unreadable data (bad JSON, empty, null, number, list, wrong or text
  schema, facts not an object) shows "Saved progress could not be read", the saved text is byte-identical after walking every route,
  and the same text is under `studyscoop-math-arcade-v1-unreadable`. Schema 2 and 99 say "made by a newer Math Arcade". Partly damaged
  data loads with the bad parts left out, the original text is kept under the aside key, and home and the grown-up page say so.
- Recovery screen (`t11-storage.mjs` recover): shown whatever the address (`#/play/derby` too), one h1, its own title, focus in main.
  "Save the old data as a file" hands over `math-arcade-old-data.txt` with exactly the saved text. A damaged file chosen there is
  refused and nothing changes. A good backup is shown beside "0 facts on this device", and "Replace" restores it (home says "Welcome
  back, Tester!"). "Start fresh" starts clean, keeps the copy, and from then on play is saved and survives a reload.
- Error screen (`t14-last.mjs` errorScreen, built site; I made date formatting throw while the dashboard is drawn): "Something went
  wrong ... Your saved progress has not been changed", one h1, title set, no "Warming up", the error still goes to the console,
  "Back to the arcade" works, other screens work, the backup / restore / erase tools are under "For grown-ups: fix saved progress",
  saved text unchanged (`shots/error-screen.png`).

### R-13, R-46, R-36, R-70 Daily challenge state: VERIFIED (DONE)
`t5-daily.mjs old|new`, results `t5-daily-old.json`, `t5-daily-new.json`.
- R-13. Old: after "Challenge complete!", reload, Back, a typed `#/daily` and a fresh load each build a new challenge (new id) and
  home says "Keep Going ... question 1 of 28". New: all four show the same finished summary (same id, stars still 50, one session
  row), home says "Play a Bonus Challenge / Today's challenge is done". A bonus challenge is made only by that button; looking at it
  and going home leaves the button as it was; after one answer home says "Keep Going ... question 2 of 28". Next day (clock +1 day):
  "Start Today's Challenge", and the unfinished bonus challenge gets a "not finished" row.
- R-46. Old: visiting `#/daily` alone turns home to "Keep Going"; during the Quick Check home says "question 28 of 28". New: still
  "Start Today's Challenge" after only looking; "Practice is done. Next: Quick Check question 3 of 6" (and "1 of 6" before it starts).
- R-36. Old: yesterday's unfinished challenge disappears with no row. New: a row "Daily challenge (not finished)" with the questions
  answered and the check so far ("3 of 6"), yesterday's day row counts 1 session, no bonus, challenge count unchanged; a challenge
  with nothing answered leaves no row; the same happens when the learner goes straight to `#/daily`.
- R-70. Old: 0 of 28 right on the first try ends "right on track". New: "That was a tough one, and you kept going..." when fewer than
  half of first tries were right (13 of 28 tough, 14 of 28 not).
- Note (not a defect): a challenge with good practice and 0 of 6 on the Quick Check still says "right on track" with the party icon,
  next to "No bonus stars this time".

### R-43 + R-40 remainder Rewards rules: VERIFIED (DONE)
`t5-daily.mjs` D and E, `t6-rewards.mjs old|new` (`t6-old.log`, `t6-new.log`).
- +50 bonus: old pays 50 with 0 of 6 (all wrong, or all "I don't know yet"); new pays 0 and says "No bonus stars this time. Get one
  Quick Check answer right to earn the bonus."; a reload does not pay it later. One or more right pays 50.
- Five-Day Star: old awards it for the 5th challenge on one day; new does not (challengeDays stays 1), and does award it on the
  5th different day. A save written by the old code (no challengeDays field) is counted from its session rows: 4 rows on one day =
  1 day; 4 rows on 4 days + today = 5 days and the trophy.
- counters.correct: old counts a coached (copied) answer and gives "First Hit" and, at 99, "Century Club" for it; new leaves the
  counter alone for a coached answer and counts the next independent one.
- One fact ten times by address (`?facts=7x8,...`): old 145 stars, streak 10, "On Fire" and "Unstoppable", 10 mixed credits; new
  10 + 9 x 2 stars (+15 round goal for finishing 10 questions), streak stays 1, counter 1, no streak trophy, 0 mixed credits.
  Two facts alternating: 10, 10, then 2 each. Ten different facts by address and an ordinary engine-chosen round are unchanged
  (145 stars, streak 10, trophies) on both versions.
- Notes: (1) reloading a one-fact address still earns 10 stars per reload (same as any first answer; no mixed credit, no streak).
  (2) the "repeat" rule applies to any free-play round, so if the engine itself asks a fact twice in a round the second right answer
  earns 2 stars. (3) see "Leitner" under Other observations.

### R-16 Settings dialog: VERIFIED (DONE)
`t8-shell.mjs`, real key and mouse events. Old: 13 of 24 Tabs land outside the dialog, Enter on a game card behind it starts the game
under the dialog, three dialogs can be stacked, Escape does nothing once focus is outside, Back leaves the dialog over the next screen.
New: skip link, site bar and main are inert while it is open; 24 Tabs and 24 Shift+Tabs never leave it; a click and Enter on the card
behind do nothing; two fast clicks open one dialog; Escape closes it even after focus was blurred and focus returns to the gear
button; Done returns focus; Back and a route change remove it and clear inert; arrow keys on the radios change and save the setting.
At 320 x 568 the card fits (288 px), scrolls, and Done can be reached (`shots/settings-new-320.png`).

### R-17 Skip link: VERIFIED (DONE)
`t8b.mjs` (Shift+Tab to the link, real Enter) and `t8-shell.mjs` (mouse, in play). Old: on Rewards, Assess and Daily the link sends the
learner to Home (hash `#arcade`); in play Enter on the link is taken by the game as "submit" and counts a miss. New: the address and
the screen stay, focus goes to main on all five screens; in play nothing is submitted (input "5", misses 0 before and after) and digit
keys still reach the game; a page loaded at `#arcade` draws Home.

### R-31 Odd addresses: VERIFIED (DONE), plus V2-03
Old: `#/play/constructor`, `toString`, `hasOwnProperty`, `valueOf`, `__proto__` crash (h1 "function Object() { [native code] }",
"scene.stats is not a function") and save a free-play round for that "game"; a 20,000-character query is saved (21,316 characters).
New: all of them, plus unknown, upper-case, encoded and markup ids, go Home with no error and nothing saved; the query is never saved
(1,349 characters), a 3,000-fact list is cut to 144, bad fact ids are ignored.

### R-32 History caps: PARTLY (DONE)
`t4-caps.mjs`: two copies of one learner get identical answers for 560 days (daily short challenge with its check, two free rounds a
day, one full-assessment part every 30 days, one timed round every 45 days); one copy is compacted every day.
- Every engine output was compared every day: summary, plan status, mastered set, each fact's level / due / next review / streak /
  mastery, groups, needs-review list, latest-assessed map, the next challenge built with the same seed, and the 30-day rows. First
  difference: none. Mastery is unaffected. Saved size levels off near 0.62 MB (1.3 MB uncapped).
- `normalize(uncapped)` equals the capped copy (only key order differs).
- Sessions: 500 rows is about 5.5 months at 3 rows a day. Days: 400 plus the plan's days. Fact days: 30 (mastery needs 2).
- Not enough: assessments. See V2-01.

### R-45 Sound after Erase / Restore: VERIFIED (DONE)
Old: after Erase the settings say sound on but the engine stays muted (log entries `muted:true`); a restored backup's sound settings
are not applied in either direction. New: engine and settings agree after Erase, after restoring a sound-on backup into a muted
device, after restoring a muted backup into a sound-on device (the next game is silent), and after "Start fresh".

### R-48 Plan restart and new assessment plan: VERIFIED (DONE)
Old: one tap on "Start a new plan" drops coverage from 48 to 0; one tap on the dashboard restarts the mastery plan. New: both ask
first (focus on the "keep" button, Enter keeps, focus returns); "Yes" makes the new plan and the line reads "Finished: 48 of 144 facts
(48 of them on an earlier plan)"; a part finished on the new plan gives 55 (the union, no double counting); a second new plan carries
55; it survives a reload. The dashboard restart changes only the plan's first day (mastered count and assessment coverage unchanged).

### R-57 Titles and headings: VERIFIED (DONE)
Old: every screen has the same title; Results has two h1; focus is on BODY when a game or the dashboard opens. New: a title for each
screen (Rewards, Show What You Know, Grown-up Dashboard, Today's Challenge, Today's Challenge: <game>, <game>, Quick Check, Results,
Challenge complete, Round complete, and the stopped / recovery / error screens), exactly one h1 on each, focus inside main.

### Migration of the whole saved object: VERIFIED (DONE)
`gen-state.mjs` makes rich progress by really playing each version in the browser on top of 9 simulated days made with that version's
own engine: a free round, a whole daily challenge with its check, two shop actions, one finished assessment part and one in progress,
a free round left open. Files `state-old.raw.json` (1fc7149), `state-first.raw.json` (7f4149c), `state-new.raw.json`.
- Into the new code (`t2-migrate.mjs` in Node, `t3-migrate-browser.mjs new old|first` in the browser):
  - 1fc7149 data: 3 differences in the whole object: `freeRun.query` (text from the address) is dropped; `counters.challengeDays` (5)
    and `counters.lastChallengeDay` are added from the session rows. Mastered facts (65), every level and due date, stars (1644),
    owned and equipped items, 8 trophies, counters, 6 sessions, 2 assessments are identical. No trophy is awarded by the first trophy
    check after the update. All 11 dashboard tiles and the home text are character-for-character the same as 1fc7149 showed.
    No aside copy, no warning, no script error on 7 routes; the open free round resumes at question 5 of 10; the assessment in
    progress shows "3 of 24 answered".
  - 7f4149c data: the same, plus fields that version did not have, added with neutral values (recall counters 0, `openHelp` 0,
    assessment `answered/skipped/unanswered/elapsedMs/limitSeconds`, `planDay`, `fluencyGoalMs` 3000, `goal` and `freeRun` null).
    Mastered (25), levels, stars (1426), items, trophies, sessions identical. The 7 tiles that version had read the same; the 4 newer
    tiles appear ("Average recall time" and "Retention checks" read "–" because that version did not record them).
- Back into 1fc7149 (rollback), `t3-migrate-browser.mjs old new` and `first new`: all 7 routes draw, 0 script errors, stars, counters
  (the two new counter fields are simply carried), trophies, items, mastery, sessions, assessment results all read correctly. The only
  differences are 1fc7149's own behavior: opening `#/daily` after today's challenge is finished builds a new one (R-13), which also
  closes an open free round. Nothing of the learner's record is lost by going back.

### R-05 No HTML from saved data or the address reaches the page: VERIFIED (DONE)
`t10-html.mjs old|new`. Code read: the only `innerHTML` is `dom.js h()`'s `html:` attribute, used 4 times in the new code, each
with text built from constants or from numbers of a known fact (game card icons, shop swatch from the shop list with colors checked
by a pattern, the coach face, the coach's strategy drawing from `visuals.js`). The dashboard chart, which was the fifth use, is now
built with `createElementNS` and text nodes. No `insertAdjacentHTML`, `document.write`, `eval` or `new Function`.
Run: (1) the auditor's `xss_days_mastered` file as saved data and as a backup; (2) my own save with markup (img with onerror, a
`javascript:` link, svg onload, script) in 30 places: nickname, day totals, session game / id / numbers, assessment label / missed,
challenge trophies / game / bonus, fact history, owned and equipped items, trophy keys, settings, plan, free round, a top-level key;
(3) the same as backup files; (4) markup in the address (`?facts=`, `#/grownups?...`, the path).
- Old: the auditor's payload puts an `img` with an `onerror` attribute into the dashboard (the browser reports the blocked handler).
- New: on Home, dashboard, fact page, Rewards, Assess, Challenge complete, play, the "replace?" table and after restoring: 0 inserted
  images, links or handlers, nothing ran, no script error. The markup-heavy backup is refused as damaged; a nickname of markup is
  reduced to letters ("img srcx onerror") and shown as text; a text "mastered" count is restored as the number 0.

### R-26 Start-up: VERIFIED (DONE)
`t12-startup.mjs old|new|site`: my own small server that hangs, drops, answers 404 / 500 / HTML / bad JSON for one file. 24 cases.
- Old: a hung picture list, `null`, `[]`, `{"assets":null}`, `{"assets":{}}` and a list holding `null` each leave "Warming up the
  arcade…" for good; so does any module that hangs, is missing, is HTML or has a syntax error.
- New and built site: with the picture list hung the first screen is drawn after about 2.5 s with the code-drawn pictures and the
  game is playable; 404, 500, dropped connection, HTML (a captive portal page), truncated JSON and all the wrong shapes draw Home at
  once and play works; a list with bad entries uses the good entry only; a list that names an outside address, a `javascript:`
  address, a path outside the folder and markup loads no outside picture and runs nothing (the unit tests cover the name check);
  a list that arrives after 4 s puts the pictures on the untouched Home screen.
- A module that is missing, dropped or HTML: "Math Arcade could not start. Check the internet connection, then try again." with a
  "Try again" button, within 0.3 to 1 s (in an alert region). A module that hangs or has a syntax error: the same after 10 s.
  "Try again" reloads and the arcade starts once the file is back. A missing `boot.js` or style sheet does not stop the arcade.
- Limit (not a defect): if `boot.js` and a module are both missing the page still says "Warming up". (In two runs the script's wait
  after "Try again" raced the reload and logged "still not started"; a repeat showed the arcade started. Script artefact.)
- Content-Security-Policy on the built site (`t14-last.mjs` csp): the policy text is the same as in 1fc7149 (`script-src 'self'`,
  one hashed style). Walked every screen, played all three games with a miss and the coach, opened Settings, started a timed round,
  saved a backup, print styles: 0 policy messages, 0 console errors, 0 failed requests, 0 requests to another origin, the hashed
  inline style still applies. `boot.js` is an external same-origin script, so it needs no policy change.

### R-33 Storage full: VERIFIED (DONE)
`t11-storage.mjs old|new` with a REALLY full store (the origin's quota filled through other keys, down to single characters), and
`t14-last.mjs` restoreFull.
- Old: the page says "private mode or a blocked setting", marks itself as taken over by another tab, Erase and Restore do nothing,
  and saving never resumes even when room comes back.
- New: Home and the grown-up page say "This device is out of room, so new progress is not being saved..." (not "private mode", not
  "another tab"); a strip "Not saving: this device is out of room. Tell a grown-up." stays over the game (`shots/full-new-ingame.png`);
  the stars earned stay in the page and the saved copy is untouched; a brand-new learner can still start a challenge. When room
  comes back the next answer is saved and the strip goes away. Erase works while full.
- Restore while full: with a small save on the device and a 100 KB backup, "There is not enough room on this device to restore that
  backup. Nothing was changed.": saved text byte-identical, the page still holds the small progress. (A backup no bigger than what
  is already saved fits and is restored, which is right.)
- Unreadable data while full: the screen says "There was no room to keep a second copy, so save the old data as a file first..." and
  the file holds all 100,415 characters. See V2-06 for what "Start fresh" does then.

### R-49 Dashboard on phones: VERIFIED (DONE)
`t13-site.mjs`, screenshots `shots/dash-site-320|360|390*.png` against `shots/dash-old-*.png`. Old: the whole dashboard section is
650 px wide inside the phone and the grid cells are 24 px with 10 px text, the marks drawn over the numbers. New at 320, 360 and
390: the page does not move sideways, nothing sticks out except inside labelled, focusable scroll boxes; the mastery grid has 40 px
cells with 14 px text and scrolls sideways in its own box ("Mastery grid. Scroll sideways to see all of it."), 6 to 8 of 12 columns
showing with the next one cut off as a cue; a real touch on a cell opens that fact's page. I looked at the pictures: readable and
usable. Not checked: arrow-key scrolling of the box (my synthetic key did not move it; a real keyboard may differ). Cosmetic: V2-05.

### R-25 Shop thumbnails: VERIFIED (DONE)
24 `thumb-*.webp` files, 160 x 112, 99,838 bytes together. Rewards screen, scrolled top to bottom: old downloads 24 full pictures,
6,840,492 bytes; new and the built site download 24 thumbnails, 99,838 bytes, and no full picture; no failed request; the 7 drawn
swatches (blasters, paint) unchanged. Looked at 1x, 2x (`shots/rewards-site-2x-derby.png`) and a 3x phone: stadiums, bats, batters,
ships, cars and tracks are clear and recognisable at the 130 x 91 swatch size; slightly soft at 2x and 3x, acceptable for a swatch.
After equipping Friday Night Lights, Rumble Truck and Royal Titan the games ask for `derby-stadium-night.webp`,
`racers-car-rumble.png` and `galaxy-ship-titan.png` (full size), and the screenshots show them.

## The engineers' tests (tests/math-arcade-audit-data.browser.js, tests/unit/math-arcade-audit-data.test.js)
- Unit file: 12 tests pass here (110 s). Browser file against my built site: 543 checks passed (`eng-browser-site.log`).
- Against the 1fc7149 tree the browser file fails at its first section (R-01: no refusal message appears), so it is not a test that
  passes on the old code. I did not run each later section against the old code one by one; instead each behavior it asserts was
  reproduced independently above on old and new.
- Reading them: the checks assert behavior (saved text byte-identical, text on screen, focus, counts of elements, sound-engine state),
  not flags. Their R-33 section fakes a full store by making `setItem` throw; mine fills the real quota and agrees. Their R-26
  section replaces `fetch`; mine breaks the server and agrees. Their R-32 unit test compares capped and uncapped copies over 730
  days, as mine does, but does not look at which KINDS of assessment survive (V2-01).
- Changes to the existing tests (`git diff 1fc7149 672dfcc -- tests/math-arcade.browser.js tests/unit/math-arcade.test.js`): mostly
  added checks and extra clicks for the new confirm steps. One check was loosened: correct-per-minute went from an exact value to
  within 0.06 (reason given: unrounded time). One was changed to follow new behavior: a miss on the very last question is no longer
  asked again (R-44). The grid check now requires the scroll box. None hides a defect I could find.

## New findings

### V2-01 (P3) Assessment history is cut after about six weeks; timed-round and full-assessment results are pushed out by daily checks
Every finished daily challenge stores one "Daily check" assessment. `CAPS.assessments` is 40 for all kinds together, so a learner who
plays daily keeps about 40 to 50 assessments, almost all daily checks. In `t4-caps.mjs` after one year the capped copy holds 49 daily
checks, 3 full-assessment parts and 1 timed round, where 13 parts and 13 timed rounds were taken; the oldest daily check kept is 81
days old. The grown-up "Assessment scores" table (dashboard.js:175) therefore cannot show progress in the timed round or the full
assessment over a term, and nothing on the page says that older rows were let go (the fact page does say "the latest 30").
Mastery, the per-fact "last assessed" map and the plan's own parts are not affected (checked).
So: 40 is not enough for a year. Suggested: cap by kind (keep all "part" and "fluency" results, they are rare: 26 in a year here;
cap only "check"), and add one line under the Session and Assessment tables when older rows have been let go.
Same note for sessions: 500 rows is about 5.5 months at three sessions a day; the table says nothing about it.

### V2-03 (P3) Back button loops after an address that is not a game
`#/play/constructor` (or any unknown game) is answered with `go('#/')`, which adds a history entry. From Home, Back returns to the bad
address, which sends the learner Home again: Back can never get past it (`t8-shell.mjs` R31.backTrap: `#/` after each of two Backs).
The same was already true of unknown names such as `#/play/pong` in 1fc7149; the fix widened it to the object-member names. Only a
typed or stale address reaches it. Suggested: `location.replace` for the redirect.

## Other observations (outside my R-ids, for the coordinator)

- Leitner level rule changed (flag, as the brief asks). `engine.js submit`: a second independent answer to a fact on a day already in
  its run no longer raises the level or moves the review date ("the review level rises once a day"). In 1fc7149 every independent
  answer raised it, so a fact asked in practice and again in that day's Quick Check went up two levels. The mastery rule itself is
  unchanged (`CONFIG.mastery` equal, `meetsMastery` source identical), and so are the intervals [0,1,2,4,7,14]. Effect over 14 simulated
  days at 80 % accuracy (`t7-leitner.mjs`): mastered 124 on both; facts at the top level 77 before, 50 now; due the next day 21
  before, 37 now (short size: 77 before, 100 now). The owner should know that spacing became slower, even if it is the intended fix.
- After the update a learner whose challenge has 0 of 6 on the Quick Check gets no bonus stars. For a struggling third-grader who
  worked through 28 practice questions this may feel harsh; the wording is kind, and practice stars are still paid. Owner's call.

### V2-04 (P3) A second unreadable save replaces the first set-aside copy
There is one aside key. Damaged data A is set aside; the grown-up starts fresh; later data B is unreadable: the aside key now holds
B and A is gone (`t11-storage.mjs` secondDamage: `firstCopyKept: false`). The same when partly damaged data is loaded later.
Unlikely twice on one device; the home note does tell a grown-up to look after the first time. Suggested: do not overwrite an
existing copy, or keep two.
Related small thing: after restoring a backup from the recovery screen the set-aside copy stays in storage but the grown-up page
shows no note about it until the next page load (`recover.dashNotice: []`, then the note appears after a reload).

### V2-05 (P3, cosmetic) Row labels 10, 11 and 12 of the mastery grid break onto two lines on phones
At 320 to 390 px the row header cell is 12 px wide, so "10" is drawn as "1" over "0" (`shots/dash-site-360-grid.png`,
`t14-last.json` gridTap.rowHeads `10:12x48`). Suggested: `white-space: nowrap` / a minimum width on the row headers.

### V2-06 (P3) "Start fresh" cannot take effect while storage is full
With unreadable data and a full store, "Start fresh" shows a clean Home (with the "out of room" warning), but nothing can be
written, so the unreadable text is still the saved data and the recovery screen comes back at the next visit
(`t11-storage.mjs` fullAside: `rawStillBad: true`). Nothing is lost and the warning is on screen; the button just cannot do what
it says until room is freed. Cause: with no tab marker, `save()` writes the marker first and that write fails. Suggested: say so on
the recovery screen when the store is full, or write the progress key first.

## Could not test here
- Real devices, real screen readers, Safari / Firefox storage behavior (quota errors differ by name; the code handles the Firefox
  name, checked by reading only). Everything ran in headless Chromium.
- A browser's own "storage blocked" mode end to end (only the full case was done with a real quota).
- Arrow-key scrolling of the phone grid box.
- R-01 and R-02 in depth (another verifier); I only used restore and the stale screen where my findings touched them.
