// Runs before the first paint, so the page never flashes the wrong theme.
(() => {
  const root = document.documentElement, KEY = 'theme';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  const system = matchMedia('(prefers-color-scheme: dark)');
  const set = (t) => { root.dataset.theme = t; };
  if (saved || !root.dataset.theme) set(saved || (system.matches ? 'dark' : 'light'));
  system.addEventListener('change', (e) => { if (!saved) set(e.matches ? 'dark' : 'light'); });
  addEventListener('DOMContentLoaded', () => {
    const b = document.querySelector('#theme');
    const sync = () => b.setAttribute('aria-checked', root.dataset.theme === 'dark');
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    sync();
    b.addEventListener('click', () => {
      saved = root.dataset.theme === 'dark' ? 'light' : 'dark';
      set(saved);
      try { localStorage.setItem(KEY, saved); } catch {}
    });
  });
})();
