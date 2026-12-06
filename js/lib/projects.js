// Projects (D52): the reusable list shown on the Projects page. Each project is one stand-alone page in games/.
// Add a project by adding an entry here (and its page to the allowlist in scripts/build-site.js).

export const PROJECTS = [
  {
    id: 'georgia-habitat',
    title: 'Georgia Habitat Project',
    subtitle: 'Blue Ridge Mountains Diorama',
    subject: 'Science',
    href: 'games/project-georgia-habitat.html',
    due: '2026-12-09',
    dueText: 'Due Wednesday, December 9 by 8:30 AM',
    steps: 15,
    summary: 'Build a shoe box diorama of the Blue Ridge Mountains with a team: one step at a time, with a check from the Team Leader before each new step.',
  },
];

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HREF = /^games\/project-[a-z0-9-]+\.html$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Plain-English problems with a project list; an empty list means it is valid. */
export function validateProjects(list) {
  const problems = [];
  if (!Array.isArray(list) || !list.length) return ['There are no projects.'];
  const seen = new Set();
  for (const p of list) {
    const name = p?.id || '(no id)';
    if (!ID.test(p?.id || '')) problems.push(`${name}: id must be lowercase words joined by hyphens`);
    if (seen.has(p?.id)) problems.push(`${name}: id is used twice`);
    seen.add(p?.id);
    for (const k of ['title', 'subtitle', 'subject', 'dueText', 'summary']) if (typeof p?.[k] !== 'string' || !p[k].trim()) problems.push(`${name}: ${k} is missing`);
    if (!HREF.test(p?.href || '')) problems.push(`${name}: href must be a games/project-*.html page`);
    if (!DATE.test(p?.due || '')) problems.push(`${name}: due must be a YYYY-MM-DD date`);
    if (!Number.isInteger(p?.steps) || p.steps < 1) problems.push(`${name}: steps must be a whole number`);
  }
  return problems;
}
