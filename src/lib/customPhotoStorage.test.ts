import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  CUSTOM_PHOTOS_STORAGE_KEY,
  bakeCalibratedCrop,
  buildContributorVisualSnippet,
  computeCalibratedDrawRect,
  customPhotoKey,
  hasCustomPhoto,
  hasLocalCustomPhotoOnCar,
  isLocalCustomPhotoUrl,
  loadAllCustomPhotos,
  loadCustomPhoto,
  mergeCarWithCustomPhotos,
  orthographicAspectForView,
  removeCustomPhoto,
  saveCustomPhoto,
  toCustomPhotoView,
} from './customPhotoStorage'

const CAR_ID = 'renault-kwid'
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('customPhotoStorage — persistence', () => {
  it('saves, loads, and removes a calibrated photo per car/view', () => {
    expect(loadCustomPhoto(CAR_ID, 'side')).toBeNull()
    expect(hasCustomPhoto(CAR_ID, 'side')).toBe(false)

    const ok = saveCustomPhoto(CAR_ID, 'side', {
      dataUrl: TINY_PNG,
      flipHorizontal: true,
    })
    expect(ok).toBe(true)

    const loaded = loadCustomPhoto(CAR_ID, 'side')
    expect(loaded).not.toBeNull()
    expect(loaded!.dataUrl).toBe(TINY_PNG)
    expect(loaded!.flipHorizontal).toBe(true)
    expect(loaded!.updatedAt).toBeTypeOf('number')
    expect(hasCustomPhoto(CAR_ID, 'side')).toBe(true)
    expect(customPhotoKey(CAR_ID, 'side')).toBe('renault-kwid:side')

    removeCustomPhoto(CAR_ID, 'side')
    expect(loadCustomPhoto(CAR_ID, 'side')).toBeNull()
    expect(window.localStorage.getItem(CUSTOM_PHOTOS_STORAGE_KEY)).toBeNull()
  })

  it('keeps independent entries per view', () => {
    saveCustomPhoto(CAR_ID, 'side', { dataUrl: TINY_PNG })
    saveCustomPhoto(CAR_ID, 'front', { dataUrl: TINY_PNG })
    saveCustomPhoto(CAR_ID, 'rear', { dataUrl: TINY_PNG })

    const all = loadAllCustomPhotos()
    expect(Object.keys(all).sort()).toEqual([
      'renault-kwid:front',
      'renault-kwid:rear',
      'renault-kwid:side',
    ])

    removeCustomPhoto(CAR_ID, 'front')
    expect(hasCustomPhoto(CAR_ID, 'front')).toBe(false)
    expect(hasCustomPhoto(CAR_ID, 'side')).toBe(true)
  })

  it('rejects non-image data URLs and survives corrupted storage', () => {
    expect(
      saveCustomPhoto(CAR_ID, 'side', { dataUrl: 'https://example.com/x.png' }),
    ).toBe(false)
    expect(
      saveCustomPhoto(CAR_ID, 'side', { dataUrl: 'data:text/plain,hi' }),
    ).toBe(false)

    window.localStorage.setItem(CUSTOM_PHOTOS_STORAGE_KEY, '{not-json')
    expect(loadAllCustomPhotos()).toEqual({})

    window.localStorage.setItem(
      CUSTOM_PHOTOS_STORAGE_KEY,
      JSON.stringify({
        'renault-kwid:side': { dataUrl: TINY_PNG, updatedAt: 1 },
        'bad': { dataUrl: TINY_PNG, updatedAt: 1 },
        'renault-kwid:front': { dataUrl: 'nope', updatedAt: 1 },
        'renault-kwid:rear': 42,
      }),
    )
    expect(Object.keys(loadAllCustomPhotos())).toEqual(['renault-kwid:side'])
  })

  it('returns false on quota errors without throwing', () => {
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('QuotaExceededError')
      })

    expect(
      saveCustomPhoto(CAR_ID, 'side', { dataUrl: TINY_PNG }),
    ).toBe(false)
    expect(setItem).toHaveBeenCalled()
  })

  it('handles getItem throwing (private mode) gracefully', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('SecurityError')
    })
    expect(loadAllCustomPhotos()).toEqual({})
    expect(loadCustomPhoto(CAR_ID, 'side')).toBeNull()
  })
})

describe('customPhotoStorage — merge into CarVisualMeta', () => {
  it('merges local photos into visual URLs without mutating the catalog car', () => {
    const kwid = getCarById(CAR_ID)!
    const originalSideImageUrl = kwid.visual.sideImageUrl
    saveCustomPhoto(CAR_ID, 'side', {
      dataUrl: TINY_PNG,
      flipHorizontal: true,
    })
    saveCustomPhoto(CAR_ID, 'front', { dataUrl: TINY_PNG })

    const merged = mergeCarWithCustomPhotos(kwid)
    expect(merged).not.toBe(kwid)
    expect(merged.visual).not.toBe(kwid.visual)
    expect(merged.visual.sideImageUrl).toBe(TINY_PNG)
    expect(merged.visual.frontImageUrl).toBe(TINY_PNG)
    expect(merged.visual.rearImageUrl).toBe(kwid.visual.rearImageUrl)
    // Flip is baked into the applied crop — clear catalog flip for side.
    expect(merged.visual.flipSideHorizontal).toBe(false)
    expect(kwid.visual.sideImageUrl).toBe(originalSideImageUrl)

    expect(hasLocalCustomPhotoOnCar(merged, 'side')).toBe(true)
    expect(hasLocalCustomPhotoOnCar(merged, 'front')).toBe(true)
    expect(hasLocalCustomPhotoOnCar(kwid, 'side')).toBe(false)
  })

  it('returns the same car reference when nothing is saved', () => {
    const kwid = getCarById(CAR_ID)!
    expect(mergeCarWithCustomPhotos(kwid)).toBe(kwid)
  })
})

describe('customPhotoStorage — crop helpers', () => {
  it('computes cover-fit draw rect with zoom and offsets', () => {
    const rect = computeCalibratedDrawRect({
      sourceWidth: 2000,
      sourceHeight: 1000,
      targetAspect: 2,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      outputWidth: 800,
    })
    expect(rect.outputWidth).toBe(800)
    expect(rect.outputHeight).toBe(400)
    // Cover: max(800/2000, 400/1000) = 0.4 → 800×400 image fills exactly
    expect(rect.drawWidth).toBeCloseTo(800, 5)
    expect(rect.drawHeight).toBeCloseTo(400, 5)
    expect(rect.dx).toBeCloseTo(0, 5)
    expect(rect.dy).toBeCloseTo(0, 5)
  })

  it('clamps zoom to 50%–200% and pans by percent offsets', () => {
    const centered = computeCalibratedDrawRect({
      sourceWidth: 1000,
      sourceHeight: 1000,
      targetAspect: 1,
      zoom: 2,
      offsetX: 0,
      offsetY: 0,
      outputWidth: 400,
    })
    const panned = computeCalibratedDrawRect({
      sourceWidth: 1000,
      sourceHeight: 1000,
      targetAspect: 1,
      zoom: 2,
      offsetX: 25,
      offsetY: -25,
      outputWidth: 400,
    })
    // Zoom clamps at 200%: cover (0.4) * 2 = 0.8 → 800px draw size
    expect(panned.drawWidth).toBeCloseTo(800, 5)
    expect(panned.dx).toBeGreaterThan(centered.dx)
    expect(panned.dy).toBeLessThan(centered.dy)

    const minZoom = computeCalibratedDrawRect({
      sourceWidth: 1000,
      sourceHeight: 1000,
      targetAspect: 1,
      zoom: 0.1,
      offsetX: 0,
      offsetY: 0,
      outputWidth: 400,
    })
    expect(minZoom.drawWidth).toBeCloseTo(1000 * 0.5 * (400 / 1000), 5)
  })

  it('bakes a calibrated crop into a data URL matching aspect ratio', () => {
    const canvasProto = HTMLCanvasElement.prototype
    const originalGetContext = canvasProto.getContext
    const originalToDataURL = canvasProto.toDataURL

    const drawImage = vi.fn()
    const clearRect = vi.fn()
    const translate = vi.fn()
    const scale = vi.fn()

    canvasProto.getContext = vi.fn(() => ({
      clearRect,
      drawImage,
      translate,
      scale,
    })) as unknown as typeof canvasProto.getContext
    canvasProto.toDataURL = vi.fn(() => TINY_PNG)

    const image = document.createElement('img')
    Object.defineProperty(image, 'width', { value: 1200 })
    Object.defineProperty(image, 'height', { value: 600 })

    const dataUrl = bakeCalibratedCrop({
      image,
      sourceWidth: 1200,
      sourceHeight: 600,
      targetAspect: 2,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      flipHorizontal: true,
      bakeFlip: true,
      outputWidth: 800,
    })

    expect(dataUrl).toBe(TINY_PNG)
    expect(clearRect).toHaveBeenCalled()
    expect(translate).toHaveBeenCalledWith(800, 0)
    expect(scale).toHaveBeenCalledWith(-1, 1)
    expect(drawImage).toHaveBeenCalled()

    canvasProto.getContext = originalGetContext
    canvasProto.toDataURL = originalToDataURL
  })

  it('derives orthographic aspect from car dimensions', () => {
    const kwid = getCarById(CAR_ID)!
    expect(orthographicAspectForView(kwid, 'side')).toBeCloseTo(
      kwid.dimensions.lengthMm / kwid.dimensions.heightMm,
      8,
    )
    expect(orthographicAspectForView(kwid, 'front')).toBeCloseTo(
      (kwid.dimensions.widthWithMirrorsMm ?? kwid.dimensions.widthMm) /
        kwid.dimensions.heightMm,
      8,
    )
  })

  it('builds a CONTRIBUTING visual snippet and detects local URLs', () => {
    const snippet = buildContributorVisualSnippet('renault-kwid', 'side', true)
    expect(snippet).toContain("sideImageUrl: 'cars/renault-kwid/side.webp'")
    expect(snippet).toContain('flipSideHorizontal: true')
    expect(snippet).toContain('photoAttribution')

    expect(isLocalCustomPhotoUrl(TINY_PNG)).toBe(true)
    expect(isLocalCustomPhotoUrl('cars/x/side.webp')).toBe(false)
    expect(toCustomPhotoView('top')).toBe('side')
    expect(toCustomPhotoView('rear')).toBe('rear')
  })
})
