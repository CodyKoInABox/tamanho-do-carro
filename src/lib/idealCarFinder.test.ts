import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  buildIdealCarReasons,
  DEFAULT_IDEAL_CAR_FINDER_INPUT,
  findIdealCars,
  formatClearanceCmLabel,
  formatLengthMetersLabel,
  GARAGE_SIZE_MAX_LENGTH_MM,
  garageMaxLengthMm,
  isElectrifiedPowertrain,
  matchesBodyPreference,
  NARROW_SPOT_MAX_WIDTH_MM,
  scoreBodyPreference,
  scoreGarageFit,
  scoreIdealCar,
  scoreNarrowSpot,
  scorePrimaryUse,
  type IdealCarFinderInput,
} from './idealCarFinder'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const onix = getCarById('chevrolet-onix')!
const corolla = getCarById('toyota-corolla')!
const compass = getCarById('jeep-compass')!
const hilux = getCarById('toyota-hilux')!
const tcross = getCarById('vw-t-cross')!

function expectDescendingScores(
  matches: ReturnType<typeof findIdealCars>,
): void {
  for (let i = 1; i < matches.length; i += 1) {
    expect(matches[i - 1]!.score).toBeGreaterThanOrEqual(matches[i]!.score)
  }
}

describe('format helpers', () => {
  it('formats length in meters with pt-BR decimals', () => {
    expect(formatLengthMetersLabel(4160)).toBe('4,16 m')
    expect(formatLengthMetersLabel(4075)).toBe('4,08 m')
  })

  it('formats ground clearance in cm', () => {
    expect(formatClearanceCmLabel(205)).toBe('20,5 cm')
    expect(formatClearanceCmLabel(200)).toBe('20 cm')
  })
})

describe('garage buckets', () => {
  it('exposes the documented max lengths', () => {
    expect(GARAGE_SIZE_MAX_LENGTH_MM.compact).toBe(4250)
    expect(GARAGE_SIZE_MAX_LENGTH_MM.medium).toBe(4650)
    expect(GARAGE_SIZE_MAX_LENGTH_MM.large).toBe(5100)
    expect(garageMaxLengthMm('any')).toBeNull()
    expect(garageMaxLengthMm('compact')).toBe(4250)
  })

  it('scores short city cars higher than pickups in a compact garage', () => {
    expect(scoreGarageFit(dolphinMini, 'compact')).toBeGreaterThan(
      scoreGarageFit(hilux, 'compact'),
    )
    expect(scoreGarageFit(kwid, 'compact')).toBeGreaterThan(70)
    expect(scoreGarageFit(hilux, 'compact')).toBeLessThan(40)
  })

  it('treats any-size garages as a neutral mid score', () => {
    expect(scoreGarageFit(hilux, 'any')).toBe(72)
    expect(scoreGarageFit(kwid, 'any')).toBe(72)
  })
})

describe('narrow spot', () => {
  it('uses the 182 cm width preference', () => {
    expect(NARROW_SPOT_MAX_WIDTH_MM).toBe(1820)
  })

  it('rewards cars at or under 182 cm when enabled', () => {
    const narrowCar: CarModel = {
      ...onix,
      dimensions: { ...onix.dimensions, widthMm: 1760 },
    }
    const wideCar: CarModel = {
      ...onix,
      dimensions: { ...onix.dimensions, widthMm: 1950 },
    }
    expect(scoreNarrowSpot(narrowCar, true)).toBeGreaterThan(
      scoreNarrowSpot(wideCar, true),
    )
    expect(scoreNarrowSpot(narrowCar, false)).toBe(70)
  })
})

describe('primary use scoring', () => {
  it('favors compact / agile cars for city use', () => {
    expect(scorePrimaryUse(kwid, 'city')).toBeGreaterThan(
      scorePrimaryUse(hilux, 'city'),
    )
    expect(scorePrimaryUse(dolphinMini, 'city')).toBeGreaterThan(
      scorePrimaryUse(compass, 'city'),
    )
  })

  it('favors trunk + wheelbase for family use', () => {
    expect(scorePrimaryUse(corolla, 'family')).toBeGreaterThan(
      scorePrimaryUse(kwid, 'family'),
    )
  })

  it('favors ground clearance for rough roads', () => {
    expect(scorePrimaryUse(compass, 'rough_roads')).toBeGreaterThan(
      scorePrimaryUse(dolphinMini, 'rough_roads'),
    )
    expect(scorePrimaryUse(hilux, 'rough_roads')).toBeGreaterThan(
      scorePrimaryUse(onix, 'rough_roads'),
    )
  })

  it('favors cargo volume / pickups for cargo use', () => {
    expect(scorePrimaryUse(hilux, 'cargo')).toBeGreaterThan(
      scorePrimaryUse(kwid, 'cargo'),
    )
  })
})

describe('body preference', () => {
  it('detects electrified powertrains', () => {
    expect(isElectrifiedPowertrain('eletrico')).toBe(true)
    expect(isElectrifiedPowertrain('hibrido')).toBe(true)
    expect(isElectrifiedPowertrain('hibrido-plug-in')).toBe(true)
    expect(isElectrifiedPowertrain('flex')).toBe(false)
  })

  it('matches body preference helpers', () => {
    expect(matchesBodyPreference(dolphinMini, 'hatch')).toBe(true)
    expect(matchesBodyPreference(dolphinMini, 'electrified')).toBe(true)
    expect(matchesBodyPreference(onix, 'electrified')).toBe(false)
    expect(matchesBodyPreference(hilux, 'pickup')).toBe(true)
    expect(matchesBodyPreference(hilux, 'any')).toBe(true)
  })

  it('scores exact body matches highest', () => {
    expect(scoreBodyPreference(tcross, 'suv')).toBe(100)
    expect(scoreBodyPreference(tcross, 'hatch')).toBeLessThan(40)
    expect(scoreBodyPreference(dolphinMini, 'electrified')).toBe(100)
    expect(scoreBodyPreference(onix, 'any')).toBe(70)
  })
})

describe('buildIdealCarReasons', () => {
  it('returns 2–3 pt-BR chips with useful units', () => {
    const input: IdealCarFinderInput = {
      garageSize: 'medium',
      primaryUse: 'family',
      bodyPreference: 'sedan',
      narrowSpot: false,
    }
    const breakdown = scoreIdealCar(corolla, input)
    const reasons = buildIdealCarReasons(corolla, input, breakdown)

    expect(reasons.length).toBeGreaterThanOrEqual(2)
    expect(reasons.length).toBeLessThanOrEqual(3)
    expect(reasons.some((r) => /Cabe|Comp\./i.test(r))).toBe(true)
    expect(reasons.some((r) => /Porta-malas|Entre-eixos|Sedã/i.test(r))).toBe(
      true,
    )
  })

  it('mentions ground clearance for rough_roads', () => {
    const input: IdealCarFinderInput = {
      ...DEFAULT_IDEAL_CAR_FINDER_INPUT,
      garageSize: 'large',
      primaryUse: 'rough_roads',
      bodyPreference: 'suv',
    }
    const breakdown = scoreIdealCar(compass, input)
    const reasons = buildIdealCarReasons(compass, input, breakdown)
    expect(reasons.some((r) => r.startsWith('Vão livre'))).toBe(true)
  })

  it('mentions narrow width when narrowSpot is on', () => {
    const input: IdealCarFinderInput = {
      garageSize: 'compact',
      primaryUse: 'city',
      bodyPreference: 'hatch',
      narrowSpot: true,
    }
    const breakdown = scoreIdealCar(kwid, input)
    const reasons = buildIdealCarReasons(kwid, input, breakdown)
    expect(reasons.some((r) => r.startsWith('Estreito'))).toBe(true)
  })
})

describe('findIdealCars', () => {
  it('returns at most 6 ranked matches by default', () => {
    const matches = findIdealCars(cars, DEFAULT_IDEAL_CAR_FINDER_INPUT)
    expect(matches).toHaveLength(6)
    expectDescendingScores(matches)
    for (const match of matches) {
      expect(match.score).toBeGreaterThanOrEqual(0)
      expect(match.score).toBeLessThanOrEqual(100)
      expect(match.reasons.length).toBeGreaterThanOrEqual(2)
      expect(match.reasons.length).toBeLessThanOrEqual(3)
    }
  })

  it('honors a custom limit', () => {
    const matches = findIdealCars(cars, DEFAULT_IDEAL_CAR_FINDER_INPUT, {
      limit: 3,
    })
    expect(matches).toHaveLength(3)
  })

  it('prefers compact cars for compact garage + city + hatch', () => {
    const matches = findIdealCars(cars, {
      garageSize: 'compact',
      primaryUse: 'city',
      bodyPreference: 'hatch',
      narrowSpot: true,
    })

    expect(matches[0]!.car.dimensions.lengthMm).toBeLessThanOrEqual(4250)
    expect(matches.slice(0, 3).every((m) => m.car.bodyType === 'hatch')).toBe(
      true,
    )
    expect(
      matches[0]!.car.dimensions.lengthMm,
    ).toBeLessThan(matches[matches.length - 1]!.car.dimensions.lengthMm + 1)
  })

  it('surfaces electrified models when asked', () => {
    const matches = findIdealCars(cars, {
      garageSize: 'medium',
      primaryUse: 'city',
      bodyPreference: 'electrified',
    })
    expect(
      matches.every((m) => isElectrifiedPowertrain(m.car.powertrain)),
    ).toBe(true)
  })

  it('surfaces pickups / big cargo for cargo + large garage', () => {
    const matches = findIdealCars(cars, {
      garageSize: 'large',
      primaryUse: 'cargo',
      bodyPreference: 'pickup',
    })
    expect(matches[0]!.car.bodyType).toBe('pickup')
    expect(
      matches.slice(0, 3).filter((m) => m.car.bodyType === 'pickup').length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('surfaces higher-clearance SUVs for rough roads', () => {
    const matches = findIdealCars(cars, {
      garageSize: 'large',
      primaryUse: 'rough_roads',
      bodyPreference: 'suv',
    })
    expect(matches[0]!.car.bodyType).toBe('suv')
    const topClearance = matches[0]!.car.dimensions.groundClearanceMm
    expect(topClearance).toBeDefined()
    expect(topClearance!).toBeGreaterThanOrEqual(170)
  })

  it('changes ranking when answers change', () => {
    const city = findIdealCars(cars, {
      garageSize: 'compact',
      primaryUse: 'city',
      bodyPreference: 'hatch',
    })
    const cargo = findIdealCars(cars, {
      garageSize: 'large',
      primaryUse: 'cargo',
      bodyPreference: 'pickup',
    })
    expect(city[0]!.car.id).not.toBe(cargo[0]!.car.id)
  })

  it('works on a tiny synthetic catalog', () => {
    const tiny = [kwid, hilux, corolla]
    const matches = findIdealCars(tiny, {
      garageSize: 'compact',
      primaryUse: 'city',
      bodyPreference: 'any',
    })
    expect(matches).toHaveLength(3)
    expect(matches[0]!.car.id).toBe(kwid.id)
    expect(matches[matches.length - 1]!.car.id).toBe(hilux.id)
  })
})
