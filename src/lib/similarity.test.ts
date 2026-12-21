import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import {
  CITY_AGILE_MAX_LENGTH_DELTA_MM,
  dimensionalDistance,
  distanceToSimilarityPct,
  filterByMaxDimensions,
  findSimilarCars,
  findSmartReplacements,
  formatGoalClearanceChip,
  formatGoalCmChip,
  formatGoalTrunkChip,
  formatGoalTurningChip,
  HIGHER_CLEARANCE_LENGTH_TOLERANCE_MM,
  MORE_TRUNK_MAX_LENGTH_DELTA_MM,
  NARROWER_SPOT_LENGTH_TOLERANCE_MM,
  normalizedDimDistance,
  resolveBodyOrMirrorWidthMm,
  resolveTurningCircleM,
  SIMILARITY_WEIGHTS,
  SMALLER_GARAGE_WHEELBASE_RATIO_TOLERANCE,
  SMART_GOAL_OPTIONS,
} from './similarity'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const onix = getCarById('chevrolet-onix')!
const hb20 = getCarById('hyundai-hb20')!
const polo = getCarById('vw-polo')!
const tCross = getCarById('vw-t-cross')!
const voyage = getCarById('vw-voyage')!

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

describe('goal chip formatters', () => {
  it('formats integer cm / trunk / clearance / turning chips in pt-BR', () => {
    expect(formatGoalCmChip(140, 'comp.')).toBe('+14 cm comp.')
    expect(formatGoalCmChip(-140, 'larg.')).toBe('−14 cm larg.')
    expect(formatGoalTrunkChip(85)).toBe('+85 L mala')
    expect(formatGoalClearanceChip(32)).toBe('+3,2 cm vão livre')
    expect(formatGoalTurningChip(-0.4)).toBe('−0,4 m giro')
  })
})

describe('findSmartReplacements', () => {
  it('exposes the six Substituto Inteligente goal chips', () => {
    expect(SMART_GOAL_OPTIONS.map((goal) => goal.id)).toEqual([
      'similar-size',
      'more-trunk',
      'smaller-garage',
      'higher-clearance',
      'narrower-spot',
      'city-agile',
    ])
  })

  it('preserves classic similar-size ranking and deltas', () => {
    const classic = findSimilarCars(onix, cars, {
      limit: 6,
      excludeIds: [hb20.id],
    })
    const smart = findSmartReplacements(onix, cars, {
      limit: 6,
      excludeIds: [hb20.id],
      goal: 'similar-size',
    })

    expect(smart.map((match) => match.car.id)).toEqual(
      classic.map((match) => match.car.id),
    )
    expect(smart[0].goalId).toBe('similar-size')
    expect(smart[0].goalScore).toBe(classic[0].similarityPct)
    expect(smart[0].goalChips.map((chip) => chip.key)).toEqual([
      'length',
      'width',
      'height',
    ])
    expect(smart[0].goalChips[0].label).toMatch(/comp\./)
  })

  it('defaults to similar-size when goal is omitted', () => {
    const classic = findSimilarCars(kwid, cars, { limit: 4 })
    const smart = findSmartReplacements(kwid, cars, { limit: 4 })
    expect(smart.map((match) => match.car.id)).toEqual(
      classic.map((match) => match.car.id),
    )
  })

  it('ranks more-trunk by trunk gain within +10 cm length', () => {
    const results = findSmartReplacements(onix, cars, {
      limit: 8,
      goal: 'more-trunk',
    })
    expect(results.length).toBeGreaterThan(0)

    for (const match of results) {
      expect(match.goalId).toBe('more-trunk')
      expect(match.car.dimensions.trunkLiters).toBeGreaterThan(
        onix.dimensions.trunkLiters!,
      )
      expect(match.car.dimensions.lengthMm).toBeLessThanOrEqual(
        onix.dimensions.lengthMm + MORE_TRUNK_MAX_LENGTH_DELTA_MM,
      )
      expect(match.deltaTrunkLiters).toBe(
        match.car.dimensions.trunkLiters! - onix.dimensions.trunkLiters!,
      )
      expect(match.goalChips[0].label).toMatch(/L mala/)
    }

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].goalScore).toBeGreaterThanOrEqual(
        results[i].goalScore,
      )
    }

    expect(results.some((match) => match.car.id === voyage.id)).toBe(true)
    expect(results.some((match) => match.car.id === tCross.id)).toBe(true)
  })

  it('rejects more-trunk candidates that are too long or lack trunk gain', () => {
    const longSedan = {
      ...voyage,
      id: 'fake-long-sedan',
      dimensions: {
        ...voyage.dimensions,
        lengthMm: onix.dimensions.lengthMm + MORE_TRUNK_MAX_LENGTH_DELTA_MM + 1,
        trunkLiters: onix.dimensions.trunkLiters! + 200,
      },
    }
    const sameTrunk = {
      ...hb20,
      id: 'fake-same-trunk',
      dimensions: {
        ...hb20.dimensions,
        trunkLiters: onix.dimensions.trunkLiters,
      },
    }
    const results = findSmartReplacements(
      onix,
      [onix, voyage, longSedan, sameTrunk],
      { goal: 'more-trunk', limit: 10 },
    )
    expect(results.map((match) => match.car.id)).toEqual([voyage.id])
  })

  it('keeps smaller-garage cars shorter, narrower, and proportion-safe', () => {
    const results = findSmartReplacements(onix, cars, {
      limit: 8,
      goal: 'smaller-garage',
    })
    expect(results.length).toBeGreaterThan(0)

    const targetRatio =
      onix.dimensions.wheelbaseMm / onix.dimensions.lengthMm

    for (const match of results) {
      expect(match.car.dimensions.lengthMm).toBeLessThan(
        onix.dimensions.lengthMm,
      )
      expect(match.car.dimensions.widthMm).toBeLessThan(onix.dimensions.widthMm)
      const ratio =
        match.car.dimensions.wheelbaseMm / match.car.dimensions.lengthMm
      expect(Math.abs(ratio - targetRatio)).toBeLessThanOrEqual(
        SMALLER_GARAGE_WHEELBASE_RATIO_TOLERANCE + 1e-9,
      )
      expect(match.goalChips[0].label).toMatch(/comp\./)
      expect(match.goalChips[1].label).toMatch(/larg\./)
      expect(match.deltaLengthMm).toBeLessThan(0)
      expect(match.deltaWidthMm).toBeLessThan(0)
    }

    expect(results.some((match) => match.car.id === kwid.id)).toBe(true)
  })

  it('ranks higher-clearance by ground-clearance gain within ±15 cm length', () => {
    const results = findSmartReplacements(onix, cars, {
      limit: 8,
      goal: 'higher-clearance',
    })
    expect(results.length).toBeGreaterThan(0)

    for (const match of results) {
      expect(match.car.dimensions.groundClearanceMm!).toBeGreaterThan(
        onix.dimensions.groundClearanceMm!,
      )
      expect(
        Math.abs(
          match.car.dimensions.lengthMm - onix.dimensions.lengthMm,
        ),
      ).toBeLessThanOrEqual(HIGHER_CLEARANCE_LENGTH_TOLERANCE_MM)
      expect(match.goalChips[0].label).toMatch(/vão livre/)
      expect(match.deltaGroundClearanceMm).toBeGreaterThan(0)
    }

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].goalScore).toBeGreaterThanOrEqual(
        results[i].goalScore,
      )
    }
  })

  it('ranks narrower-spot by mirror/body width reduction', () => {
    const results = findSmartReplacements(onix, cars, {
      limit: 8,
      goal: 'narrower-spot',
    })
    expect(results.length).toBeGreaterThan(0)

    const targetWidth = resolveBodyOrMirrorWidthMm(onix)
    for (const match of results) {
      const width = resolveBodyOrMirrorWidthMm(match.car)
      expect(width).toBeLessThan(targetWidth)
      const lengthOk =
        Math.abs(match.car.dimensions.lengthMm - onix.dimensions.lengthMm) <=
        NARROWER_SPOT_LENGTH_TOLERANCE_MM
      const categoryOk =
        match.car.bodyType === onix.bodyType ||
        match.car.segment === onix.segment
      expect(lengthOk || categoryOk).toBe(true)
      expect(match.goalChips[0].label).toMatch(/larg\./)
      expect(match.deltaWidthWithMirrorsMm).toBeLessThan(0)
    }

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].goalScore).toBeGreaterThanOrEqual(
        results[i].goalScore,
      )
    }
  })

  it('ranks city-agile by tighter turning circle and compact length', () => {
    const results = findSmartReplacements(hilux, cars, {
      limit: 8,
      goal: 'city-agile',
    })
    expect(results.length).toBeGreaterThan(0)

    const targetTurn = resolveTurningCircleM(hilux)
    for (const match of results) {
      expect(resolveTurningCircleM(match.car)).toBeLessThan(targetTurn)
      expect(match.car.dimensions.lengthMm).toBeLessThanOrEqual(
        hilux.dimensions.lengthMm + CITY_AGILE_MAX_LENGTH_DELTA_MM,
      )
      expect(match.goalChips[0].label).toMatch(/m giro/)
      expect(match.deltaTurningCircleM!).toBeLessThan(0)
    }

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].goalScore).toBeGreaterThanOrEqual(
        results[i].goalScore,
      )
    }
  })

  it('honors excludeIds and sameBodyType across goal modes', () => {
    const results = findSmartReplacements(onix, cars, {
      limit: 10,
      goal: 'more-trunk',
      excludeIds: [voyage.id, tCross.id],
      sameBodyType: true,
    })
    expect(results.every((match) => match.car.bodyType === onix.bodyType)).toBe(
      true,
    )
    expect(results.every((match) => match.car.id !== voyage.id)).toBe(true)
    expect(results.every((match) => match.car.id !== tCross.id)).toBe(true)
    expect(results.every((match) => match.car.id !== onix.id)).toBe(true)
  })

  it('returns an empty list when no candidate fits the goal', () => {
    expect(
      findSmartReplacements(kwid, [kwid, dolphinMini], {
        goal: 'more-trunk',
        excludeIds: [dolphinMini.id],
      }),
    ).toEqual([])
  })
})
