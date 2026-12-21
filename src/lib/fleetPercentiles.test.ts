import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  buildFleetPercentileBadge,
  computeExactPercentile,
  computeFleetPercentiles,
  computeMedian,
  computeTrackPercent,
  FLEET_DIMENSIONS,
  getFleetDimension,
  pickDefaultFleetPairIds,
  type FleetCarSpec,
} from './fleetPercentiles'
import { formatLinearMm, formatOptionalNumber } from './format'

function minimalCar(
  overrides: Partial<FleetCarSpec> &
    Pick<FleetCarSpec, 'id' | 'brand' | 'model' | 'dimensions'>,
): FleetCarSpec {
  return {
    ...overrides,
  }
}

const SAMPLE: FleetCarSpec[] = [
  minimalCar({
    id: 'a-short',
    brand: 'Alpha',
    model: 'Curto',
    dimensions: {
      lengthMm: 3500,
      widthMm: 1600,
      heightMm: 1400,
      wheelbaseMm: 2300,
      trunkLiters: 200,
      groundClearanceMm: 120,
      curbWeightKg: 900,
    },
  }),
  minimalCar({
    id: 'b-mid',
    brand: 'Beta',
    model: 'Médio',
    dimensions: {
      lengthMm: 4200,
      widthMm: 1750,
      heightMm: 1550,
      wheelbaseMm: 2600,
      trunkLiters: 400,
      groundClearanceMm: 170,
      curbWeightKg: 1300,
    },
  }),
  minimalCar({
    id: 'c-long',
    brand: 'Gamma',
    model: 'Longo',
    dimensions: {
      lengthMm: 5200,
      widthMm: 1950,
      heightMm: 1850,
      wheelbaseMm: 3100,
      trunkLiters: 600,
      groundClearanceMm: 250,
      curbWeightKg: 2100,
    },
  }),
  minimalCar({
    id: 'd-no-trunk',
    brand: 'Delta',
    model: 'Sem Porta-malas',
    dimensions: {
      lengthMm: 4800,
      widthMm: 1900,
      heightMm: 1800,
      wheelbaseMm: 2900,
      groundClearanceMm: 220,
      curbWeightKg: 1800,
    },
  }),
  minimalCar({
    id: 'e-zero-weight',
    brand: 'Echo',
    model: 'Zero',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 350,
      groundClearanceMm: 150,
      curbWeightKg: 0,
    },
  }),
]

describe('FLEET_DIMENSIONS', () => {
  it('defines the six expected dimensions', () => {
    expect(FLEET_DIMENSIONS.map((d) => d.id)).toEqual([
      'length',
      'width',
      'height',
      'trunk',
      'clearance',
      'weight',
    ])
  })

  it('labels match Brazilian product copy', () => {
    expect(getFleetDimension('length').label).toBe('Comprimento')
    expect(getFleetDimension('width').label).toBe('Largura')
    expect(getFleetDimension('height').label).toBe('Altura')
    expect(getFleetDimension('trunk').label).toBe('Porta-malas')
    expect(getFleetDimension('clearance').label).toBe('Vão livre')
    expect(getFleetDimension('weight').label).toBe('Peso')
  })

  it('reads weight from curbWeightKg', () => {
    expect(getFleetDimension('weight').getValue(SAMPLE[0]!)).toBe(900)
  })
})

describe('computeMedian', () => {
  it('returns the middle value for odd-length lists', () => {
    expect(computeMedian([1, 2, 3])).toBe(2)
  })

  it('averages the two middle values for even-length lists', () => {
    expect(computeMedian([1, 2, 3, 4])).toBe(2.5)
  })

  it('throws on empty input', () => {
    expect(() => computeMedian([])).toThrow(/non-empty/i)
  })
})

describe('computeExactPercentile', () => {
  it('returns 0 for the minimum and ~100 for values above the max', () => {
    const sorted = [10, 20, 30, 40, 50]
    expect(computeExactPercentile(sorted, 10)).toBe(0)
    expect(computeExactPercentile(sorted, 50)).toBe(80)
    expect(computeExactPercentile(sorted, 60)).toBe(100)
  })

  it('counts only values strictly below (ties do not inflate the rank)', () => {
    const sorted = [100, 200, 200, 300]
    expect(computeExactPercentile(sorted, 200)).toBe(25)
  })

  it('returns 0 for an empty catalog', () => {
    expect(computeExactPercentile([], 42)).toBe(0)
  })
})

describe('computeTrackPercent', () => {
  it('maps min to 0 and max to 100', () => {
    expect(computeTrackPercent(100, 100, 200)).toBe(0)
    expect(computeTrackPercent(200, 100, 200)).toBe(100)
    expect(computeTrackPercent(150, 100, 200)).toBe(50)
  })

  it('returns 50 when the span collapses', () => {
    expect(computeTrackPercent(120, 120, 120)).toBe(50)
  })
})

describe('buildFleetPercentileBadge', () => {
  const length = getFleetDimension('length')
  const trunk = getFleetDimension('trunk')
  const width = getFleetDimension('width')

  it('uses “Mais … que N%” for mid-high percentiles', () => {
    expect(buildFleetPercentileBadge(length, 82)).toBe(
      'Mais longo que 82% dos carros',
    )
  })

  it('uses “Top N% em …” for the extreme high end', () => {
    expect(buildFleetPercentileBadge(trunk, 88)).toBe('Top 12% em porta-malas')
  })

  it('uses “Entre os 25% mais …” for the low quartile', () => {
    expect(buildFleetPercentileBadge(width, 12)).toBe(
      'Entre os 25% mais estreitos',
    )
  })

  it('clamps out-of-range percentiles', () => {
    expect(buildFleetPercentileBadge(length, 150)).toMatch(/^Top /)
    expect(buildFleetPercentileBadge(length, -5)).toMatch(/^Entre os 25%/)
  })
})

describe('computeFleetPercentiles', () => {
  it('computes min / median / max and percentiles for length', () => {
    const result = computeFleetPercentiles(SAMPLE[0]!, SAMPLE[2]!, SAMPLE)
    const length = result.rows.find((row) => row.dimension.id === 'length')
    expect(length).toBeTruthy()
    expect(length!.distribution.min).toBe(3500)
    expect(length!.distribution.max).toBe(5200)
    expect(length!.distribution.median).toBe(4200)
    expect(length!.distribution.count).toBe(5)

    expect(length!.car1.percentile).toBe(0)
    expect(length!.car1.badge).toBe('Entre os 25% mais curtos')
    expect(length!.car1.formattedValue).toBe(formatLinearMm(3500, 'mm'))
    expect(length!.car1.trackPercent).toBe(0)

    expect(length!.car2.percentile).toBe(80)
    expect(length!.car2.badge).toBe('Mais longo que 80% dos carros')
    expect(length!.car2.trackPercent).toBe(100)
  })

  it('skips missing / non-positive optional measures in the distribution', () => {
    const result = computeFleetPercentiles(SAMPLE[0]!, SAMPLE[3]!, SAMPLE)
    const trunk = result.rows.find((row) => row.dimension.id === 'trunk')
    expect(trunk!.distribution.count).toBe(4)
    expect(trunk!.car2.value).toBeUndefined()
    expect(trunk!.car2.percentile).toBeUndefined()
    expect(trunk!.car2.badge).toBeNull()
    expect(trunk!.car2.formattedValue).toBe('—')

    const weight = result.rows.find((row) => row.dimension.id === 'weight')
    // curbWeightKg: 0 on e-zero-weight is excluded.
    expect(weight!.distribution.count).toBe(4)
    expect(weight!.car1.formattedValue).toBe(formatOptionalNumber(900, 'kg'))
  })

  it('emits Top-N badges for very high trunk percentiles', () => {
    const result = computeFleetPercentiles(SAMPLE[2]!, SAMPLE[0]!, SAMPLE)
    const trunk = result.rows.find((row) => row.dimension.id === 'trunk')
    // 600 L is strictly above 3 of 4 eligible → 75% (mid badge), not Top.
    expect(trunk!.car1.percentile).toBe(75)
    expect(trunk!.car1.badge).toBe('Mais espaçoso que 75% dos carros')

    // Force a top-tier case with a larger fleet of smaller trunks.
    const fleet: FleetCarSpec[] = Array.from({ length: 20 }, (_, i) =>
      minimalCar({
        id: `fleet-${i}`,
        brand: 'Fleet',
        model: `N${i}`,
        dimensions: {
          lengthMm: 4000,
          widthMm: 1700,
          heightMm: 1500,
          wheelbaseMm: 2500,
          trunkLiters: 200 + i,
          groundClearanceMm: 150,
          curbWeightKg: 1200,
        },
      }),
    )
    const hero = minimalCar({
      id: 'hero',
      brand: 'Hero',
      model: 'Max',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1700,
        heightMm: 1500,
        wheelbaseMm: 2500,
        trunkLiters: 900,
        groundClearanceMm: 150,
        curbWeightKg: 1200,
      },
    })
    const top = computeFleetPercentiles(hero, fleet[0]!, [...fleet, hero])
    const topTrunk = top.rows.find((row) => row.dimension.id === 'trunk')
    expect(topTrunk!.car1.percentile).toBe(95)
    expect(topTrunk!.car1.badge).toBe('Top 5% em porta-malas')
  })

  it('reports catalogSize and six rows', () => {
    const result = computeFleetPercentiles(SAMPLE[0]!, SAMPLE[1]!, SAMPLE)
    expect(result.catalogSize).toBe(SAMPLE.length)
    expect(result.rows).toHaveLength(6)
  })

  it('works against the live Brazilian catalog', () => {
    const dolphin = getCarById('byd-dolphin-mini')
    const hilux = getCarById('toyota-hilux')
    expect(dolphin).toBeTruthy()
    expect(hilux).toBeTruthy()
    if (!dolphin || !hilux) return

    const result = computeFleetPercentiles(
      dolphin,
      hilux,
      cars as CarModel[],
    )
    expect(result.catalogSize).toBeGreaterThan(200)
    expect(result.rows).toHaveLength(6)

    const length = result.rows.find((row) => row.dimension.id === 'length')!
    expect(length.distribution.min).toBeLessThan(length.distribution.median)
    expect(length.distribution.median).toBeLessThanOrEqual(
      length.distribution.max,
    )
    expect(length.car1.percentile).toBeDefined()
    expect(length.car2.percentile).toBeDefined()
    // Hilux should sit much higher in length than Dolphin Mini.
    expect(length.car2.percentile!).toBeGreaterThan(length.car1.percentile!)
  })
})

describe('pickDefaultFleetPairIds', () => {
  it('prefers curated Brazilian pairings when present', () => {
    expect(pickDefaultFleetPairIds(cars)).toEqual([
      'byd-dolphin-mini',
      'renault-kwid',
    ])
  })

  it('falls back to the first two catalog entries', () => {
    const tiny = SAMPLE.slice(0, 2)
    expect(pickDefaultFleetPairIds(tiny)).toEqual(['a-short', 'b-mid'])
  })

  it('returns null when fewer than two cars exist', () => {
    expect(pickDefaultFleetPairIds([])).toBeNull()
    expect(pickDefaultFleetPairIds(SAMPLE.slice(0, 1))).toBeNull()
  })
})
