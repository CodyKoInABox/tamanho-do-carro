import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  COMFORTABLE_SPARE_MM,
  DEFAULT_GAP_LENGTH_MM,
  GAP_LENGTH_MAX_MM,
  GAP_LENGTH_MIN_MM,
  IMPOSSIBLE_SPARE_MM,
  PARALLEL_PARKING_LABELS,
  PARALLEL_PARKING_PRESETS,
  TIGHT_SPARE_MM,
  carSpecFromModel,
  classifyParallelParking,
  clampGapLengthMm,
  compareParallelParking,
  evaluateParallelParking,
  recommendedMinSpareMm,
  type ParallelParkingCar,
} from './parallelParking'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

function asSpec(car: CarModel): ParallelParkingCar {
  return carSpecFromModel(car)
}

describe('PARALLEL_PARKING_PRESETS', () => {
  it('lists Brazilian street gap lengths in mm', () => {
    expect(PARALLEL_PARKING_PRESETS).toEqual([
      {
        id: 'vaga-apertada-centro',
        label: 'Vaga apertada de centro',
        gapLengthMm: 5000,
      },
      {
        id: 'zona-azul-sp',
        label: 'Zona Azul padrão (SP)',
        gapLengthMm: 5500,
      },
      {
        id: 'vaga-residencial',
        label: 'Vaga residencial folgada',
        gapLengthMm: 6200,
      },
      {
        id: 'vaga-larga-avenida',
        label: 'Vaga larga de avenida',
        gapLengthMm: 7000,
      },
    ])
    expect(DEFAULT_GAP_LENGTH_MM).toBe(5500)
    expect(GAP_LENGTH_MIN_MM).toBe(4500)
    expect(GAP_LENGTH_MAX_MM).toBe(7500)
  })
})

describe('recommendedMinSpareMm', () => {
  it('is at least 800 mm and scales with 22% of car length', () => {
    expect(recommendedMinSpareMm(3000)).toBe(800) // 0.22×3000 = 660 → floor 800
    expect(recommendedMinSpareMm(4075)).toBe(Math.round(4075 * 0.22))
    expect(recommendedMinSpareMm(5325)).toBe(Math.round(5325 * 0.22))
  })
})

describe('classifyParallelParking', () => {
  it('maps spare thresholds to difficulty bands', () => {
    expect(classifyParallelParking(COMFORTABLE_SPARE_MM)).toBe('easy')
    expect(classifyParallelParking(2000)).toBe('easy')
    expect(classifyParallelParking(COMFORTABLE_SPARE_MM - 1)).toBe('tight')
    expect(classifyParallelParking(TIGHT_SPARE_MM)).toBe('tight')
    expect(classifyParallelParking(TIGHT_SPARE_MM - 1)).toBe('very-tight')
    expect(classifyParallelParking(IMPOSSIBLE_SPARE_MM)).toBe('very-tight')
    expect(classifyParallelParking(IMPOSSIBLE_SPARE_MM - 1)).toBe('impossible')
    expect(classifyParallelParking(-100)).toBe('impossible')
  })
})

describe('clampGapLengthMm', () => {
  it('clamps and snaps to 100 mm steps', () => {
    expect(clampGapLengthMm(4000)).toBe(GAP_LENGTH_MIN_MM)
    expect(clampGapLengthMm(8000)).toBe(GAP_LENGTH_MAX_MM)
    expect(clampGapLengthMm(5530)).toBe(5500)
    expect(clampGapLengthMm(5550)).toBe(5600)
    expect(clampGapLengthMm(Number.NaN)).toBe(DEFAULT_GAP_LENGTH_MM)
  })
})

describe('evaluateParallelParking', () => {
  it('computes spare, per-bumper margin, and Portuguese labels for a hatch', () => {
    const gap = 5500
    const result = evaluateParallelParking(asSpec(kwid), gap)
    const spare = gap - kwid.dimensions.lengthMm

    expect(result.carLengthMm).toBe(kwid.dimensions.lengthMm)
    expect(result.gapLengthMm).toBe(gap)
    expect(result.spareLengthMm).toBe(spare)
    expect(result.perBumperMarginMm).toBe(Math.round(spare / 2))
    expect(result.recommendedMinSpareMm).toBe(
      recommendedMinSpareMm(kwid.dimensions.lengthMm),
    )
    expect(result.difficulty).toBe('easy')
    expect(result.label).toBe(PARALLEL_PARKING_LABELS.easy)
    expect(result.tip.length).toBeGreaterThan(10)
    expect(result.meetsRecommended).toBe(true)
  })

  it('marks a long pickup as impossible in a 5,0 m centro gap', () => {
    const result = evaluateParallelParking(asSpec(shark), 5000)
    expect(result.spareLengthMm).toBe(5000 - shark.dimensions.lengthMm)
    expect(result.spareLengthMm).toBeLessThan(IMPOSSIBLE_SPARE_MM)
    expect(result.difficulty).toBe('impossible')
    expect(result.label).toBe(PARALLEL_PARKING_LABELS.impossible)
    expect(result.meetsRecommended).toBe(false)
  })

  it('classifies a midsize car as tight when spare is between 600 and 1200', () => {
    // Hilux 5325 → spare 675 in a 6000 mm gap → tight
    const result = evaluateParallelParking(asSpec(hilux), 6000)
    expect(result.spareLengthMm).toBe(675)
    expect(result.difficulty).toBe('tight')
    expect(result.label).toBe(PARALLEL_PARKING_LABELS.tight)
  })

  it('classifies very-tight when spare is between 250 and 600', () => {
    // Hilux 5325 → spare 375 in a 5700 mm gap
    const result = evaluateParallelParking(asSpec(hilux), 5700)
    expect(result.spareLengthMm).toBe(375)
    expect(result.difficulty).toBe('very-tight')
    expect(result.label).toBe(PARALLEL_PARKING_LABELS['very-tight'])
  })
})

describe('compareParallelParking', () => {
  it('gives the shorter car the spare advantage', () => {
    const comparison = compareParallelParking(
      asSpec(dolphinMini),
      asSpec(kwid),
      5500,
    )
    expect(comparison.spareDeltaMm).toBe(
      comparison.a.spareLengthMm - comparison.b.spareLengthMm,
    )
    // Kwid is shorter → more spare → advantage b
    expect(comparison.advantage).toBe('b')
    expect(comparison.spareDeltaMm).toBeLessThan(0)
  })

  it('ties when both cars share the same length', () => {
    const twin: ParallelParkingCar = { lengthMm: 4000 }
    const comparison = compareParallelParking(twin, twin, 5500)
    expect(comparison.advantage).toBe('tie')
    expect(comparison.spareDeltaMm).toBe(0)
  })
})
