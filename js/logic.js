// Pure functions: no DOM, no storage. Everything here is covered by tests/.
export const COLORS = ['blue', 'gold', 'teal', 'coral', 'violet', 'green', 'grey'];
export const REPEATS = ['none', 'daily', 'weekdays', 'weekly'];
export const LABELS = { study: 'Study', work: 'Work', class: 'Class', exercise: 'Exercise', free: 'Free time' };
export const LEADS = [0, 5, 10, 15, 30, 60];
export const DEFAULT_SETTINGS = {
  name: '', theme: 'light', weekStart: 0, dayStart: '07:00', dayEnd: '22:00', reminders: false, remindBlocks: false, lead: 0, signedOut: false,
};
export const emptyState = () => ({ version: 2, tasks: [], blocks: [], settings: { ...DEFAULT_SETTINGS } });

// Dates are 'YYYY-MM-DD' in local time; times are 'HH:MM'.
const pad = n => String(n).padStart(2, '0');
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const weekday = s => fromISO(s).getDay();
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
export const weekOf = (s, start = 1) => {
  const first = addDays(s, -((weekday(s) - start + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
};

// Tasks. A one-off task keeps its count under 'once' so moving it never loses progress.
export const doneKey = (t, date) => (t.repeat === 'none' ? 'once' : date);
export const countOf = (t, date) => t.done[doneKey(t, date)] || 0;
export const isDone = (t, date) => countOf(t, date) >= t.goal;
export const timeOf = (t, date) => t.times[date] || t.time;
export function occursOn(t, date) {
  if (t.repeat === 'none') return t.date === date;
  if (!t.date || date < t.date) return false;
  const w = weekday(date);
  if (t.repeat === 'weekdays') return w > 0 && w < 6;
  if (t.repeat === 'weekly') return w === weekday(t.date);
  return true;
}
export const byTime = date => (a, b) =>
  (timeOf(a, date) || '99').localeCompare(timeOf(b, date) || '99') || b.important - a.important || a.created - b.created;
export const tasksOn = (state, date) => state.tasks.filter(t => occursOn(t, date)).sort(byTime(date));
export const blocksOn = (state, date) =>
  state.blocks.filter(b => (b.date ? b.date === date : b.days.includes(weekday(date)))).sort((a, b) => a.start.localeCompare(b.start));
export const overdue = (state, today) =>
  state.tasks.filter(t => t.repeat === 'none' && t.date && t.date < today && !isDone(t))
    .sort((a, b) => a.date.localeCompare(b.date));

// One tap adds one; tapping a finished task clears it.
export function tap(t, date) {
  const key = doneKey(t, date), n = isDone(t, date) ? 0 : countOf(t, date) + 1;
  const done = { ...t.done };
  if (n) done[key] = n; else delete done[key];
  return { ...t, done };
}

export function progress(state, dates) {
  let total = 0, done = 0;
  for (const d of dates) for (const t of tasksOn(state, d)) { total++; if (isDone(t, d)) done++; }
  return { total, done, percent: total ? Math.round((100 * done) / total) : 0 };
}

// The All, Pending and Completed filters. A routine counts by how it stands today.
export function matches(t, filter, today) {
  if (filter === 'all') return true;
  if (t.repeat !== 'none' && !occursOn(t, today)) return false;
  return isDone(t, today) === (filter === 'done');
}
export function cheer({ total, done }) {
  if (!total) return 'Add a task to start your week';
  if (done === total) return 'Everything is done. Well done!';
  if (!done) return 'Ready when you are';
  return done * 2 < total ? 'Good start, keep going' : 'More than halfway there';
}

// What the notification bell shows, worked out from the plan itself.
export function notices(state, today, now) {
  const out = [], late = overdue(state, today).length;
  if (late) out.push({ kind: 'late', key: `late-${today}-${late}`, count: late });
  const items = [
    ...tasksOn(state, today).filter(t => timeOf(t, today) && !isDone(t, today)).map(t => ({ kind: 'task', id: t.id, title: t.title, time: timeOf(t, today), end: toMin(timeOf(t, today)) + t.mins })),
    ...blocksOn(state, today).map(b => ({ kind: 'block', id: b.id, title: b.title, time: b.start, end: toMin(b.end) })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  for (const x of items) {
    const at = toMin(x.time), when = x.kind === 'task' && x.end <= now ? 'missed' : at > now && at - now <= 60 ? 'soon' : at <= now && x.end > now ? 'now' : '';
    if (when) out.push({ ...x, when, key: `${x.id}-${today}-${when}` });
  }
  return out;
}
// What the picture on Home shows: the chosen item, or else what is on now, next, or still open.
export function focusOf(state, date, now, chosen = null) {
  const items = [
    ...blocksOn(state, date).map(b => ({ kind: 'block', id: b.id, item: b, s: toMin(b.start), e: toMin(b.end), done: false })),
    ...tasksOn(state, date).map(t => { const at = timeOf(t, date), s = at ? toMin(at) : null; return { kind: 'task', id: t.id, item: t, s, e: at ? s + t.mins : null, done: isDone(t, date) }; }),
  ];
  const status = x => (x.done ? 'done' : x.s === null ? 'open' : x.s > now ? 'next' : x.e > now ? 'now' : x.kind === 'block' ? 'past' : 'open');
  const as = x => ({ ...x, status: status(x) });
  const own = items.find(x => x.id === chosen);
  if (own) return as(own);
  const timed = items.filter(x => x.s !== null && !x.done).sort((a, b) => a.s - b.s);
  const pick = timed.filter(x => x.s <= now && x.e > now).pop() ?? timed.find(x => x.s > now)
    ?? timed.find(x => x.kind === 'task') ?? items.find(x => x.kind === 'task' && !x.done);
  if (pick) return as(pick);
  return { kind: '', id: '', item: null, status: items.length ? 'finished' : 'empty' };
}
// Reminders whose moment falls after `from` and up to `to`, in minutes of the day.
export function remindersDue(state, date, from, to) {
  const { reminders, remindBlocks, lead } = state.settings;
  return [
    ...(reminders ? tasksOn(state, date).filter(t => timeOf(t, date) && !isDone(t, date)).map(t => ({ id: t.id, title: t.title, time: timeOf(t, date) })) : []),
    ...(remindBlocks ? blocksOn(state, date).map(b => ({ id: b.id, title: b.title, time: b.start })) : []),
  ].filter(x => { const at = Math.max(0, toMin(x.time) - lead); return at > from && at <= to; });
}

// Free stretches between from and to, in minutes, after removing busy [start, end] pairs.
export function freeGaps(busy, from, to) {
  const gaps = [];
  let at = from;
  for (const [s, e] of [...busy].sort((a, b) => a[0] - b[0])) {
    if (s > at) gaps.push([at, Math.min(s, to)]);
    at = Math.max(at, e);
    if (at >= to) break;
  }
  if (at < to) gaps.push([at, to]);
  return gaps.filter(([s, e]) => e > s);
}

// "Plan my day": put untimed, unfinished tasks into free time. Fixed things never move.
export function planDay(state, date, now = null) {
  const { dayStart, dayEnd } = state.settings;
  const from = Math.max(toMin(dayStart), now === null ? 0 : Math.ceil(now / 15) * 15);
  const tasks = tasksOn(state, date);
  const busy = [
    ...blocksOn(state, date).map(b => [toMin(b.start), toMin(b.end)]),
    ...tasks.filter(t => timeOf(t, date)).map(t => { const s = toMin(timeOf(t, date)); return [s, s + t.mins]; }),
  ];
  const placed = [], unplaced = [];
  const waiting = tasks.filter(t => !timeOf(t, date) && !isDone(t, date))
    .sort((a, b) => b.important - a.important || a.created - b.created);
  for (const t of waiting) {
    const gap = freeGaps(busy, from, toMin(dayEnd)).find(([s, e]) => e - s >= t.mins);
    if (!gap) { unplaced.push(t.id); continue; }
    placed.push({ id: t.id, time: toTime(gap[0]) });
    busy.push([gap[0], gap[0] + t.mins]);
  }
  return { placed, unplaced };
}

// Side-by-side columns for overlapping items. Items need numeric s and e.
export function lanes(items) {
  const out = [];
  let group = [], ends = [], groupEnd = -1;
  const flush = () => { group.forEach(g => { g.lanes = ends.length; }); out.push(...group); group = []; ends = []; };
  for (const it of [...items].sort((a, b) => a.s - b.s || b.e - a.e)) {
    if (it.s >= groupEnd) { flush(); groupEnd = -1; }
    let lane = ends.findIndex(e => e <= it.s);
    if (lane < 0) lane = ends.length;
    ends[lane] = it.e;
    groupEnd = Math.max(groupEnd, it.e);
    group.push({ ...it, lane });
  }
  flush();
  return out;
}

// Anything read from storage or a backup file passes through here before use.
const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && toISO(fromISO(v)) === v;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const pick = (v, list) => (list.includes(v) ? v : list[0]);
const isId = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);

export function cleanTask(raw) {
  const r = obj(raw), title = text(r.title, 200);
  if (!title || !isId(r.id)) return null;
  const repeat = pick(r.repeat, REPEATS), date = isDate(r.date) ? r.date : '';
  if (repeat !== 'none' && !date) return null;
  return {
    id: r.id, title, note: text(r.note, 2000), date,
    time: date && isTime(r.time) ? r.time : '', mins: int(r.mins, 5, 720, 30),
    color: pick(r.color, COLORS), important: r.important === true, repeat,
    goal: int(r.goal, 1, 99, 1), unit: text(r.unit, 20),
    done: Object.fromEntries(Object.entries(obj(r.done))
      .filter(([k, v]) => (k === 'once' || isDate(k)) && Number.isInteger(v) && v > 0)),
    times: Object.fromEntries(Object.entries(obj(r.times)).filter(([k, v]) => isDate(k) && isTime(v))),
    created: int(r.created, 0, Number.MAX_SAFE_INTEGER, 0),
  };
}
export function cleanBlock(raw) {
  const r = obj(raw), title = text(r.title, 100);
  const days = [...new Set(Array.isArray(r.days) ? r.days : [])].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const date = isDate(r.date) ? r.date : '';
  if (!title || !isId(r.id) || !(date || days.length) || !isTime(r.start) || !isTime(r.end) || r.end <= r.start) return null;
  return { id: r.id, title, label: Object.hasOwn(LABELS, r.label) ? r.label : '', date, days: date ? [] : days, start: r.start, end: r.end, color: pick(r.color, COLORS) };
}
// A backup file can come from anyone, so one that is far bigger than a real plan is refused before it can freeze the app.
export const MAX_BACKUP = 5e6;
export function readBackup(json) {
  const big = { state: null, problem: 'That backup is too big to open.' }, wrong = { state: null, problem: 'That file is not a Dayweave backup.' };
  if (json.length > MAX_BACKUP) return big;
  let raw;
  try { raw = JSON.parse(json); } catch { return wrong; }
  if (raw?.tasks?.length > 5000 || raw?.blocks?.length > 1000) return big;
  const state = cleanState(raw);
  return state ? { state, problem: '' } : wrong;
}
export function cleanState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tasks) || !Array.isArray(raw.blocks)) return null;
  const s = obj(raw.settings), d = DEFAULT_SETTINGS;
  const unique = list => [...new Map(list.filter(Boolean).map(x => [x.id, x])).values()];
  const settings = {
    name: text(s.name, 40), theme: pick(s.theme, ['light', 'dark']), // Weeks run Sunday to Saturday unless changed. Version 1 started on Monday without asking.
    weekStart: raw.version >= 2 && s.weekStart === 1 ? 1 : 0,
    dayStart: isTime(s.dayStart) ? s.dayStart : d.dayStart, dayEnd: isTime(s.dayEnd) ? s.dayEnd : d.dayEnd,
    reminders: s.reminders === true, remindBlocks: s.remindBlocks === true, lead: LEADS.includes(s.lead) ? s.lead : 0, signedOut: s.signedOut === true,
  };
  if (settings.dayEnd <= settings.dayStart) Object.assign(settings, { dayStart: d.dayStart, dayEnd: d.dayEnd });
  return { version: 2, tasks: unique(raw.tasks.map(cleanTask)), blocks: unique(raw.blocks.map(cleanBlock)), settings };
}
