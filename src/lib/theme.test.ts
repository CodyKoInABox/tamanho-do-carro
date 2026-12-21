import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getSystemTheme,
  initTheme,
  readStoredTheme,
  resolveTheme,
  setTheme,
  toggleTheme,
} from './theme'

function mockMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: prefersDark && query.includes('prefers-color-scheme: dark'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('theme', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    mockMatchMedia(false)
  })

  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    vi.restoreAllMocks()
  })

  describe('getSystemTheme', () => {
    it('returns light when prefers-color-scheme is not dark', () => {
      mockMatchMedia(false)
      expect(getSystemTheme()).toBe('light')
    })

    it('returns dark when prefers-color-scheme is dark', () => {
      mockMatchMedia(true)
      expect(getSystemTheme()).toBe('dark')
    })
  })

  describe('readStoredTheme / resolveTheme', () => {
    it('returns null when nothing is stored', () => {
      expect(readStoredTheme()).toBeNull()
    })

    it('reads a valid stored preference', () => {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      expect(readStoredTheme()).toBe('dark')
    })

    it('ignores invalid stored values', () => {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'sepia')
      expect(readStoredTheme()).toBeNull()
    })

    it('prefers stored theme over system preference', () => {
      mockMatchMedia(true)
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
      expect(resolveTheme()).toBe('light')
    })

    it('falls back to system preference when storage is empty', () => {
      mockMatchMedia(true)
      expect(resolveTheme()).toBe('dark')
      mockMatchMedia(false)
      expect(resolveTheme()).toBe('light')
    })
  })

  describe('applyTheme / setTheme', () => {
    it('toggles the .dark class and color-scheme without persisting', () => {
      applyTheme('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(document.documentElement.style.colorScheme).toBe('dark')
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()

      applyTheme('light')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(document.documentElement.style.colorScheme).toBe('light')
    })

    it('persists the preference with setTheme', () => {
      setTheme('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

      setTheme('light')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    })
  })

  describe('initTheme', () => {
    it('initializes from localStorage when present', () => {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      mockMatchMedia(false)
      expect(initTheme()).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
    })

    it('initializes from system preference when storage is empty', () => {
      mockMatchMedia(true)
      expect(initTheme()).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    })
  })

  describe('toggleTheme', () => {
    it('flips light to dark and persists', () => {
      applyTheme('light')
      expect(toggleTheme()).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    })

    it('flips dark to light and persists', () => {
      applyTheme('dark')
      expect(toggleTheme()).toBe('light')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    })
  })
})
