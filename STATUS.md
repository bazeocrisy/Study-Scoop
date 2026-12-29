# Study Scoop — Project Status

## Current phase

2026-11-30 (D45): the preview's learning improvements are live on production with the old design kept, and the public `/preview/` site is retired. Production only: https://bazeocrisy.github.io/Study-Scoop/

Math Arcade (D60, live in production since 2026-12-17, merge commit `7f4149c`): `games/math-arcade.html`, linked first under Math > Math Fact Games. Home Run Derby, Math Galaxy and Multiplication Racers on one shared learning engine for the 144 facts 1 to 12, with a coach after misses, Start Today's Challenge, a separate assessment, rewards and a printable grown-up dashboard. Handoff and audit: `docs/MATH-ARCADE.md`.

Math Arcade audit corrections (D61, branch `feature/math-arcade-audit-corrections`, built and self-audited, awaiting owner approval; not merged, not published): fixed-length daily sessions and a 14-day mastery plan, accuracy and speed reported separately, an assessment clock that counts only time on questions, coaching that cannot be escaped by restarting, free-play recovery, two-tab protection, round goals, and 18 of 40 final pictures installed (22 still drawn by code). Report: `docs/MATH-ARCADE.md` section 11.

Math Arcade final release candidate (D62): merged by the owner as `1fc7149` (pull request 110) and live in production since 2026-12-18. That merge carries the defects found by the internal audit below; the owner decided not to roll back.

Math Arcade internal audit corrections (D63, branch `fix/math-arcade-internal-audit`, candidate `fa2867a` frozen; internally verified; awaiting ChatGPT's independent external audit and the owner's release decision; pull request https://github.com/bazeocrisy/Study-Scoop/pull/111; not merged, not published): all four high-severity defects and 64 of 66 correctable original findings corrected and independently verified over four rounds; frozen learning rules proven identical to production; complete regression passed (unit 588/588, 17 browser suites on the repository and on the built site). Open and disclosed: Y-01, Y-02, V4-08. Evidence package: `docs/audit/math-arcade/EVIDENCE-PACKAGE.md`.

Math Arcade division and Basketball Shootout (D64, branch `feature/math-arcade-division-basketball`; tested; awaiting ChatGPT's independent audit and the owner's approval; not merged, not published): division facts 1 to 12 in long division notation with fact-family coaching, in all four games (Home Run Derby, Math Galaxy, Math Racers, new Basketball Shootout), with separate division records, daily challenge, assessment and dashboard. Report: `docs/MATH-ARCADE.md` section 15.

Fraction Championship (D53, branch `feature/fraction-championship`, phase 2 built, awaiting owner review, not merged, not published): `games/fraction-championship.html`, opened from one entry in Chapter 8 Review, prepares the Dec 14 Topic 8 test. All nine innings have Teach, Practice with the ? tutor, a Mastery Test and fix-it to 100%; the 50-question Championship unlocks after all nine; eight printables with separate keys; grown-up report with a synthetic demo. All five approved artwork files are in (the character reference is not shown in the app). Forensic-review remediation F-01 to F-03 and a contrast fix are in (review section 16). See `docs/reviews/FRACTION-CHAMPIONSHIP-PHASE-2.md`.

Chapter 8 Review (D51, branch `chapter-8-review`): `games/chapter-8-review.html` adds Chapter 8 Vocabulary, Test Tricks, Practice Questions (50) and the Chapter Test (25), audited draft 3; the four hub cards now link to it and no Coming soon card remains. Best scores are saved only in this browser under `studyscoop-chapter-8-review-v1` (owner-approved).

Chapter 8 hub and Lessons 8-6: Compare Fractions with the Same Numerator and 8-7: Compare Fractions (D49, PR #93): Math > Choose Your Chapter shows Chapter 8 as one compact card, like Chapter 7, that opens `games/chapter-8.html` (six numbered category cards; Lessons 8-1 to 8-7 and Homework are links; Vocabulary, Test Tricks, Practice Questions and Chapter Test are "Coming soon"). Lessons 8-1 to 8-5 each gained one "‹ Back to Chapter 8" link. 8-6 and 8-7 are independently audited; draft 2 (large number-line point controls for phones, audit F1) is published byte-for-byte. Their own browser-only progress keys `studyscoop-lesson-8-6-v1` and `studyscoop-lesson-8-7-v1` are owner-approved. This Week's Nov 30 math note lists Lessons 8-1 through 8-7.

Lessons 8-4: Understand Fractions of Different Wholes and 8-5: Compare Fractions with the Same Denominator (D48, branch `feature/lessons-8-4-8-5`): `games/lesson-8-4.html` and `games/lesson-8-5.html`, the fourth and fifth links in the Chapter 8 card after Lesson 8-3 (three buttons to a row on laptops, so every chapter stays on a 1366x768 first screen). Owner-specified and independently audited (8-4 published as draft 2, 8-5 as draft 1, byte-for-byte); their own browser-only progress keys `studyscoop-lesson-8-4-v1` and `studyscoop-lesson-8-5-v1` are owner-approved. This Week's Nov 30 math note then listed Lessons 8-1 to 8-5.

Lesson 8-3: Represent Equivalent Fractions on a Number Line (D47, branch `feature/lesson-8-3`): `games/lesson-8-3.html`, the third link in the Chapter 8 card beside Lessons 8-1 and 8-2 (one row of three buttons on tablets and laptops, so every chapter stays on a 1366x768 first screen). Owner-specified, independently audited and re-audited (draft 2 published byte-for-byte); its own browser-only progress key `studyscoop-lesson-8-3-v1` is owner-approved. This Week's Nov 30 math note lists Lessons 8-1, 8-2 and 8-3.

Lesson 8-2: Represent Equivalent Fractions (D46, branch `feature/lesson-8-2`): `games/lesson-8-2.html`, linked beside Lesson 8-1 inside the Chapter 8 card on Choose Your Chapter. Owner-specified, independently audited and re-audited; its own browser-only progress key `studyscoop-lesson-8-2-v1` is owner-approved.

Lesson 8-1: Understand Equivalent Fractions (D41, branch `feature/lesson-8-1`): a stand-alone lesson page, `games/lesson-8-1.html`, opened from a "Lesson 8-1 · Understand Equivalent Fractions" card on Choose Your Chapter. Owner-specified and independently audited before release; production after the owner approves the merge into `main`.

Lesson 7-1 learning journey (branch `feature/lesson-7-1-learning-journey`, PR to `main`, awaiting owner review). Since 2026-11-12 every skill is taught I Do → We Do → You Do, with plain-JavaScript teaching rules, parts that open in order, a 10-question Final Check and a readiness report (D30). Earlier: Lesson 7-1 now opens on one guided journey, sections A to I (Explore, Learn the Method, Try It Together, Shape Builder with Teach Me / Guide Me / My Turn for six shapes, Compare Sizes, Find the Mistake, Count the Parts, Explain Equal Area, Check & Reflect), plus a Grown-up Summary. It has original diagrams, real geometric checking, progressive ? Help on every question, and a report that keeps independent and assisted work apart. Progress is saved in this browser only, resumes after a refresh, and has a grown-up Reset (D29, owner-approved). Dots are chosen by the nearest-dot press with a preview and slide, or with the arrow keys. The collapsed Partition Lab is retired. The original 7-1 stages remain as optional extra practice. See `docs/reviews/LESSON-7-1-JOURNEY.md`. Production is unchanged.

Chapter 7 is under a stronger teaching-quality review. The original technically passing preview is not approved as novice teaching. The owner approved the revised Lesson 7-1 sample. Lessons 7-2–7-7 and chapter resources now use the approved pattern, with independent AI teaching reviews, specific visual feedback and fresh assessments. See `docs/reviews/CHAPTER-7-TEACHING-EXPANSION.md`; exact final technical/deployment evidence is recorded on the expansion PR. Observed child comprehension remains unverified. Follow `docs/TEACHING-QUALITY-ACCEPTANCE.md` and the separate baseline/pilot reports. Production remains unchanged.

Chapter 7 fractions is implemented on the chapter feature branch for preview review: seven lessons, validated area/set/number-line models, exact fraction entry policies, chapter-owned vocabulary/practice/guide/test, and independent specialist checks. See `docs/CHAPTER-7-BUILD.md` for scope, verification and release status. The November 9 week recommends Chapter 7; the selected current week and concurrent weekly labs are preserved. Production requires owner approval of the completed preview.

Earlier milestones:
Chapter-first Math (D26): Math opens on Choose Your Chapter; Chapter 5 and Chapter 6 each have Learn Vocabulary, Vocabulary Practice, Math Lessons, Practice Problems, Study Guide and Chapter Test, loading only their own content. This Week recommends the week's chapter (Oct 26–30: Chapter 6; Oct 12–23: Chapter 5) with shortcuts. The Newsletter shows the privacy-reviewed Oct 26–30 flyer (zoom, print); Oct 12 and Oct 19 flyers were never supplied and show as unavailable. Reusable workflows: `.claude/skills/build-chapter`, `.claude/skills/update-week`, `.claude/agents`.

Oct 26–30 release (D24): weekly content for Oct 26–30 (spelling -er/-or with the supplied pictures, the four green vocabulary words, Topic 6: Area for the Nov 3 vocabulary test) and the release-test repair. Chapter 6 (D25): lessons 6-1 to 6-6, Area Words, Chapter 6 Review, the Chapter 6 Practice Test (27) and the Nov 3 Math Vocabulary Practice Test (12).

Pick My Facts (D27, on `feature/times-pick-my-facts`): Times Tables has a new Pick My Facts page — choose one fact or many, then Flashcards, Find the Fact (answer → fill in the two numbers) or Quick Quiz. Spelling has a new Study Cards mode: word, picture and sentence, with Next to keep going.

Skill Builders Wave 1 (D22): Quick Math is now Skill Builders with Mental Add, Rounding and Times Tables.

Step-by-step Help (D21) on `develop`: one Help button after a wrong answer, one step at a time, and a reason for every wrong answer, across lessons and all practice activities.

Unit 5 build on `develop` (DECISIONS D20): all seven Unit 5 lessons (5-1 to 5-7), each with 20 Try It Yourself questions, hints, Show me how, results with what to do next and an in-lesson Practice My Misses; Math Vocabulary for the five properties (Associative added); 20 questions in every Practice Problems kind and every Spelling and Vocabulary activity; a Math Vocabulary Practice Test; a Unit 5 Study Guide. Content was reviewed by independent curriculum and interaction/accessibility reviews and corrected. 144 unit tests, 171 browser checks and 173 built-site checks pass.

Assignment 005 user-acceptance corrections on `develop` (D19): Spelling, Vocabulary and Math open on an activity menu; every activity has crumbs, Back to Subject and Home; flashcards flip on click, tap, Enter or Space; Math has Learn the Properties, Practice Problems (38 checked original problems), Math Lessons and a Study Guide; leaving an unfinished test asks first. Production is unchanged.

Assignment 005 (implementation) on `develop`: eighth section **Tests** (weekly Study Scoop practice tests for Math, Spelling and Vocabulary), Spelling and Vocabulary practice activities with Practice My Misses, and homework entries that say what was received (D18). Before that, Assignment 004: redesigned site (D16), interactive Lessons 5-1 and 5-2 on a shared lesson engine (D17), spelling and vocabulary pictures integrated. Preview (retired 2026-11-30, D45; no longer published) · production (unchanged until the owner approves a merge): https://bazeocrisy.github.io/Study-Scoop/. Image PRs #2 and #3: their files are included on `develop`; the PRs themselves are not merged.

Reading Coach (D27) on `feature/reading-coach`: a ninth section, Reading, with eight original passages (steps 1 to 4, stories and fact passages), a Story Guide with clue words, read-aloud with word highlighting, tap-a-word cards, echo reading, a timed Your turn that works out words read right per minute, a Story Map and comprehension questions. Awaiting owner review before any merge. Nothing is stored; no Lexile numbers are shown until measured.

## Completed
- GitHub repository created by owner; README.md and CLAUDE.md added
- Assignment 001: read-only audit (`docs/STUDY-SCOOP-AUDIT-REPORT.md`)
- Assignment 002:
  - Reviewed original files imported (`docs/HANDOFF-IMPORT.md`, `docs/DECISIONS.md` D1–D2)
  - Seven sections with responsive layout, week picker, shareable week links, light "vanilla" theme on every device (D12) and print styles
  - Real data shown: This Week (test countdowns, learning, dates, homework), spelling words by rule, vocabulary cards with exact definitions and pictures, the week's math words, homework checklist (not saved), newsletter from data with all weeks
  - "Coming soon" panels for every unbuilt activity
  - 66 unit tests + 45 browser checks, all passing (`docs/TESTING.md`)
- Assignment 002B (`docs/DEPLOYMENT.md`, DECISIONS D11):
  - Allowlist build `scripts/build-site.js`: publishes only the page, styles, modules, listed weeks and pictures, and verifies the result
  - Workflow `.github/workflows/pages.yml`: checks every pull request; superseded by preview-first publishing (D15): pushes to `main`/`develop` test and publish production and preview
  - 76 unit tests, 45 browser checks on the repository, 47 on the built site, all passing
- Owner feedback (light theme, D12): vanilla background, white cards, softer sprinkles; light on every device. 76 unit, 46 browser, 48 built-site checks passing

## Not yet implemented
- Printable study sheets (spelling, vocabulary)
- Practice for multiplying multiples of 10 (homework topic, Oct 12–16)
- Vocabulary "purple words" for Oct 19–23 (not provided yet; the tests say so)
- Multiplication Mastery and Find My Factors
- Skill Builders later waves: Read the Clock, Elapsed Time, Greater/Less Than, Mental Subtract, Place Value, Is It Equal?, Times Tens
- Optional timers
- Manual device, print and screen-reader checks (`docs/TESTING.md`)

## Open questions (from the audit)
- Unit 5 build: confirm with the teacher that the Associative Property is on the class organizer, and its exact wording (Study Scoop labels it "Definition", not "Teacher's words")
- B3: which words are "purple" for the Oct 23 quiz
- B4: vocabulary sheet photo so definitions can be checked (kept out of the repo)
- B5: word pictures that contain text
- B6–B8: Find My Factors rules, Lesson 5-1/5-2 objectives, Quick Math specification
- Chapter 6 vocabulary: the class sheet defines *Distracted* as "To prevent something from continuing as usual", which reads closer to *interrupted*. Study Scoop keeps the teacher's words; worth confirming with the teacher
- Chapter 6 story names (Omar, Lena, Ana, Ben, Ray, Bo, Jo, Max) are invented; owner to confirm none match a classmate

## Next
New work goes to `develop` and appears on the live preview. The owner tests it there; each merge into `main` needs the owner's explicit approval of that pull request. Do not merge image PRs #2 and #3 until approved. Release steps: `docs/DEPLOYMENT.md`.

## Privacy note
The repository is public. Never add newsletter photos, homework packet scans, textbook pages, student names or other personal information.
