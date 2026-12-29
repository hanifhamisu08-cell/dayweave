'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// ---------- The scroll story ----------
// "t" is how far the story has been scrolled, counted in screen heights.
const track = $('.track'), stage = $('.stage'), spot = $('.spot'), phone = $('.phone'), hero = $('.hero-text'), header = $('header');
const caps = $$('.cap'), screens = $$('.front .screen'), photos = $$('.photo'), behind = $('.behind path'), before = $('.before path');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// When each photo rises, starts to shrink, lands in the phone and hands over to the real screen.
const PHOTOS = [{ rise: 1.8, full: 2.35, shrink: 2.8, land: 3.5 }, { rise: 4.15, full: 4.7, shrink: 5.1, land: 5.8 }];
const CAPS = [[1, 1.25, 1.75, 1.95], [3.4, 3.6, 4.1, 4.3], [5.7, 5.9, 99, 100]];
const PHOTO_W = 900, PHOTO_H = 1125;
// Where the picture sits on Home, measured in the app at 390 wide: 455.75 tall, with the white sheet starting at 423.75.
const HOME = { w: 390, picture: 455.75, sheet: 423.75 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (t, a, b) => clamp((t - a) / (b - a));
const ease = p => p * p * (3 - 2 * p);
const mix = (a, b, p) => a + (b - a) * p;

// The phone's side: flat strips that follow its outline, with short ones round each corner.
const depth = 20;
function buildSide() {
  phone.querySelectorAll('.side').forEach(s => s.remove());
  const front = $('.front'), w = front.offsetWidth, h = front.offsetHeight, r = parseFloat(getComputedStyle(front).borderTopLeftRadius), bends = 7;
  const strip = (x, y, long, angle) => {
    const s = document.createElement('i');
    s.className = 'side';
    s.style.cssText = `width:${depth}px;height:${long + 1}px;margin:${-(long + 1) / 2}px 0 0 ${-depth / 2}px;transform:translate(${x}px,${y}px) rotateZ(${angle}rad) rotateY(90deg)`;
    phone.append(s);
  };
  for (let q = 0; q < 4; q++) {
    const a = q * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), upright = q % 2 === 0;
    strip(c * w / 2, s * h / 2, (upright ? h : w) - 2 * r, a);
    const sx = Math.sign(Math.cos(a + .7)), sy = Math.sign(Math.sin(a + .7)), step = Math.PI / 2 / bends;
    for (let i = 0; i < bends; i++) {
      const t = a + step * (i + .5);
      strip(sx * (w / 2 - r) + Math.cos(t) * r, sy * (h / 2 - r) + Math.sin(t) * r, 2 * r * Math.sin(step / 2), t);
    }
  }
}
$('.front').style.transform = `translateZ(${depth / 2}px)`;
$('.back').style.transform = `rotateY(180deg) translateZ(${depth / 2}px)`;

// The ribbon goes behind the phone, loops round and comes back in front. On a wide screen it drops in from above, clear of the headline.
const RIBBON = {
  tall: ['M-900 60C-560 60 -330 330 -60 330C150 330 260 210 440 240C590 265 590 470 440 520L428 524', 'M440 520C300 567 160 520 0 590C-190 673 -420 900 -900 860'],
  wide: ['M-150 -500C-150 60 -40 250 170 250C280 250 340 222 440 240C590 265 590 470 440 520L428 524', 'M440 520C300 567 160 520 0 590C-190 673 -380 900 -640 1250'],
};
let m = {}, intro = calm.matches ? 1 : 0;
function measure() {
  const w = stage.clientWidth, h = stage.clientHeight, sw = spot.offsetWidth, x = spot.offsetLeft, y = spot.offsetTop;
  m = { w, h, x, y, sw, sh: spot.offsetHeight, unit: (track.offsetHeight - h) / 6.6, top: track.offsetTop, wide: w >= 900 };
  // Start the phone just under the headline and button, however tall they are.
  m.drop = m.wide ? 0 : Math.max(0, hero.offsetTop + hero.offsetHeight + 22 + m.sh * .07 - y);
  [behind, before].forEach((p, i) => p.setAttribute('d', RIBBON[m.wide ? 'wide' : 'tall'][i]));
  buildSide();
  draw();
}

function drawPhoto(el, k, t) {
  const show = t > k.rise && t < k.land + .1;
  el.style.visibility = show ? 'visible' : 'hidden';
  if (!show) return;
  const up = ease(part(t, k.rise, k.full)), p = ease(part(t, k.shrink, k.land));
  const px = m.sw / HOME.w, picture = HOME.picture * px;
  const s0 = Math.max(m.w / PHOTO_W, m.h / PHOTO_H), s1 = Math.max(m.sw / PHOTO_W, picture / PHOTO_H);
  const s = s0 * (s1 / s0) ** p;
  const cx = mix(m.w / 2, m.x + m.sw / 2, p), cy = mix(m.h / 2 + (1 - up) * m.h * .25, m.y + picture / 2, p);
  el.firstElementChild.style.transform = `translate(${cx - PHOTO_W * s / 2}px,${cy - PHOTO_H * s / 2}px) scale(${s})`;
  const top = mix(0, m.y, p) + (1 - up) * m.h, right = mix(0, m.w - m.x - m.sw, p), bottom = mix(0, m.h - m.y - HOME.sheet * px, p), left = mix(0, m.x, p);
  const r = mix(0, m.sh * .05, clamp(p * 3)), low = r * (1 - part(p, .85, 1));
  el.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px round ${r}px ${r}px ${low}px ${low}px)`;
  el.style.setProperty('--shade', 1 - part(t, k.shrink, k.shrink + .25));
  el.style.opacity = 1 - part(t, k.land, k.land + .1);
}

function draw() {
  let t = clamp((scrollY - m.top) / m.unit, 0, 6.6);
  // With reduced motion, show each finished scene and skip the movement between them.
  if (calm.matches) t = t < .9 ? 0 : t < 2.5 ? 1.5 : t < 4.6 ? 3.9 : 6.6;

  const gone = part(t, .08, .42), turn = ease(part(t, 0, 1.1)), off = 1 - turn;
  hero.style.opacity = 1 - gone;
  hero.style.visibility = gone === 1 ? 'hidden' : 'visible';
  phone.style.transform = `translateY(${off * m.drop}px) translateZ(${-depth / 2}px) scale(${mix(1, m.wide ? .98 : 1.08, off)}) rotateX(${off * 10}deg) rotateZ(${off * (m.wide ? 8 : 5)}deg) rotateY(${off * -206}deg)`;

  // The ribbon draws itself in, then slips away along its own path as the phone turns.
  const away = part(t, .12, .95);
  behind.style.strokeDashoffset = 1 - part(intro, 0, .5) - part(away, 0, .5);
  before.style.strokeDashoffset = 1 - part(intro, .5, 1) - part(away, .5, 1);
  $$('.ribbon').forEach(r => { r.style.transform = `translateY(${m.drop * off}px)`; r.style.visibility = away === 1 ? 'hidden' : 'visible'; });

  const now = t < PHOTOS[0].full ? 0 : t < PHOTOS[1].full ? 1 : 2;
  screens.forEach((s, i) => { s.style.opacity = +(i === now); });
  caps.forEach((c, i) => { const [a, b, x, y] = CAPS[i]; c.style.opacity = part(t, a, b) * (1 - part(t, x, y)); });
  PHOTOS.forEach((k, i) => drawPhoto(photos[i], k, t));

  header.classList.toggle('over', PHOTOS.some(k => t > k.full - .05 && t < k.shrink + .12));
  header.classList.toggle('solid', scrollY > m.top + m.unit * 6.6 + m.h * .5);
}

let waiting = false;
const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; draw(); }); } };
addEventListener('scroll', soon, { passive: true });
new ResizeObserver(measure).observe(stage);
calm.addEventListener('change', () => { intro = 1; measure(); });
measure();
if (!intro) {
  const start = performance.now();
  requestAnimationFrame(function step(now) {
    const p = clamp((now - start - 150) / 1300);
    intro = 1 - (1 - p) ** 3;
    draw();
    if (p < 1) requestAnimationFrame(step);
  });
}

// ---------- Installing ----------
const status = $('.status'), elsewhere = $('.elsewhere'), main = $('.offer > .btn'), ua = navigator.userAgent;
const android = /Android/.test(ua);
// iPads say they are Macs, but Macs have no touch screen.
const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const inSafari = /Version\/.*Safari\//.test(ua);
const browser = iphone ? 'Safari' : 'Chrome';

// Shows the steps for one kind of phone. The visitor's own phone comes first, and the buttons switch between them.
function showSteps(kind) {
  $$('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === kind));
  $$('[data-for]').forEach(l => { l.hidden = l.dataset.for !== kind; });
}
$$('[data-pick]').forEach(b => b.addEventListener('click', () => showSteps(b.dataset.pick)));
// Links opened inside WhatsApp, Instagram and similar apps cannot install anything.
const inChrome = /Chrome\//.test(ua) && !/; wv\)|FBAN|FBAV|Instagram|WhatsApp|SamsungBrowser|OPR\/|EdgA|Firefox/.test(ua);
let offer = null;

// Chrome on Android only allows the install after a tap and about 30 seconds on the page.
// Someone who taps Install sooner gets this box, which counts down and then offers the button.
const helper = $('#helper'), WAIT = 30, GIVE_UP = 45;
const FIND = 'Look on your home screen. If it is not there, swipe up to see all your apps and search for Dayweave.';
let seconds = 0, state = 'waiting';
function drawHelper() {
  const now = state !== 'waiting' ? state : offer ? 'ready' : seconds < GIVE_UP ? 'waiting' : 'late';
  const [title, text] = {
    waiting: ['Almost ready.', 'Chrome only allows installing after about 30 seconds on a page. Keep this open and the button will appear.'],
    ready: ['Ready to install.', 'Tap the button, then tap Install when Chrome asks.'],
    late: ["Use Chrome's menu.", 'Chrome has not offered the install here, but its menu can do it.'],
    installing: ['Your phone is installing it.', `This can take a few minutes. Stay online. ${FIND}`],
    missing: ['Is Dayweave there yet?', "This page can't see it on your phone. Sometimes Android accepts the install but doesn't finish it."],
    installed: ['Dayweave is installed.', FIND],
    declined: ['Not installed yet.', "You can still do it from Chrome's menu."],
  }[now];
  if ($('#helper-title').textContent !== title) { $('#helper-title').textContent = title; $('#helper-text').textContent = text; }
  $('.bar').hidden = now !== 'waiting';
  $('.bar').style.setProperty('--p', Math.min(1, seconds / WAIT));
  $('#helper-go').hidden = now !== 'ready';
  $('.by-menu').hidden = !['waiting', 'late', 'declined'].includes(now);
  $('.missing').hidden = now !== 'missing';
  $('.stuck').hidden = !['late', 'declined', 'missing'].includes(now);
}
function openHelper(next) { state = next; drawHelper(); if (!helper.open) helper.showModal(); }

// Chrome says "installed" as soon as someone accepts, but Android builds the app after that and can fail without a word.
// So this asks the phone whether Dayweave is really there, and helps if it still is not after a few minutes.
const LOOK_EVERY = 5000, LOOK_FOR = 180000;
let looking = false;
async function isThere() { try { return (await navigator.getInstalledRelatedApps()).length > 0; } catch { return false; } }
async function watchInstall() {
  status.textContent = 'Installing. This can take a few minutes.';
  if (!android) return;
  openHelper('installing');
  if (looking) return;
  looking = true;
  const until = Date.now() + LOOK_FOR;
  let there = await isThere();
  while (!there && Date.now() < until) { await new Promise(r => setTimeout(r, LOOK_EVERY)); there = await isThere(); }
  looking = false;
  status.textContent = there ? 'Dayweave is installed. Open it from your home screen.' : 'Not on your phone yet? Tap Install Dayweave for help.';
  state = there ? 'installed' : 'missing';
  drawHelper();
}
setInterval(() => { if (document.visibilityState === 'visible') { seconds++; if (helper.open) drawHelper(); } }, 1000);
$('#helper-shut').addEventListener('click', () => helper.close());
$('#helper-go').addEventListener('click', install);
$('#helper-copy').addEventListener('click', async e => {
  const chrome = /Chrome\/[\d.]+/.exec(ua)?.[0] ?? 'no Chrome', system = /Android [\d.]+/.exec(ua)?.[0] ?? '';
  const details = `Dayweave install: ${chrome}, ${system}, ${seconds}s on page, offered: ${offer ? 'yes' : 'no'}, step: ${state}, from an app: ${document.referrer.startsWith('android-app:') ? 'yes' : 'no'}. ${ua}`;
  try { await navigator.clipboard.writeText(details); e.target.textContent = 'Copied'; } catch { $('#helper-text').textContent = details; }
});

addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; status.textContent = ''; if (helper.open) drawHelper(); });
addEventListener('appinstalled', () => {
  offer = null;
  if (android) watchInstall();
  else status.textContent = 'Dayweave is installed. Open it from your home screen.';
  // Saves the app for offline use straight away.
  navigator.serviceWorker?.register('../sw.js').catch(() => {});
});

// Opens this page in the full Chrome app, for links that opened inside another app.
const toChrome = `intent://${location.host}${location.pathname}#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;end`;
$('#chrome').href = $('#helper-chrome').href = toChrome;

// Apple does not let a website start the install, so the steps take the button's place.
if (iphone) {
  showSteps('iphone');
  main.hidden = true;
  status.textContent = inSafari ? 'On iPhone, you add it from the Share menu. Here is how.' : 'Open this page in Safari to install Dayweave.';
  if (!inSafari) { elsewhere.hidden = false; $('#chrome').hidden = true; }
}
if (android && !inChrome) {
  main.hidden = true;
  elsewhere.hidden = false;
  status.textContent = 'You need Chrome to install Dayweave.';
}
$('#copy').addEventListener('click', async () => {
  const link = location.origin + location.pathname;
  try { await navigator.clipboard.writeText(link); status.textContent = `Link copied. Paste it into ${browser}.`; } catch { status.textContent = `Open this in ${browser}: ${link}`; }
});

async function install() {
  if (offer) {
    const o = offer;
    offer = null; // Chrome lets each offer be used once
    o.prompt();
    const { outcome } = await o.userChoice, yes = outcome === 'accepted';
    if (yes) return watchInstall();
    status.textContent = 'Not installed. You can still do it from the ⋮ menu in Chrome.';
    if (android) return openHelper('declined');
  } else if (android && inChrome) {
    return openHelper(['installing', 'installed', 'missing'].includes(state) ? state : 'waiting');
  } else if (!status.textContent) {
    status.textContent = 'Open this page on your phone to install it.';
  }
  $('#install').scrollIntoView();
  $('#install').focus({ preventScroll: true });
}
$$('[data-install]').forEach(b => b.addEventListener('click', install));
