import * as L from './logic.js';
import { load, save, forget, onOtherTab } from './store.js';
import { icon } from './icons.js';
import { taskForm, blockForm, nameForm, readTask, readBlock, premiumInfo, confirmBox, head } from './dialogs.js';
import { quoteFor } from './quotes.js';
import { pictureFor, photo, drawing } from './pictures.js';
import { sampleDay } from './sample.js';
import { startTour, nextStep, endTour } from './tour.js';

if (window.FRAMED) throw new Error('Dayweave does not run when shown inside another website.');

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const VIEWS = { home: 'Home', timetable: 'Timetable', tasks: 'Tasks', settings: 'Settings' };
const wide = matchMedia('(min-width: 900px)');
const fmt = (date, o) => L.fromISO(date).toLocaleDateString(undefined, o);
const clock = t => t.replace(/^0/, '');
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

const loaded = load();
let state = loaded.state;
let today = L.toISO(new Date()), date = today;
let view = 'home', filter = 'all', range = 'day';
let chosen = null, shownPicture = '', moveOn = 0;
let ownPlan = null; // the user's own plan, while the tour shows an example
let popped = null, undoState = null, installPrompt = null, onConfirm = null;

// ---------- Changing data ----------
function commit(next, message = '') {
  const before = state;
  state = next;
  const saved = save(state);
  render();
  if (!saved) toast('Could not save. Your browser storage may be full or blocked.');
  else toast(message, message ? before : null);
}
const patchTask = (id, fn) => ({ ...state, tasks: state.tasks.map(t => (t.id === id ? fn(t) : t)) });
function toast(message, before = null) {
  undoState = before;
  const el = $('#toast');
  clearTimeout(toast.timer);
  el.innerHTML = message ? `<span>${esc(message)}</span>${before ? '<button data-act="undo">Undo</button>' : ''}` : '';
  if (message) toast.timer = setTimeout(() => { el.innerHTML = ''; undoState = null; }, 8000);
}
const put = (list, item) => (list.some(x => x.id === item.id) ? list.map(x => (x.id === item.id ? item : x)) : [...list, item]);

// ---------- Shared pieces ----------
const CALM = '<span class="weavy"><img src="images/weavy-calm.webp" alt="" width="84" height="66"></span>';
const dayName = d =>
  d === today ? 'Today' : d === L.addDays(today, 1) ? 'Tomorrow' : d === L.addDays(today, -1) ? 'Yesterday'
    : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });

function weekStrip() {
  return `<div class="days">${L.weekOf(date, state.settings.weekStart).map(d => {
    const p = L.progress(state, [d]);
    const label = `${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${p.total ? `${p.done} of ${p.total} done` : 'no tasks'}`;
    return `<button class="day${d === today ? ' today' : ''}" data-act="day" data-d="${d}" data-k="d${d}" aria-label="${esc(label)}" ${d === date ? 'aria-current="date"' : ''}><b>${L.fromISO(d).getDate()}</b><span>${esc(fmt(d, { weekday: 'short' }).slice(0, 2))}</span></button>`;
  }).join('')}</div>`;
}
// The dot stays until the bell has been opened for what is in it.
const SEEN = 'dayweave:seen';
let seen = [];
try { const s = JSON.parse(localStorage.getItem(SEEN)); if (Array.isArray(s)) seen = s; } catch { /* nothing seen yet */ }
const alerts = () => L.notices(state, today, nowMin());
function bell() {
  const fresh = alerts().filter(n => !seen.includes(n.key)).length;
  return `<button class="round bell" data-act="notices" data-k="bell" aria-label="Notifications${fresh ? `, ${fresh} new` : ''}">${icon('bell')}${fresh ? '<i></i>' : ''}</button>`;
}
function topbar() {
  const dated = view === 'home' || view === 'timetable';
  const month = fmt(date, date.slice(0, 4) === today.slice(0, 4) ? { month: 'long' } : { month: 'long', year: 'numeric' });
  return `<header class="top"><div class="col-w"><div class="toprow">
    <button class="round" data-act="menu" data-k="menu" aria-label="Menu">${icon('menu')}</button>
    ${dated ? `<button class="month" data-act="cal" data-m="${date}" data-k="month" aria-label="${esc(month)}, choose a date">${icon('calendar')}<span>${esc(month)}</span></button>` : `<h1 class="month">${VIEWS[view]}</h1>`}
    ${bell()}</div>${dated ? weekStrip() : ''}</div></header>`;
}
const sheet = html => `<div class="sheet">${html}</div>`;

function tick(t, d) {
  const n = L.countOf(t, d), done = L.isDone(t, d);
  const label = t.goal > 1 ? `${t.title}: ${n} of ${t.goal} ${t.unit}. ${done ? 'Clear' : 'Add one'}` : `Mark ${t.title} as ${done ? 'not done' : 'done'}`;
  return `<button class="tick${done ? ' done' : ''}${popped === t.id + d ? ' pop' : ''}" style="--p:${Math.min(100, (100 * n) / t.goal)}" data-act="tick" data-id="${t.id}" data-d="${d}" data-k="t${t.id}${d}" aria-label="${esc(label)}" ${t.goal > 1 ? '' : `aria-pressed="${done}"`}><i>${done ? icon('check') : ''}</i></button>`;
}
const pencilFor = (x, act, d) => `<button class="pen" data-act="${act}" data-id="${x.id}" data-d="${d}" data-k="p${x.id}" aria-label="Edit ${esc(x.title)}">${icon('edit')}</button>`;
function taskRow(t, d, { next = false, when = '', pencil = false, show = false } = {}) {
  const done = L.isDone(t, d), time = L.timeOf(t, d);
  return `<li class="row c-${t.color}${done ? ' is-done' : ''}${next ? ' next' : ''}${t.important ? ' important' : ''}">${tick(t, d)}
    <button class="body" data-act="${show ? 'show' : 'edit'}" data-id="${t.id}" data-d="${d}" data-k="e${t.id}${d}"${show ? ` aria-pressed="${next}"` : ''}>
      <span class="name">${esc(t.title)}${t.important ? '<span class="sr"> (important)</span>' : ''}${t.note && !next ? icon('note') + '<span class="sr"> (has a note)</span>' : ''}${t.repeat !== 'none' ? icon('repeat') + '<span class="sr"> (repeats)</span>' : ''}</span>
      ${next && t.note ? `<span class="sub">${esc(t.note)}</span>` : ''}${when ? `<span class="sub">${esc(when)}</span>` : ''}
      <span class="side">${t.goal > 1 ? `<b>${L.countOf(t, d)}/${t.goal}</b> ${esc(t.unit)}` : ''}${time ? ` <time>${clock(time)}</time>` : ''}${pencil ? icon('edit') : ''}</span>
    </button>${show ? pencilFor(t, 'edit', d) : ''}</li>`;
}

// ---------- Home ----------
const thisWeek = () => L.weekOf(today, state.settings.weekStart);
const labelOf = b => L.LABELS[b.label] ?? '';
function weekCard() {
  const p = L.progress(state, thisWeek());
  return `<button class="week" data-act="stats" data-k="week"><span class="ring" style="--p:${p.percent}"><b>${p.percent}%</b></span>
    <span class="says"><small>This week</small><b>${L.cheer(p)}</b><span>${p.done} completed, ${p.total - p.done} remaining</span></span>${icon('right')}</button>`;
}
const partOfDay = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };
// The top half of Home: a picture of what to do now, with the greeting, time and date around it.
const STATUS = { now: 'Now', next: 'Up next', open: 'Still to do', past: 'Earlier', done: 'Done' };
function hero(f) {
  const isToday = date === today, { name } = state.settings, x = f.item, isTask = f.kind === 'task';
  const kind = x ? pictureFor(x) : f.status === 'finished' ? 'done' : 'general', src = photo(kind);
  const title = x ? x.title : f.status === 'finished' ? 'All done' : isToday ? 'Plan your day' : 'Nothing planned';
  const time = !x ? '' : isTask ? (f.s === null ? 'Any time' : `${clock(L.toTime(f.s))} to ${clock(L.toTime(Math.min(f.e, 1439)))}`) : `${clock(x.start)} to ${clock(x.end)}`;
  const extra = !x ? (f.status === 'finished' ? 'Everything for this day is finished' : isToday ? 'Add something and its picture appears here' : '')
    : isTask && x.goal > 1 ? `${L.countOf(x, date)} of ${x.goal} ${x.unit}` : isTask ? '' : labelOf(x);
  const changed = shownPicture !== kind + f.id;
  shownPicture = kind + f.id;
  return `<section class="hero k-${kind}" aria-label="${isToday ? 'What to do now' : esc(dayName(date))}">
    <div class="scene${changed ? ' swap' : ''}">${src ? `<img src="${src}" alt="" decoding="sync">` : drawing(kind)}</div>
    <div class="hrow"><button class="round" data-act="menu" data-k="menu" aria-label="Menu">${icon('menu')}</button><button class="round help" data-act="tour" data-k="help" aria-label="Help, show me around">${icon('help')}</button>${bell()}</div>
    <div class="meet"><p>${isToday ? `Good ${partOfDay()}${name ? `, ${esc(name)}` : ''}` : esc(dayName(date))}</p>
      <div>${isToday ? `<span>${icon('clock')}<time>${clock(L.toTime(nowMin()))}</time></span>` : ''}<button data-act="cal" data-m="${date}" data-k="cal" aria-label="${esc(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }))}, open the calendar">${icon('calendar')}${esc(fmt(date, { weekday: 'short', day: 'numeric', month: 'short' }))}</button>${isToday ? '' : '<button data-act="go-today" data-k="back">Back to today</button>'}</div></div>
    <div class="doing"><div>${x && (isToday || f.status === 'done') ? `<small>${STATUS[f.status]}</small>` : ''}<h2>${esc(title)}</h2>
      ${time || extra ? `<p>${[time, extra].filter(Boolean).map(v => `<span>${esc(v)}</span>`).join('')}</p>` : ''}</div>
      ${isTask ? `<div class="big-tick c-${x.color}">${tick(x, date).replace('data-k="t', 'data-k="h')}</div>` : ''}</div></section>`;
}
// The next day that has something on it, up to a week ahead.
function comingUp() {
  for (let i = 1; i <= 7; i++) {
    const d = L.addDays(today, i);
    const items = [
      ...L.blocksOn(state, d).map(b => ({ at: b.start, title: b.title, color: b.color, act: 'edit-block', id: b.id })),
      ...L.tasksOn(state, d).map(t => ({ at: L.timeOf(t, d), title: t.title, color: t.color, act: 'edit', id: t.id })),
    ].sort((a, b) => (a.at || '99').localeCompare(b.at || '99'));
    if (!items.length) continue;
    return `<section class="soon-list"><h2>Coming up ${esc(dayName(d) === 'Tomorrow' ? 'tomorrow' : `on ${fmt(d, { weekday: 'long' })}`)}</h2><ul>${items.slice(0, 3).map(x => `<li class="c-${x.color}"><button data-act="${x.act}" data-id="${x.id}" data-d="${d}" data-k="n${x.id}${d}"><i></i><span>${esc(x.title)}</span>${x.at ? `<time>${clock(x.at)}</time>` : ''}</button></li>`).join('')}</ul>
      ${items.length > 3 ? `<button class="link" data-act="day" data-d="${d}" data-k="more">See all ${items.length}</button>` : ''}</section>`;
  }
  return '';
}
function home() {
  const tasks = L.tasksOn(state, date), isToday = date === today;
  const f = L.focusOf(state, date, isToday ? nowMin() : date > today ? -1 : 1440, chosen);
  const timed = [
    ...L.blocksOn(state, date).map(b => ({ at: b.start, html: `<li class="band act${f.id === b.id ? ' on' : ''}"><button data-act="show" data-id="${b.id}" data-k="b${b.id}" aria-pressed="${f.id === b.id}" aria-label="${esc(b.title)}, ${labelOf(b) ? labelOf(b) + ', ' : ''}${clock(b.start)} to ${clock(b.end)}"><span>${esc(b.title)}</span><time>${clock(b.start)}</time></button>${pencilFor(b, 'edit-block', date)}</li>` })),
    ...tasks.filter(t => L.timeOf(t, date)).map(t => ({ at: L.timeOf(t, date), html: taskRow(t, date, { next: t.id === f.id, show: true }) })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const loose = tasks.filter(t => !L.timeOf(t, date));
  let list = timed.map(x => x.html).join('');
  if (loose.length) list += `<li class="band"><h2>Any time</h2></li>${loose.map(t => taskRow(t, date, { next: t.id === f.id, show: true })).join('')}`;
  const title = isToday || Math.abs(L.fromISO(date) - L.fromISO(today)) < 1.5 * 864e5 ? `${dayName(date)} Tasks` : dayName(date);
  const first = !state.tasks.length && !state.blocks.length;
  return hero(f) + sheet(`${isToday ? `${first ? '' : weekCard()}<div class="hello"><p class="muted">${esc(quoteFor(today))}</p>${state.settings.name ? '' : '<button class="link" data-act="name" data-k="name">Add your name</button>'}</div>` : ''}
    <div class="title"><h1>${esc(title)}</h1><a class="link" href="#timetable" data-k="full">View full schedule</a></div>
    ${list ? `<ul class="list">${list}</ul>` : `<div class="empty">${CALM}<p>${first ? 'Add one thing you want to do today.' : 'Nothing planned for this day.'}</p><div class="actions"><button class="pill" data-act="new-task" data-k="first">Add a task</button>${first ? '<button class="pill ghost" data-act="sample" data-k="sample">Show me an example day</button>' : ''}</div></div>`}
    ${isToday ? comingUp() : ''}`);
}

// ---------- Menu, calendar, progress and organise panels ----------
const NAV_ICONS = { home: 'home', timetable: 'week', tasks: 'list', settings: 'gear' };
const menuPanel = () => `<div class="box"><div class="dhead"><h2 id="dialog-title" class="brand"><img src="icons/icon.svg" alt="" width="36" height="36">Dayweave</h2><button class="round" data-act="close" aria-label="Close menu">${icon('close')}</button></div>
  <nav aria-label="Main">${Object.entries(NAV_ICONS).map(([k, i]) => `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}>${icon(i)}${VIEWS[k]}</a>`).join('')}
  <button data-act="cal" data-m="${date}">${icon('calendar')}Calendar</button>
  <button data-act="premium">${icon('star')}Premium<small>Coming soon</small></button>
  <button data-act="tour">${icon('help')}Help</button></nav></div>`;
function calendarPanel(m) {
  const first = `${m.slice(0, 8)}01`, start = L.weekOf(first, state.settings.weekStart)[0];
  const cells = Array.from({ length: 42 }, (_, i) => L.addDays(start, i));
  return `<div class="box"><div class="dhead"><button class="round" data-act="cal" data-m="${L.addDays(first, -1)}" aria-label="Previous month">${icon('left')}</button><h2 id="dialog-title">${esc(fmt(first, { month: 'long', year: 'numeric' }))}</h2><button class="round" data-act="cal" data-m="${L.addDays(first, 31)}" aria-label="Next month">${icon('right')}</button></div>
  <div class="cal">${cells.slice(0, 7).map(d => `<span aria-hidden="true">${esc(fmt(d, { weekday: 'short' }).slice(0, 2))}</span>`).join('')}${cells.map(d => `<button data-act="pick" data-d="${d}" class="${d.slice(0, 7) === first.slice(0, 7) ? '' : 'out'}${L.tasksOn(state, d).length ? ' has' : ''}" aria-label="${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}" ${d === date ? 'aria-current="date"' : ''}>${L.fromISO(d).getDate()}</button>`).join('')}</div>
  <div class="dfoot"><button class="pill ghost" data-act="close">Close</button><button class="pill primary" data-act="pick" data-d="${today}">Go to today</button></div></div>`;
}
function statsPanel() {
  const week = view === 'timetable' || view === 'home' ? L.weekOf(date, state.settings.weekStart) : thisWeek(), p = L.progress(state, week);
  return `<div class="box">${head('This week')}<p class="big">${p.percent}%</p><p class="muted">${p.total ? `${p.done} completed, ${p.total - p.done} remaining` : 'No tasks this week yet'}</p>
  <div class="bars">${week.map(d => { const q = L.progress(state, [d]); return `<div class="${d === today ? 'on' : ''}"><i><b style="height:${q.percent}%"></b></i><span>${esc(fmt(d, { weekday: 'short' }).slice(0, 2))}</span><span class="sr">${q.done} of ${q.total} done</span></div>`; }).join('')}</div></div>`;
}
function noticesPanel() {
  const list = alerts(), s = state.settings, on = s.reminders || s.remindBlocks;
  const row = n => (n.kind === 'late'
    ? `<button class="choice" data-act="reset"><b>${plural(n.count, 'unfinished task')} from earlier days</b><span>Choose what to do with ${n.count === 1 ? 'it' : 'them'}</span></button>`
    : `<button class="choice" data-act="show" data-id="${n.id}" data-d="${today}"><b>${esc(n.title)}</b><span>${{ missed: 'Not finished yet, planned for', now: 'On now, started at', soon: 'Coming up at' }[n.when]} ${clock(n.time)}</span></button>`);
  return `<div class="box">${head('Notifications')}${list.length ? `<div class="choices plain">${list.map(row).join('')}</div>` : '<p class="muted">Nothing needs your attention right now.</p>'}
    <a class="link" href="#settings">Reminders are ${on ? 'on' : 'off'}. Change this in Settings</a></div>`;
}
function resetPanel() {
  const last = L.addDays(thisWeek()[0], -7), p = L.progress(state, L.weekOf(last, state.settings.weekStart)), late = L.overdue(state, today).length, it = late === 1 ? 'it' : 'them';
  return `<div class="box">${head('Start a new week')}
    <p>${p.total ? `Last week you completed ${p.done} of ${plural(p.total, 'task')}. ` : ''}${late ? `You have ${plural(late, 'unfinished task')} from earlier days.` : 'Nothing is left over from earlier days, so you are ready to go.'}</p>
    ${late ? `<div class="choices"><button class="choice" data-act="late-move"><b>Bring ${it} to today</b><span>Then plan ${it} into your week</span></button>
    <button class="choice" data-act="late-free"><b>Keep ${it} without a date</b><span>Find ${it} under No date yet in Tasks</span></button>
    <button class="choice" data-act="close"><b>Change nothing</b><span>Leave ${it} on the earlier day${late === 1 ? '' : 's'}</span></button></div>` : ''}
    <p class="muted">Nothing is deleted. Finished tasks stay in your history, and your routines and progress start fresh each week by themselves.</p></div>`;
}
const planDate = () => (view === 'home' || view === 'timetable') && date > today ? date : today;
const leftToday = () => state.tasks.filter(t => t.repeat === 'none' && t.date === today && !L.isDone(t));
function organisePanel() {
  const d = planDate(), loose = L.tasksOn(state, d).filter(t => !L.timeOf(t, d) && !L.isDone(t, d)).length, late = L.overdue(state, today).length, left = leftToday().length;
  const row = (act, title, text, on) => `<button class="choice" data-act="${act}" ${on ? '' : 'disabled'}><b>${title}</b><span>${text}</span></button>`;
  return `<div class="box">${head('Organise')}<div class="choices">
  ${row('plan', d === today ? 'Plan my day' : `Plan ${esc(dayName(d))}`, loose ? `Find a free time for ${plural(loose, 'task')}` : 'No tasks are waiting for a time', loose)}
  ${row('late-move', 'Bring unfinished tasks to today', late ? `${plural(late, 'task')} left from earlier days` : 'Nothing left from earlier days', late)}
  ${row('push', 'Move the rest of today to tomorrow', left ? `${plural(left, 'unfinished task')}` : 'Nothing left to move', left)}</div></div>`;
}

// ---------- Timetable ----------
const HOUR = 60;
const chips = (act, list, cur) => `<div class="chips" role="group" aria-label="Show">${list.map(([k, n]) => `<button data-act="${act}" data-v="${k}" data-k="${act}${k}" aria-pressed="${cur === k}">${n}</button>`).join('')}</div>`;
const rangeChips = () => chips('range', [['day', 'Day'], ['week', 'Week']], range);
// The whole week as a list, because seven columns do not fit on a phone.
function weekList() {
  return topbar() + sheet(`${rangeChips()}<h1>Your week</h1>${L.weekOf(date, state.settings.weekStart).map(d => {
    const items = [
      ...L.blocksOn(state, d).map(b => ({ at: b.start, title: b.title, color: b.color, act: 'edit-block', id: b.id, sub: `${labelOf(b) ? `${labelOf(b)}, ` : ''}${clock(b.start)} to ${clock(b.end)}` })),
      ...L.tasksOn(state, d).filter(t => L.timeOf(t, d)).map(t => ({ at: L.timeOf(t, d), title: t.title, color: t.color, act: 'edit', id: t.id, sub: `Task, ${clock(L.timeOf(t, d))}`, done: L.isDone(t, d) })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    return `<section class="wday${d === today ? ' today' : ''}"><button class="wdate" data-act="open-day" data-d="${d}" data-k="w${d}" aria-label="Open ${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}"><b>${L.fromISO(d).getDate()}</b><span>${esc(fmt(d, { weekday: 'short' }))}</span></button>
      <div>${items.map(x => `<button class="witem c-${x.color}${x.act === 'edit' ? ' is-task' : ''}${x.done ? ' is-done' : ''}" data-act="${x.act}" data-id="${x.id}" data-d="${d}" data-k="n${x.id}${d}"><b>${esc(x.title)}</b><span>${esc(x.sub)}</span></button>`).join('') || '<p class="muted">Free</p>'}</div></section>`;
  }).join('')}`);
}
function timetable() {
  if (range === 'week' && !wide.matches) return weekList();
  const days = wide.matches ? L.weekOf(date, state.settings.weekStart) : [date];
  const perDay = days.map(d => [
    ...L.blocksOn(state, d).map(b => ({ s: L.toMin(b.start), e: L.toMin(b.end), b })),
    ...L.tasksOn(state, d).filter(t => L.timeOf(t, d)).map(t => { const s = L.toMin(L.timeOf(t, d)); return { s, e: s + Math.max(30, t.mins), t }; }),
  ]);
  const all = perDay.flat();
  const from = Math.floor(Math.min(L.toMin(state.settings.dayStart), ...all.map(x => x.s)) / 60);
  const to = Math.min(24, Math.ceil(Math.max(L.toMin(state.settings.dayEnd), ...all.map(x => x.e)) / 60));
  const y = m => ((m - from * 60) / 60) * HOUR;
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const column = (d, items) => `<div class="col${d === today ? ' today' : ''}" data-act="slot" data-d="${d}" data-from="${from}">
    ${L.lanes(items).map(x => {
      const pos = `top:${y(x.s)}px;height:${y(Math.min(x.e, to * 60)) - y(x.s) - 3}px;left:${(100 * x.lane) / x.lanes}%;width:calc(${100 / x.lanes}% - 3px)`;
      return x.b
        ? `<button class="ev c-${x.b.color}" style="${pos}" data-act="edit-block" data-id="${x.b.id}" data-k="b${x.b.id}${d}"><b>${esc(x.b.title)}</b>${x.e - x.s >= 45 ? `<span>${labelOf(x.b) ? `${labelOf(x.b)}, ` : ''}${clock(x.b.start)} to ${clock(x.b.end)}</span>` : ''}</button>`
        : `<button class="ev is-task c-${x.t.color}${L.isDone(x.t, d) ? ' is-done' : ''}" style="${pos}" data-act="edit" data-id="${x.t.id}" data-d="${d}" data-k="e${x.t.id}${d}"><b>${esc(x.t.title)}</b>${x.e - x.s >= 45 ? `<span>${clock(L.timeOf(x.t, d))}</span>` : ''}</button>`;
    }).join('')}
    ${d === today && nowMin() >= from * 60 && nowMin() < to * 60 ? `<i class="now" style="top:${y(nowMin())}px"></i>` : ''}</div>`;
  return topbar() + sheet(`${wide.matches ? '' : rangeChips()}<h1>${wide.matches ? 'Your week' : esc(dayName(date))}</h1><div class="pad">
    ${all.length ? '' : '<p class="muted">Add the fixed parts of your week, like classes or work. Plan my day fits your tasks around them.</p>'}
    <div class="grid" style="--n:${days.length};--h:${hours.length * HOUR}px">
      <div class="hours" aria-hidden="true">${hours.map(h => `<span>${clock(L.toTime(h * 60))}</span>`).join('')}</div>${days.map((d, i) => column(d, perDay[i])).join('')}</div></div>`);
}

// ---------- Tasks ----------
const REPEAT_TEXT = { daily: 'Every day', weekdays: 'Every weekday' };
function tasksView() {
  const shown = state.tasks.filter(t => L.matches(t, filter, today));
  const once = shown.filter(t => t.repeat === 'none');
  const group = (title, items, row = t => taskRow(t, t.date, { pencil: true })) => (items.length ? `<div class="band"><h2>${esc(title)}</h2></div><ul class="list">${items.map(row).join('')}</ul>` : '');
  const dated = once.filter(t => t.date).sort((a, b) => a.date.localeCompare(b.date) || L.byTime(a.date)(a, b));
  const earlier = dated.filter(t => t.date < today), past = t => taskRow(t, t.date, { pencil: true, when: fmt(t.date, { weekday: 'short', day: 'numeric', month: 'short' }) });
  const dates = [...new Set(dated.filter(t => t.date >= today).map(t => t.date))];
  let html = group('Earlier', earlier.filter(t => !L.isDone(t)), past);
  html += dates.map(d => group(dayName(d), dated.filter(t => t.date === d))).join('');
  html += group('No date yet', once.filter(t => !t.date).sort((a, b) => b.important - a.important || a.created - b.created));
  html += group('Routines', shown.filter(t => t.repeat !== 'none'), t => {
    const when = t.repeat === 'weekly' ? `Every ${fmt(t.date, { weekday: 'long' })}` : REPEAT_TEXT[t.repeat];
    return L.occursOn(t, today) ? taskRow(t, today, { when, pencil: true }) : `<li class="row c-${t.color}"><span class="tick off"><i></i></span><button class="body" data-act="edit" data-id="${t.id}" data-d="${today}" data-k="e${t.id}${today}"><span class="name">${esc(t.title)}</span><span class="sub">${esc(when)}, not today</span><span class="side">${icon('edit')}</span></button></li>`;
  });
  html += group('Finished earlier', earlier.filter(t => L.isDone(t)).reverse(), past);
  const none = { all: 'No tasks here yet.', pending: 'Nothing left to do. Enjoy it!', done: 'Finished tasks will show up here.' };
  return topbar() + sheet(`${state.tasks.length ? weekCard() : ''}${chips('filter', [['all', 'All'], ['pending', 'Pending'], ['done', 'Completed']], filter)}
  ${html || `<div class="empty">${CALM}<p>${none[state.tasks.length ? filter : 'all']}</p><div class="actions"><button class="pill" data-act="new-task" data-k="first">Add a task</button></div></div>`}`);
}

// ---------- Settings ----------
function settings() {
  const s = state.settings;
  const opt = (v, n, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${n}</option>`;
  const canNotify = 'Notification' in window;
  const check = (key, title, note) => `<label class="check"><span>${title}<small>${note}</small></span><input type="checkbox" class="switch" data-set="${key}" data-k="s-${key}" ${s[key] ? 'checked' : ''} ${canNotify ? '' : 'disabled'}></label>`;
  return topbar() + sheet(`<div class="pad settings">
  <section><h2 class="sr">Profile</h2><div class="who">${avatar()}<div><b>${esc(s.name) || 'Your name'}</b><span class="muted">Profile saved on this device</span></div><button class="pill ghost" data-act="name" data-k="name">${s.name ? 'Edit' : 'Add'}</button></div></section>
  <section><h2>Notifications</h2>
    ${check('reminders', 'Remind me about tasks', canNotify ? 'Works while Dayweave is open' : 'This browser does not support notifications')}
    ${check('remindBlocks', 'Remind me about activities', 'Classes, work and the rest of your timetable')}
    <label>When to remind me<select data-set="lead" data-k="s-lead" ${s.reminders || s.remindBlocks ? '' : 'disabled'}>${L.LEADS.map(m => opt(m, m ? (m === 60 ? '1 hour before' : `${m} minutes before`) : 'At the start', s.lead)).join('')}</select></label></section>
  <section><h2>Appearance</h2>
    <label>Theme<select data-set="theme" data-k="s-theme">${opt('light', 'Light', s.theme)}${opt('dark', 'Dark', s.theme)}</select></label></section>
  <section><h2>Weekly Reset</h2><p class="muted">Begin a new week and decide what happens to unfinished tasks. Your history is always kept.</p>
    <label>Week starts on<select data-set="weekStart" data-k="s-week">${opt(0, 'Sunday', s.weekStart)}${opt(1, 'Monday', s.weekStart)}</select></label>
    <div class="actions"><button class="pill" data-act="reset" data-k="reset">Start a new week</button></div></section>
  <section><h2>Planning hours</h2>
    <label>Plan from<input type="time" required data-set="dayStart" data-k="s-from" value="${s.dayStart}"></label>
    <label>Plan until<input type="time" required data-set="dayEnd" data-k="s-to" value="${s.dayEnd}"></label></section>
  <section><h2>Data &amp; Privacy</h2><p class="muted">Your plan stays on this device and is not sent anywhere. Clearing your browser data deletes it, so save a backup now and then.</p>
    <div class="actions"><button class="pill" data-act="export" data-k="exp">Save a backup</button><button class="pill ghost" data-act="import" data-k="imp">Restore a backup</button><button class="pill danger" data-act="wipe" data-k="wipe">Delete everything</button></div>
    <input type="file" id="file" accept="application/json,.json" hidden></section>
  <section><h2>Premium <span class="soon">Coming soon</span></h2><p class="muted">AI planning help and sync between devices.</p><div class="actions"><button class="pill ghost" data-act="premium" data-k="prem">See what is planned</button></div></section>
  <section><h2>About Dayweave</h2><p class="muted">Dayweave brings your timetable, tasks and routines into one day. Version 1.3.</p><div class="actions"><button class="pill ghost" data-act="tour" data-k="tour">Show me around</button>${installPrompt ? '<button class="pill" data-act="install" data-k="inst">Install Dayweave</button>' : ''}</div></section>
  <section><button class="pill ghost logout" data-act="logout" data-k="logout">${icon('out')}Log Out</button></section></div>`);
}
const avatar = () => `<span class="avatar" aria-hidden="true">${esc([...state.settings.name][0]?.toUpperCase() ?? '') || icon('user')}</span>`;
function welcome() {
  const { name } = state.settings;
  return `<div class="welcome"><img src="icons/icon.svg" alt="" width="96" height="96"><h1>Welcome back${name ? `, ${esc(name)}` : ''}</h1>
    <p>You are logged out. Your plan is still saved on this device.</p><button class="pill primary" data-act="login" data-k="login">Log in</button>
    <small>There is no password yet, so anyone using this device can log in.</small></div>`;
}

// ---------- Bottom bar ----------
// Built once, so the raised tab can slide between items while the page behind it changes.
function buildNav() {
  const link = k => `<a href="#${k}" data-nav="${k}">${icon(NAV_ICONS[k])}<span class="sr">${VIEWS[k]}</span></a>`;
  $('#nav').innerHTML = `<div class="track" aria-hidden="true"><div class="lane"><svg class="hump" width="1" height="64" fill="none">
      <defs><linearGradient id="edge" gradientUnits="userSpaceOnUse" x1="-58" x2="330" y1="0" y2="0"><stop stop-color="#36c2db" stop-opacity="0"/><stop offset=".09" stop-color="#36c2db"/><stop offset=".32" stop-color="#36c2db"/><stop offset="1" stop-color="#36c2db" stop-opacity="0"/></linearGradient></defs>
      <path fill="#0f0f10" d="M-54 65C-37 65-31 54-30 34A30 30 0 0 1 30 34C31 54 37 65 54 65z"/>
      <path stroke="url(#edge)" stroke-width="2.500" d="M-54 62.500C-37 62.500-31 53-30 34A30 30 0 0 1 30 34C31 53 37 62.500 54 62.500H400"/></svg></div></div>
    <button class="mark" data-act="go-today" aria-label="Dayweave, go to today"><img src="icons/icon.svg" alt="" width="52" height="52"></button>
    ${link('home')}${link('timetable')}<button data-act="new-task" id="create">${icon('plus')}</button>${link('tasks')}${link('settings')}`;
}
function updateNav(late) {
  const nav = $('#nav'), keys = ['home', 'timetable', '', 'tasks', 'settings'], block = view === 'timetable';
  nav.style.setProperty('--i', keys.indexOf(view));
  for (const a of nav.querySelectorAll('a')) {
    const on = a.dataset.nav === view;
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    if (a.dataset.nav === 'tasks') { a.classList.toggle('dot', late > 0); a.setAttribute('aria-label', `Tasks${late ? `, ${plural(late, 'task')} left from earlier` : ''}`); }
  }
  $('#create').dataset.act = block ? 'new-block' : 'new-task';
  $('#create').setAttribute('aria-label', block ? 'Create an activity' : 'Create a task');
}

// ---------- Rendering ----------
function render() {
  const focus = document.activeElement?.dataset?.k;
  document.documentElement.dataset.theme = state.settings.theme;
  document.body.dataset.view = view;
  const out = state.settings.signedOut, late = L.overdue(state, today).length;
  document.body.classList.toggle('out', out);
  $('#nav').hidden = out;
  $('#view').innerHTML = out ? welcome() : { home, timetable, tasks: tasksView, settings }[view]();
  $('#fabs').innerHTML = out || view === 'settings' ? '' : `<div class="col-w"><button class="fab move" data-act="organise" data-k="org" aria-label="Organise${late ? `, ${plural(late, 'task')} left from earlier` : ''}">${icon('move')}${late ? `<i>${late}</i>` : ''}</button></div>`;
  updateNav(late);
  strip();
  document.title = view === 'home' ? 'Dayweave' : `${VIEWS[view]} | Dayweave`;
  popped = null;
  if (focus && !$('#dialog').open) document.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}
function route() {
  const k = location.hash.slice(1);
  view = Object.hasOwn(VIEWS, k) ? k : 'home';
  render();
  scrollTo(0, 0);
}

// ---------- Dialogs ----------
function openDialog(html, cls = '') {
  const d = $('#dialog');
  d.className = cls;
  d.innerHTML = html;
  if (!d.open) d.showModal();
}
const closeDialog = () => $('#dialog').close();
const ask = (o, fn) => { onConfirm = fn; openDialog(confirmBox(o)); };

// ---------- Weavy's tour ----------
const TOURED = 'dayweave:tour';
// The picture step needs a task with a circle. Without one, an example is shown for that step and never saved.
function example(show) {
  if (show && !ownPlan && L.focusOf(state, today, nowMin(), null).kind !== 'task') {
    ownPlan = state;
    state = sampleDay(state, today);
    chosen = 'example-2';
    render();
  } else if (!show && ownPlan) {
    state = ownPlan;
    ownPlan = chosen = null;
    render();
  }
  return ownPlan ? 'Just an example.' : '';
}
function tour() {
  try { localStorage.setItem(TOURED, '1'); } catch { /* storage is blocked */ }
  clearTimeout(moveOn);
  if ($('#dialog').open) closeDialog();
  date = today; chosen = null; view = 'home';
  history.replaceState(null, '', '#home');
  toast('');
  render();
  scrollTo(0, 0);
  startTour({ isNew: !state.tasks.length && !state.blocks.length, step: example, end: () => example(false) });
}
// Only someone with nothing saved is greeted, once, after the opening screen has finished.
function greet() {
  try { if (!loaded.isNew || localStorage.getItem(TOURED)) return; } catch { return; }
  const splash = $('#splash');
  if (!splash || document.documentElement.classList.contains('opened')) return tour();
  new Image().src = 'images/weavy-wave.webp'; // ready by the time the intro ends
  new MutationObserver((_, watch) => { if (!splash.isConnected) { watch.disconnect(); tour(); } }).observe(document.body, { childList: true });
}

// Puts one activity in the picture on Home. The list, the bell and reminders all come through here.
function showItem(id, d) {
  clearTimeout(moveOn);
  date = d; chosen = id;
  if (view === 'home') { render(); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } else location.hash = 'home';
}

const actions = {
  menu: () => openDialog(menuPanel(), 'drawer'),
  cal: e => openDialog(calendarPanel(e.dataset.m)),
  pick: e => {
    date = e.dataset.d; chosen = null; closeDialog();
    if (view === 'home' || view === 'timetable') { render(); scrollTo(0, 0); } else location.hash = 'home';
  },
  show: e => { closeDialog(); showItem(e.dataset.id, e.dataset.d ?? date); },
  stats: () => openDialog(statsPanel()),
  organise: () => openDialog(organisePanel()),
  day: e => { date = e.dataset.d; chosen = null; render(); if (view === 'home') scrollTo(0, 0); },
  range: e => { range = e.dataset.v; render(); },
  'open-day': e => { date = e.dataset.d; range = 'day'; render(); scrollTo(0, 0); },
  'go-today': () => { date = today; chosen = null; if (view === 'home') { render(); scrollTo({ top: 0, behavior: 'smooth' }); } else location.hash = 'home'; },
  notices: () => {
    const html = noticesPanel();
    seen = alerts().map(n => n.key);
    try { localStorage.setItem(SEEN, JSON.stringify(seen)); } catch { /* the dot simply comes back */ }
    render();
    openDialog(html);
  },
  reset: () => openDialog(resetPanel()),
  'late-free': () => {
    const ids = new Set(L.overdue(state, today).map(t => t.id));
    closeDialog();
    commit({ ...state, tasks: state.tasks.map(t => (ids.has(t.id) ? { ...t, date: '', time: '', times: {} } : t)) }, `${plural(ids.size, 'task')} kept without a date`);
  },
  name: () => openDialog(nameForm(state.settings.name)),
  logout: () => { commit({ ...state, settings: { ...state.settings, signedOut: true } }); scrollTo(0, 0); $('[data-act=login]').focus(); },
  login: () => { date = today; state = { ...state, settings: { ...state.settings, signedOut: false } }; if (location.hash.slice(1) && view !== 'home') location.hash = 'home'; commit(state); },
  filter: e => { filter = e.dataset.v; render(); },
  tick: e => {
    const { id, d } = e.dataset, t = L.tap(state.tasks.find(x => x.id === id), d);
    if (L.isDone(t, d)) popped = id + d;
    if (view === 'home') {
      // Show what was just ticked, then move on once it is finished.
      chosen = id;
      clearTimeout(moveOn);
      if (L.isDone(t, d)) moveOn = setTimeout(() => { if (chosen === id) { chosen = null; if (view === 'home') render(); } }, 1400);
    }
    commit(patchTask(id, () => t), L.isDone(t, d) ? `Finished ${t.title}` : '');
  },
  plan: () => {
    const d = planDate(), { placed, unplaced } = L.planDay(state, d, d === today ? nowMin() : null);
    closeDialog();
    if (!placed.length) return toast('No free time left that fits these tasks. Try a shorter length or a later finish in Settings.');
    const at = new Map(placed.map(p => [p.id, p.time]));
    commit({ ...state, tasks: state.tasks.map(t => (at.has(t.id) ? { ...t, times: { ...t.times, [d]: at.get(t.id) } } : t)) },
      `Planned ${plural(placed.length, 'task')}${unplaced.length ? `. ${unplaced.length} did not fit` : ''}`);
  },
  push: () => {
    const ids = new Set(leftToday().map(t => t.id)), to = L.addDays(today, 1);
    closeDialog();
    commit({ ...state, tasks: state.tasks.map(t => (ids.has(t.id) ? { ...t, date: to, time: L.timeOf(t, today), times: {} } : t)) }, `Moved ${plural(ids.size, 'task')} to tomorrow`);
  },
  'late-move': () => {
    const ids = new Set(L.overdue(state, today).map(t => t.id));
    closeDialog();
    commit({ ...state, tasks: state.tasks.map(t => (ids.has(t.id) ? { ...t, date: today, time: '', times: {} } : t)) }, `Moved ${plural(ids.size, 'task')} to today`);
  },
  'new-task': () => openDialog(taskForm(null, view === 'home' ? date : today)),
  edit: e => openDialog(taskForm(state.tasks.find(t => t.id === e.dataset.id), e.dataset.d)),
  'new-block': () => openDialog(blockForm(null, date)),
  'edit-block': e => openDialog(blockForm(state.blocks.find(b => b.id === e.dataset.id), date)),
  slot: (e, ev) => {
    const min = e.dataset.from * 60 + Math.floor((ev.clientY - e.getBoundingClientRect().top) / (HOUR / 2)) * 30;
    openDialog(blockForm(null, e.dataset.d, L.toTime(Math.max(0, Math.min(min, 23 * 60)))));
  },
  'delete-task': e => { const t = state.tasks.find(x => x.id === e.dataset.id); closeDialog(); commit({ ...state, tasks: state.tasks.filter(x => x !== t) }, `Deleted ${t.title}`); },
  'delete-block': e => { const b = state.blocks.find(x => x.id === e.dataset.id); closeDialog(); commit({ ...state, blocks: state.blocks.filter(x => x !== b) }, `Deleted ${b.title}`); },
  close: closeDialog,
  confirm: () => { closeDialog(); onConfirm?.(); onConfirm = null; },
  undo: () => { if (undoState) commit(undoState); },
  sample: () => commit(sampleDay(state, today), 'Added an example day'),
  premium: () => openDialog(premiumInfo()),
  tour,
  'tour-next': nextStep,
  'tour-end': endTour,
  'tour-add': () => { endTour(); actions['new-task'](); },
  'tour-sample': () => { endTour(); actions.sample(); },
  install: async () => { installPrompt?.prompt(); await installPrompt?.userChoice; installPrompt = null; render(); },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    a.download = `dayweave-backup-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('Backup saved to your downloads');
  },
  import: () => $('#file').click(),
  wipe: () => ask({ title: 'Delete everything?', text: 'This removes all your tasks, routines, timetable and settings from this device.', yes: 'Delete everything', danger: true },
    () => { date = today; seen = []; forget(); commit(L.emptyState(), 'Deleted everything'); }),
};
document.addEventListener('click', ev => {
  if (ev.target.id === 'dialog' || ev.target.closest('#dialog a')) closeDialog();
  const e = ev.target.closest('[data-act]');
  if (e) actions[e.dataset.act](e, ev);
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const form = ev.target, isTask = form.id === 'task-form';
  if (form.id === 'name-form') { closeDialog(); return commit({ ...state, settings: { ...state.settings, name: form.elements.name.value.trim() } }, 'Saved your name'); }
  const list = isTask ? 'tasks' : 'blocks';
  const old = state[list].find(x => x.id === form.dataset.id);
  const item = isTask ? readTask(form, old, today, form.dataset.day) : readBlock(form, old);
  if (!item) return;
  closeDialog();
  commit({ ...state, [list]: put(state[list], item) }, old ? 'Saved changes' : `Added ${item.title}`);
});
document.addEventListener('change', async ev => {
  const el = ev.target, key = el.dataset.set;
  if (el.form?.id === 'block-form') {
    if (el.name === 'when') el.form.dataset.when = el.value;
    // Picking a label also picks its usual colour, which can still be changed.
    const usual = { study: 'blue', work: 'gold', class: 'violet', exercise: 'teal', free: 'green' }[el.name === 'label' && el.value];
    if (usual) el.form.querySelector(`[name=color][value=${usual}]`).checked = true;
    return;
  }
  if (el.id === 'file' && el.files[0]) {
    const file = el.files[0];
    let next = null, problem = 'That backup is too big to open.';
    // The size is checked first, so a huge file is never read.
    if (file.size <= L.MAX_BACKUP) {
      try { ({ state: next, problem } = L.readBackup(await file.text())); } catch { problem = 'That file could not be read.'; }
    }
    el.value = '';
    if (!next) return toast(problem);
    return ask({ title: 'Restore this backup?', text: `It has ${plural(next.tasks.length, 'task')} and ${plural(next.blocks.length, 'timetable block')}. It replaces what is here now.`, yes: 'Restore backup' },
      () => commit(next, 'Restored your backup'));
  }
  if (!key) return;
  let value = el.type === 'checkbox' ? el.checked : key === 'weekStart' || key === 'lead' ? +el.value : el.value.trim();
  if ((key === 'reminders' || key === 'remindBlocks') && value && (await Notification.requestPermission()) !== 'granted') {
    value = false;
    setTimeout(() => toast('Notifications are blocked. Allow them in your browser settings first.'));
  }
  const next = { ...state.settings, [key]: value };
  if (!next.dayStart || !next.dayEnd || next.dayEnd <= next.dayStart) { render(); return toast('The finish time must be after the start time.'); }
  commit({ ...state, settings: next });
});

// Swipe the week strip to change week.
let swipeX = null;
document.addEventListener('touchstart', ev => { swipeX = ev.target.closest('.days') ? ev.touches[0].clientX : null; }, { passive: true });
document.addEventListener('touchend', ev => {
  const dx = swipeX === null ? 0 : ev.changedTouches[0].clientX - swipeX;
  if (Math.abs(dx) > 50) { date = L.addDays(date, dx < 0 ? 7 : -7); render(); }
});

// ---------- Clock, reminders, other tabs ----------
let lastCheck = nowMin();
setInterval(() => {
  const real = L.toISO(new Date()), now = nowMin();
  if (real !== today) { if (date === today) { date = real; chosen = null; } today = real; lastCheck = -1; }
  if (now === lastCheck) return;
  if (!ownPlan && !state.settings.signedOut && window.Notification?.permission === 'granted') {
    for (const x of L.remindersDue(state, today, lastCheck, now)) {
      navigator.serviceWorker?.getRegistration().then(r => r?.showNotification(x.title, { body: `Planned for ${clock(x.time)}`, icon: 'icons/icon-192.png', tag: x.id + today, data: { id: x.id } }));
    }
  }
  // When the next thing begins, the picture follows it.
  if (date === today && chosen && now > lastCheck) {
    const auto = m => L.focusOf(state, today, m).id;
    if (auto(now) !== auto(lastCheck)) chosen = null;
  }
  lastCheck = now;
  if (view === 'home' || view === 'timetable') render();
}, 15000);
onOtherTab(() => { if (ownPlan) ownPlan = load().state; else state = load().state; toast(''); render(); });
addEventListener('hashchange', () => { endTour(); route(); });
wide.addEventListener('change', render);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (view === 'settings') render(); });
// A tapped reminder opens its activity, whether Dayweave was already open or not.
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.show && !state.settings.signedOut) { endTour(); if ($('#dialog').open) closeDialog(); showItem(e.data.show, today); } });
const asked = new URLSearchParams(location.search).get('show');
if (asked) { chosen = asked; history.replaceState(null, '', location.pathname + '#home'); }
// The picture runs under the phone's clock, so the dark strip there only appears after scrolling past it.
const strip = () => document.body.classList.toggle('past', scrollY > ($('.hero')?.offsetHeight ?? 0) - 90);
addEventListener('scroll', strip, { passive: true });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
buildNav();
route();
if (loaded.problem) toast(loaded.problem);
greet();
