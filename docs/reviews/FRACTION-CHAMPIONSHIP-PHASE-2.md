# Fraction Championship: phase 2, all nine innings and the Championship (D53)

Status: **built, awaiting Product Owner review.** Branch `feature/fraction-championship`. Not merged, no pull request, not deployed.
Purpose: Topic 8 math test on Monday, December 14, 2026 (equivalent fractions and comparing fractions, including the teacher's Butterfly Method).
Builds on the approved Inning 7 slice (`FRACTION-CHAMPIONSHIP-SLICE.md`), which is the minimum quality bar for every inning.

## 1. Executive summary
- All nine innings are live. Each has Teach (spoken what / how / why with diagrams drawn from the numbers and interactive worked examples), Practice with the ? Virtual Teacher on every question, a Mastery Test with no help, mistake-specific fix-it on fresh equivalent questions, and 100% mastery confirmation.
- The 50-question Championship unlocks only after all nine innings are mastered. It gives no hints, reveals or right/wrong until it is turned in, has no timer, and the voice reads only the question and choices. After it is turned in, each miss is retaught and proved on a fresh question. A grown-up preview is open at any time, clearly marked unscored, and saves nothing.
- Eight printables (US Letter), with separate answer keys for the four practice sheets and the paper test.
- The grown-up report (on this device only) shows completed innings, first-try scores and mastery now, missed questions with their concepts, on-own vs with-help practice, Championship results by inning, and overall completion. A synthetic demo uses separate sample data.
- No new backend, accounts, remote images, AI or API calls. The voice is the browser's own speechSynthesis.

## 2. Curriculum crosswalk (newsletter Dec 7-11, package CURRICULUM.md)
| Inning | Teaches | Practice / test kinds | Championship |
|---|---|---|---:|
| 1 Math Vocabulary | 13 terms: fraction, numerator, denominator, equivalent, compare, greater, less, equal, whole, equal parts, product, butterfly, number line | definition → word, word → meaning, picture → word, use it in a sentence | 8 |
| 2 Understanding Fractions | equal parts, naming a model, top and bottom, number lines (intervals, not tick marks) | name a bar or circle, shade, which number is the top/bottom, equal parts or not, name a point, place a point | 4 |
| 3 Equivalent Fractions | same amount, different names; multiply or divide top and bottom by the same number | equal-length bars, yes/no equivalent, scale by a factor, choose the match, number line | 7 |
| 4 Missing Numbers | find the factor from the known pair, apply it to the other number | missing top or bottom (× and ÷), the adding trap | 6 |
| 5 Same Denominator | same-size pieces: count them | >, <, =; which is greater; least; why | 5 |
| 6 Same Numerator | same number of pieces: smaller bottom means bigger pieces; zero tops are equal | >, <, =; greater; which piece is bigger; why | 5 |
| 7 Butterfly Method | 4/6 vs 3/7: 28 above the LEFT fraction, 18 above the RIGHT; why: both become 42nds | compare, left/right wing products, greater, shortcut check, placing products | 8 |
| 8 Mixed Comparisons | check first, pick the tool, then compare; myths to beat | which tool, compare, myth or fact | 4 |
| 9 Word Problems | same-size wholes, comparing and equivalent amounts in stories (team roles, no names) | compare, equivalent, same-size wholes | 3 |
| Championship | mixed, independent | 30 of the 37 kinds, all nine innings | 50 |

## 3. Completion matrix
| Inning | Teach parts | Practice | Mastery test | ? tutor | Fresh questions | Fix-it | Mastery | Printables |
|---|---:|---:|---:|---|---|---|---|---|
| 1 | 4 | 13 | 13 | yes | yes | yes | 100% | vocabulary cards |
| 2 | 4 | 10 | 10 | yes | yes | yes | 100% | numerator/denominator + key |
| 3 | 4 | 10 | 10 | yes | yes | yes | 100% | equivalent fractions + key |
| 4 | 4 | 10 | 10 | yes | yes | yes | 100% | equivalent fractions + key |
| 5 | 4 | 10 | 10 | yes | yes | yes | 100% | comparison rules + key |
| 6 | 4 | 10 | 10 | yes | yes | yes | 100% | comparison rules + key |
| 7 | 4 | 10 | 10 | yes | yes | yes | 100% | butterfly + key |
| 8 | 4 | 10 | 10 | yes | yes | yes | 100% | comparison rules + key |
| 9 | 4 | 10 | 10 | yes | yes | yes | 100% | paper test |
| Championship | n/a | n/a | 50 | after turn-in only | yes | yes | 100% | paper test (50) + key, Monday quick review, coaching guide |

"Teach parts" = the rules screen plus three interactive worked examples. Practice and test questions never repeat each other (checked by number pair, not only by id).

## 4. Question-type and tutor coverage
37 question kinds, each with a prompt, an exact answer, mistake-specific feedback, a step-by-step ? tutor and a fresh-question generator.

| Inning | Kinds (? tutor steps) |
|---|---|
| 1 | v-def (3), v-term (3), v-pic (3), v-use (3) |
| 2 | name-model (5), shade (3), top-bottom (3), equal-parts (3), nl-name (3), nl-place (3) |
| 3 | eq-yesno (4), eq-scale (3), eq-model (3), eq-choose (3), eq-nl (2) |
| 4 | miss (4), miss-add (4) |
| 5 | sd-compare (3), sd-greater (3), sd-least (2), sd-why (3) |
| 6 | sn-compare (4), sn-greater (4), sn-piece (2), sn-why (4) |
| 7 | compare (10), greater (10), leftProduct (2), rightProduct (2), shortcut (6), place (1) |
| 8 | mx-tool (2), mx-compare (6), mx-myth (10) |
| 9 | wp-compare (6), wp-equiv (4), wp-whole (2) |

Every tutor (automated check): opens with a question, asks one thing at a time and waits, answers each wrong try with a reason for that mistake and a picture, never states the comparison in its first step, and ends with the child giving the answer. Named misconceptions include: flipped top and bottom, counting unshaded parts, adding instead of multiplying, using the other wing, bigger bottom means smaller (without same tops), fewer missing pieces means bigger, 0/3 vs 0/8, and different-size wholes.

## 5-6. Screens and device sizes
Screenshots of every major screen at phone (390), tablet (768) and desktop (1920) widths are in the review package sent with this branch (not committed). On phones the grown-up report shows each inning as a card with labelled lines (Teach, Practice, First try, Mastery now, First-try misses) instead of a sideways-scrolling table. Layout is checked automatically at 360, 390, 768, 1024, 1366 and 1920 px: no sideways scrolling and touch targets at least 44 px on 12 routes.

## 7. Printables (`#/print`)
| Printable | Student pages | Key |
|---|---:|---|
| Vocabulary cards (13, cut-out) | 2 | n/a |
| Numerator and denominator | 2 | 1 page |
| Equivalent fractions and missing numbers | 2 | 1 page |
| Comparison rules and practice | 2 | 1 page |
| Butterfly Method | 2 | 1 page |
| Paper practice test (50, a separate form from the online Championship) | 7 | 4 pages |
| Parent coaching guide | 2 | n/a |
| Monday quick review | 1 | n/a |

Each sheet prints as exactly one US Letter page (checked by counting pages in a real Chromium PDF), no picture is cut off at the edge, and student pages show no answers.

## 8. Art manifest
`games/fraction-championship/asset-manifest.json` lists five pictures.

**Artwork integration (Product Owner graphics, 2026-12-12).** Functional development was frozen at `bf5ce44`. The four pictures the app shows are now `approved`. Each of those four files in `games/fraction-championship/art/` is byte-identical to the supplied file (same SHA-256), with no re-encoding, cropping or resizing:

| Picture | Size | Transparency | Where |
|---|---|---|---|
| `coach-teaching.webp` | 1024×1024 | yes (alpha) | Teach, Practice, Mastery Test, Championship, Fix-it, results with misses |
| `coach-encouraging.webp` | 1024×1024 | yes (alpha) | results when everything is mastered |
| `championship-hero.webp` | 1600×900 | no | home |
| `championship-celebration.webp` | 1600×900 | no | inning mastered, Championship complete |

Display: every picture keeps its proportions (`object-fit: cover`, never stretched). The frames and layout are unchanged from the placeholders, and no text sits on any picture. On phones and tablets the hero shows whole below the title. On wide screens it fills the right half of the banner, so a little of its left and right edges is cropped. The coaches sit on the field-green frame, and on phones they become a small thumbnail beside "Coach Scoop". The browser test now checks that each approved picture loads at its full size, is not stretched, has its alt text and shows no placeholder label.

**`coach-reference.webp`: approved replacement (Product Owner, 2026-12-12).** The first version had a swoosh-style mark on the shoes and was never committed. The replacement has no logo. It was supplied as a 1254×1254 PNG and scaled evenly to the manifest's 1024×1024 (same proportions, Lanczos), then saved as WebP (opaque, quality 90). It is the character reference only; the app does not show it, and no screen changed.

Review notes on the supplied art (not changed by us):
- The two coach cutouts have slightly rough edges, especially at the shoulders.
- `coach-encouraging` has a few leftover checkerboard pixels near its right elbow. They are faint on the green frame.
- The teaching coach's pointing finger runs to the picture's edge.

## 9. Test results
`npm run test:all` (unit tests, every browser suite, then every browser suite again against the built `_site`), real headless Chromium:
- Unit: 486/486 (460 before phase 2 + 26 new).
- Browser, source: December 7 homework 267, site 300, November homework 220, November 9 homework 220, weekly labs 300, shared layout 81, simple learning 21, November 30 homework 225, Chapter 8 hub 74, projects 182, Fraction Championship 513; all passed.
- Browser, built `_site`: the same suites passed (site 302 including the not-served checks).
- Two earlier full runs each failed one Fraction Championship touch-target check at a different place: "Read it to me" at 360 px, then "Fix it" at 1024 px, measured as "44.0px". Both buttons have a 44 px minimum. The `< 44` comparison was catching subpixel layout (a 44 px button measuring 43.99). The check now allows half a pixel, waits for fonts and two painted frames, and prints the height to two decimals. The final commit was run through the whole suite again; the results are in the handoff message.
New and changed tests:
- `tests/unit/fraction-championship-innings.test.js` (26 tests): an independent answer oracle for every kind; all 286 bank items valid; proper fractions with bottoms up to 12; wrong answers rejected with feedback; equivalent typed answers; tutor shape; teach structure; vocabulary coverage; no practice/test overlap; >, <, = and zeros in comparison innings; word problems use roles and same-size wholes; 120 fresh variants per kind; Championship counts, ids, novelty and mixed order; paper test; no remote URLs, eval or innerHTML.
- `tests/fraction-championship.browser.js`: the Inning 7 flow from the slice, then a full playthrough of all nine innings (teach, a wrong step, ? lesson, fresh problem, test with a miss, fix-it, mastery), the locked Championship and unscored preview, the 50-question Championship with resume and read-aloud checks, results and fix-it, the report, every printable's PDF page count, and layouts.

## 10. Limitations
- The coach cutout edges come from the supplied files; a cleaner alpha mask would improve them.
- Real voice quality on the child's own device is not verified (automated tests use a recording stand-in). Please listen once on that device.
- Printing is verified in Chromium only (Letter). Safari and Firefox print engines were not tested.
- Progress lives in one browser on one device; clearing site data clears it.
- Scores are for practice and do not predict a school grade.

## 11-12. Commit and changed files
Changed: `games/fraction-championship/app.js`, `butterfly.js` (one export), `diagrams.js`, `fc.css`, `asset-manifest.json`; `games/chapter-8-review.html` (entry text only); `tests/fraction-championship.browser.js`; `docs/DECISIONS.md` (D53), `STATUS.md`.
New: `games/fraction-championship/kit.js`, `dom.js`, `vocab.js`, `basics.js`, `equiv.js`, `compare.js`, `sections.js`, `print.js`; `tests/unit/fraction-championship-innings.test.js`; this document.

## 13. Preview
```
git fetch origin feature/fraction-championship && git checkout feature/fraction-championship
npm run serve                     # prints http://127.0.0.1:<port>/Study-Scoop/
```
Open `<that address>games/fraction-championship.html` (or Chapter 8 Review → Fraction Championship). Grown-ups: footer → Grown-up report → Demo for sample data; `#/final/preview` for the unscored Championship preview; `#/print` for printables.

## 14. Rollback
Nothing is merged or deployed. To undo phase 2 on the branch, reset it to `a216787` (the approved slice). After a future merge, revert that merge commit.

## 15. Readiness
Ready for owner review. Not merged, not deployed; merging and publishing need the Product Owner's approval.

## 16. Forensic-review remediation (Product Owner authorization, 2026-12-12)
The independent review of `77efec4` authorized three findings, regression coverage and a targeted contrast check. Nothing else changed: instruction, artwork, question banks, mastery rules and printables are untouched apart from one sentence of privacy wording on the printed coach guide.

**F-01: "null" beside the voice speed menu.**
- Cause: `drawDock()` passed the optional voice menu to `replaceChildren` even when it was `null`, which happens when the browser offers fewer than two US English voices. `replaceChildren` turns `null` into the text "null".
- Fix: the voice menu is inserted only when it exists.

**F-02: local voices first, and nothing personal said by an online voice.**
- Voices that the browser reports as on this device (`localService`) are listed and chosen first. Online voices are labelled "(online)" in the menu.
- Every spoken line that carries anything personal (the nickname in the welcome, practice and test scores, innings left) has a plain version. The personal version is spoken only when the voice that will speak is reported local *and* the browser accepted it for the utterance. In every other case the plain version is spoken:
  - no voices yet (some browsers load them late; the dock redraws when they arrive);
  - no US English voice (the browser picks its own default);
  - a saved voice that no longer exists;
  - a voice the browser refuses to set;
  - a browser default of unknown kind.
- "Say it again" carries the plain version too, so switching to an online voice and replaying cannot reveal the nickname.
- Lesson text, questions, answer choices and coaching replies are educational content and are still spoken by any voice. Every line, including its personal version, stays on screen, so the guide works the same with the sound off or unsupported.

**F-03: privacy statement.**
- The footer and the printed coach guide said "Nothing is sent anywhere". They now say that progress is saved only in the browser and the page sends it nowhere; that speech uses the browser's own voices, some of which run online; and that those voices get lesson text only, never the nickname or scores.

**Browser limits (documented, not fixable in a web page).**
- The page cannot see where a browser sends speech. It relies on `localService`, which the browser itself reports, and treats any voice that is not reported local as online.
- An online voice still receives the lesson text, questions and coaching lines, subject to that provider's own policy. Muting the coach, or choosing a voice without "(online)", avoids this.

**Contrast.**
- Method: axe-core's colour-contrast rule (WCAG 2.1 AA) on 36 screens at 1366 px and 390 px with the voice dock open. Text axe could not decide (over pictures or gradients, 470 elements) was measured from pixels, and the flagged items were checked in close-up screenshots.
- One material failure was found: the "Your name" placeholder used the browser's default grey, at 3.65:1. It is now `#8E9DB0`, at 6.1:1.
- No other failures.

**Tests.** The browser suite went from 515 checks at `77efec4` to 589. The new checks cover:
- zero, one and several voices on 8 screens with no stray "null", "undefined", "NaN" or "[object" text;
- the nickname spoken by a local voice;
- choosing an online voice and replaying gives the plain line;
- online-only and unknown voices on the results screens;
- late voices, a refused voice, no US English voice, and a missing saved voice (the local voice is chosen over the online one);
- both privacy statements;
- placeholder contrast.

Each was confirmed to fail when its fix is removed.
