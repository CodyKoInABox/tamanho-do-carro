import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CLASSIC_CAR1_COLOR,
  CLASSIC_CAR2_COLOR,
  DEFAULT_OVERLAY_PALETTE_ID,
  getOverlayPalette,
  isOverlayPaletteId,
  OVERLAY_PALETTE_IDS,
  OVERLAY_PALETTE_STORAGE_KEY,
  OVERLAY_PALETTES,
  readStoredOverlayPaletteId,
  resolveOverlayPaletteId,
  setStoredOverlayPaletteId,
  type OverlayPaletteId,
} from './overlayPalettes'

describe('overlayPalettes', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  describe('catalog', () => {
    it('defines the four expected palettes', () => {
      expect(OVERLAY_PALETTE_IDS).toEqual([
        'classic',
        'okabe-ito',
        'high-contrast',
        'blueprint',
      ])
    })

    it('keeps classic colors identical to the historical defaults', () => {
      expect(OVERLAY_PALETTES.classic.car1).toBe(CLASSIC_CAR1_COLOR)
      expect(OVERLAY_PALETTES.classic.car2).toBe(CLASSIC_CAR2_COLOR)
      expect(CLASSIC_CAR1_COLOR).toBe('#0f766e')
      expect(CLASSIC_CAR2_COLOR).toBe('#c2410c')
      expect(OVERLAY_PALETTES.classic.car2Dashed).toBe(false)
      expect(OVERLAY_PALETTES.classic.car2Outline).toBe(false)
    })

    it('uses Okabe-Ito deep blue / vermilion with dashed Car B', () => {
      const palette = OVERLAY_PALETTES['okabe-ito']
      expect(palette.car1).toBe('#0072B2')
      expect(palette.car2).toBe('#D55E00')
      expect(palette.car2Dashed).toBe(true)
      expect(palette.car2Outline).toBe(false)
      expect(palette.label).toContain('Daltonismo')
    })

    it('uses high-contrast cyan / magenta', () => {
      const palette = OVERLAY_PALETTES['high-contrast']
      expect(palette.car1).toBe('#0284C7')
      expect(palette.car2).toBe('#DB2777')
      expect(palette.car2Dashed).toBe(false)
      expect(palette.label).toBe('Alto contraste')
    })

    it('uses blueprint solid A + dashed outline B', () => {
      const palette = OVERLAY_PALETTES.blueprint
      expect(palette.car1).toBe('#4338CA')
      expect(palette.car2).toBe('#0EA5E9')
      expect(palette.car2Dashed).toBe(true)
      expect(palette.car2Outline).toBe(true)
      expect(palette.label).toContain('Técnico')
    })

    it('exposes pt-BR labels for every palette', () => {
      for (const id of OVERLAY_PALETTE_IDS) {
        expect(OVERLAY_PALETTES[id].label.length).toBeGreaterThan(0)
        expect(OVERLAY_PALETTES[id].description.length).toBeGreaterThan(0)
      }
    })
  })

  describe('isOverlayPaletteId / getOverlayPalette', () => {
    it('accepts only known ids', () => {
      expect(isOverlayPaletteId('classic')).toBe(true)
      expect(isOverlayPaletteId('okabe-ito')).toBe(true)
      expect(isOverlayPaletteId('sepia')).toBe(false)
      expect(isOverlayPaletteId(null)).toBe(false)
      expect(isOverlayPaletteId(12)).toBe(false)
    })

    it('falls back to classic for null / invalid ids', () => {
      expect(getOverlayPalette(null).id).toBe(DEFAULT_OVERLAY_PALETTE_ID)
      expect(getOverlayPalette(undefined).id).toBe(DEFAULT_OVERLAY_PALETTE_ID)
      expect(getOverlayPalette('nope' as OverlayPaletteId).id).toBe(
        DEFAULT_OVERLAY_PALETTE_ID,
      )
    })

    it('returns the matching palette for a valid id', () => {
      expect(getOverlayPalette('blueprint')).toBe(OVERLAY_PALETTES.blueprint)
    })
  })

  describe('localStorage persistence', () => {
    it('returns null when nothing is stored', () => {
      expect(readStoredOverlayPaletteId()).toBeNull()
      expect(resolveOverlayPaletteId()).toBe('classic')
    })

    it('reads and writes a valid preference', () => {
      setStoredOverlayPaletteId('high-contrast')
      expect(window.localStorage.getItem(OVERLAY_PALETTE_STORAGE_KEY)).toBe(
        'high-contrast',
      )
      expect(readStoredOverlayPaletteId()).toBe('high-contrast')
      expect(resolveOverlayPaletteId()).toBe('high-contrast')
    })

    it('ignores invalid stored values', () => {
      window.localStorage.setItem(OVERLAY_PALETTE_STORAGE_KEY, 'neon')
      expect(readStoredOverlayPaletteId()).toBeNull()
      expect(resolveOverlayPaletteId()).toBe('classic')
    })

    it('falls back safely when localStorage getItem throws', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      expect(readStoredOverlayPaletteId()).toBeNull()
      expect(resolveOverlayPaletteId()).toBe('classic')
    })

    it('swallows localStorage setItem failures', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota')
      })
      expect(() => setStoredOverlayPaletteId('blueprint')).not.toThrow()
    })

    it('refuses to persist unknown ids', () => {
      setStoredOverlayPaletteId('classic')
      setStoredOverlayPaletteId('not-real' as OverlayPaletteId)
      expect(window.localStorage.getItem(OVERLAY_PALETTE_STORAGE_KEY)).toBe(
        'classic',
      )
    })
  })
})
