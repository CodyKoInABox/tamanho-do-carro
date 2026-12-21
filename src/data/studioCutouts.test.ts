import { describe, expect, it } from 'vitest'
import { hasPhotoForView, imageUrlForView } from '../lib/carGraphic'
import { getCarById } from './cars'
import { comparisonPresets } from './presets'
import { STUDIO_SIDE_CUTOUTS, hasStudioSideCutout } from './studioCutouts'

const publicCutoutFiles = import.meta.glob('/public/cars/*-side.webp', {
  query: '?url',
  import: 'default',
})

describe('STUDIO_SIDE_CUTOUTS', () => {
  const entries = Object.entries(STUDIO_SIDE_CUTOUTS)

  it('covers the 20 pilot cars including the homepage default pair', () => {
    expect(entries.length).toBe(20)
    const [defaultCar1, defaultCar2] = comparisonPresets[0].carIds
    expect(hasStudioSideCutout(defaultCar1)).toBe(true)
    expect(hasStudioSideCutout(defaultCar2)).toBe(true)
  })

  it('maps every entry to a real catalog car and an existing WebP asset in public/cars/', () => {
    for (const [carId, relPath] of entries) {
      const car = getCarById(carId)
      expect(car, `Missing car in catalog: ${carId}`).toBeDefined()
      expect(car!.visual.sideImageUrl).toBe(relPath)
      expect(hasPhotoForView(car!, 'side')).toBe(true)
      expect(imageUrlForView(car!, 'side')).toContain(relPath)

      const publicKey = `/public/${relPath}`
      expect(
        Object.prototype.hasOwnProperty.call(publicCutoutFiles, publicKey),
        `Missing cutout asset: ${publicKey}`,
      ).toBe(true)
    }
  })
})
