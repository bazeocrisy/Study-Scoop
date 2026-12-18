// Math Arcade progress, saved only in this browser (one key, below). Nothing is sent anywhere. If storage is blocked
// (private mode, a school policy), everything still works for this visit and the home screen says so.
import { blankState } from './engine.js';

export const KEY = 'studyscoop-math-arcade-v1';
export const SCHEMA = 1;

export function blankProfile() {
  return {
    nickname: '',
    stars: 0, starsEarned: 0,
    owned: ['stadium-sandlot', 'bat-wood', 'jersey-blue', 'ship-comet', 'blaster-spark', 'car-zip', 'track-meadow', 'paint-red'],
    equipped: { stadium: 'stadium-sandlot', bat: 'bat-wood', jersey: 'jersey-blue', ship: 'ship-comet', blaster: 'blaster-spark', car: 'car-zip', track: 'track-meadow', paint: 'paint-red' },
    trophies: {},
    counters: { correct: 0, bestStreak: 0, homeRuns: 0, asteroids: 0, races: 0, wins: 0, challenges: 0, sectors: 0 },
  };
}
export function blankSettings() {
  // fluencyGoalMs: the recall-time goal a grown-up chose for "automatic" facts (reported apart from accuracy; never a timer).
  return { volume: 0.7, muted: false, narration: true, motion: 'auto', pace: 'relaxed', size: 'standard', fluencyGoalMs: 3000 };
}
export const blank = () => ({ ...blankState(), schema: SCHEMA, profile: blankProfile(), settings: blankSettings() });

let memory = null;
export let persistent = true;

// One tab at a time owns the saved progress. Every tab holds its own copy in memory and saves all of it, so two tabs
// would overwrite each other. The newest tab to open the arcade becomes the owner (a small marker, TAB_KEY, holding only
// a random tab id); any other tab then stops saving and asks to be reloaded, which reads the latest progress.
export const TAB_KEY = KEY + '-tab';
const TAB = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
let stale = false;
const staleListeners = new Set();
export const isStale = () => stale;
export function onStale(fn) { staleListeners.add(fn); if (stale) fn(); return () => staleListeners.delete(fn); }
function goStale() { if (stale) return; stale = true; for (const fn of staleListeners) fn(); }
function owner() { try { return localStorage.getItem(TAB_KEY); } catch { return TAB; } }
function claim() { try { localStorage.setItem(TAB_KEY, TAB); } catch { /* storage blocked: nothing to share */ } }
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!memory) return;
    if (e.key === TAB_KEY && e.newValue && e.newValue !== TAB) goStale();
    // Progress written by something that did not claim the marker (an older copy of the page): still never overwrite it.
    if (e.key === KEY && owner() !== TAB) goStale();
  });
  // A page brought back from the browser's back-forward cache may no longer be the owner.
  window.addEventListener('pageshow', () => { if (memory && owner() !== TAB) goStale(); });
}

function valid(o) { return o && typeof o === 'object' && o.schema === SCHEMA && o.facts && typeof o.facts === 'object' && o.days && Array.isArray(o.sessions); }
function repair(o) {
  // Fill anything missing (an older save, or a save interrupted half-way) without touching what is there.
  const b = blank();
  for (const k of Object.keys(b)) if (o[k] === undefined || o[k] === null && !['current', 'plan', 'assessRun', 'goal', 'freeRun'].includes(k)) o[k] = b[k];
  o.profile = { ...b.profile, ...o.profile, equipped: { ...b.profile.equipped, ...(o.profile.equipped || {}) }, counters: { ...b.profile.counters, ...(o.profile.counters || {}) }, trophies: o.profile.trophies || {} };
  o.profile.owned = [...new Set([...b.profile.owned, ...(o.profile.owned || [])])];
  o.settings = { ...b.settings, ...o.settings };
  return o;
}

export function load() {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    const o = raw ? JSON.parse(raw) : null;
    memory = valid(o) ? repair(o) : blank();
    localStorage.setItem(KEY + '-probe', '1'); localStorage.removeItem(KEY + '-probe');
    claim();
  } catch { persistent = false; memory = memory || blank(); }
  return memory;
}
/** Save everything. Returns false (and saves nothing) when another tab has taken over since this one loaded. */
export function save() {
  if (!memory || stale) return false;
  try {
    if (owner() !== TAB) { goStale(); return false; }
    localStorage.setItem(KEY, JSON.stringify(memory)); persistent = true;
  } catch { persistent = false; }
  return true;
}
// Reset and restore change the one object in place, because every screen holds a reference to it.
function replace(next) { if (!memory) { memory = next; return memory; } for (const k of Object.keys(memory)) delete memory[k]; return Object.assign(memory, next); }
export function reset() { if (stale) return memory; replace(blank()); try { localStorage.removeItem(KEY); } catch { /* ignore */ } return memory; }
/** A copy of everything saved, for the grown-up's backup file. */
export function exportText() { return JSON.stringify(load(), null, 1); }
export function importText(text) {
  const o = JSON.parse(text);
  if (!valid(o)) throw new Error('That file is not a Math Arcade backup.');
  if (stale) throw new Error('Math Arcade is open in another tab.');
  replace(repair(o)); save(); return memory;
}
