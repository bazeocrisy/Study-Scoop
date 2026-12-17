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
  return { volume: 0.7, muted: false, narration: true, motion: 'auto', pace: 'relaxed', size: 'standard' };
}
export const blank = () => ({ ...blankState(), schema: SCHEMA, profile: blankProfile(), settings: blankSettings() });

let memory = null;
export let persistent = true;

function valid(o) { return o && typeof o === 'object' && o.schema === SCHEMA && o.facts && typeof o.facts === 'object' && o.days && Array.isArray(o.sessions); }
function repair(o) {
  // Fill anything missing (an older save, or a save interrupted half-way) without touching what is there.
  const b = blank();
  for (const k of Object.keys(b)) if (o[k] === undefined || o[k] === null && !['current', 'plan', 'assessRun'].includes(k)) o[k] = b[k];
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
  } catch { persistent = false; memory = memory || blank(); }
  return memory;
}
export function save() {
  if (!memory) return;
  try { localStorage.setItem(KEY, JSON.stringify(memory)); persistent = true; } catch { persistent = false; }
}
export function reset() { memory = blank(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } return memory; }
/** A copy of everything saved, for the grown-up's backup file. */
export function exportText() { return JSON.stringify(load(), null, 1); }
export function importText(text) {
  const o = JSON.parse(text);
  if (!valid(o)) throw new Error('That file is not a Math Arcade backup.');
  memory = repair(o); save(); return memory;
}
