import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import {
  dimensionalDistance,
  distanceToSimilarityPct,
  filterByMaxDimensions,
  findSimilarCars,
  normalizedDimDistance,
  SIMILARITY_WEIGHTS,
} from './similarity'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const onix = getCarById('chevrolet-onix')!
const hb20 = getCarById('hyundai-hb20')!
const polo = getCarById('vw-polo')!

describe('normalizedDimDistance', () => {
  it('returns 0 for identical values', () => {
    expect(normalizedDimDistance(4000, 4000)).toBe(0)
  })

  it('normalizes by the larger absolute value', () => {
    expect(normalizedDimDistance(100, 80)).toBeCloseTo(0.2, 10)
    expect(normalizedDimDistance(80, 100)).toBeCloseTo(0.2, 10)
  })
})

describe('dimensionalDistance / similarityPct', () => {
  it('weights sum to 1', () => {
    const sum =
      SIMILARITY_WEIGHTS.lengthMm +
      SIMILARITY_WEIGHTS.widthMm +
      SIMILARITY_WEIGHTS.heightMm +
      SIMILARITY_WEIGHTS.wheelbaseMm
    expect(sum).toBeCloseTo(1, 10)
  })

  it('is 0 / 100% for the same car', () => {
    expect(dimensionalDistance(dolphinMini, dolphinMini)).toBe(0)
    expect(distanceToSimilarityPct(0)).toBe(100)
  })

  it('ranks city cars closer to each other than to a pickup', () => {
    const cityDist = dimensionalDistance(dolphinMini, kwid)
    const truckDist = dimensionalDistance(dolphinMini, hilux)
    expect(cityDist).toBeLessThan(truckDist)
    expect(distanceToSimilarityPct(cityDist)).toBeGreaterThan(
      distanceToSimilarityPct(truckDist),
    )
  })

  it('clamps similarity to 0–100', () => {
    expect(distanceToSimilarityPct(-0.1)).toBe(100)
    expect(distanceToSimilarityPct(1.5)).toBe(0)
  })
})

describe('findSimilarCars', () => {
  it('excludes the target and returns closest-first within the limit', () => {
    const results = findSimilarCars(onix, cars, { limit: 5 })
    expect(results).toHaveLength(5)
    expect(results.every((r) => r.car.id !== onix.id)).toBe(true)

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].similarityPct).toBeGreaterThanOrEqual(
        results[i].similarityPct,
      )
    }
  })

  it('reports deltas as candidate − target', () => {
    const [first] = findSimilarCars(kwid, [kwid, dolphinMini], { limit: 1 })
    expect(first.car.id).toBe(dolphinMini.id)
    expect(first.deltaLengthMm).toBe(
      dolphinMini.dimensions.lengthMm - kwid.dimensions.lengthMm,
    )
    expect(first.deltaWidthMm).toBe(
      dolphinMini.dimensions.widthMm - kwid.dimensions.widthMm,
    )
    expect(first.deltaHeightMm).toBe(
      dolphinMini.dimensions.heightMm - kwid.dimensions.heightMm,
    )
  })

  it('honors excludeIds', () => {
    const results = findSimilarCars(onix, cars, {
      limit: 10,
      excludeIds: [hb20.id, polo.id],
    })
    const ids = results.map((r) => r.car.id)
    expect(ids).not.toContain(hb20.id)
    expect(ids).not.toContain(polo.id)
    expect(ids).not.toContain(onix.id)
  })

  it('filters to the same body type when requested', () => {
    const results = findSimilarCars(onix, cars, {
      limit: 8,
      sameBodyType: true,
    })
    expect(results.length).toBeGreaterThan(0)
    expect(results.every((r) => r.car.bodyType === onix.bodyType)).toBe(true)
  })

  it('returns an empty list when every candidate is excluded', () => {
    expect(
      findSimilarCars(kwid, [kwid, dolphinMini], {
        excludeIds: [dolphinMini.id],
      }),
    ).toEqual([])
  })
})

describe('filterByMaxDimensions', () => {
  it('keeps cars within max length / width / height', () => {
    const filtered = filterByMaxDimensions(cars, {
      maxLengthMm: 4300,
      maxWidthMm: 1800,
      maxHeightMm: 1600,
    })
    expect(filtered.length).toBeGreaterThan(0)
    for (const car of filtered) {
      expect(car.dimensions.lengthMm).toBeLessThanOrEqual(4300)
      expect(car.dimensions.widthMm).toBeLessThanOrEqual(1800)
      expect(car.dimensions.heightMm).toBeLessThanOrEqual(1600)
    }
    expect(filtered.some((car) => car.id === hilux.id)).toBe(false)
  })

  it('ignores undefined caps (no-op filter)', () => {
    expect(filterByMaxDimensions(cars, {})).toHaveLength(cars.length)
  })

  it('applies min trunk and excludes cars without trunk data', () => {
    const filtered = filterByMaxDimensions(cars, { minTrunkLiters: 450 })
    expect(filtered.length).toBeGreaterThan(0)
    for (const car of filtered) {
      expect(car.dimensions.trunkLiters).toBeGreaterThanOrEqual(450)
    }
    // Shark has no trunk liters in the catalog.
    const shark = getCarById('byd-shark')!
    expect(shark.dimensions.trunkLiters).toBeUndefined()
    expect(filtered.some((car) => car.id === shark.id)).toBe(false)
  })

  it('applies min ground clearance when set', () => {
    const filtered = filterByMaxDimensions(cars, {
      minGroundClearanceMm: 200,
    })
    expect(filtered.length).toBeGreaterThan(0)
    for (const car of filtered) {
      expect(car.dimensions.groundClearanceMm).toBeGreaterThanOrEqual(200)
    }
  })

  it('combines max length with min trunk', () => {
    const filtered = filterByMaxDimensions(cars, {
      maxLengthMm: 4800,
      minTrunkLiters: 400,
    })
    for (const car of filtered) {
      expect(car.dimensions.lengthMm).toBeLessThanOrEqual(4800)
      expect(car.dimensions.trunkLiters).toBeGreaterThanOrEqual(400)
    }
  })
})
