# Math Arcade: independent verification, round 1 findings

Verified code: commit `672dfcc` (the engineering pass). Baseline for "old": `1fc7149` (production). Date: 2026-12-18.

Four verification agents, none of which wrote any correction, re-tested every corrected finding. Each first reproduced
the original defect on the old code with its own scripts, then ran the same steps on the new code, then attacked the
correction with its own edge cases, and judged the engineers' regression tests. Their reports are kept unedited beside
this file: `verification-p1.md` (the four high-severity findings), `verification-data.md` (saved data and app shell),
`verification-play.md` (play logic, audio, learning engine), `verification-visual.md` (layout, scenes, whole-app
regression sweep). The evidence folders they name were working files and are not in the repository.

This file was written **before the round 2 corrections** and its findings are not edited afterwards. Results of round 2
are recorded in `REMEDIATION.md`.

## Verdicts on the original register (round 1)

| Verdict | Findings |
|---|---|
| Verified | R-01, R-02, R-03, R-04, R-05, R-06, R-07, R-08, R-09, R-11, R-12, R-13, R-14, R-15, R-16, R-17, R-18, R-19, R-22, R-23, R-25, R-26, R-27, R-28 (free play), R-29, R-30, R-31, R-33, R-34, R-35, R-36, R-38, R-39, R-40, R-41, R-43, R-44, R-45, R-46, R-47, R-48, R-49, R-50, R-51, R-52, R-53, R-54, R-56, R-57, R-58, R-60, R-61, R-62, R-63 (the parts corrected), R-65, R-66, R-67, R-70, R-72 |
| Partly | R-10 (hold has no upper limit: V3-01), R-20 (ring still yellow-only on buttons: V4-02), R-24 (labels too small on landscape phones: V1-05), R-32 (assessment history too short: V2-01), R-55 (verified on the play screen only) |
| Not verifiable here | R-59 (the original defect did not reproduce on the old code) |
| Not fixed | none |

Not exercised by any verifier: real phones and tablets, Safari, Firefox, a real screen reader, real sound output, a true
back-forward-cache restore, a truly blocked-storage (private) mode.

## Flag: frozen review behavior was changed

Three verifiers independently reported that the R-40 correction changed how review levels rise in **ordinary** play:
the level and next review date now rise at most once per calendar day. The mastery rule and the interval table are
unchanged, and no mastery result differed over 120,000 simulated answers, but level and next-review date differed in
37,463 of them (at 80% accuracy over 14 days: facts at the top level 77 to 50). The owner froze this behavior, so this
is recorded as defect **V0-01 (P1, regression)** and must be undone for ordinary play.

## New findings

| ID | Sev | Source | Feature | Finding |
|---|---|---|---|---|
| V0-01 | P1, regression | p1, data, play, visual | Review schedule | The R-40 correction limits level rises to once a day in all play, changing frozen behavior (see above) |
| V3-01 | P2 | play | Daily plan | The hold on new facts has no upper limit: a learner stuck above 24 missed facts (12 short) never meets a new fact (50 of 144 started after 60 days) and nothing tells the grown-up |
| V4-05 | P2, regression | visual | Dashboard on phones | Plan and day-by-day tables are squeezed; headers break letter by letter and numbers split across lines ("144" as "14/4") |
| V4-02 | P2 | visual | Focus ring | Yellow-only on white for buttons, keys and game cards: their own shadow overrides the dark halo; the R-20 test wrongly passes |
| V1-05 | P2 | p1 | Coach pictures | On landscape phones and zoom-like sizes labels are 8.8 to 9.3 px and dots 5.8 to 7.2 px, below the R-24 bar |
| V2-01 | P3 | data | History trimming | One cap of 40 covers all assessment kinds; daily checks crowd out full assessments and timed rounds within a year |
| V4-06 | P3 | visual | Racers | Reloading mid-round resets the cars but keeps the question count: nine misses, reload, one right answer wins a race |
| V4-08 | P3 | visual | Racers, arcade pace | A slow but fully accurate child can lose at the opt-in arcade pace |
| V3-09 | P3 | play, data | Address-named rounds | One fact repeated earns no learning credit but still wins a race and trophy; reloading a one-fact address earns 10 stars each time |
| V1-01 | P3 | p1 | Quiz keyboard | "I don't know yet", Tab, type 45, Enter: the box becomes "451" and nothing is sent |
| V1-02 | P3 | p1 | Restore | A restored trophy with a non-number date is stored as 0 and disappears on the next load |
| V1-03 | P3 | p1 | Restore | An assessment row's per-minute and seconds are kept from the file; the dashboard can show an absurd rate |
| V1-04 | P3 | p1 | Restore | Focus falls to the page body when a damaged file replaces a pending restore question |
| V1-06 | P3 | p1 | Coach | The "More" cue covers part of the last visible step |
| V2-03 | P3 | data | Routing | Back loops after a non-game address because the redirect adds a history entry |
| V2-04 | P3 | data | Recovery | A second unreadable save overwrites the first set-aside copy; the note is missing until reload |
| V2-05 | P3 | data | Dashboard grid | Row labels 10, 11, 12 wrap onto two lines on phones |
| V2-06 | P3 | data | Recovery | "Start fresh" cannot take effect while storage is full |
| V3-04 | P3, existed before | play | Picture descriptions | "1 equal groups of 7", "1 rows of 7" |
| V3-05 | P3 | play | Audio | When the audio constructor throws it is retried on every key press |
| V3-06 | P3 | play | Turnaround picture | The revealed label is cut off for 1 x n facts on a phone |
| V3-07 | P3, existed before | play | Toasts | The "mastered" toast is replaced after 400 ms when a trophy toast follows |
| V3-08 | P3 | play | Reveal | Voice wording differs from the card for a skip-count strategy |
| V4-01 | P3 | visual | Coach, smallest layouts | Foot not pinned and no "More" cue at 400x480, 320x480, 455x256 |
| V4-03 | P3 | visual | Toasts | A trophy toast covers the coach's first line for about 2.6 s on small screens |
| V4-04 | P3 | visual | Digits | The new digit face is heavier than surrounding sentence text |
| V4-07 | P3 | visual | Storage-full strip | Covers the top of the play screen, including Pause at 320 and 360 px |

Notes without an id: a challenge with 0 of 6 on the check still says "right on track"; holding Enter on a focused skip
button skips about three questions (same on old); a faint copy of a tree or rock in the cross-fade zone of the racer
backgrounds (existed before); `?facts=13x13,abc,7x7` stops reading at `abc`; three test-only switches ship in the product.

## Weak or missing regression tests named by the verifiers

- R-20 counts the button's own shadow as the dark ring. R-59 compares a value with the formula that produced it.
- R-53 and R-22 inject a toast instead of earning one. R-55 checks the play screen only. R-24 checks portrait only.
- R-02 uses an iframe as the second tab and has no back-and-forth case. R-03 has no Tab-onto-pad-key case.
- R-01 has no two-files-then-Replace case. The R-40 unit test fails on old code at a missing function, before its level assertions.
- Two existing assertions were loosened in round 1 and are disclosed: correct-per-minute is compared within 0.06 instead
  of exactly (the old check failed on a rounding boundary), and the mastery-grid check accepts a focusable scroll box.
