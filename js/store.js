import { cleanState, emptyState } from './logic.js';

const KEY = 'dayweave';

export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) return { state: emptyState(), problem: '', isNew: true };
    const state = cleanState(JSON.parse(raw));
    if (state) return { state, problem: '' };
  } catch { /* handled below */ }
  // Keep unreadable data aside instead of overwriting it.
  try { if (raw) localStorage.setItem(KEY + ':unreadable', raw); } catch { /* storage is blocked */ }
  return { state: emptyState(), problem: raw ? 'Your saved data could not be read, so Dayweave started empty.' : 'This browser is blocking storage, so changes will not be kept.' };
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
// Used by Delete everything: removes the unreadable copy and the list of seen notifications too.
export function forget() {
  try { for (const k of [KEY + ':unreadable', KEY + ':seen']) localStorage.removeItem(k); } catch { /* storage is blocked */ }
}
export const onOtherTab = fn => addEventListener('storage', e => { if (e.key === KEY || e.key === null) fn(); });
