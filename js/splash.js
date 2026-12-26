// The opening screen plays once each time the app is opened, not on every refresh.
// It runs before the page is drawn. The animation itself is in styles.css, so it always ends on its own.
(() => {
  const KEY = 'dayweave:opened';
  try {
    if (sessionStorage.getItem(KEY)) return document.documentElement.classList.add('opened');
    sessionStorage.setItem(KEY, '1');
  } catch { /* storage is blocked: just play it */ }
  addEventListener('DOMContentLoaded', () => {
    const splash = document.getElementById('splash');
    const end = () => { splash.remove(); removeEventListener('keydown', end); };
    splash.addEventListener('animationend', e => { if (e.target === splash) end(); });
    splash.addEventListener('click', end);
    addEventListener('keydown', end);
  });
})();
