import * as L from './logic.js';
import { icon } from './icons.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COLOR_NAMES = { blue: 'Blue', gold: 'Orange', teal: 'Cyan', coral: 'Pink', violet: 'Lavender', green: 'Green', grey: 'Grey' };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const head = title => `<div class="dhead"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="round" data-act="close" aria-label="Close">${icon('close')}</button></div>`;
const colors = cur => `<fieldset class="colors"><legend>Colour</legend>${L.COLORS.map(c =>
  `<label class="c-${c}"><input type="radio" name="color" value="${c}" ${c === cur ? 'checked' : ''}><span class="sr">${COLOR_NAMES[c]}</span></label>`).join('')}</fieldset>`;
const foot = (kind, item) => `<div class="dfoot">${item ? `<button type="button" class="pill danger" data-act="delete-${kind}" data-id="${item.id}">Delete</button>` : ''}<button class="pill primary">${item ? 'Save changes' : kind === 'task' ? 'Add task' : 'Add activity'}</button></div>`;

export function taskForm(t, date) {
  const v = t ?? { title: '', note: '', date, mins: 30, color: 'teal', repeat: 'none', goal: 1, unit: '' };
  const time = t ? (t.repeat === 'none' ? L.timeOf(t, t.date) : t.time) : '';
  const lengths = [...new Set([5, 10, 15, 30, 45, 60, 90, 120, 180, 240, v.mins])].sort((a, b) => a - b);
  const len = m => (m < 60 ? `${m} minutes` : `${m / 60 === 1 ? '1 hour' : `${+(m / 60).toFixed(2)} hours`}`);
  return `<form id="task-form" data-id="${t?.id ?? ''}" data-day="${date}">${head(t ? 'Edit task' : 'New task')}
    <label>What do you want to do?<input name="title" required maxlength="200" value="${esc(v.title)}" autocomplete="off" autofocus></label>
    <div class="two"><label>Date<input type="date" name="date" value="${v.date}"></label><label>Time<input type="time" name="time" value="${time}"></label></div>
    <div class="two"><label>Length<select name="mins">${lengths.map(m => `<option value="${m}" ${m === v.mins ? 'selected' : ''}>${len(m)}</option>`).join('')}</select></label>
    <label>Repeat<select name="repeat">${[['none', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week']].map(([k, n]) => `<option value="${k}" ${k === v.repeat ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    ${colors(v.color)}
    <label class="check"><span>Important<small>Planned first and shown in pink</small></span><input type="checkbox" class="switch" name="important" ${v.important ? 'checked' : ''}></label>
    <details ${v.goal > 1 || v.note ? 'open' : ''}><summary>Counting and notes</summary>
    <div class="two"><label>Times to finish it<input type="number" name="goal" min="1" max="99" required value="${v.goal}"></label><label>Counted in<input name="unit" maxlength="20" value="${esc(v.unit)}" placeholder="glasses, pages"></label></div>
    ${v.goal > 1 && t ? `<label>Done so far<input type="number" name="count" min="0" max="99" required value="${L.countOf(t, date)}"></label>` : ''}
    <label>Note<textarea name="note" rows="3" maxlength="2000">${esc(v.note)}</textarea></label></details>
    ${foot('task', t)}</form>`;
}
export function readTask(form, old, today, day) {
  const f = Object.fromEntries(new FormData(form)), once = f.repeat === 'none';
  const shown = old && (old.repeat === 'none' ? L.timeOf(old, old.date) : old.time);
  // Planned times belong to single days: keep them only while a routine's own time is unchanged.
  const times = old && !once && old.repeat !== 'none' && f.time === shown ? old.times : {};
  const done = { ...old?.done };
  if (old && f.count !== undefined) done[L.doneKey(old, day)] = Math.min(+f.count, +f.goal);
  return L.cleanTask({
    ...f, id: old?.id ?? newId(), date: f.date || (f.time || !once ? today : ''),
    mins: +f.mins, goal: +f.goal, important: f.important === 'on',
    done, times, created: old?.created ?? Date.now(),
  });
}
export function blockForm(b, date, start = '09:00') {
  const v = b ?? { title: '', label: '', date: '', days: [L.weekday(date)], start, end: L.toTime(Math.min(L.toMin(start) + 60, 1439)), color: 'violet' };
  const names = L.weekOf('2026-12-28', 0).map(d => [L.weekday(d), L.fromISO(d).toLocaleDateString(undefined, { weekday: 'short' })]);
  return `<form id="block-form" data-id="${b?.id ?? ''}" data-when="${v.date ? 'once' : 'weekly'}">${head(b ? 'Edit activity' : 'New activity')}
    <label>What is it?<input name="title" required maxlength="100" value="${esc(v.title)}" placeholder="Database class" autocomplete="off" autofocus></label>
    <div class="two"><label>Label<select name="label"><option value="">None</option>${Object.entries(L.LABELS).map(([k, n]) => `<option value="${k}" ${k === v.label ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Happens<select name="when"><option value="weekly">Every week</option><option value="once" ${v.date ? 'selected' : ''}>On one date</option></select></label></div>
    <label class="once">Date<input type="date" name="date" value="${v.date || date}"></label>
    <fieldset class="pickdays"><legend>Every week on</legend>${names.map(([d, n]) => `<label><input type="checkbox" name="days" value="${d}" ${(v.days.length ? v.days : [L.weekday(v.date || date)]).includes(d) ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}</fieldset>
    <div class="two"><label>Starts<input type="time" name="start" required value="${v.start}"></label><label>Ends<input type="time" name="end" required value="${v.end}"></label></div>
    ${colors(v.color)}<p class="error" role="alert"></p>${foot('block', b)}</form>`;
}
export function readBlock(form, old) {
  const data = new FormData(form), f = Object.fromEntries(data), days = data.getAll('days').map(Number);
  if (f.when !== 'once') f.date = '';
  const problem = f.when === 'once' && !f.date ? 'Choose a date.' : f.when !== 'once' && !days.length ? 'Choose at least one day.' : f.end <= f.start ? 'The end time must be after the start time.' : !f.title.trim() ? 'Give the activity a name.' : '';
  form.querySelector('.error').textContent = problem;
  return problem ? null : L.cleanBlock({ ...f, days, id: old?.id ?? newId() });
}
export const nameForm = name => `<form id="name-form">${head('Your profile')}<label>Your name<input name="name" maxlength="40" value="${esc(name)}" autocomplete="given-name" autofocus></label><p class="muted">Used to greet you. It is saved on this device only.</p><div class="dfoot"><button class="pill primary">Save</button></div></form>`;
export const confirmBox = ({ title, text, yes, danger }) => `<div class="box">${head(title)}<p>${esc(text)}</p><div class="dfoot"><button class="pill ghost" data-act="close">Cancel</button><button class="pill ${danger ? 'danger' : 'primary'}" data-act="confirm">${esc(yes)}</button></div></div>`;
export const premiumInfo = () => `<div class="box">${head('Premium is coming later')}
  <p>These are ideas we are still shaping. There is nothing to pay for yet, and your planner stays free.</p>
  <dl><dt>Quick add</dt><dd>Type "Assignment Friday 4pm" and the task fills itself in.</dd><dt>Break it down</dt><dd>Turn one big task into small steps.</dd>
  <dt>Rescue my day</dt><dd>Rearrange what is left when you fall behind.</dd><dt>Weekly review</dt><dd>See what you finished and what keeps slipping.</dd><dt>Sync</dt><dd>Use the same plan on your phone and laptop.</dd></dl>
  <div class="dfoot"><button class="pill primary" data-act="close">Close</button></div></div>`;
