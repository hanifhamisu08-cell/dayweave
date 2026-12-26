import { cleanState, addDays, weekday } from './logic.js';

// An example day so a new user can see how everything fits together.
export function sampleDay(state, today) {
  const w = weekday(today), id = n => `example-${n}`;
  const task = (n, title, o = {}) => ({ id: id(n), title, date: today, created: n, ...o });
  return cleanState({
    ...state,
    tasks: [...state.tasks.filter(t => !t.id.startsWith('example-')),
      task(1, 'Morning stretch', { repeat: 'daily', color: 'violet', mins: 15, time: '07:30', note: 'Ten minutes is enough', done: { [today]: 1 } }),
      task(2, 'Drink water', { repeat: 'daily', goal: 5, unit: 'glasses', color: 'teal', mins: 5, time: '08:00', done: { [today]: 2 } }),
      task(3, 'Submit database assignment', { important: true, color: 'grey', mins: 30, time: '15:00' }),
      task(4, 'Clean the room', { repeat: 'weekly', color: 'teal', mins: 45, time: '16:00' }),
      task(5, 'Review lecture notes', { color: 'gold', mins: 60, time: '19:00', note: 'Chapters 3 and 4' }),
      task(6, 'Call home', { color: 'violet', mins: 15, time: '20:30' }),
      task(7, 'Read 20 pages', { color: 'coral', mins: 45, note: 'Pick up from chapter 6' }),
      task(8, 'Plan group project', { date: addDays(today, 1), color: 'teal', mins: 60 })],
    blocks: [...state.blocks.filter(b => !b.id.startsWith('example-')),
      { id: id('a'), title: 'Database class', days: [w, (w + 2) % 7], start: '09:00', end: '11:00', label: 'class', color: 'violet' },
      { id: id('b'), title: 'Lunch', days: [0, 1, 2, 3, 4, 5, 6], start: '13:00', end: '14:00', label: 'free', color: 'green' },
      { id: id('c'), title: 'Gym', days: [w, (w + 3) % 7], start: '17:00', end: '18:00', label: 'exercise', color: 'teal' }],
  });
}
