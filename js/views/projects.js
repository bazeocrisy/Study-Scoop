// Projects (D52): a permanent section listing family projects. Projects do not change with the week.
import { html, raw } from '../lib/html.js';
import { PROJECTS } from '../lib/projects.js';
import { pageHead } from './common.js';

const MOUNTAIN = raw(`<svg class="pj-art" viewBox="0 0 160 100" aria-hidden="true" focusable="false">
  <rect width="160" height="100" rx="14" fill="#cfe0ff"/>
  <path d="M0 62 C25 40 45 38 66 52 S105 30 128 44 S152 40 160 46 V100 H0Z" fill="#8fb0ea"/>
  <path d="M0 76 C30 58 52 60 76 72 S120 56 160 68 V100 H0Z" fill="#2b4c9b"/>
  <path d="M0 90 C40 82 90 86 160 84 V100 H0Z" fill="#1b6b3a"/>
  <path d="M62 92c6-6 12-8 20-6s10 6 16 6" stroke="#5c9dff" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="40" cy="22" rx="16" ry="7" fill="#fff"/><ellipse cx="118" cy="18" rx="13" ry="6" fill="#fff"/>
</svg>`);

export function projectsView(ctx) {
  // Projects are not tied to a week, so the "earlier week" notice is not shown here.
  return html`
    ${pageHead('Projects', { ...ctx, isCurrent: true }, 'Big projects to build together, one step at a time. Open a project on the TV so the whole team can see it.')}
    <section aria-labelledby="h-projects">
      <h2 id="h-projects" class="sr-only">All projects</h2>
      <ul class="project-list">
        ${PROJECTS.map((p) => html`<li>
          <a class="card project-card" href="${p.href}" data-project="${p.id}">
            ${MOUNTAIN}
            <span class="pj-text">
              <span class="pj-subject">${p.subject} · ${p.steps} steps</span>
              <span class="pj-title">${p.title}</span>
              <span class="pj-sub">${p.subtitle}</span>
              <span class="pj-about">${p.summary}</span>
              <span class="pj-due">${p.dueText}</span>
            </span>
            <span class="btn btn-primary pj-open">Open project <span aria-hidden="true">›</span></span>
          </a>
        </li>`)}
      </ul>
    </section>
    <div class="card note">
      <h2>How projects work</h2>
      <ul class="plain-list">
        <li>One step on the screen at a time, with a checklist for each step.</li>
        <li>The Team Leader checks each step before the next one opens.</li>
        <li>Progress is saved in this browser only, on this device. Nothing is sent anywhere.</li>
      </ul>
    </div>`;
}
