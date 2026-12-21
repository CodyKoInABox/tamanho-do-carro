import { describe, expect, it } from 'vitest'
import type { CarModel } from '../types/car'
import {
  LINEUP_CONVOY_GAP_MM,
  computeLineupStats,
  formatConvoyLengthLabel,
  lineupStatsCarLabel,
} from './lineupStats'

function stubCar(
  overrides: Partial<CarModel> &
    Pick<CarModel, 'id' | 'brand' | 'model'> & {
      dimensions: CarModel['dimensions']
    },
): CarModel {
  return {
    generation: '1ª geração',
    yearStart: 2024,
    yearEnd: null,
    bodyType: 'hatch',
    segment: 'B',
    powertrain: 'flex',
    popularInBrazil: true,
    missingOnCarsized: false,
    visual: {
      hoodRatio: 0.25,
      cabinRatio: 0.5,
      trunkRatio: 0.25,
      roofSlope: 0.3,
      defaultColor: '#0f766e',
    },
    ...overrides,
  }
}

const short = stubCar({
  id: 'short',
  brand: 'Alpha',
  model: 'Curto',
  dimensions: {
    lengthMm: 3500,
    widthMm: 1600,
    heightMm: 1400,
    wheelbaseMm: 2300,
    trunkLiters: 200,
    curbWeightKg: 1100,
  },
})

const mid = stubCar({
  id: 'mid',
  brand: 'Beta',
  model: 'Médio',
  dimensions: {
    lengthMm: 4200,
    widthMm: 1800,
    heightMm: 1550,
    wheelbaseMm: 2600,
    trunkLiters: 350,
    curbWeightKg: 1400,
  },
})

const long = stubCar({
  id: 'long',
  brand: 'Gamma',
  model: 'Longo',
  bodyType: 'suv',
  dimensions: {
    lengthMm: 4800,
    widthMm: 1950,
    heightMm: 1750,
    wheelbaseMm: 2800,
    trunkLiters: 520,
    curbWeightKg: 1800,
  },
})

const sparse = stubCar({
  id: 'sparse',
  brand: 'Delta',
  model: 'Sem Opcionais',
  dimensions: {
    lengthMm: 4000,
    widthMm: 1700,
    heightMm: 1500,
    wheelbaseMm: 2500,
    // trunkLiters / curbWeightKg missing
  },
})

const wideLight = stubCar({
  id: 'wide-light',
  brand: 'Echo',
  model: 'Largo Leve',
  dimensions: {
    lengthMm: 4100,
    widthMm: 2100,
    heightMm: 1600,
    wheelbaseMm: 2550,
    trunkLiters: 300,
    curbWeightKg: 980,
  },
})

describe('LINEUP_CONVOY_GAP_MM', () => {
  it('uses a 600 mm parking gap between consecutive cars', () => {
    expect(LINEUP_CONVOY_GAP_MM).toBe(600)
  })
})

describe('computeLineupStats', () => {
  it('returns null for fewer than two cars', () => {
    expect(computeLineupStats([])).toBeNull()
    expect(computeLineupStats([short])).toBeNull()
  })

  it('sums lengths and adds gaps between consecutive cars', () => {
    const stats = computeLineupStats([short, mid, long])!
    expect(stats.totalLengthMm).toBe(3500 + 4200 + 4800)
    expect(stats.convoyLengthWithGapsMm).toBe(
      3500 + 4200 + 4800 + 2 * LINEUP_CONVOY_GAP_MM,
    )
  })

  it('uses a single gap for a two-car convoy', () => {
    const stats = computeLineupStats([short, long])!
    expect(stats.totalLengthMm).toBe(8300)
    expect(stats.convoyLengthWithGapsMm).toBe(8300 + LINEUP_CONVOY_GAP_MM)
  })

  it('averages length, width, and trunk liters', () => {
    const stats = computeLineupStats([short, mid, long])!
    expect(stats.averageLengthMm).toBeCloseTo((3500 + 4200 + 4800) / 3, 10)
    expect(stats.averageWidthMm).toBeCloseTo((1600 + 1800 + 1950) / 3, 10)
    expect(stats.averageTrunkLiters).toBeCloseTo((200 + 350 + 520) / 3, 10)
  })

  it('averages trunk only over cars that publish liters', () => {
    const stats = computeLineupStats([short, sparse, long])!
    expect(stats.averageTrunkLiters).toBeCloseTo((200 + 520) / 2, 10)
  })

  it('returns null averageTrunkLiters when no car lists trunk volume', () => {
    const a = stubCar({
      id: 'a',
      brand: 'A',
      model: 'Um',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1700,
        heightMm: 1500,
        wheelbaseMm: 2500,
      },
    })
    const b = stubCar({
      id: 'b',
      brand: 'B',
      model: 'Dois',
      dimensions: {
        lengthMm: 4100,
        widthMm: 1710,
        heightMm: 1510,
        wheelbaseMm: 2510,
      },
    })
    const stats = computeLineupStats([a, b])!
    expect(stats.averageTrunkLiters).toBeNull()
    expect(stats.largestTrunk).toBeNull()
  })

  it('identifies length, width, trunk, and weight extremes', () => {
    const stats = computeLineupStats([short, mid, long, wideLight])!
    expect(stats.longest.id).toBe('long')
    expect(stats.shortest.id).toBe('short')
    expect(stats.widest.id).toBe('wide-light')
    expect(stats.narrowest.id).toBe('short')
    expect(stats.largestTrunk!.id).toBe('long')
    expect(stats.lightest!.id).toBe('wide-light')
    expect(stats.lengthSpreadMm).toBe(4800 - 3500)
  })

  it('skips missing optional fields when picking trunk / weight extremes', () => {
    const stats = computeLineupStats([sparse, short, mid])!
    expect(stats.largestTrunk!.id).toBe('mid')
    expect(stats.lightest!.id).toBe('short')
  })

  it('returns null lightest when no curb weights are published', () => {
    const a = stubCar({
      id: 'a',
      brand: 'A',
      model: 'Um',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1700,
        heightMm: 1500,
        wheelbaseMm: 2500,
        trunkLiters: 300,
      },
    })
    const b = stubCar({
      id: 'b',
      brand: 'B',
      model: 'Dois',
      dimensions: {
        lengthMm: 4100,
        widthMm: 1800,
        heightMm: 1600,
        wheelbaseMm: 2600,
        trunkLiters: 400,
      },
    })
    expect(computeLineupStats([a, b])!.lightest).toBeNull()
  })

  it('keeps the first car on tied extremes', () => {
    const twinA = stubCar({
      id: 'twin-a',
      brand: 'Twin',
      model: 'A',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1800,
        heightMm: 1500,
        wheelbaseMm: 2500,
        trunkLiters: 300,
        curbWeightKg: 1200,
      },
    })
    const twinB = stubCar({
      id: 'twin-b',
      brand: 'Twin',
      model: 'B',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1800,
        heightMm: 1500,
        wheelbaseMm: 2500,
        trunkLiters: 300,
        curbWeightKg: 1200,
      },
    })
    const stats = computeLineupStats([twinA, twinB])!
    expect(stats.longest.id).toBe('twin-a')
    expect(stats.shortest.id).toBe('twin-a')
    expect(stats.widest.id).toBe('twin-a')
    expect(stats.narrowest.id).toBe('twin-a')
    expect(stats.largestTrunk!.id).toBe('twin-a')
    expect(stats.lightest!.id).toBe('twin-a')
    expect(stats.lengthSpreadMm).toBe(0)
  })

  it('supports six-car lineups for convoy math', () => {
    const fleet = [short, mid, long, sparse, wideLight, short].map(
      (car, index) =>
        stubCar({
          ...car,
          id: `${car.id}-${index}`,
          dimensions: { ...car.dimensions },
        }),
    )
    const stats = computeLineupStats(fleet)!
    const expectedTotal = fleet.reduce(
      (sum, car) => sum + car.dimensions.lengthMm,
      0,
    )
    expect(stats.totalLengthMm).toBe(expectedTotal)
    expect(stats.convoyLengthWithGapsMm).toBe(
      expectedTotal + 5 * LINEUP_CONVOY_GAP_MM,
    )
  })
})

describe('lineupStatsCarLabel', () => {
  it('joins brand and model', () => {
    expect(lineupStatsCarLabel(short)).toBe('Alpha Curto')
    expect(lineupStatsCarLabel(long)).toBe('Gamma Longo')
  })
})

describe('formatConvoyLengthLabel', () => {
  it('formats meters in pt-BR with the folgas suffix', () => {
    // 18450 mm → 18,45 m
    expect(formatConvoyLengthLabel(18_450)).toBe('18,45 m com folgas')
    expect(formatConvoyLengthLabel(8300 + LINEUP_CONVOY_GAP_MM)).toBe(
      '8,90 m com folgas',
    )
  })
})
