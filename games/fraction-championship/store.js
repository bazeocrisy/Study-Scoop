// Progress saved only in this browser (owner-approved, key below). No names leave the device; the nickname is local.
// If storage is blocked (private mode, school policy), everything still works for this visit and the page says so.

export const KEY = 'studyscoop-fraction-championship-v1';
export const SCHEMA = 1;

export const blank = () => ({ schema: SCHEMA, nickname: '', sections: {} });

export function blankSection() {
  return {
    teach: { step: 0, done: false },
    practice: { idx: 0, log: {}, queue: [] },          // log[id] = { result: 'independent'|'assisted'|'missed', helpOpens, tries }
    test: { draft: null, first: null, review: {}, mastered: false },
  };
}

let memory = null;
export let persistent = true;

function valid(o) { return o && typeof o === 'object' && o.schema === SCHEMA && typeof o.sections === 'object'; }

export function load() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    const o = raw ? JSON.parse(raw) : null;
    memory = valid(o) ? o : blank();
    localStorage.setItem(KEY + '-probe', '1'); localStorage.removeItem(KEY + '-probe');
  } catch { persistent = false; memory = memory || blank(); }
  return memory;
}
export function save() {
  if (!memory) return;
  try { localStorage.setItem(KEY, JSON.stringify(memory)); persistent = true; } catch { persistent = false; }
}
export function section(id) {
  const s = load();
  if (!s.sections[id]) { s.sections[id] = blankSection(); save(); }
  return s.sections[id];
}
export function reset() { memory = blank(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

/**
 * Record a submitted test. The first submission is kept forever as `first` and is never changed afterwards;
 * later work only adds review entries.
 */
export function recordFirstAttempt(sec, items, answers, correctFn) {
  if (sec.test.first) return sec.test.first;
  const missed = items.filter((q) => !correctFn(q, answers[q.id])).map((q) => q.id);
  sec.test.first = Object.freeze({ score: items.length - missed.length, of: items.length, missed, answers: { ...answers }, at: new Date().toISOString() });
  for (const id of missed) sec.test.review[id] = { phase: 'learn', retry: null, fresh: [], mastered: false };
  sec.test.mastered = missed.length === 0;
  sec.test.draft = null;
  save();
  return sec.test.first;
}

/** A section is mastered when every first-try miss has been proven again on a fresh question without help. */
export function updateMastery(sec) {
  if (!sec.test.first) return false;
  sec.test.mastered = Object.values(sec.test.review).every((r) => r.mastered);
  save();
  return sec.test.mastered;
}
