# Focused learning implementation — November 28, 2026

Base: `develop` at `678de0345e1b6731f63353938ba2c26002b58e32`.
Branch: `feature/study-scoop-simple-learning`.

The previous preview's top navigation was simpler but its pages still duplicated choices. Home now has four whole-card subject links, and spelling/vocabulary go straight into practice. Extra activities and full weekly information are retained behind disclosures. One Study/Practice/Test switch serves those activities. Reading shows one comprehension/listening/story-map item at a time, with optional passage access and Teach Me. Typed drafts survive question and coaching-mode navigation for the current page visit.

The inaccurate assigned question is corrected using an explicit reviewed learning definition. School wording stays in `def` and the newsletter; study cards preserve its provenance. The other three November30 words already carrying reviewed correction notes use the same mechanism. Practice hints, distractors, authored tests, test validation and the standalone vocabulary lab all use the reviewed learning meanings. No new curriculum or missing upcoming-topic coverage is implied.

The existing Chapter7, games, six illustrated labs and standalone flashcards retain their engines and gain consistent surface styling. The math coverage limitation is on the home Math card. Dates passed are no longer labelled Finished. Route changes clear stale announcements.

## Preservation

No existing runtime file, image, lesson, story, worksheet or downloadable PDF is deleted. All seven weeks and their word lists, nine original sections plus All Weeks, original activity IDs and old hash routes remain. Reading has all eight stories and original questions; every coaching tool and daily reading recommendations remain accessible. Chapter7 stays the existing Fraction Scoop Shop. Saved progress formats and keys are unchanged; no additional persistence is introduced. `docs/reviews/focused-learning-preservation.json` records the content/file comparison.

## Verification

See final validation entry below for actual results. New regression checks cover one-question presentation across all eight stories, unchecked draft preservation, first-attempt assistance and its scoring, week-aware mode switches, test answer protection, responsive widths, full-deck printing and stale announcements. Existing suites retain content/answer checks; expectations tied to removed duplicate menu choices are updated to the approved design.

## Limits

This changes presentation and flow; it does not author the missing equivalent-fraction lessons or division quiz. Those gaps stay clearly identified. Browser widths are emulated rather than physical-device tests. Browser speech behavior is tested with a stub/no-speech fallback; human listening on the child's actual device remains useful. Earlier teacher wording is preserved and is not represented as a newly completed full curriculum audit.

## Review / rollback

Review the feature PR and local working preview before authorizing a merge into develop. A develop merge would deploy the shared GitHub Pages workflow, so it is deliberately not performed. Revert this branch's change commit to return to the previous develop design. Existing browser progress is unaffected because its keys/formats are unchanged.

## Validation recorded for review

- Unit suite: **368 passed**, including four new checks for source-wording preservation, reviewed meanings, unique subject destinations and practice-only help.
- Build / publish verifier: **passed**; all 250 previous publishable files remain, plus two new stylesheets (252 total). No images/fonts/downloads or lesson/story/homework data bytes changed.
- Proofreading: **0 findings** across 46 data files and 60 code/page files.
- Focused-flow browser suite: **21 passed on source and 21 on the allowlisted build**. Includes all eight reading stories, draft preservation, assisted-answer scoring, no new storage, width checks at 360/375/768/1024/1440, and full 12-word printing.
- Existing redesign suite: **31 passed** (all weeks, route aliases, sound/fallback, storage, Back/Forward and responsive study cards).
- Existing homework suites: **220 November2 checks + 220 November9 checks passed**, including original download/print evidence.
- Existing illustrated-lab suite: **228 passed** after opening the now-collapsed More practice menu as a child would.
- Existing shared-layout suite: **89 passed**.
- Core existing browser regression run: **300 passed; one obsolete Learn My Words menu selector failed**. That selector was updated to its unique All Words and Print action and the exact failed check was rerun: **1 passed, 0 failed**. This was a test-location change, not a grading or content assertion removed. The first run's failure is disclosed rather than represented as an uninterrupted all-green npm command.
- Live browser review: inspected Home, practice, first-attempt Teach Me, and reading. Typed "fast", moved Next then Previous, and confirmed the unchecked draft was retained.

GitHub CI on the PR runs the complete source suite and built-site checks from the corrected test files. Physical-device audio and human curriculum review are not claimed.
