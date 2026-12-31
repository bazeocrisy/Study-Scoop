# Adding a fact skill to MathQuest Arcade

The games choose scenery and scoring. The learning engine supplies the questions. A learner has one set of rewards and preferences, and a separate learning record for each skill.

1. Add a stable, unique skill ID in SKILLS in games/math-arcade/engine.js. Use a new ID for every new skill. Reserve mul for the original root record. Never reuse a save field or another skill’s fact IDs.
2. Supply the ordered facts, symbols, spoken wording, example, question layout, practice key, table membership, grid mapping and related facts. Each fact has an id, op, a, b and answer. OPS drives the picker and report tabs. store.book creates and validates each optional child record using the registered ID.
3. Add coaching, strategy visuals, spoken prompts and assessment text for the new subject. Review dashboard printing, backup summaries, achievement wording and the practice selector. The current plans and grids assume 12 groups of 12 integer facts. For other shapes or answer formats, extend those rules and the answer controls before enabling the skill.
4. Verify every ID and answer, a complete round in each game, a daily challenge, a saved and restored assessment, offline storage failures and switching learners. Test older saves with no child records and verify old progress remains unchanged.

## Local profiles

The original storage key remains Learner 1. Slots 2–5 have independent saved records and recovery copies. Switching saves the departing learner and reloads the arcade. A shared tab marker stops older tabs from writing. Backups contain only the selected learner. Profiles offer convenience on a shared browser and provide no access control or cross-device sync.

Browser storage is specific to the site origin. If the arcade moves to another domain, export each learner on the old site and restore each file to a separate slot on the new site. Linking to the existing arcade keeps the original origin.
