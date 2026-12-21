// الوضع الليلي: تفضيل محلي على الجهاز (لا يُزامن) — فاتح / ليلي / حسب النظام
export const THEME_KEY = 'rafeqi-theme'
export const THEME_PREFS = ['light', 'dark', 'system']

export function resolveTheme(pref, systemDark) {
  if (pref === 'dark') return 'dark'
  if (pref === 'light') return 'light'
  return systemDark ? 'dark' : 'light'
}

export function getThemePref(storage = globalThis.localStorage) {
  try {
    const v = storage?.getItem(THEME_KEY)
    return THEME_PREFS.includes(v) ? v : 'system'
  } catch { return 'system' }
}

export function applyTheme(pref = getThemePref()) {
  const systemDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  const theme = resolveTheme(pref, systemDark)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#171114' : '#7a1f2b')
  return theme
}

export function setThemePref(pref) {
  try { localStorage.setItem(THEME_KEY, pref) } catch { /* ignore */ }
  return applyTheme(pref)
}

export function initTheme() {
  applyTheme()
  globalThis.matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', () => { if (getThemePref() === 'system') applyTheme() })
}
