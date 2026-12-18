// The arcade's clock. Normally the real time. For testing mastery across days, a tester can shift it forward
// (grown-up page, "Testing tools", or sessionStorage 'studyscoop-math-arcade-clock' = milliseconds to add). The shift
// lives only in this tab and is gone when the tab closes; nothing else reads it.
const KEY = 'studyscoop-math-arcade-clock';
let offset = 0;
try { offset = Number(sessionStorage.getItem(KEY)) || 0; } catch { /* no session storage: real time */ }
export const now = () => Date.now() + offset;
export const shifted = () => offset;
export function shiftDays(days) {
  offset = days === 0 ? 0 : offset + days * 86400000;
  try { if (offset) sessionStorage.setItem(KEY, String(offset)); else sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}
