import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  MICRO_CAR_LENGTH_MM,
  REAR_BENCH_WIDTH_FACTOR,
  REAR_BENCH_WIDTH_MAX_MM,
  REAR_BENCH_WIDTH_MIN_MM,
  REAR_SEAT_FIT_THRESHOLDS,
  REAR_SEAT_PRESETS,
  REAR_SEAT_PRESET_BY_ID,
  carSpecFromModel,
  centerSeatWidthMm,
  classifyRearSeatFit,
  compareRearSeatFit,
  estimateRearBenchWidthMm,
  evaluateRearSeatFit,
  hasLimitedRearAccess,
  requiredWidthForPreset,
  rearBenchWidthFactor,
  type RearSeatFitCar,
} from './rearSeatFit'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const spin = getCarById('chevrolet-spin')!

function asSpec(car: CarModel, overrides?: Partial<RearSeatFitCar>): RearSeatFitCar {
  return { ...carSpecFromModel(car), ...overrides }
}

describe('REAR_SEAT_PRESETS', () => {
  it('lists the five Brazilian family / child-seat configurations', () => {
    expect(REAR_SEAT_PRESETS.map((p) => p.id)).toEqual([
      '3-adultos',
      '2-cadeirinhas-adulto',
      'bebe-cadeirinha-adulto',
      '3-cadeirinhas',
      '2-adultos-booster',
    ])
    expect(REAR_SEAT_PRESET_BY_ID['3-adultos'].label).toBe('3 adultos')
    expect(REAR_SEAT_PRESET_BY_ID['2-cadeirinhas-adulto'].label).toBe(
      '2 cadeirinhas + 1 adulto',
    )
    expect(REAR_SEAT_PRESET_BY_ID['bebe-cadeirinha-adulto'].label).toBe(
      'Bebê-conforto + cadeirinha + adulto',
    )
    expect(REAR_SEAT_PRESET_BY_ID['3-cadeirinhas'].label).toBe(
      '3 cadeirinhas infantis',
    )
    expect(REAR_SEAT_PRESET_BY_ID['2-adultos-booster'].label).toBe(
      '2 adultos + assento (booster)',
    )
  })

  it('encodes the documented seat widths for each preset', () => {
    expect(requiredWidthForPreset(REAR_SEAT_PRESET_BY_ID['3-adultos'])).toBe(
      3 * 460,
    )
    expect(REAR_SEAT_PRESET_BY_ID['3-adultos'].adultTightMm).toBe(425)
    expect(
      requiredWidthForPreset(REAR_SEAT_PRESET_BY_ID['2-cadeirinhas-adulto']),
    ).toBe(450 + 430 + 450)
    expect(
      requiredWidthForPreset(REAR_SEAT_PRESET_BY_ID['bebe-cadeirinha-adulto']),
    ).toBe(440 + 450 + 430)
    expect(
      requiredWidthForPreset(REAR_SEAT_PRESET_BY_ID['3-cadeirinhas']),
    ).toBe(3 * 450)
    expect(
      requiredWidthForPreset(REAR_SEAT_PRESET_BY_ID['2-adultos-booster']),
    ).toBe(450 + 390 + 450)

    expect(centerSeatWidthMm(REAR_SEAT_PRESET_BY_ID['3-adultos'])).toBe(460)
    expect(
      centerSeatWidthMm(REAR_SEAT_PRESET_BY_ID['2-cadeirinhas-adulto']),
    ).toBe(430)
    expect(centerSeatWidthMm(REAR_SEAT_PRESET_BY_ID['2-adultos-booster'])).toBe(
      390,
    )
  })
})

describe('estimateRearBenchWidthMm', () => {
  it('uses ~0.77 for hatches / sedans / SUVs and clamps cleanly', () => {
    expect(rearBenchWidthFactor('hatch')).toBe(0.77)
    expect(rearBenchWidthFactor('sedan')).toBe(0.77)
    expect(rearBenchWidthFactor('suv')).toBe(0.77)
    expect(REAR_BENCH_WIDTH_FACTOR.coupe).toBe(0.77)
    expect(REAR_BENCH_WIDTH_FACTOR.wagon).toBe(0.77)

    const spec = asSpec(dolphinMini)
    const expected = Math.round(
      dolphinMini.dimensions.widthMm * REAR_BENCH_WIDTH_FACTOR.hatch,
    )
    expect(estimateRearBenchWidthMm(spec)).toBe(expected)
    expect(estimateRearBenchWidthMm(spec)).toBeGreaterThanOrEqual(
      REAR_BENCH_WIDTH_MIN_MM,
    )
    expect(estimateRearBenchWidthMm(spec)).toBeLessThanOrEqual(
      REAR_BENCH_WIDTH_MAX_MM,
    )
  })

  it('uses ~0.79 for minivans and pickups', () => {
    expect(rearBenchWidthFactor('minivan')).toBe(0.79)
    expect(rearBenchWidthFactor('pickup')).toBe(0.79)

    const pickup = asSpec(hilux)
    expect(estimateRearBenchWidthMm(pickup)).toBe(
      Math.round(hilux.dimensions.widthMm * 0.79),
    )

    expect(estimateRearBenchWidthMm(asSpec(spin))).toBe(
      Math.round(spin.dimensions.widthMm * 0.79),
    )
  })

  it('clamps extreme widths to the soft bench range', () => {
    const tiny: RearSeatFitCar = {
      bodyType: 'hatch',
      widthMm: 800,
      lengthMm: 3000,
    }
    expect(estimateRearBenchWidthMm(tiny)).toBe(REAR_BENCH_WIDTH_MIN_MM)

    const huge: RearSeatFitCar = {
      bodyType: 'pickup',
      widthMm: 2800,
      lengthMm: 5500,
    }
    expect(estimateRearBenchWidthMm(huge)).toBe(REAR_BENCH_WIDTH_MAX_MM)
  })
})

describe('classifyRearSeatFit / evaluateRearSeatFit', () => {
  it('classifies margin bands into comfortable / tight / no-fit', () => {
    expect(classifyRearSeatFit(40)).toBe('comfortable')
    expect(classifyRearSeatFit(200)).toBe('comfortable')
    expect(classifyRearSeatFit(REAR_SEAT_FIT_THRESHOLDS.comfortableMm)).toBe(
      'comfortable',
    )
    expect(classifyRearSeatFit(39)).toBe('tight')
    expect(classifyRearSeatFit(0)).toBe('tight')
    expect(classifyRearSeatFit(REAR_SEAT_FIT_THRESHOLDS.tightMm)).toBe('tight')
    expect(classifyRearSeatFit(-31)).toBe('no-fit')
    expect(classifyRearSeatFit(-200)).toBe('no-fit')
  })

  it('returns bench, required, margin, center seat, status and Portuguese verdict', () => {
    const result = evaluateRearSeatFit(asSpec(dolphinMini), '3-adultos')
    const bench = estimateRearBenchWidthMm(asSpec(dolphinMini))
    const required = 3 * 460

    expect(result.benchWidthMm).toBe(bench)
    expect(result.requiredWidthMm).toBe(required)
    expect(result.marginMm).toBe(bench - required)
    expect(result.centerSeatMm).toBe(460)
    expect(result.status).toBe(classifyRearSeatFit(result.marginMm))
    expect(result.verdict).toMatch(/Cabe|Não cabe/)
    expect(result.seats).toHaveLength(3)
  })

  it('marks a narrow city hatch as no-fit for 3 cadeirinhas', () => {
    const result = evaluateRearSeatFit(asSpec(kwid), '3-cadeirinhas')
    // Kwid: 1579 × 0.77 ≈ 1216 mm; 3×450 = 1350 → margin ≈ −134
    expect(result.benchWidthMm).toBe(Math.round(1579 * 0.77))
    expect(result.requiredWidthMm).toBe(1350)
    expect(result.marginMm).toBeLessThan(REAR_SEAT_FIT_THRESHOLDS.tightMm)
    expect(result.status).toBe('no-fit')
    expect(result.verdict).toMatch(/Não cabe/)
  })

  it('gives a wide pickup more room than a city hatch for 3 adultos', () => {
    const comparison = compareRearSeatFit(
      asSpec(hilux),
      asSpec(kwid),
      '3-adultos',
    )
    expect(comparison.advantage).toBe('a')
    expect(comparison.marginDeltaMm).toBeGreaterThan(0)
    expect(comparison.a.benchWidthMm).toBeGreaterThan(comparison.b.benchWidthMm)
  })
})

describe('hasLimitedRearAccess', () => {
  it('flags seats === 2 when the field exists', () => {
    const coupe = asSpec(dolphinMini, { seats: 2, lengthMm: 4200 })
    expect(hasLimitedRearAccess(coupe)).toBe(true)

    const result = evaluateRearSeatFit(coupe, '3-adultos')
    expect(result.limitedRearAccess).toBe(true)
    expect(result.verdict).toMatch(/2 portas|cupê|micro/i)
  })

  it(`flags micro cars shorter than ${MICRO_CAR_LENGTH_MM} mm`, () => {
    const micro: RearSeatFitCar = {
      bodyType: 'hatch',
      widthMm: 1500,
      lengthMm: MICRO_CAR_LENGTH_MM - 1,
    }
    expect(hasLimitedRearAccess(micro)).toBe(true)
    expect(hasLimitedRearAccess(asSpec(kwid))).toBe(false)
    expect(hasLimitedRearAccess(asSpec(dolphinMini))).toBe(false)
  })
})
