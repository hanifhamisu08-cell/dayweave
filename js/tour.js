// Weavy's tour: five short steps, shown once to a new user. Settings can play it again.
const STEPS = [
  { pose: 'wave', title: "Hi, I'm Weavy.", text: "Let me show you around. It's quick.", next: 'Show me' },
  { pose: 'point', title: 'This picture shows what to do now.', text: 'Tap the circle when you finish.', at: 'picture' },
  { pose: 'thumb', title: 'Tap + to add a task.', at: '#create' },
  { pose: 'point', title: 'Your classes and activities go in the Timetable.', at: '[data-nav=timetable]' },
  { pose: 'cheer', title: "You're ready!" },
];
const GAP = 18, EDGE = 12;
const box = document.getElementById('tour'), $ = s => box.querySelector(s);
let step = -1, on = {};

// The part of the page a step talks about, as a rounded rectangle on the screen.
function target(at) {
  if (!at) return null;
  if (at !== 'picture') {
    const r = document.querySelector(at).getBoundingClientRect();
    return { x: r.left + r.width / 2 - 29, y: r.top + r.height / 2 - 29, w: 58, h: 58, r: 29 };
  }
  const r = document.querySelector('.hero').getBoundingClientRect(), end = document.querySelector('.sheet').getBoundingClientRect().top;
  // On a short screen there is only room to light up the task itself.
  if (innerHeight - end < $('.card').offsetHeight + GAP + EDGE) {
    const d = document.querySelector('.doing').getBoundingClientRect();
    return { x: d.left - 10, y: d.top - 8, w: d.width + 20, h: d.height + 16, r: 24 };
  }
  return { x: r.left + 6, y: r.top + 6, w: r.width - 12, h: end - r.top - 10, r: 28 };
}
function place() {
  if (!box.open) return;
  const t = target(STEPS[step].at), card = $('.card'), spot = $('.spot'), w = card.offsetWidth, h = card.offsetHeight;
  const low = innerHeight - EDGE - h;
  let x = (innerWidth - w) / 2, y = (innerHeight - h) / 2;
  card.dataset.side = '';
  if (t) {
    const under = t.y + t.h + GAP;
    x = Math.max(EDGE, Math.min(t.x + t.w / 2 - w / 2, innerWidth - w - EDGE));
    card.dataset.side = under <= low ? 'under' : 'over';
    y = under <= low ? under : Math.max(EDGE, t.y - GAP - h);
    card.style.setProperty('--tip', `${Math.max(30, Math.min(t.x + t.w / 2 - x, w - 30))}px`);
  }
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
  const s = t ?? { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0, r: 0 };
  Object.assign(spot.style, { left: `${s.x}px`, top: `${s.y}px`, width: `${s.w}px`, height: `${s.h}px`, borderRadius: `${s.r}px` });
  spot.classList.toggle('lit', !!t);
}
function show(n) {
  step = n;
  const s = STEPS[n], last = n === STEPS.length - 1, note = on.step(s.at === 'picture');
  box.dataset.step = n + 1;
  $('.card').classList.toggle('big', !s.at);
  $('img').src = `images/weavy-${s.pose}.webp`;
  $('.say').innerHTML = `<span class="sr">Step ${n + 1} of ${STEPS.length}</span><h2 id="tour-title">${s.title}</h2>${s.text ? `<p>${s.text}</p>` : ''}${note ? `<p class="note">${note}</p>` : ''}`;
  $('.dots').innerHTML = STEPS.map((_, i) => `<i${i === n ? ' class="on"' : ''}></i>`).join('');
  $('.go').innerHTML = !last ? `<button class="pill primary" data-act="tour-next">${s.next ?? 'Next'}</button>`
    : on.isNew ? '<button class="pill primary" data-act="tour-add">Add my first task</button><button class="pill ghost" data-act="tour-sample">Show me an example day</button>'
      : '<button class="pill primary" data-act="tour-end">Done</button>';
  $('.skip').textContent = last ? 'Close' : 'Skip';
  place();
  $('.go button').focus({ preventScroll: true });
}

// step(isPicture) gets Home ready for a step and may return a short note. end() runs once, however the tour is left.
export function startTour(options) {
  on = options;
  box.innerHTML = `<div class="spot"></div><div class="card"><button class="skip" data-act="tour-end"></button><img alt="" width="132" height="116"><div class="say" aria-live="polite"></div><div class="dots" aria-hidden="true"></div><div class="go"></div></div>`;
  for (const s of STEPS) new Image().src = `images/weavy-${s.pose}.webp`;
  box.showModal();
  show(0);
}
export const nextStep = () => { if (step < STEPS.length - 1) show(step + 1); };
export function endTour() {
  if (step < 0) return;
  step = -1;
  if (box.open) box.close();
  box.innerHTML = '';
  on.end();
}
box.addEventListener('close', endTour);
addEventListener('resize', place);
