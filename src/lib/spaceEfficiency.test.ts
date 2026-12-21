import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  EFFICIENCY_INDEX_TIE_EPSILON,
  TRUNK_PER_M2_SCORE_MAX,
  TRUNK_PER_M2_SCORE_MIN,
  WHEELBASE_PCT_SCORE_MAX,
  WHEELBASE_PCT_SCORE_MIN,
  WEIGHT_PER_M2_SCORE_MAX,
  WEIGHT_PER_M2_SCORE_MIN,
  buildSpaceEfficiencyInsight,
  compareSpaceEfficiency,
  computeEfficiencyIndex,
  efficiencyBarRatios,
  footprintM2FromMm,
  scoreAscending,
  scoreDescending,
  trunkUtilizationLPerM2,
  weightDensityKgPerM2,
  wheelbasePackagingPct,
} from './spaceEfficiency'

const dolphin = getCarById('byd-dolphin')!
const dolphinMini = getCarById('byd-dolphin-mini')!
const corolla = getCarById('toyota-corolla')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const mobi = getCarById('fiat-mobi')!

function withDims(
  car: CarModel,
  patch: Partial<CarModel['dimensions']>,
): CarModel {
  return {
    ...car,
    dimensions: { ...car.dimensions, ...patch },
  }
}

describe('footprintM2FromMm', () => {
  it('computes (lengthMm/1000) × (widthMm/1000)', () => {
    expect(footprintM2FromMm(4000, 2000)).toBeCloseTo(8, 10)
    expect(footprintM2FromMm(4075, 1775)).toBeCloseTo(
      (4075 / 1000) * (1775 / 1000),
      10,
    )
  })

  it('returns 0 for non-positive dimensions', () => {
    expect(footprintM2FromMm(0, 1800)).toBe(0)
    expect(footprintM2FromMm(4000, -1)).toBe(0)
  })
})

describe('trunkUtilizationLPerM2', () => {
  it('divides trunk liters by footprint', () => {
    expect(trunkUtilizationLPerM2(330, 7.233125)).toBeCloseTo(
      330 / 7.233125,
      8,
    )
  })

  it('returns null when trunk is missing, zero, or negative', () => {
    expect(trunkUtilizationLPerM2(undefined, 7)).toBeNull()
    expect(trunkUtilizationLPerM2(0, 7)).toBeNull()
    expect(trunkUtilizationLPerM2(-10, 7)).toBeNull()
  })

  it('returns null when footprint is zero', () => {
    expect(trunkUtilizationLPerM2(300, 0)).toBeNull()
  })
})

describe('wheelbasePackagingPct', () => {
  it('returns (wheelbase / length) × 100', () => {
    expect(wheelbasePackagingPct(2700, 4290)).toBeCloseTo((2700 / 4290) * 100, 8)
    expect(wheelbasePackagingPct(2700, 4630)).toBeCloseTo((2700 / 4630) * 100, 8)
  })

  it('returns 0 when length is non-positive', () => {
    expect(wheelbasePackagingPct(2500, 0)).toBe(0)
  })

  it('scores modern EVs higher than long-overhang sedans', () => {
    const dolphinPct = wheelbasePackagingPct(
      dolphin.dimensions.wheelbaseMm,
      dolphin.dimensions.lengthMm,
    )
    const corollaPct = wheelbasePackagingPct(
      corolla.dimensions.wheelbaseMm,
      corolla.dimensions.lengthMm,
    )
    expect(dolphinPct).toBeGreaterThan(corollaPct)
  })
})

describe('weightDensityKgPerM2', () => {
  it('divides curb weight by footprint when available', () => {
    expect(weightDensityKgPerM2(1400, 7)).toBeCloseTo(200, 10)
  })

  it('returns null when weight is missing or non-positive', () => {
    expect(weightDensityKgPerM2(undefined, 7)).toBeNull()
    expect(weightDensityKgPerM2(0, 7)).toBeNull()
    expect(weightDensityKgPerM2(1000, 0)).toBeNull()
  })
})

describe('scoreAscending / scoreDescending', () => {
  it('maps min→0 and max→100 for ascending scores', () => {
    expect(scoreAscending(WHEELBASE_PCT_SCORE_MIN, WHEELBASE_PCT_SCORE_MIN, WHEELBASE_PCT_SCORE_MAX)).toBe(0)
    expect(scoreAscending(WHEELBASE_PCT_SCORE_MAX, WHEELBASE_PCT_SCORE_MIN, WHEELBASE_PCT_SCORE_MAX)).toBe(100)
    expect(
      scoreAscending(
        (WHEELBASE_PCT_SCORE_MIN + WHEELBASE_PCT_SCORE_MAX) / 2,
        WHEELBASE_PCT_SCORE_MIN,
        WHEELBASE_PCT_SCORE_MAX,
      ),
    ).toBeCloseTo(50, 5)
  })

  it('clamps outside the range', () => {
    expect(scoreAscending(10, TRUNK_PER_M2_SCORE_MIN, TRUNK_PER_M2_SCORE_MAX)).toBe(0)
    expect(scoreAscending(200, TRUNK_PER_M2_SCORE_MIN, TRUNK_PER_M2_SCORE_MAX)).toBe(100)
  })

  it('inverts for descending scores (lower weight density → higher)', () => {
    expect(
      scoreDescending(
        WEIGHT_PER_M2_SCORE_MIN,
        WEIGHT_PER_M2_SCORE_MIN,
        WEIGHT_PER_M2_SCORE_MAX,
      ),
    ).toBe(100)
    expect(
      scoreDescending(
        WEIGHT_PER_M2_SCORE_MAX,
        WEIGHT_PER_M2_SCORE_MIN,
        WEIGHT_PER_M2_SCORE_MAX,
      ),
    ).toBe(0)
  })
})

describe('computeEfficiencyIndex', () => {
  it('returns a 0–100 score using all three metrics', () => {
    const score = computeEfficiencyIndex({
      wheelbasePct: 60,
      trunkPerM2: 50,
      weightPerM2: 200,
    })
    expect(score).toBeGreaterThanOrEqual(0)
    expect(score).toBeLessThanOrEqual(100)
  })

  it('still scores when trunk liters are missing (pickups)', () => {
    const withTrunk = computeEfficiencyIndex({
      wheelbasePct: 58,
      trunkPerM2: 40,
      weightPerM2: 220,
    })
    const withoutTrunk = computeEfficiencyIndex({
      wheelbasePct: 58,
      trunkPerM2: null,
      weightPerM2: 220,
    })
    expect(withoutTrunk).toBeGreaterThanOrEqual(0)
    expect(withoutTrunk).toBeLessThanOrEqual(100)
    expect(withoutTrunk).not.toBe(withTrunk)
  })

  it('falls back to wheelbase-only when trunk and weight are missing', () => {
    const mid = computeEfficiencyIndex({
      wheelbasePct: (WHEELBASE_PCT_SCORE_MIN + WHEELBASE_PCT_SCORE_MAX) / 2,
      trunkPerM2: null,
      weightPerM2: null,
    })
    expect(mid).toBeCloseTo(50, 0)
  })

  it('rewards higher wheelbase packaging and trunk density', () => {
    const low = computeEfficiencyIndex({
      wheelbasePct: 54,
      trunkPerM2: 30,
      weightPerM2: 220,
    })
    const high = computeEfficiencyIndex({
      wheelbasePct: 63,
      trunkPerM2: 55,
      weightPerM2: 180,
    })
    expect(high).toBeGreaterThan(low)
  })
})

describe('efficiencyBarRatios', () => {
  it('normalizes both sides to the larger value', () => {
    expect(efficiencyBarRatios(80, 40)).toEqual({ ratioA: 1, ratioB: 0.5 })
  })

  it('handles missing sides and zeros', () => {
    expect(efficiencyBarRatios(null, 40)).toEqual({ ratioA: 0, ratioB: 1 })
    expect(efficiencyBarRatios(40, null)).toEqual({ ratioA: 1, ratioB: 0 })
    expect(efficiencyBarRatios(null, null)).toEqual({ ratioA: 0, ratioB: 0 })
    expect(efficiencyBarRatios(0, 0)).toEqual({ ratioA: 0, ratioB: 0 })
  })
})

describe('compareSpaceEfficiency', () => {
  it('computes footprint, trunk L/m², wheelbase %, weight/m², and index for both cars', () => {
    const comparison = compareSpaceEfficiency(dolphin, corolla)

    const expectedFootprintA =
      (dolphin.dimensions.lengthMm / 1000) *
      (dolphin.dimensions.widthMm / 1000)
    expect(comparison.a.footprintM2).toBeCloseTo(expectedFootprintA, 8)
    expect(comparison.a.trunkPerM2).toBeCloseTo(
      dolphin.dimensions.trunkLiters! / expectedFootprintA,
      6,
    )
    expect(comparison.a.wheelbasePct).toBeCloseTo(
      (dolphin.dimensions.wheelbaseMm / dolphin.dimensions.lengthMm) * 100,
      8,
    )
    expect(comparison.a.weightPerM2).toBeCloseTo(
      dolphin.dimensions.curbWeightKg! / expectedFootprintA,
      6,
    )
    expect(comparison.a.efficiencyIndex).toBeGreaterThanOrEqual(0)
    expect(comparison.a.efficiencyIndex).toBeLessThanOrEqual(100)
    expect(comparison.b.carId).toBe(corolla.id)
  })

  it('favors the Dolphin over the Corolla on wheelbase packaging', () => {
    const comparison = compareSpaceEfficiency(dolphin, corolla)
    expect(comparison.a.wheelbasePct).toBeGreaterThan(comparison.b.wheelbasePct)
    expect(comparison.winner).toBe('a')
    expect(comparison.insight).toMatch(/Dolphin/)
    expect(comparison.insight).toMatch(/entre-eixos/)
    expect(comparison.insight).toMatch(/L\/m²/)
  })

  it('handles pickups without trunk liters cleanly', () => {
    const comparison = compareSpaceEfficiency(dolphinMini, hilux)
    expect(comparison.b.trunkLiters).toBeUndefined()
    expect(comparison.b.trunkPerM2).toBeNull()
    expect(comparison.b.efficiencyIndex).toBeGreaterThanOrEqual(0)
    expect(comparison.insight.length).toBeGreaterThan(10)
  })

  it('treats near-equal indexes as a tie', () => {
    const twinA = withDims(mobi, {
      lengthMm: 3600,
      widthMm: 1600,
      wheelbaseMm: 2300,
      trunkLiters: 220,
      curbWeightKg: 980,
    })
    const twinB = withDims(kwid, {
      lengthMm: 3600,
      widthMm: 1600,
      wheelbaseMm: 2300,
      trunkLiters: 220,
      curbWeightKg: 980,
    })
    const comparison = compareSpaceEfficiency(twinA, twinB)
    expect(Math.abs(comparison.a.efficiencyIndex - comparison.b.efficiencyIndex)).toBeLessThan(
      EFFICIENCY_INDEX_TIE_EPSILON,
    )
    expect(comparison.winner).toBe('tie')
    expect(comparison.insight).toMatch(/praticamente equivalente/i)
  })

  it('returns null trunk utilization for zero trunk liters', () => {
    const zeroTrunk = withDims(kwid, { trunkLiters: 0 })
    const comparison = compareSpaceEfficiency(zeroTrunk, dolphinMini)
    expect(comparison.a.trunkPerM2).toBeNull()
  })
})

describe('buildSpaceEfficiencyInsight', () => {
  it('names the winner with wheelbase advantage and trunk density', () => {
    const comparison = compareSpaceEfficiency(dolphin, corolla)
    const insight = buildSpaceEfficiencyInsight(
      comparison.a,
      comparison.b,
      'a',
    )
    expect(insight).toMatch(/^O BYD Dolphin /)
    expect(insight).toMatch(/entre-eixos/)
    expect(insight).toMatch(/L\/m² de porta-malas/)
  })

  it('builds a tie sentence without crowning a winner', () => {
    const comparison = compareSpaceEfficiency(dolphinMini, dolphinMini)
    expect(
      buildSpaceEfficiencyInsight(comparison.a, comparison.b, 'tie'),
    ).toMatch(/praticamente equivalente/)
  })
})
