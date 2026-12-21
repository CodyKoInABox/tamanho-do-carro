export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'tdc-theme'

export function getSystemTheme(): Theme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export function readStoredTheme(): Theme | null {
  if (typeof window === 'undefined') return null
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (value === 'light' || value === 'dark') return value
  } catch {
    // localStorage may be unavailable (private mode / blocked).
  }
  return null
}

/** Resolve the effective theme: stored preference, else system preference. */
export function resolveTheme(): Theme {
  return readStoredTheme() ?? getSystemTheme()
}

/** Apply `.dark` on `<html>` without writing to localStorage. */
export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
}

/** Persist and apply a theme preference. */
export function setTheme(theme: Theme): void {
  applyTheme(theme)
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Ignore quota / privacy errors; UI still updates.
  }
}

/** Read preference (or system) and apply before/at React mount. */
export function initTheme(): Theme {
  const theme = resolveTheme()
  applyTheme(theme)
  return theme
}

/** Flip light ↔ dark, persist the choice, and return the new theme. */
export function toggleTheme(): Theme {
  const next: Theme = document.documentElement.classList.contains('dark')
    ? 'light'
    : 'dark'
  setTheme(next)
  return next
}
