import { describe, expect, it } from 'vitest'
import { cars } from '../data/cars'
import {
  computeBrandSpotlight,
  listBrands,
  normalizeSearchText,
  searchCars,
} from './catalog'

describe('normalizeSearchText', () => {
  it('strips accents and lowercases for PT-BR search', () => {
    expect(normalizeSearchText('Hával')).toBe('haval')
    expect(normalizeSearchText('  Coração  ')).toBe('coracao')
    expect(normalizeSearchText('BYD')).toBe('byd')
  })
})

describe('searchCars', () => {
  it('finds cars with accent-insensitive queries', () => {
    const results = searchCars(cars, { query: 'hãval' })
    expect(results.some((car) => car.id === 'gwm-haval-h6')).toBe(true)
  })

  it('matches brand, model, and slug fragments', () => {
    expect(searchCars(cars, { query: 'dolphin mini' }).map((c) => c.id)).toContain(
      'byd-dolphin-mini',
    )
    expect(searchCars(cars, { query: 'hilux' }).map((c) => c.id)).toContain(
      'toyota-hilux',
    )
  })

  it('filters by brand, bodyType, powertrain, and missingOnCarsized', () => {
    const bydElectric = searchCars(cars, {
      filters: {
        brand: 'BYD',
        powertrain: 'eletrico',
        missingOnCarsized: true,
      },
    })

    expect(bydElectric.length).toBeGreaterThan(0)
    expect(bydElectric.every((car) => car.brand === 'BYD')).toBe(true)
    expect(bydElectric.every((car) => car.powertrain === 'eletrico')).toBe(
      true,
    )
    expect(bydElectric.every((car) => car.missingOnCarsized)).toBe(true)

    const pickups = searchCars(cars, { filters: { bodyType: 'pickup' } })
    expect(pickups.every((car) => car.bodyType === 'pickup')).toBe(true)
    expect(pickups.map((car) => car.id)).toEqual(
      expect.arrayContaining([
        'fiat-strada-cd',
        'fiat-toro',
        'toyota-hilux',
        'byd-shark',
      ]),
    )
  })

  it('sorts by name, length, width, height, wheelbase, trunk, and weight', () => {
    const byName = searchCars(cars, { sortBy: 'name', sortDirection: 'asc' })
    expect(byName[0].brand <= byName[byName.length - 1].brand).toBe(true)

    const byLengthDesc = searchCars(cars, {
      sortBy: 'length',
      sortDirection: 'desc',
    })
    expect(byLengthDesc[0].dimensions.lengthMm).toBeGreaterThanOrEqual(
      byLengthDesc[1].dimensions.lengthMm,
    )

    const byWidthAsc = searchCars(cars, {
      sortBy: 'width',
      sortDirection: 'asc',
    })
    expect(byWidthAsc[0].dimensions.widthMm).toBeLessThanOrEqual(
      byWidthAsc[1].dimensions.widthMm,
    )

    const byHeightDesc = searchCars(cars, {
      sortBy: 'height',
      sortDirection: 'desc',
    })
    expect(byHeightDesc[0].dimensions.heightMm).toBeGreaterThanOrEqual(
      byHeightDesc[1].dimensions.heightMm,
    )

    const byWheelbaseDesc = searchCars(cars, {
      sortBy: 'wheelbase',
      sortDirection: 'desc',
    })
    expect(byWheelbaseDesc[0].dimensions.wheelbaseMm).toBeGreaterThanOrEqual(
      byWheelbaseDesc[1].dimensions.wheelbaseMm,
    )

    const byTrunkDesc = searchCars(cars, {
      sortBy: 'trunk',
      sortDirection: 'desc',
      filters: { bodyType: 'sedan' },
    })
    const withTrunk = byTrunkDesc.filter(
      (car) => car.dimensions.trunkLiters !== undefined,
    )
    expect(withTrunk[0].dimensions.trunkLiters!).toBeGreaterThanOrEqual(
      withTrunk[1].dimensions.trunkLiters!,
    )

    const byWeightDesc = searchCars(cars, {
      sortBy: 'weight',
      sortDirection: 'desc',
    })
    const withWeight = byWeightDesc.filter(
      (car) => car.dimensions.curbWeightKg !== undefined,
    )
    expect(withWeight[0].dimensions.curbWeightKg!).toBeGreaterThanOrEqual(
      withWeight[1].dimensions.curbWeightKg!,
    )
  })

  it('combines query and filters', () => {
    const results = searchCars(cars, {
      query: 'song',
      filters: { brand: 'BYD', bodyType: 'suv' },
    })
    expect(results.map((car) => car.id)).toEqual(
      expect.arrayContaining(['byd-song-pro', 'byd-song-plus']),
    )
    expect(results.every((car) => car.brand === 'BYD')).toBe(true)
  })
})

describe('listBrands', () => {
  it('returns unique brands sorted alphabetically', () => {
    const brands = listBrands(cars)
    expect(new Set(brands).size).toBe(brands.length)
    expect(brands).toContain('BYD')
    expect(brands).toContain('Toyota')
    expect(brands).toContain('Volkswagen')

    const normalized = brands.map((brand) => normalizeSearchText(brand))
    expect(normalized).toEqual([...normalized].sort((a, b) => a.localeCompare(b)))
  })
})

describe('computeBrandSpotlight', () => {
  it('ranks brands by model count with average dimensions', () => {
    const spotlight = computeBrandSpotlight(cars, 5)
    expect(spotlight).toHaveLength(5)
    for (let i = 1; i < spotlight.length; i += 1) {
      expect(spotlight[i - 1]!.count).toBeGreaterThanOrEqual(spotlight[i]!.count)
    }
    for (const stat of spotlight) {
      expect(stat.count).toBeGreaterThan(0)
      expect(stat.avgLengthMm).toBeGreaterThan(3000)
      expect(stat.avgWidthMm).toBeGreaterThan(1400)
      expect(
        cars.filter((car) => car.brand === stat.brand).length,
      ).toBe(stat.count)
    }
  })
})
