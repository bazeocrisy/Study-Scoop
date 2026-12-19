# Math Arcade: independent verification, round 3 findings

Verified code: commit `3571e4f` (round 3 corrections). "Before" is `b15a5d5`; production baseline `1fc7149`.
Date: 2026-12-19. One fresh verification agent that wrote no correction; unedited report: `verification-round3.md`.
Written **before the round 4 corrections** and not edited afterwards; results of round 4 are in `REMEDIATION.md`.

## Verdicts on the round 2 findings

| Verdict | Findings |
|---|---|
| Verified | W2-02 (1,728 coach cards at the eight named sizes: 0 hidden, 0 covered), W2-07, W2-09, W2-01, W2-03 and W2-04 (by construction; not run in Firefox or Safari), W2-06, W2-08, W1-01, W1-02, W1-03, W1-04, W1-05, W1-06 (suites ran clean) |
| Partly | W2-05 (455x256 fixed; at 320x256 "Ready?" is still under the strip) |
| Frozen review rule | Re-verified: `engine.js` byte-identical to `b15a5d5`; 1,371,068 answers against production's engine, 0 differences; `named` never sent in ordinary play |

## New findings

| ID | Sev | Feature | Finding |
|---|---|---|---|
| X-01 | P2, existed in `b15a5d5` | Coach pictures | On phones 700 to 800 px wide and 360 px high held sideways the picture is whole, but labels are 9.5 to 11.2 px and dots 6.6 to 7.7 px, below the 11.5 / 8 bar, in up to 17 of 24 cards |
| X-02 | P3, existed before | Coach in a split screen | At 390x420 with the coach up the whole keypad is off screen and the page does not scroll |
| X-03 | P3 | Quiz with the storage-full strip | At 320x568 "I don't know yet" is cut by 3 px and the quiz scrolls 11 px |
| X-04 | P3, made by round 3 | Quiz keypad | The compact rule also applies where there was room (360x740, 540x720, 560x780): keys went from 60 to 46 px with about 60 px left empty |
| X-05 | P3 | Dashboard wording | "about the latest 9 whole assessments" is true only for 4- and 6-part plans; with 8 parts 7.5 are kept, with 12 parts 5 |

Notes without an id: with a full store and unreadable text shorter than a fresh save, a confirmed erase cannot be
written and the recovery screen returns after reload (nothing lost); at 1024x768 the quiz scrolls 31 px while the Space
hint shows; at 844x300 the coach foot is not pinned; at 320x480 the quiz skip button is below the fold.

Test gaps named: the W2-02 check covers only the listed sizes; the W2-07 check leaves out the Quick Check and the strip;
the W1-01 check uses only 24-question parts.
