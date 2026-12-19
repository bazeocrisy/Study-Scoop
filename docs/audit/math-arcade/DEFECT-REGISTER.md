# Math Arcade: internal forensic audit, defect register

Audited code: commit `95477d9` (content identical to merge commit `1fc7149`). Date: 2026-12-18.

Five independent auditors examined the application in parallel, read-only, each writing its own scripts and driving the
real page in headless Chrome with synthetic data. Their reports are kept unedited beside this file:
`original-code.md` (architecture, security, privacy, saved data), `original-math.md` (mathematics, learning design,
scoring, mastery), `original-func.md` (every workflow, live), `original-ux.md` (interface, responsiveness,
accessibility, artwork), `original-perf.md` (performance, reliability, mechanics, animation, audio, test quality).
Each finding there has expected and actual behavior, reproduction steps, evidence, root cause and a recommended
correction. The evidence folders they name (scripts, logs, screenshots) were working files and are not in the repository.

This register was written **before any correction was made** and its findings are not edited afterwards. The
"Disposition" column records the decision taken at the time of writing; results of the corrections are recorded in
`REMEDIATION.md`.

Severity: P0 critical (wrong mathematics, data loss in normal use, unusable), P1 high, P2 medium, P3 low.
Totals after merging duplicates: P0 0, P1 4, P2 24, P3 44, scope 1.

## P1

| ID | Source | Feature | Finding | Root cause | Disposition |
|---|---|---|---|---|---|
| R-01 | CODE-01, FUNC-02 | Restore from backup | A damaged file that passes the shallow check is saved over good progress, then reported as "not a backup"; afterwards the arcade can stay on "Warming up the arcade…" | `store.js` validates four top-level fields and saves before the data is proven usable | Fix |
| R-02 | CODE-02 | Two tabs | A tab that lost saving ownership still routes on Back; play there is never saved and nothing warns | `app.js` route never checks `store.isStale()` | Fix |
| R-03 | FUNC-01 | Quick Check, assessment, timed round | After "I don't know yet" is clicked it keeps focus; later answers entered with Enter are stored as skipped | `assess.js` lets Enter reach a focused button | Fix |
| R-04 | UX-01 | Coach on small phones | At 320x568, 360x560, 375x553, 360x612 the last step, the try-again line and Hear are cut off | Coach is positioned inside a stage that shrinks | Fix |

## P2

| ID | Source | Feature | Finding | Disposition |
|---|---|---|---|---|
| R-05 | CODE-03 | Dashboard | HTML from a backup file's `days[].mastered` reaches `innerHTML` (script blocked by CSP; links and images inserted) | Fix |
| R-06 | CODE-04, FUNC-04 | Saved data | Unreadable or damaged saved data: silently dropped, or never-saving state with a wrong message, or dead screens with no error screen | Fix |
| R-07 | CODE-05, FUNC-07, PERF-01 | Pause | Pausing during a celebration or just after a miss: the next question or the coach starts and is narrated behind the pause card; answer time recorded as near zero (counted fast, Derby home run) | Fix |
| R-08 | MATH-01 | Coach narration | For the 17 skip-count-first facts the voice says the answer while the card hides it | Fix |
| R-09 | MATH-02 | Daily challenge | Below about 40% accuracy the session is shorter than the fixed size (24 instead of 54) | Fix |
| R-10 | MATH-03 | Daily challenge | New facts arrive at plan pace however many facts are being missed | Fix (hold new facts while the missed backlog is large; mastery rule untouched) |
| R-11 | FUNC-03, UX-05 | Keyboard in games | After clicking Hear it or the sound button, Enter re-presses it instead of submitting; a focused keypad key cannot be pressed with Space or Enter | Fix |
| R-12 | FUNC-05 | Restore | Choosing a file replaces all progress at once with no confirmation | Fix |
| R-13 | FUNC-06 | Daily challenge | Reloading or going Back to "Challenge complete!" builds a new challenge; home says "Keep Going" | Fix |
| R-14 | UX-02, FUNC-16 | Short screens | Play screen collapses on short viewports outside the landscape rule (heavy zoom, 568x320) | Fix |
| R-15 | UX-03 | Midnight City track | A solid black half-disc in the sky | Fix (`eraseDisc` past the strip edge) |
| R-16 | UX-04, FUNC-08, CODE-12 | Settings and Pause | Not modal: Tab leaves, Enter acts behind, stays over the next screen, can open twice | Fix |
| R-17 | UX-06 | Skip link | Goes Home; swallowed in play | Fix |
| R-18 | UX-07 | Assessment | Questions are never announced to assistive technology | Fix |
| R-19 | UX-08 | Contrast | Small green button 3.3:1, locked trophy text 4.0:1, three labels over the hero picture about 3:1 | Fix |
| R-20 | UX-09 | Focus ring | Yellow ring about 1.3:1 on light screens | Fix |
| R-21 | UX-10 | Derby, wide screens | Stadium visibly mirrored at the sides beyond 16:9 | Disclose (already a listed limitation; the field's landmarks must stay put) |
| R-22 | UX-11 | Reduced motion | Trophy toast never leaves with the device setting; banner still animates with the in-app setting | Fix |
| R-23 | UX-12 | Notched phones | Side safe-area insets ignored in landscape and on quiz bars | Fix |
| R-24 | UX-13 | Coach pictures | Arrays and number lines too small to count on phones | Fix together with R-04 |
| R-25 | PERF-02 | Rewards | Shop downloads 5 to 6 MB of full-size art for small swatches | Fix (small thumbnails) |
| R-26 | PERF-03, CODE-13 | Start-up | A hung or malformed picture list, or a failed module, leaves "Warming up" forever | Fix |
| R-27 | PERF-04 | Practice time | Under-counted when frames are slower than 50 ms | Fix |
| R-28 | PERF-05 | Racers free play | A 10-question round ends mid-race with 2 or more misses; "Place 1st, Wins 0" | Fix |

Test-quality findings rated P2 by the auditor (no product behavior): PERF-14 (script errors are asserted once, before
six later sections) and PERF-16 (no automated test for pause or hidden tab, wrong-answer-never-hits in Galaxy and Racers,
bad picture list, late pictures, broken audio APIs, slow frames; no unit tests for the page modules). Disposition: Fix
PERF-14; cover PERF-16 with the regression tests added for the corrections above.

## P3

| ID | Source | Finding | Disposition |
|---|---|---|---|
| R-29 | CODE-06, FUNC-14 | Restore accepts wrong types, junk fact keys, `__proto__`, unsanitized nickname | Fix with R-01 |
| R-30 | CODE-07 | "mastered!" toast can name the next fact | Fix |
| R-31 | CODE-08, FUNC-09 | `#/play/constructor` and similar crash; query string stored unbounded | Fix |
| R-32 | CODE-09 | Saved object grows without caps (about 1.9 MB after a simulated heavy year) | Fix (caps on session, assessment and day history) |
| R-33 | CODE-10, FUNC-17 | Storage full: no warning, wrong reason, treated as another tab | Fix |
| R-34 | CODE-11 | The built page loads the shared voice script, which prefers online voices; spoken fact text can go to the browser vendor's speech service, contradicting "nothing is sent" | Fix (device voices only in the arcade) |
| R-35 | CODE-14 | Practice minutes have no idle cap | Fix |
| R-36 | CODE-15, FUNC-11 | An unfinished challenge from an earlier day is replaced with no session record | Fix |
| R-37 | CODE-16, UX-29 | Test hooks and the `?tools` clock ship; no adult gate on For Grown-ups, erase or restore | Disclose (owner decision) |
| R-38 | MATH-04, MATH-11 | "Times 1" hints state the answer; degenerate reveal lines for 1 x n | Fix |
| R-39 | MATH-05 | 5 x b is coached by counting by b, not by 5s | Fix |
| R-40 | MATH-06 | One fact repeated through a `?facts=` address earns mixed-practice credit and farms stars and streak trophies | Fix |
| R-41 | MATH-07 | Recall time is taken at the first key even if erased | Fix |
| R-42 | MATH-08 | "Two days" is met by answers a minute apart across midnight, or by changing the device clock | Disclose (mastery rule is frozen by the owner) |
| R-43 | MATH-09 | Rewards not matching the work: copied answers count toward two trophies; "Five-Day Star" in one day; +50 bonus with 0 of 6 | Fix |
| R-44 | MATH-10 | Same fact twice in a row across part boundaries (rare); last practice fact can open the Quick Check | Fix |
| R-45 | FUNC-10 | After Erase or Restore the sound button shows on but audio stays muted until reload | Fix |
| R-46 | FUNC-12 | Home says "question 67 of 67" during the Quick Check; visiting the challenge page alone turns the button to "Keep Going" | Fix |
| R-47 | FUNC-13 | A part intro shows one question late when paused as the part ends | Fix with R-07 |
| R-48 | FUNC-15 | "Start the plan again" also wipes assessment coverage, on one tap | Fix (confirm; keep coverage) |
| R-49 | UX-14 | Dashboard overflows sideways on 360 and 390 px phones | Fix |
| R-50 | UX-15 | Racers banner covers the fact sign | Fix |
| R-51 | UX-16 | Baseball wording in the other games ("Play ball!", "Nice swing at it.") | Fix |
| R-52 | UX-17 | Slashed zero in the equation font | Fix if the font offers a plain zero, else disclose |
| R-53 | UX-18 | Toasts hidden behind the coach | Fix |
| R-54 | UX-19, UX-21 | HUD chips wrap and shift; chip labels 12 to 13 px | Fix |
| R-55 | UX-20 | Some targets under 44 px (landscape Pause and Sound 40 px, dashboard controls, text links) | Fix |
| R-56 | UX-22 | The revealed answer is not announced | Fix |
| R-57 | UX-23 | Static page title; two h1 on Results; focus on BODY when a game starts | Fix |
| R-58 | UX-24 | Child clarity: no "your car" marker; goal chip unexplained; "question 29 of 29" | Fix the first; disclose the rest |
| R-59 | UX-25 | Portrait framing cuts the pitcher at the right edge at 390 px in City Park and Dome | Fix |
| R-60 | UX-26, PERF-11 | No Hear button in landscape; Hear does nothing, silently, when sound is off | Fix |
| R-61 | UX-27 | Swing frame 2: bat handle 30 to 40 px from the hands for blue, green and gold | Fix |
| R-62 | UX-28 | Pause dialog scrolls in landscape | Fix |
| R-63 | PERF-06 | Late pictures swap in piece by piece mid-question; blank home cards while loading; failed picture never retried | Fix the Derby jump and blank cards; disclose the rest |
| R-64 | PERF-07 | Derby at Relaxed pace still decides home run by answer time | Disclose (design: a fast answer earns the bigger hit; nothing is lost by a slow one) |
| R-65 | PERF-08 | Racers at Arcade pace: a random term in rival speed can decide a close race for a slow but correct learner | Fix (remove randomness from the outcome) |
| R-66 | PERF-09 | Derby helped answer: ball reappears behind the batter | Fix |
| R-67 | PERF-10 | audio: uncaught `resume()` rejection; context leaked if set-up throws | Fix |
| R-68 | PERF-12, PERF-13 | One long frame when pictures first appear; full redraw at 60 fps when idle; pictures never released | Disclose (measured 60 fps in play; memory not measured) |
| R-69 | PERF-15 | Loose tests: unused `over`, wall-clock margins, a mute check that reads a copied flag | Fix |
| R-70 | FUNC observations | An all-wrong short challenge grows from 28 to 68 questions and ends "right on track" | Fix the message; the extra questions are the missed facts coming back by design |
| R-71 | CODE "not tested" | Real second tab, bfcache, real speech voices, Safari, Firefox, real devices, screen reader, sound by ear were not exercised by any auditor | Disclose |
| R-72 | UX-02 detail | Dock taller than the screen at 200%+ zoom | Fix with R-14 |

## Scope

| ID | Source | Finding | Disposition |
|---|---|---|---|
| S-01 | CODE-17, MATH-12, FUNC-18, UX-30 | Division is not implemented. The approved Math Arcade (D60 to D62) is multiplication facts 1 to 12; the engine keeps an operation field so division can be added. The audit request names "multiplication and division". | Owner decision; not built in this cycle |

## What the auditors confirmed as working

No wrong arithmetic in any of the 144 facts, 547 strategies, equations or coach pictures. Answer validation, the
mastery rule, spacing, assessment coverage and scoring, dashboard totals and the published simulation table all
reproduced. Ordinary play through all three games, the daily challenge, assessment, rewards and dashboard produced no
console errors or failed requests at nine screen sizes. No off-site requests from the source page; no cookies; CSP hash
correct; build publishes only the page, its code and pictures. No memory growth over 210 questions and 30 game
switches. 60 frames a second at phone size, also with 4x CPU throttling. Existing suites, run unmodified: 524 of 524
unit tests, 683 browser checks.
