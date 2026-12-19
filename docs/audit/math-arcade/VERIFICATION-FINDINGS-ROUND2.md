# Math Arcade: independent verification, round 2 findings

Verified code: commit `b15a5d5` (round 2 corrections). "Before" is `672dfcc` (round 1); production baseline `1fc7149`.
Date: 2026-12-19. Two fresh verification agents, neither of which wrote any correction. Their unedited reports:
`verification-round2-logic.md`, `verification-round2-visual.md`. This file was written **before the round 3
corrections** and is not edited afterwards; results of round 3 are in `REMEDIATION.md`.

## Verdicts on the round 1 findings

| Verdict | Findings |
|---|---|
| Verified | V0-01 (frozen review rule restored: 1,371,068 answers through both engines, 0 differences; real pages side by side, 0 records differ), V1-01, V1-02, V1-03, V1-04, V1-06, V2-03, V2-04, V2-05, V3-01, V3-04, V3-05, V3-06, V3-08, V3-09, V4-01 (except 455x256, disclosed), V4-02, V4-03, V4-05, V4-06, V4-07 |
| Partly | V1-05 (bar met at every named size, but the fix hides part of large pictures on two landscape sizes: W2-02), V2-01 (daily checks no longer crowd out tests, but parts and timed rounds share one cap: W1-01), V2-06 (fails when storage is completely full: W1-03), V3-07 (second toast dropped on a round's last question: W1-05), V4-04 (falls back to the heavier digits on a device with none of the listed fonts), R-55 remainder (one 26 px control left: W2-08) |
| Not verifiable here | R-59 (old defect does not reproduce) |
| Not corrected in round 2 | V4-08 (a slow, fully accurate child can lose at the opt-in arcade pace): no correction was made; carried to round 3 as a disclosure decision |

Also verified: rollback and migration in both directions between `b15a5d5` and `1fc7149` with really played data
(0 fact records changed, all dashboard tiles identical); no test-only switch exists in product code.

## New findings

| ID | Sev | Source | Feature | Finding |
|---|---|---|---|---|
| W2-02 | P2, regression | visual | Coach pictures, landscape | At 568x320 and 844x390 the enlarged picture is partly hidden by the pinned foot at first view (12x12 shows 10 of its 12 rows); the card scrolls, but a child counting rows gets the wrong number |
| W2-07 | P2, existed in production | visual | Quiz keypad | In the timed round and assessment the keypad is partly (320x568) or wholly (568x320, 844x390) below the fold |
| W2-09 | P3, regression | visual | Restore confirm | Table is cut off at 320 px and the page becomes 325 px wide |
| W2-01 | P3 | visual | Focus ring | Mastery-grid cells marked automatic or selected get a dark-only ring |
| W2-03 | P3 | visual | Coach cue | No "More below" cue in a browser without scroll-driven animations |
| W2-04 | P3 | visual | Storage-full strip | In a browser without `:has()` the strip covers the bar and its second line is clipped |
| W2-05 | P3 | visual | Storage-full strip | At 455x256 the bottom key row is cut by 7 px; at 320x256 "Ready?" is under the strip |
| W2-06 | P3 | visual | Toasts | At 320 px a three-line toast covers the coach's first line |
| W2-08 | P3 | visual | Touch targets | "All 24 answers" on the assessment result is 26 px high |
| W1-01 | P3 | logic | History trimming | A daily timed round crowds out full-assessment parts under the shared cap, and the dashboard line saying they "stay in this list" is then untrue |
| W1-02 | P3 | logic | Quiz keyboard | With a digit typed, Space on a focused "I don't know yet" or "Save and leave" does nothing, with no feedback; Enter there sends the half-typed digit |
| W1-03 | P3 | logic | Recovery | "Start fresh" on a completely full store overwrites the unreadable text with no copy kept |
| W1-04 | P3, regression | logic | Address-named rounds | Ten different named facts, each already answered alone earlier that day, are treated as a drill: 2 stars each, no streak, 4th place despite ten right answers |
| W1-05 | P3 | logic | Toasts | Queued toasts are dropped on the last question of a free round |
| W1-06 | P3, test code | logic | Test suite | The R-02 real-tab wait reads `document.body` unguarded and can stop the suite under load |

Notes without an id: Galaxy's end screen says "Blasted 10" while the counter rose by 1 in a repeated-fact address round;
an existing check in the shared suite ("the coach portrait shows on a miss") does not wait for the picture and failed
once under machine load; 6 of 6 on the Quick Check still says "right on track" (correct).

Weak tests named: R-20 accepts a one-colour ring and tests one control per kind; R-24 does not check that the picture
is whole on screen; R-55 leaves out the result screen; nothing tests the fallbacks without `animation-timeline` or `:has()`.
