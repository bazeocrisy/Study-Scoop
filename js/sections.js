// The ten sections. `id` is the hash route. Every section stays reachable by its address (old links keep working).
// The top navigation shows only PRIMARY_NAV (redesign 2026-11-28: This Week + All Weeks); the subjects, tests,
// homework, newsletter and Skill Builders open from This Week and All Weeks.
export const SECTIONS = [
  { id: 'week', label: 'This Week' },
  { id: 'spelling', label: 'Spelling' },
  { id: 'vocab', label: 'Vocabulary' },
  { id: 'reading', label: 'Reading' },
  { id: 'math', label: 'Math' },
  { id: 'skills', label: 'Skill Builders' },
  { id: 'homework', label: 'Homework' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'tests', label: 'Tests' },
  { id: 'weeks', label: 'All Weeks' },
];

export const SECTION_IDS = SECTIONS.map((s) => s.id);
export const sectionLabel = (id) => SECTIONS.find((s) => s.id === id)?.label || '';
/** The two links in the top navigation. */
export const PRIMARY_NAV = ['week', 'weeks'];

/** Which section helps you study for each kind of test. */
export const TEST_SECTION = { math: 'math', vocab: 'vocab', spelling: 'spelling' };
