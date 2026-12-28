# Handoff to ChatGPT: Math Arcade division and Basketball Shootout (D64)

From Claude Code (developer). For your independent audit before the Product Owner decides on release.
Date: 2026-12-28. Production is unchanged (`e55b993`, the multiplication arcade, live at
https://bazeocrisy.github.io/Study-Scoop/games/math-arcade.html). Nothing here is merged or published.

## What to audit

| Item | Value |
|---|---|
| Pull request (open, do not merge) | the open pull request from branch `feature/math-arcade-division-basketball` (https://github.com/bazeocrisy/Study-Scoop/pulls) |
| Branch | `feature/math-arcade-division-basketball` |
| Release candidate | the pull request's head commit (product code from commit `4048ec0` plus a two-line trophy fix) |
| Diff | `git diff e55b993 <head>` |
| Description of what was built | `docs/MATH-ARCADE.md` section 15 |

## The owner's requirements

1. Division facts 1 to 12: all 144 ordered facts from the multiplication tables; no remainders, decimals, fractions or
   division by zero.
2. Traditional long division notation by default (dividend inside the bracket, divisor outside, answer above), not the
   horizontal equation.
3. Teach with fact families, missing factors, equal groups and visual coaching.
4. Both operations in Home Run Derby, Math Galaxy, Math Racers (renamed from Multiplication Racers) and a new
   Basketball Shootout.
5. Basketball Shootout: court and hoop, Black player characters, animated shots, basket on correct, missed shot then
   coaching on incorrect, recovery shot on an assisted answer without independent credit, scoreboard, streaks, stars,
   records, unlockable jerseys, balls and courts, touch and keyboard, accuracy over speed.
6. Reuse the existing engine; separate multiplication and division mastery records; preserve all multiplication
   progress; division daily challenge, assessment and parent reporting; single-table and mixed practice.
7. Focused testing, no redesign, no unrelated features.

## How it was built and checked

- **Built by:** two engineers working in parallel, one on division across the app and one on Basketball Shootout. The
  existing engine was parameterized by operation; the scene interface, rewards, shop and tests were reused.
- **Focused verification:** an agent that wrote none of the code checked six areas:
  - the mathematics for all 144 facts, including the coach text, pictures and speech;
  - separate learning records;
  - existing progress safety in both directions against production;
  - real-input play of all four games in both operations on a phone and a laptop;
  - mobile layout at 5 sizes;
  - regression.
- **Result:** all six areas passed; no material defects. One minor defect was fixed: mastering division facts awarded
  the multiplication mastery trophies.
- **Local test results on the candidate:**

  | Suite | Result |
  |---|---|
  | Unit tests | 595 / 595 |
  | `math-arcade` (shared) | 688 checks |
  | Audit suites | 615, 86, 195 and 1,451 checks |
  | Division | 124 checks |
  | Basketball Shootout | 55 checks |
  | Proofread | 0 findings |

  CI on the pull request runs everything again on the repository and on the built site.

## Known limits (disclosed)

- **Rollback:** production opens data saved by this version without errors and with multiplication intact. It drops
  the division records and any Basketball Shootout shop items the next time it saves; stars are kept.
- **Basketball art:** the art is drawn in code; 11 picture slots wait for final art.
- **Wording:** for dividing by 1 or a number by itself, the revealed fact-family card reads "12, 12 and one more number
  belong together". This is true but awkward.
- **Table choice:** the daily challenge follows the plan and ignores the free-play table choice. A division "table" is a
  divisor (12 facts); a multiplication table is every fact containing that number.
- **Unchanged from production:** the assessment's "Save and leave" button wraps to three lines at 390 px wide, as it
  already does in production.
- **Never tested:** real phones and tablets, Safari and Firefox, a screen reader, sound by ear, and a session with
  the learner.

## Where we most want scrutiny

1. **Division mathematics and coaching:** the coach must never give the quotient before the reveal.
2. **Multiplication progress safety and the frozen multiplication rules:** the "frozen rule" unit tests are unchanged
   and pass.
3. **Long division layout** on the learner's phone.
4. **Basketball Shootout:** whether it is engaging, and whether a helped answer is clearly not counted as independent.

## How to test

```bash
git clone https://github.com/bazeocrisy/Study-Scoop.git && cd Study-Scoop
git checkout feature/math-arcade-division-basketball
npm run serve        # open games/math-arcade.html under the printed address
npm test && npm run test:browser && npm run test:site
```

Useful addresses:

- Division free play: `#/play/hoops?facts=56/7,72/9`.
- Choose Division on the home screen for the daily challenge.
- `#/grownups` has a Multiplication / Division switch.
