// Free-play choices only. Daily challenge, mastery rules and records are deliberately unchanged.
import { factsFor, getFact, inTable, opOf } from './engine.js';
export const practiceKey = op => op === 'div' ? 'practiceDiv' : 'practiceMul';
export function cleanPractice(raw, op) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const tables = [...new Set((Array.isArray(value.tables) ? value.tables : []).filter(n => Number.isInteger(n) && n >= 1 && n <= 12))].sort((a,b)=>a-b);
  const facts = [...new Set((Array.isArray(value.facts) ? value.facts : []).filter(id => typeof id === 'string' && getFact(id)?.op === op))].sort();
  return { tables: tables.length === 12 ? [] : tables, facts };
}
export function readPractice(state) {
  const op = opOf(state), settings = state.settings || {}, key = practiceKey(op);
  if (Object.hasOwn(settings,key)) return cleanPractice(settings[key],op);
  // Older versions stored one table in a plain string. Preserve that preference.
  const t = Number(settings[op === 'div' ? 'tablesDiv' : 'tablesMul']);
  return cleanPractice({tables:[t]},op);
}
export function practicePool(state) {
  const {tables,facts} = readPractice(state);
  if (facts.length) return new Set(facts);
  return tables.length ? new Set(factsFor(state).filter(f => tables.some(t => inTable(f,t))).map(f=>f.id)) : null;
}
export function toggleTable(choice, table, op) {
  const tables = choice.tables.includes(table) ? choice.tables.filter(t => t!==table) : [...choice.tables,table];
  return cleanPractice({tables,facts:[]},op);
}
export function toggleFact(choice,id,op) {
  const facts=choice.facts.includes(id)?choice.facts.filter(f=>f!==id):[...choice.facts,id];
  return cleanPractice({tables:choice.tables,facts},op);
}
export function exactFactsFor(op, table) {
  return factsFor(op).filter(f => op==='div' ? f.b===table : f.a===table);
}
