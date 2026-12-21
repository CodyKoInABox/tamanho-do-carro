import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  BALSA_LENGTH_CLASS_LABELS,
  CLEARANCE_TIGHT_MARGIN_MM,
  DEFAULT_BALSA_LIMITS,
  DEFAULT_GUINCHO_LIMITS,
  DEFAULT_TUNEL_LIMITS,
  ESTIMATED_MIRROR_OVERHANG_MM,
  EVERYDAY_SCENARIOS,
  EVERYDAY_VERDICT_LABELS,
  LINEAR_TIGHT_MARGIN_MM,
  carSpecFromModel,
  clampBalsaLaneMm,
  clampGuinchoLengthMm,
  clampGuinchoWeightKg,
  clampTunelClearanceMm,
  clampTunelHeightMm,
  clampTunelWidthMm,
  compareEverydayFit,
  evaluateBalsaFit,
  evaluateEverydayFit,
  evaluateGuinchoFit,
  evaluateTunelFit,
  resolveMirrorWidthMm,
  type EverydayLimitsCar,
} from './everydayLimits'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

function asSpec(
  car: CarModel,
  overrides?: Partial<EverydayLimitsCar>,
): EverydayLimitsCar {
  return { ...carSpecFromModel(car), ...overrides }
}

describe('EVERYDAY_SCENARIOS / labels', () => {
  it('lists the three Brazilian everyday presets', () => {
    expect(EVERYDAY_SCENARIOS.map((s) => s.id)).toEqual([
      'tunel',
      'guincho',
      'balsa',
    ])
    expect(EVERYDAY_VERDICT_LABELS.passa).toBe('Passa tranquilo')
    expect(EVERYDAY_VERDICT_LABELS.atencao).toBe('Atenção')
    expect(EVERYDAY_VERDICT_LABELS['nao-recomendado']).toBe('Não recomendado')
  })

  it('exposes realistic default limits in cm / kg', () => {
    expect(DEFAULT_TUNEL_LIMITS).toEqual({
      maxWidthMm: 2150,
      maxHeightMm: 2050,
      minClearanceMm: 120,
    })
    expect(DEFAULT_GUINCHO_LIMITS).toEqual({
      maxLengthMm: 5200,
      maxWeightKg: 2400,
      lowClearanceWarnMm: 130,
    })
    expect(DEFAULT_BALSA_LIMITS).toEqual({
      maxLaneWidthMm: 2200,
      compactMaxLengthMm: 4500,
    })
  })
})

describe('resolveMirrorWidthMm', () => {
  it('uses catalog widthWithMirrorsMm when present', () => {
    const resolved = resolveMirrorWidthMm(asSpec(dolphinMini))
    expect(resolved.widthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(resolved.exact).toBe(true)
  })

  it('estimates mirror span when widthWithMirrorsMm is missing', () => {
    const resolved = resolveMirrorWidthMm(
      asSpec(dolphinMini, { widthWithMirrorsMm: undefined }),
    )
    expect(resolved.widthMm).toBe(
      dolphinMini.dimensions.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    )
    expect(resolved.exact).toBe(false)
  })
})

describe('evaluateTunelFit', () => {
  it('passes a compact hatch in the default wash tunnel', () => {
    const result = evaluateTunelFit(asSpec(kwid))
    expect(result.scenario).toBe('tunel')
    expect(result.verdict).toBe('passa')
    expect(result.width.marginMm).toBeGreaterThanOrEqual(LINEAR_TIGHT_MARGIN_MM)
    expect(result.height.marginMm).toBeGreaterThanOrEqual(LINEAR_TIGHT_MARGIN_MM)
    expect(result.clearance.marginMm).toBeGreaterThanOrEqual(
      CLEARANCE_TIGHT_MARGIN_MM,
    )
    expect(result.mirrorWidthExact).toBe(true)
    expect(result.clearanceUnknown).toBe(false)
  })

  it('marks nao-recomendado when mirrors exceed tunnel width', () => {
    const result = evaluateTunelFit(asSpec(hilux), {
      ...DEFAULT_TUNEL_LIMITS,
      maxWidthMm: 2000,
    })
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.width.marginMm).toBeLessThan(0)
  })

  it('marks nao-recomendado when height exceeds the tunnel', () => {
    const result = evaluateTunelFit(asSpec(hilux), {
      ...DEFAULT_TUNEL_LIMITS,
      maxHeightMm: 1700,
    })
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.height.marginMm).toBeLessThan(0)
  })

  it('marks nao-recomendado when ground clearance is below the rail', () => {
    const result = evaluateTunelFit(
      asSpec(kwid, { groundClearanceMm: 100 }),
      DEFAULT_TUNEL_LIMITS,
    )
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.clearance.marginMm).toBe(-20)
  })

  it('marks atencao when clearance is unknown', () => {
    const result = evaluateTunelFit(
      asSpec(kwid, { groundClearanceMm: undefined }),
    )
    expect(result.clearanceUnknown).toBe(true)
    expect(result.clearance.marginMm).toBeNull()
    expect(result.verdict).toBe('atencao')
  })

  it('marks atencao when width margin is tight but positive', () => {
    const width = kwid.dimensions.widthWithMirrorsMm!
    const result = evaluateTunelFit(asSpec(kwid), {
      ...DEFAULT_TUNEL_LIMITS,
      maxWidthMm: width + 30,
    })
    expect(result.width.marginMm).toBe(30)
    expect(result.verdict).toBe('atencao')
  })
})

describe('evaluateGuinchoFit', () => {
  it('passes a light hatch on the default platform', () => {
    const result = evaluateGuinchoFit(asSpec(kwid))
    expect(result.scenario).toBe('guincho')
    expect(result.verdict).toBe('passa')
    expect(result.lowClearanceWarning).toBe(false)
    expect(result.weight.marginKg).toBeGreaterThan(0)
    expect(result.length.marginMm).toBeGreaterThan(0)
  })

  it('marks nao-recomendado when length exceeds the platform', () => {
    const result = evaluateGuinchoFit(asSpec(hilux), {
      ...DEFAULT_GUINCHO_LIMITS,
      maxLengthMm: 5000,
    })
    expect(hilux.dimensions.lengthMm).toBeGreaterThan(5000)
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.length.marginMm).toBeLessThan(0)
  })

  it('marks nao-recomendado when curb weight exceeds the limit', () => {
    const result = evaluateGuinchoFit(
      asSpec(hilux, { curbWeightKg: 2600 }),
      DEFAULT_GUINCHO_LIMITS,
    )
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.weight.marginKg).toBe(-200)
  })

  it('warns about low clearance needing prancha rebaixada', () => {
    const result = evaluateGuinchoFit(
      asSpec(kwid, { groundClearanceMm: 120 }),
    )
    expect(result.lowClearanceWarning).toBe(true)
    expect(result.clearanceMm).toBe(120)
    expect(result.verdict).toBe('atencao')
  })

  it('marks atencao when curb weight is unknown', () => {
    const result = evaluateGuinchoFit(
      asSpec(kwid, { curbWeightKg: undefined }),
    )
    expect(result.weightUnknown).toBe(true)
    expect(result.weight.marginKg).toBeNull()
    expect(result.verdict).toBe('atencao')
  })
})

describe('evaluateBalsaFit', () => {
  it('passes a compact city car in the default ferry lane', () => {
    const result = evaluateBalsaFit(asSpec(kwid))
    expect(result.scenario).toBe('balsa')
    expect(result.verdict).toBe('passa')
    expect(result.lengthClass).toBe('compacto')
    expect(BALSA_LENGTH_CLASS_LABELS.compacto).toContain('450')
    expect(result.laneWidth.marginMm).toBeGreaterThanOrEqual(
      LINEAR_TIGHT_MARGIN_MM,
    )
  })

  it('classifies mid/large length and raises atencao', () => {
    const result = evaluateBalsaFit(asSpec(hilux))
    expect(result.lengthClass).toBe('medio-grande')
    expect(result.lengthMm).toBeGreaterThan(
      DEFAULT_BALSA_LIMITS.compactMaxLengthMm,
    )
    // Hilux mirrors (2115) still fit in 2200 with a thin margin → atencao
    // from length class (and possibly tight lane).
    expect(result.verdict).toBe('atencao')
  })

  it('marks nao-recomendado when mirrors exceed the ferry lane', () => {
    const result = evaluateBalsaFit(asSpec(hilux), {
      ...DEFAULT_BALSA_LIMITS,
      maxLaneWidthMm: 2000,
    })
    expect(result.verdict).toBe('nao-recomendado')
    expect(result.laneWidth.marginMm).toBeLessThan(0)
  })

  it('treats length exactly at compactMaxLengthMm as compacto', () => {
    const result = evaluateBalsaFit(
      asSpec(kwid, { lengthMm: DEFAULT_BALSA_LIMITS.compactMaxLengthMm }),
    )
    expect(result.lengthClass).toBe('compacto')
  })
})

describe('evaluateEverydayFit / compareEverydayFit', () => {
  it('dispatches by scenario id', () => {
    const tunel = evaluateEverydayFit(asSpec(kwid), 'tunel')
    const guincho = evaluateEverydayFit(asSpec(kwid), 'guincho')
    const balsa = evaluateEverydayFit(asSpec(kwid), 'balsa')
    expect(tunel.scenario).toBe('tunel')
    expect(guincho.scenario).toBe('guincho')
    expect(balsa.scenario).toBe('balsa')
  })

  it('compares Carro A vs Carro B on the same scenario', () => {
    const comparison = compareEverydayFit(
      asSpec(kwid),
      asSpec(hilux),
      'balsa',
    )
    expect(comparison.carA.scenario).toBe('balsa')
    expect(comparison.carB.scenario).toBe('balsa')
    if (
      comparison.carA.scenario === 'balsa' &&
      comparison.carB.scenario === 'balsa'
    ) {
      expect(comparison.carA.lengthClass).toBe('compacto')
      expect(comparison.carB.lengthClass).toBe('medio-grande')
    }
  })
})

describe('clamp helpers', () => {
  it('clamps slider values into supported ranges', () => {
    expect(clampTunelWidthMm(1000)).toBe(1900)
    expect(clampTunelWidthMm(9999)).toBe(2400)
    expect(clampTunelHeightMm(1500)).toBe(1800)
    expect(clampTunelClearanceMm(50)).toBe(80)
    expect(clampGuinchoLengthMm(4000)).toBe(4500)
    expect(clampGuinchoWeightKg(1000)).toBe(1500)
    expect(clampBalsaLaneMm(1800)).toBe(2000)
    expect(clampBalsaLaneMm(2205)).toBe(2205)
  })
})
