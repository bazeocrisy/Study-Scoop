# Math Arcade audit: mathematical accuracy, educational effectiveness, scoring, rewards, mastery

Auditor area: `engine.js`, `strategies.js`, `assess.js`, `rewards.js`, `visuals.js`, and how `play.js` / `app.js` call them.
Repository was read only. All scripts, outputs and screenshots are in this folder
(`/tmp/claude-0/s/032174224354/scratchpad/audit/math/`).

Scripts (all re-runnable with `node <file>`):

| File | What it does |
|---|---|
| `strat.mjs` | All 144 facts, every strategy, every equation, every picture (dot/hop/group counts), answer leaks in hint text, picture and speech |
| `engine.mjs` | Answer validation, mastery rule, lapses, help window, Leitner levels, DST, fluency, 3,435 built sessions, plan targets, assessment plan and scoring, rewards |
| `short.mjs` | Session length and mastery for learners from 100% to 0% first-try accuracy |
| `adj.mjs` | Back-to-back repeats in 1,680 built sessions |
| `browser1.mjs` | Real browser: coach text vs speech, input validation, double submit, recall-time measurement |
| `browser2.mjs` | Real browser: one fact asked ten times, zero-knowledge round, timed round rate, dashboard vs records |
| `browser3.mjs` | Real browser: five daily challenges in one day with every Quick Check question skipped |
| `sim-out.txt`, `sim-*.txt` | `scripts/math-arcade-simulate.js` output in UTC and four other time zones |

## Summary

No wrong arithmetic was found anywhere: 144 facts, 547 strategy instances, every written equation and every picture are correct.
No P0 or P1 defect in my area. Two P2 learning-design defects, one P2 coaching defect, the rest P3. Division is absent (scope finding).

| ID | Sev | One line |
|---|---|---|
| MATH-01 | P2 | The coach's voice says the answer on the first miss for 17 facts while the card hides it behind "?" |
| MATH-02 | P2 | A learner who misses most facts gets a shorter daily challenge (24 practice questions, not 54), contradicting the "fixed 54 / 28" rule |
| MATH-03 | P2 | New facts keep arriving at plan pace however many are being missed (108 missed facts on day 5, still 20 new ones) |
| MATH-04 | P3 | First hint for the 23 "times 1" facts states the answer in text and speech |
| MATH-05 | P3 | 5 × b is coached by skip counting by b (5 × 12: "count by 12s"), not by 5s |
| MATH-06 | P3 | One fact repeated in one sitting earns "mixed practice" credit, jumps to the 14-day review level, and farms stars and streak trophies (`?facts=` address) |
| MATH-07 | P3 | Recall time is the time to the first key even if that digit is erased: a 4.3 s answer is recorded as 0.03 s and counted "automatic" |
| MATH-08 | P3 | "Two separate days" is met by three answers 61 seconds apart across midnight, or by a clock set back |
| MATH-09 | P3 | Rewards for work not done: copied answers count as "correct" for trophies; "Five-Day Star" earned in one day; +50 bonus with 0 of 6 on the Quick Check |
| MATH-10 | P3 | The same fact can be asked twice in a row across part boundaries (14 of 1,680 sessions), and the last practice fact can open the Quick Check (36 of 1,680) |
| MATH-11 | P3 | Degenerate reveal lines for 1 × n ("7 = 7", "Count by 7s, 1 time: 7") |
| MATH-12 | Scope | Division is not implemented |

---

## MATH-01 (P2) The spoken hint gives away the answer the card hides

- **Feature:** coach after a first miss, narration on (the default).
- **Expected:** the first hint leaves the last step for the learner; the answer appears only after a second miss.
- **Actual:** for the skip-counting strategy the card shows "5, 10, 15, 20, 25, 30, 35, ?" and "Your turn: 8 × 5 = ?", and the voice reads the whole list including the answer.
- **Reproduce:** open `#/play/derby?facts=8x5`, answer 41, GO.
- **Evidence:** `browser1.mjs` output:
  `steps: ["Count by 5s, 8 times:","5, 10, 15, 20, 25, 30, 35, ?"]`, `reveal: "false"`, `spoken: ["Count by 5, 8 times: 5, 10, 15, 20, 25, 30, 35, 40."]`. Same for 5 × 8 (`spoken: "Count by 8, 5 times: 8, 16, 24, 32, 40."`). Screenshot `shot-8x5-first-miss.png`.
  `strat.mjs`: skip is the first strategy for 17 facts (3×5, 4×5, 5×3 … the 5s table). The "🔈 Hear it" button repeats it.
- **Root cause:** `strategies.js:33` builds `say` from the full list (`list.join(', ')`); `play.js:246` speaks `s.say` when `reveal` is false.
- **Correction:** build the non-reveal speech from the same truncated list as the steps (stop before the last number, "what comes next?"); keep the full list for the reveal.

## MATH-02 (P2) Struggling learners get a shorter daily challenge

- **Feature:** `engine.buildSession` (Today's Challenge).
- **Expected:** docs section 4 and the code comment at `engine.js:376-377`: the practice parts "always add up to the same number of questions while there is anything left to practice: room that a short part leaves goes to the facts that most need it, never to a shorter session". Fixed 54 (standard) / 28 (short).
- **Actual:** once all facts are started and most are in the "missed" group, the practice part shrinks to 24 (standard) or 12 (short), although up to 144 facts need practice.
- **Reproduce:** `node short.mjs`.
- **Evidence:**
  ```
  learner who misses every first try:
  day 6: missedGroup=134 fresh=10 advance=0 -> built 44 {"warmup":6,"missed":12,"fresh":4,"mixed":22}
  day 7: missedGroup=144 fresh=0 advance=0 -> built 24 {"missed":12,"mixed":12} check 10
  standard acc 0.3 | built practice min 30 | days with a short-built practice part 71 of 420
  standard acc 0.2 | built practice min 24 | days with a short-built practice part 202 of 420
  short    acc 0   | built practice min 12 | days with a short-built practice part 120 of 420
  ```
  `engine.mjs` section F: 534 of 3,435 randomly generated sessions were under size.
  At 40% accuracy and above the built size was always 54 / 28.
- **Root cause:** `engine.js:388` takes at most `n.missed` (12 / 6) from the missed group and nothing later refills from it: the fill steps at lines 399-411 draw only from mastered, advance, today's fresh and missed, warm-up, due and resting. A fact whose last answer was wrong or helped is in none of those lists.
- **Correction:** after step 3, fill remaining room with more of `g.missed` (and their second look). Add a unit test for a 0% and a 20% learner. The published simulations stop at 70% accuracy, which is why this was not seen.

## MATH-03 (P2) New facts are introduced regardless of how many are being missed

- **Feature:** daily plan pacing.
- **Expected:** adaptive practice slows the introduction of new facts when the learner is missing most of what was already introduced.
- **Actual:** the fresh part is `min(max(20, pace), 32)` every day; accuracy is not an input. A learner who has missed every fact so far still gets 20 new facts a day.
- **Evidence:** `short.mjs`: `day 5: missedGroup=108 fresh=36 -> {"warmup":6,"missed":12,"fresh":20,"mixed":16}`. Only 12 of the 108 missed facts are revisited that day. At 50% accuracy the 30 runs end the plan with 40 to 76 facts mastered; at 40%, 13 to 46.
  `browser3.mjs`: bonus challenges also add new facts with no daily cap: "Day 1 of 14 · 76 of 144 facts started · right on track" after five short challenges on day 1.
- **Root cause:** `engine.js:391-394`: pace depends only on facts not yet started and days left.
- **Correction:** owner decision. For example reduce the fresh count when the missed group is larger than about two sessions' worth, and give the freed room to missed facts.

## MATH-04 (P3) First hint for "times 1" states the answer

- **Actual:** after one miss on 1 × 7 the card reads "Any number times 1 is that same number: 7." above "Your turn: 1 × 7 = ?"; the voice says "1 group of 7 is just 7."
- **Evidence:** `browser1.mjs` (1c), `shot-1x7-first-miss.png`. `strat.mjs`: 23 facts (all with a factor of 1).
- **Root cause:** `strategies.js:88-90`.
- **Correction:** end the hint with the rule and a question ("So 1 group of 7 is ?"). Arguably acceptable for the identity rule; listed because it differs from every other first hint.

## MATH-05 (P3) 5 × b is coached by counting by b

- **Actual:** 5 × 12: "Skip count by 12. Count by 12s, 5 times: 12, 24, 36, 48, ?". 5 × 8: count by 8s. 8 × 5 gets "count by 5s". Counting by 5s is the strategy a third grader knows; it is offered for 5 × b only as the third option (turnaround).
- **Evidence:** `strat.mjs` dumps for 5x8 and 5x12; `browser1.mjs` (1b), `shot-5x8-first-miss.png`.
- **Root cause:** `strategies.js:98-99`: `a === 5` calls `skip(a, b)`.
- **Correction:** for a = 5 with b > 5, lead with the turnaround to b × 5 and count by 5s.

## MATH-06 (P3) Repeating one fact in one sitting

- **Actual (browser):** `#/play/racers?facts=7x8,7x8,…` (ten times), all answered 56: `streak 10, mixedCorrect 10, level 5, next review 13.5 days ahead, stars 145, trophies first-hit, streak-5, streak-10, checkered`. Next day one more answer: `mastered: true` with no other fact ever asked.
- **Actual (engine):** `engine.mjs` C: any fact answered alone four times on one day goes level 2 → 3 → 4 → 5 (due in 14 days). This also happens in an ordinary challenge (fresh, Mix-Up, Quick Check are three same-day answers, so a new fact ends day 1 at the 7-day level).
- **Expected:** mixed-practice credit only when the fact is among other facts; a review level should not rise more than once a day.
- **Root cause:** `app.js:223` marks every free-play question `mixed: true`; `engine.js:214` raises the level on every independent answer with no same-day guard. The `?facts=` address is documented for teaching and testing and is not linked from the app, so a child needs to type it.
- **Correction:** raise the level at most once per calendar day; in free play give mixed credit only when the previous question was a different fact; do not count repeats of the same fact toward the streak chips or streak trophies.

## MATH-07 (P3) Recall time can be wrong by seconds

- **Actual:** tap any digit at once, erase it, think, then answer. `browser1.mjs` (3): answers that took 4,385 / 4,251 / 4,299 ms were stored with recall 138 / 30 / 59 ms; the day shows `fast 4 of 4`. Engine check: three 20-second answers with a first key at 0.3 s make the fact "automatic".
- **Expected:** recall time reflects when the learner started the answer that was submitted.
- **Root cause:** `play.js:157` and `assess.js:91` set the first-key time once and never clear it when the input is erased.
- **Effect:** only the reported fluency numbers (Automatic facts, "within goal" chart). Mastery, stars and scheduling are not affected.
- **Correction:** reset the first-key time when the input becomes empty again.

## MATH-08 (P3) Day boundary and clock

- **Actual:** `engine.mjs` B: answers at 23:59:00, 23:59:30 and 00:00:01 give `mastered true` (61 seconds). Setting the device clock back one day after two answers also gives `mastered true` (`runDays ["2026-12-19","2026-12-18"]`). With the clock set back, an open coaching stamp is ignored (`help window dt -1000 kind independent`).
- **Root cause:** `engine.js:206` counts distinct calendar-day strings; `engine.js:153` requires `now >= openHelp`.
- **Correction:** optional: require a minimum gap (for example 8 hours) between the first and last day of a run. Low priority.
- **Passed:** DST and time zones. Day keys, plan day and review dates were correct across the March and November changes in America/New_York, and the simulation output is identical in UTC, New York, Los Angeles, Kolkata and Auckland.

## MATH-09 (P3) Rewards that do not match what was done

1. A copied answer counts as "correct" for trophies. `browser2.mjs` (5), a full round answering 0, 0, then typing the shown answer: `stars 20, counters.correct 10, trophies ["first-hit"], independentTotal 0`. "First Hit: Answer your first fact correctly" and "Century Club: Answer 100 facts correctly" can be earned without one unaided answer (`play.js:187`). Mastery is correctly unaffected (0 mastered, 10 assisted).
2. "Five-Day Star: Finish 5 daily challenges" was earned in one day. `browser3.mjs`: five bonus challenges on 2026-12-18, `challenges 5`, trophy `daily-5`; screenshot `shot-five-day-star-one-day.png`. Root cause `app.js:170` counts challenges, not days.
3. The +50 bonus and "Challenge complete!" are given with "Quick Check 0 of 6" (every question skipped); screenshot `shot-daily-done-all-skipped.png`. One short challenge with all practice right paid 545 stars.
- **Correction:** count only independent answers for `correct` trophies (or reword them); count distinct days for the daily trophies, or rename them.

## MATH-10 (P3) Back-to-back repeats across parts

- **Evidence:** `adj.mjs`: in 1,680 built sessions the same fact was asked twice in a row 14 times (for example seed 1 day 3: 6×4 last in "fresh", first in "mixed"), and 36 times the last practice fact was the first Quick Check fact. The second answer is an echo, yet it is counted independent and mixed.
- **Root cause:** `noNeighbors` (`engine.js:302`) runs inside each part only (`engine.js:420`).
- **Correction:** apply the no-neighbour pass to the joined queue and between the queue and the check.
- Related note: on day 1 the six warm-up facts are brand new and all from the 1, 2 and 10 tables, but are flagged `mixed: true` (`engine.js:393`, `422`).

## MATH-11 (P3) Degenerate lines for 1 × n

- Second miss on 1 × 7: "Count by 7s, 1 time:" / "7". Third miss: "1 × 7 means 1 group of 7." / "7 = 7". Correct but not sensible. Evidence `browser1.mjs` (1c), `shot-1x7-miss-2.png`, `shot-1x7-miss-3.png`. Root cause: `strategiesFor` adds `skip` and `groups` for a = 1 (`strategies.js:119-120`).

## MATH-12 (Scope) Division

- The owner's request names multiplication and division facts 1 to 12. Only multiplication exists: `engine.parseFact` accepts only `axb`, `allFacts` builds only `op: 'mul'`, and there is no division question, strategy or record. The docs say so. Not a crash; a scope gap for the owner to rule on.

---

## What passed

- **Arithmetic:** all 144 answers; every equation in every step, solved line and final line of 547 strategies; pictures (array dots = rows × cols, groups, hops, turnaround arrays, the 9s "ten rows take one away" picture). No non-reveal card text or picture contains the answer except MATH-04.
- **Answer validation (engine and browser):** empty, spaces, letters, minus, decimal, "1e2", full-width and Arabic digits, four or more digits are rejected and change nothing. Leading zeros collapse ("0056" → 56). Keyboard letters and symbols, a paste event and inserted text do not reach the input. Input is capped at three digits. GO is disabled when empty. Three GO clicks plus Enter in the same tick recorded one attempt. Keys during the wrong-answer animation are ignored.
- **Independent vs assisted:** a correct answer after coaching is assisted, resets the run and never counts toward mastery. The 30-minute help window works at 1 ms, 29 min, 30 min (assisted) and 30 min + 1 ms (independent). A zero-knowledge round produced 0 independent answers and 0 mastered.
- **Mastery rule:** 5 answers on one day do not master; the sixth on the next day does. Three days without a mixed answer do not master; one mixed answer then does. A miss or assisted answer resets streak, run days and run-mixed. A miss on a mastered fact removes mastery and counts one lapse (the assisted retry does not count a second).
- **Leitner:** intervals 0, 1, 2, 4, 7, 14; known-on-sight level 2 at 8,000 ms and level 1 above; a miss returns to level 0, due now.
- **Fluency:** boundary at exactly 3,000 ms is automatic, 3,001 is not; needs three answers; goal setting outside 500 to 20,000 ms falls back to 3,000.
- **Session size:** 54 + 10 and 28 + 6 in every session for learners at 40% accuracy and above, and when all 144 are mastered. No duplicate facts in a Quick Check.
- **Plan:** targets match the documented formulas (day 8: 144 started; day 14: 144 mastered); plan lengths 5 to 60 accepted, others fall back to 14.
- **Assessment:** 4, 6, 8, 12 parts each cover all 144 facts exactly once. Scoring: null and undefined are misses. Timed round: 5 correct in 8,659 ms reported as 34.6 per minute (independent calculation 34.6); skipped counted; the clock stayed stopped after "Save and leave" (172 s left).
- **Rewards:** star table 10 to 20 by streak, 2 assisted, 0 incorrect. Buying twice, unknown ids, unaffordable items and equipping unowned items are all refused; stars never go negative through `buy`. 31 shop ids and 17 trophy ids are unique; every slot has a free item. "Galaxy Explorer" threshold (index 3) matches "fourth sector".
- **Dashboard vs records:** every tile (mastery, practiced, first try 5 of 17, independent 5 / with help 10 / 22 wrong, average time 1.1 s, recall accuracy 5, automatic 0, due 6), the status legend, the day row, the session row and the assessment row matched my own totals from the saved records and from the per-fact history.
- **Simulation honesty:** `tests/lib/arcade-sim.js` calls the real `buildSession`, `submit` and `requeue` in the same order as the page (wrong answer, requeue, assisted retry, Quick Check without coaching). `node scripts/math-arcade-simulate.js` reproduces every table row in docs section 13.6 exactly (`diff` empty), in five time zones. Its limits are stated in the docs (a learner who never improves). It does not model accuracy below 70%, which is where MATH-02 appears.
- **Existing unit tests:** `npm test` 524 pass, 0 fail (run unchanged, as a baseline only).

## Not tested, and why

- Real speech output and sound: the browser voice was replaced by a recording stand-in, so I verified the text sent to the voice, not audio.
- A full 144-question assessment and a timed round running to 3:00 in the browser were not played to the end; scoring and rate were checked on a 7-answer round and at engine level.
- A standard (54-question) daily challenge was not played in the browser; the short one was played five times, standard sizes were checked at engine level.
- Zero-knowledge play through a whole daily challenge (every question missed twice) was run in free play only.
- Backup/restore with edited star values, multi-tab behaviour, layout and accessibility belong to other auditors and were not covered here.
- "Suspected, not confirmed": none. Everything above was reproduced.
