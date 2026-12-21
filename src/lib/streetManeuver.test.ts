import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  DEFAULT_GATE_WIDTH_MM,
  ESTIMATED_MIRROR_OVERHANG_MM,
  FOLDED_MIRROR_ALLOWANCE_MM,
  GATE_PASS_THRESHOLDS,
  GATE_PRESETS,
  GATE_WIDTH_MAX_MM,
  GATE_WIDTH_MIN_MM,
  TURNING_AGILITY_THRESHOLDS_M,
  TURNING_CIRCLE_WHEELBASE_FACTOR,
  URBAN_LANE_WIDTHS_MM,
  carSpecFromModel,
  classifyGatePass,
  classifyTurningAgility,
  clampGateWidthMm,
  estimateTurningCircleFromWheelbaseM,
  evaluateGatePass,
  evaluateLaneFit,
  evaluateTurningCircle,
  resolveGateWidthMm,
  type CarSpec,
} from './streetManeuver'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

function asSpec(car: CarModel, overrides?: Partial<CarSpec>): CarSpec {
  return { ...carSpecFromModel(car), ...overrides }
}

describe('GATE_PRESETS', () => {
  it('lists Brazilian gate / corridor openings in mm', () => {
    expect(GATE_PRESETS).toEqual([
      { id: 'portao-antigo', label: 'Portão antigo 2,10 m', widthMm: 2100 },
      { id: 'corredor-padrao', label: 'Corredor padrão 2,30 m', widthMm: 2300 },
      { id: 'cancela-shopping', label: 'Cancela shopping 2,50 m', widthMm: 2500 },
      { id: 'portao-largo', label: 'Portão largo 2,80 m', widthMm: 2800 },
    ])
    expect(DEFAULT_GATE_WIDTH_MM).toBe(2300)
    expect(GATE_WIDTH_MIN_MM).toBe(1900)
    expect(GATE_WIDTH_MAX_MM).toBe(3200)
  })
})

describe('resolveGateWidthMm / evaluateGatePass', () => {
  it('uses body width + 60 mm when mirrors are folded', () => {
    const spec = asSpec(dolphinMini)
    const resolved = resolveGateWidthMm(spec, true)
    expect(resolved.widthMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(resolved.exact).toBe(false)

    const result = evaluateGatePass(spec, 2300, true)
    expect(result.effectiveWidthMm).toBe(resolved.widthMm)
    expect(result.mirrorWidthExact).toBe(false)
    expect(result.totalClearanceMm).toBe(2300 - resolved.widthMm)
    expect(result.perSideClearanceMm).toBe(result.totalClearanceMm / 2)
  })

  it('uses catalog widthWithMirrorsMm when mirrors are open', () => {
    const spec = asSpec(dolphinMini)
    const result = evaluateGatePass(spec, 2300, false)
    expect(result.effectiveWidthMm).toBe(
      dolphinMini.dimensions.widthWithMirrorsMm,
    )
    expect(result.mirrorWidthExact).toBe(true)
  })

  it('estimates mirror span when widthWithMirrorsMm is missing', () => {
    const spec = asSpec(dolphinMini, { widthWithMirrorsMm: undefined })
    const result = evaluateGatePass(spec, 2500, false)
    expect(result.effectiveWidthMm).toBe(
      dolphinMini.dimensions.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    )
    expect(result.mirrorWidthExact).toBe(false)
  })

  it('classifies per-side clearance into Portuguese verdicts', () => {
    expect(classifyGatePass(150)).toBe('folgado')
    expect(classifyGatePass(200)).toBe('folgado')
    expect(classifyGatePass(GATE_PASS_THRESHOLDS.folgadoPerSideMm)).toBe(
      'folgado',
    )
    expect(classifyGatePass(149)).toBe('atencao')
    expect(classifyGatePass(60)).toBe('atencao')
    expect(classifyGatePass(59)).toBe('apertado')
    expect(classifyGatePass(1)).toBe('apertado')
    expect(classifyGatePass(0)).toBe('nao-passa')
    expect(classifyGatePass(-10)).toBe('nao-passa')
  })

  it('marks a wide pickup as nao-passa in a Portão antigo', () => {
    const result = evaluateGatePass(asSpec(hilux), 2100, false)
    expect(result.verdict).toBe('nao-passa')
    expect(result.perSideClearanceMm).toBeLessThanOrEqual(0)
  })

  it('gives a city hatch folgado room in a Portão largo with mirrors folded', () => {
    const result = evaluateGatePass(asSpec(kwid), 2800, true)
    expect(result.verdict).toBe('folgado')
    expect(result.perSideClearanceMm).toBeGreaterThanOrEqual(
      GATE_PASS_THRESHOLDS.folgadoPerSideMm,
    )
  })
})

describe('evaluateTurningCircle', () => {
  it('estimates diameter from wheelbase when turningCircleM is missing', () => {
    const spec = asSpec(dolphinMini)
    const result = evaluateTurningCircle(spec)
    const expected =
      Math.round(
        ((dolphinMini.dimensions.wheelbaseMm / 1000) *
          TURNING_CIRCLE_WHEELBASE_FACTOR) *
          10,
      ) / 10

    expect(result.exact).toBe(false)
    expect(result.diameterM).toBe(expected)
    expect(result.diameterM).toBe(
      estimateTurningCircleFromWheelbaseM(dolphinMini.dimensions.wheelbaseMm),
    )
  })

  it('uses catalog turningCircleM when present and labels it exact', () => {
    const result = evaluateTurningCircle(
      asSpec(dolphinMini, { turningCircleM: 10.4 }),
    )
    expect(result.exact).toBe(true)
    expect(result.diameterM).toBe(10.4)
    expect(result.agility).toBe('boa')
  })

  it('classifies urban agility by diameter bands', () => {
    expect(classifyTurningAgility(10.2)).toBe('excelente')
    expect(classifyTurningAgility(TURNING_AGILITY_THRESHOLDS_M.excelente)).toBe(
      'excelente',
    )
    expect(classifyTurningAgility(10.3)).toBe('boa')
    expect(classifyTurningAgility(11.2)).toBe('boa')
    expect(classifyTurningAgility(11.3)).toBe('media')
    expect(classifyTurningAgility(12.2)).toBe('media')
    expect(classifyTurningAgility(12.3)).toBe('ampla')
  })

  it('rates a long-wheelbase pickup as broader than a city hatch', () => {
    const hatch = evaluateTurningCircle(asSpec(kwid))
    const pickup = evaluateTurningCircle(asSpec(hilux))
    expect(pickup.diameterM).toBeGreaterThan(hatch.diameterM)
  })
})

describe('evaluateLaneFit / clampGateWidthMm', () => {
  it('evaluates shoulder room in 2,75 m and 3,00 m urban lanes', () => {
    const narrow = evaluateLaneFit(
      asSpec(dolphinMini),
      URBAN_LANE_WIDTHS_MM.estreita,
    )
    const standard = evaluateLaneFit(
      asSpec(dolphinMini),
      URBAN_LANE_WIDTHS_MM.padrao,
    )

    expect(narrow.laneWidthMm).toBe(2750)
    expect(standard.laneWidthMm).toBe(3000)
    expect(narrow.carWidthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(standard.perSideClearanceMm).toBeGreaterThan(
      narrow.perSideClearanceMm,
    )
  })

  it('clamps gate slider values into 1,90–3,20 m', () => {
    expect(clampGateWidthMm(1500)).toBe(1900)
    expect(clampGateWidthMm(4000)).toBe(3200)
    expect(clampGateWidthMm(2450.4)).toBe(2450)
  })
})
