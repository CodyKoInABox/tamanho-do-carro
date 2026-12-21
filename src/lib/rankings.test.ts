import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  computeRanking,
  getRankingMetric,
  RANKING_METRICS,
  type CarSpec,
  type RankingMetric,
} from './rankings'
import { formatLinearMm, formatOptionalNumber } from './format'

function minimalCar(
  overrides: Partial<CarSpec> &
    Pick<CarSpec, 'id' | 'brand' | 'model' | 'dimensions'>,
): CarSpec {
  return {
    generation: '1ª geração',
    yearStart: 2024,
    yearEnd: null,
    bodyType: 'hatch',
    ...overrides,
  }
}

const SAMPLE: CarSpec[] = [
  minimalCar({
    id: 'a-short',
    brand: 'Alpha',
    model: 'Curto',
    bodyType: 'hatch',
    dimensions: {
      lengthMm: 3500,
      widthMm: 1600,
      heightMm: 1400,
      wheelbaseMm: 2300,
      trunkLiters: 200,
      groundClearanceMm: 120,
    },
  }),
  minimalCar({
    id: 'b-tall',
    brand: 'Beta',
    model: 'Alto',
    bodyType: 'suv',
    dimensions: {
      lengthMm: 4500,
      widthMm: 1900,
      heightMm: 1800,
      wheelbaseMm: 2700,
      trunkLiters: 500,
      groundClearanceMm: 220,
    },
  }),
  minimalCar({
    id: 'c-no-trunk',
    brand: 'Gamma',
    model: 'Sem Porta-malas',
    bodyType: 'pickup',
    dimensions: {
      lengthMm: 5200,
      widthMm: 1950,
      heightMm: 1850,
      wheelbaseMm: 3100,
      groundClearanceMm: 250,
      // trunkLiters missing
    },
  }),
  minimalCar({
    id: 'd-zero-clearance',
    brand: 'Delta',
    model: 'Zero',
    bodyType: 'sedan',
    dimensions: {
      lengthMm: 4600,
      widthMm: 1800,
      heightMm: 1450,
      wheelbaseMm: 2700,
      trunkLiters: 450,
      groundClearanceMm: 0,
    },
  }),
  minimalCar({
    id: 'e-tie-a',
    brand: 'Echo',
    model: 'Empate',
    generation: 'A',
    bodyType: 'hatch',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 300,
      groundClearanceMm: 150,
    },
  }),
  minimalCar({
    id: 'e-tie-b',
    brand: 'Echo',
    model: 'Empate',
    generation: 'B',
    bodyType: 'hatch',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 300,
      groundClearanceMm: 150,
    },
  }),
]

describe('RANKING_METRICS', () => {
  it('defines the six expected metrics', () => {
    expect(RANKING_METRICS.map((m) => m.id)).toEqual([
      'trunk',
      'compact',
      'longest',
      'clearance',
      'widest',
      'tallest',
    ])
  })

  it('labels match the Brazilian product copy', () => {
    expect(getRankingMetric('trunk').label).toMatch(/porta-malas/i)
    expect(getRankingMetric('compact').label).toMatch(/compacto/i)
    expect(getRankingMetric('longest').label).toMatch(/comprido/i)
    expect(getRankingMetric('clearance').label).toMatch(/vão livre/i)
    expect(getRankingMetric('widest').label).toMatch(/largo/i)
    expect(getRankingMetric('tallest').label).toMatch(/alto/i)
  })
})

describe('computeRanking', () => {
  it('ranks trunk descending and skips cars without positive liters', () => {
    const ranked = computeRanking(SAMPLE, 'trunk', { limit: 10 })
    expect(ranked.map((r) => r.car.id)).toEqual([
      'b-tall',
      'd-zero-clearance',
      'e-tie-a',
      'e-tie-b',
      'a-short',
    ])
    expect(ranked.every((r) => r.value > 0)).toBe(true)
    expect(ranked.find((r) => r.car.id === 'c-no-trunk')).toBeUndefined()
    expect(ranked[0].formattedValue).toBe(formatOptionalNumber(500, 'L'))
    expect(ranked[0].rank).toBe(1)
    expect(ranked[0].barPercent).toBe(100)
  })

  it('ranks compact ascending by length', () => {
    const ranked = computeRanking(SAMPLE, 'compact', { limit: 3 })
    expect(ranked.map((r) => r.car.id)).toEqual([
      'a-short',
      'e-tie-a',
      'e-tie-b',
    ])
    expect(ranked[0].value).toBe(3500)
    expect(ranked[0].barPercent).toBe(100)
    // Longer cars get a shorter “win” bar when ascending.
    expect(ranked[1].barPercent).toBeLessThan(100)
    expect(ranked[1].barPercent).toBe(
      Math.round((3500 / 4000) * 100),
    )
  })

  it('ranks longest / widest / tallest / clearance descending', () => {
    expect(computeRanking(SAMPLE, 'longest')[0].car.id).toBe('c-no-trunk')
    expect(computeRanking(SAMPLE, 'widest')[0].car.id).toBe('c-no-trunk')
    expect(computeRanking(SAMPLE, 'tallest')[0].car.id).toBe('c-no-trunk')
    expect(computeRanking(SAMPLE, 'clearance')[0].car.id).toBe('c-no-trunk')
    // Zero clearance is excluded.
    expect(
      computeRanking(SAMPLE, 'clearance').find(
        (r) => r.car.id === 'd-zero-clearance',
      ),
    ).toBeUndefined()
  })

  it('filters by category when not all', () => {
    const hatches = computeRanking(SAMPLE, 'trunk', {
      category: 'hatch',
      limit: 10,
    })
    expect(hatches.every((r) => r.car.bodyType === 'hatch')).toBe(true)
    expect(hatches.map((r) => r.car.id)).toEqual([
      'e-tie-a',
      'e-tie-b',
      'a-short',
    ])

    const all = computeRanking(SAMPLE, 'trunk', { category: 'all' })
    expect(all.length).toBeGreaterThan(hatches.length)
  })

  it('uses brand + model + generation as deterministic tie-breaker', () => {
    const ranked = computeRanking(SAMPLE, 'trunk', { limit: 10 })
    const ties = ranked.filter((r) => r.value === 300)
    expect(ties.map((r) => r.car.id)).toEqual(['e-tie-a', 'e-tie-b'])
  })

  it('respects the limit and assigns sequential ranks', () => {
    const ranked = computeRanking(SAMPLE, 'longest', { limit: 2 })
    expect(ranked).toHaveLength(2)
    expect(ranked.map((r) => r.rank)).toEqual([1, 2])
  })

  it('formats linear values in pt-BR via formatLinearMm', () => {
    const [first] = computeRanking(SAMPLE, 'clearance', { limit: 1 })
    expect(first.formattedValue).toBe(formatLinearMm(250, 'mm'))
  })

  it('returns proportional barPercent relative to the leader', () => {
    const ranked = computeRanking(SAMPLE, 'trunk', { limit: 10 })
    const leader = ranked[0]
    for (const entry of ranked) {
      expect(entry.barPercent).toBe(
        Math.round((entry.value / leader.value) * 100),
      )
      expect(entry.barPercent).toBeGreaterThanOrEqual(0)
      expect(entry.barPercent).toBeLessThanOrEqual(100)
    }
  })

  it('works against the live Brazilian catalog', () => {
    const metrics: RankingMetric[] = [
      'trunk',
      'compact',
      'longest',
      'clearance',
      'widest',
      'tallest',
    ]
    for (const metric of metrics) {
      const ranked = computeRanking(cars as CarModel[], metric, { limit: 8 })
      expect(ranked.length).toBeGreaterThan(0)
      expect(ranked.length).toBeLessThanOrEqual(8)
      for (let i = 1; i < ranked.length; i++) {
        const def = getRankingMetric(metric)
        if (def.direction === 'desc') {
          expect(ranked[i - 1].value).toBeGreaterThanOrEqual(ranked[i].value)
        } else {
          expect(ranked[i - 1].value).toBeLessThanOrEqual(ranked[i].value)
        }
      }
    }

    const compactSuv = computeRanking(cars, 'compact', {
      category: 'suv',
      limit: 5,
    })
    expect(compactSuv.every((r) => r.car.bodyType === 'suv')).toBe(true)
  })

  it('keeps known extremes from the catalog', () => {
    const hilux = getCarById('toyota-hilux')
    const kwid = getCarById('renault-kwid')
    expect(hilux).toBeTruthy()
    expect(kwid).toBeTruthy()

    const longest = computeRanking(cars, 'longest', { limit: 20 })
    const compact = computeRanking(cars, 'compact', { limit: 20 })

    // Hilux is among the longest pickups; Kwid among the most compact.
    if (hilux) {
      expect(longest.some((r) => r.car.id === hilux.id)).toBe(true)
    }
    if (kwid) {
      expect(compact.some((r) => r.car.id === kwid.id)).toBe(true)
    }
  })
})
