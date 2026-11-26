(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const requested = new URLSearchParams(location.search).get('theme');
  const isTheme = value => value === 'light' || value === 'dark';
  let saved;
  try { saved = localStorage.getItem('fasla-theme'); } catch {}
  let selected = isTheme(requested) ? requested : isTheme(saved) ? saved : null;

  function apply() {
    const mode = selected ?? (system.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = mode;
    document.querySelector('.theme-switch')?.setAttribute('aria-pressed', String(mode === 'dark'));
  }

  function localLinks() {
    for (const anchor of document.querySelectorAll('a[href]')) {
      const href = anchor.getAttribute('href');
      if (!href || !/^[\w.-]+\.html(?:[?#]|$)/.test(href)) continue;
      const parts = new URL(href, location.href);
      if (selected) parts.searchParams.set('theme', selected);
      anchor.setAttribute('href', parts.pathname.split('/').at(-1) + parts.search + parts.hash);
    }
  }

  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    localLinks();
    document.querySelector('.theme-switch')?.addEventListener('click', () => {
      selected = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('fasla-theme', selected); } catch {}
      const url = new URL(location.href);
      url.searchParams.set('theme', selected);
      try { history.replaceState(null, '', url); } catch {}
      apply();
      localLinks();
    });
  });
})();
