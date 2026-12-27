// Stops other websites from showing Dayweave inside their own page, where they could trick people into tapping things.
// Pages from the same address may still do it, which is how the iPhone preview works.
(() => {
  if (top === self) return;
  try { if (top.location.origin === location.origin) return; } catch { /* another website */ }
  window.FRAMED = true;
  document.documentElement.style.visibility = 'hidden';
  addEventListener('DOMContentLoaded', () => {
    const a = document.createElement('a');
    a.href = location.origin + location.pathname;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Open Dayweave';
    a.style.cssText = 'display:block;padding:40px;text-align:center;font:600 18px system-ui';
    document.body.replaceChildren(a);
    document.documentElement.style.visibility = '';
  });
})();
