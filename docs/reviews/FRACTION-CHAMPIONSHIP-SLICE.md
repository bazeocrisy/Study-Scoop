# Fraction Championship: Butterfly Method review slice (D53)

Status: **review slice, awaiting the Product Owner.** Branch `feature/fraction-championship`. Not merged, not deployed.
Purpose: Topic 8 test on Monday, December 14, 2026 (equivalent fractions and comparing fractions, including the teacher's Butterfly Method).

## 1. Repository baseline (inspected first)
- Static site, no build step or dependencies; GitHub Pages from `main` through an allowlist build (`scripts/build-site.js`) that refuses unlisted files, broken references and personal names.
- Chapter 8: hub `games/chapter-8.html`, Lessons 8-1 to 8-7, Homework, and the audited Chapter 8 Review `games/chapter-8-review.html` (D51, SHA-256 pinned).
- Baseline before any change: `npm test` 440/440; `tests/chapter-8-hub.browser.js` 74 checks.

## 2. Plan
| Step | What | State |
|---|---|---|
| Gate 1 | Inspect repo, plan, storage keys, schema | done (this document) |
| Gate 2 | Inning 7 Butterfly slice: Teach, Practice with ? tutor, Mastery Test, fix-it, voice, placeholders, print, parent report | **built, for review** |
| After approval | Innings 1-6, 8, 9 on the same engine; 50-question championship (distribution below); vocabulary cards, rules sheet, paper test and key, quick review, parent coaching sheet | not started |

Paths: `games/fraction-championship.html` and `games/fraction-championship/` (`math.js` exact math and question bank, `butterfly.js` Inning 7 teaching and tutor, `diagrams.js` SVG math, `voice.js`, `store.js`, `app.js` screens, `fc.css`, `asset-manifest.json`). One entry link in Chapter 8 Review; nothing else in the site changes.

Storage (browser only): `studyscoop-fraction-championship-v1` (schema 1: nickname, per-section teach/practice/test; `test.first` is written once and never replaced) and `studyscoop-fraction-championship-voice-v1` (mute, speed, voice). No names in the repository; the nickname is typed on the device.

## 3. Curriculum crosswalk (newsletter Dec 7-11, CURRICULUM.md)
| Inning | Section | Championship count |
|---|---|---:|
| 1 | Math vocabulary (13 terms) | 8 |
| 2 | Understanding fractions | 4 |
| 3 | Equivalent fractions | 7 |
| 4 | Missing numbers | 6 |
| 5 | Same denominator | 5 |
| 6 | Same numerator | 5 |
| **7** | **Butterfly Method (this slice)** | 8 |
| 8 | Mixed comparisons | 4 |
| 9 | Word problems | 3 |
| Final | Championship | 50 |

## 4. What Inning 7 does
- **Teach:** a warm-up (which tool: same bottoms, same tops, neither) and three interactive worked examples. Example 1 is the teacher's 4/6 vs 3/7: the child names the denominators, checks tops and bottoms, picks the butterfly, types 4 × 7 = 28 (shown above the LEFT fraction), places it, types 3 × 6 = 18 (above the RIGHT), compares 28 > 18, then reads "four sixths is greater than three sevenths". Why: both become 42nds, shown on two equal-length bars (28/42 and 18/42). Example 2: 2/4 = 3/6 (12 = 12). Example 3: the missing-pieces trap, 3/4 vs 7/9 (27 < 28), with a picture of different-size missing pieces.
- **Practice (10):** every problem has a ? that opens a mini-lesson for that exact problem. It asks one question at a time and waits; wrong answers get a reason matched to the mistake (added instead of multiplied, other wing, wrong pair, one group off), then equal-group dots, then the model to copy. It never opens with the answer. An answer after help, a hint or a second try is recorded "with help" and followed by a fresh problem of the same kind to do alone (? hidden until answered).
- **Mastery test (10, distinct from practice):** no help, no right/wrong until turned in, no timer, voice reads only the question and choices, cannot be turned in with blanks, resumes after reload. The first score is kept for good.
- **Fix it (misses only):** learn it with Coach (starting from the child's answer) → retry the same question without help → a fresh question without help. A missed fresh question is retaught with its own numbers, then another fresh one. Mastery is 100% only through fresh independent answers.
- **Grown-up report:** teach progress, on-own vs with-help counts, ? opened, fresh checks, first try, mastery now, still to fix; demo report with sample data that never touches real progress; two-press reset; print. Says scores do not predict a school grade.
- **Printable:** Butterfly sheet (2 Letter pages: method, three worked examples, 8 practice pairs with no answers) and a separate answer key (2 pages).

## 5. Evidence (this branch)
- `npm test`: 460/460 (440 existing + 20 new in `tests/unit/fraction-championship.test.js`: every proper-fraction pair to twelfths cross-checked against common denominators, words for fractions, bank validity, no practice/test pair repeats even in other names, tutor first step is a question, mistake-specific help, 150 fresh variants for each of the 6 question kinds, first score immutable, manifest complete, no remote URLs / eval / innerHTML).
- `tests/chapter-8-review.test.js`: the audited D51 page is unchanged except the entry (hash re-checked with the entry removed).
- `tests/fraction-championship.browser.js`: 148 real-Chromium checks (entry, teach walkthrough with wrong answers, ? tutor, assisted/fresh, test guard and resume, results, fix-it with a missed fresh question, reload resume, report, demo isolation, reset, print, blocked storage, voice start/mute/cancel/neutral test narration, no sideways scroll and ≥44 px targets at 360/390/768/1024/1366/1920).
- Existing browser suites and the built site: see the PR / handoff message for the run log.

## 6. Voice: verified and not verified
Verified in automated Chromium with a recording stand-in: nothing plays before the start tap; lines never overlap (each cancels the last); navigation cancels; mute; test mode reads only question and choices; fractions are spoken as words. **Not verified:** real voice quality and availability on the child's devices (iPad/Chromebook/phone voices differ and some need a download). Please listen once on the device he will use.

## 7. Artwork requests (ChatGPT), first batch
All human characters Black, varied complexions and hairstyles, one premium 3D illustrated style, no text or numbers in the art, no logos. Deliver to `games/fraction-championship/art/` and set `status: "approved"` in the manifest; layout does not change.
1. `coach-reference.webp` 1024×1024, opaque: full-body Coach Scoop character sheet (Black male elementary math teacher and baseball coach, green cap, navy/cream uniform, warm smile).
2. `coach-teaching.webp` 1024×1024, transparent: same coach, waist up, open hand pointing to the viewer's right.
3. `coach-encouraging.webp` 1024×1024, transparent: same coach, thumbs up.
4. `championship-hero.webp` 1600×900, opaque: boys and girls with varied hair and complexions with the coach at a bright training ballpark; keep the left 20% calm.
5. `championship-celebration.webp` 1600×900, opaque: same team and coach celebrating with a trophy; upper-left quarter calm.

## 8. Known limitations
- Only Inning 7 is playable; the other eight innings and the championship show a designed "opens after review" state.
- All five pictures are placeholders (labelled, never people).
- Real-device voice and child comprehension are not verified; code tests do not prove a child learns.
- Rollback: delete the branch (nothing is merged).
