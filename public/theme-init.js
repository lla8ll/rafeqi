// First-paint theme; same local key and system fallback as src/core/theme.js.
// Self-hosted script is compatible with the existing CSP.
try {
  const pref = localStorage.getItem('rafeqi-theme')
  const dark = pref === 'dark' || (pref !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  if (dark) document.querySelector('meta[name="theme-color"]').setAttribute('content', '#07112E')
} catch (e) {}
