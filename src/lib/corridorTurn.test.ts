import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  CORRIDOR_PRESETS,
  CORRIDOR_TURN_STATUS_LABELS,
  CORRIDOR_TURN_THRESHOLDS,
  CORRIDOR_WIDTH_MAX_MM,
  CORRIDOR_WIDTH_MIN_MM,
  DEFAULT_CORRIDOR_A_MM,
  DEFAULT_CORRIDOR_B_MM,
  FRONT_OVERHANG_SHARE,
  HALF_TRACK_WIDTH_FACTOR,
  TURNING_CIRCLE_WHEELBASE_FACTOR,
  buildComparativeVerdict,
  carSpecFromModel,
  classifyCorridorTurnStatus,
  clampCorridorWidthMm,
  compareCorridorTurn,
  computeSweptPath,
  corridorTurnTip,
  estimateTurningCircleFromWheelbaseM,
  evaluateCorridorTurn,
  formatCorridorPairLabel,
  matchCorridorPreset,
  resolveCorridorCarWidthMm,
  resolveTurningCircleM,
  type CorridorTurnCar,
} from './corridorTurn'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

function asSpec(car: CarModel, overrides?: Partial<CorridorTurnCar>): CorridorTurnCar {
  return { ...carSpecFromModel(car), ...overrides }
}

describe('CORRIDOR_PRESETS', () => {
  it('lists Brazilian apartment garage L-corridor presets in mm', () => {
    expect(CORRIDOR_PRESETS).toEqual([
      {
        id: 'predio-antigo',
        label: 'Prédio antigo / estreito',
        chipLabel: '3,20 → 3,20 m',
        corridorAMm: 3200,
        corridorBMm: 3200,
      },
      {
        id: 'condominio-padrao',
        label: 'Condomínio padrão',
        chipLabel: '3,80 → 3,80 m',
        corridorAMm: 3800,
        corridorBMm: 3800,
      },
      {
        id: 'shopping-amplo',
        label: 'Shopping / amplo',
        chipLabel: '4,50 → 4,50 m',
        corridorAMm: 4500,
        corridorBMm: 4500,
      },
    ])
    expect(DEFAULT_CORRIDOR_A_MM).toBe(3800)
    expect(DEFAULT_CORRIDOR_B_MM).toBe(3800)
    expect(CORRIDOR_WIDTH_MIN_MM).toBe(2500)
    expect(CORRIDOR_WIDTH_MAX_MM).toBe(6000)
  })
})

describe('clampCorridorWidthMm / matchCorridorPreset', () => {
  it('clamps and steps corridor widths into the slider range', () => {
    expect(clampCorridorWidthMm(2499)).toBe(CORRIDOR_WIDTH_MIN_MM)
    expect(clampCorridorWidthMm(6001)).toBe(CORRIDOR_WIDTH_MAX_MM)
    expect(clampCorridorWidthMm(3830)).toBe(3850)
    expect(clampCorridorWidthMm(Number.NaN)).toBe(DEFAULT_CORRIDOR_A_MM)
  })

  it('matches known presets and returns custom otherwise', () => {
    expect(matchCorridorPreset(3200, 3200)).toBe('predio-antigo')
    expect(matchCorridorPreset(3800, 3800)).toBe('condominio-padrao')
    expect(matchCorridorPreset(4500, 4500)).toBe('shopping-amplo')
    expect(matchCorridorPreset(3200, 3800)).toBe('custom')
    expect(matchCorridorPreset(4000, 4000)).toBe('custom')
  })
})

describe('resolveTurningCircleM / estimateTurningCircleFromWheelbaseM', () => {
  it('estimates diameter from wheelbase when turningCircleM is missing', () => {
    const { diameterM, exact } = resolveTurningCircleM(asSpec(dolphinMini))
    expect(exact).toBe(false)
    expect(diameterM).toBe(
      estimateTurningCircleFromWheelbaseM(dolphinMini.dimensions.wheelbaseMm),
    )
    expect(diameterM).toBe(
      Math.round(
        ((dolphinMini.dimensions.wheelbaseMm / 1000) *
          TURNING_CIRCLE_WHEELBASE_FACTOR) *
          10,
      ) / 10,
    )
  })

  it('uses catalog turningCircleM when present and labels it exact', () => {
    const { diameterM, exact } = resolveTurningCircleM(
      asSpec(dolphinMini, { turningCircleM: 10.4 }),
    )
    expect(exact).toBe(true)
    expect(diameterM).toBe(10.4)
  })

  it('ignores non-positive turningCircleM and falls back to wheelbase', () => {
    const fallback = estimateTurningCircleFromWheelbaseM(
      dolphinMini.dimensions.wheelbaseMm,
    )
    expect(resolveTurningCircleM(asSpec(dolphinMini, { turningCircleM: 0 }))).toEqual({
      diameterM: fallback,
      exact: false,
    })
    expect(
      resolveTurningCircleM(asSpec(dolphinMini, { turningCircleM: -3 })),
    ).toEqual({ diameterM: fallback, exact: false })
  })
})

describe('resolveCorridorCarWidthMm', () => {
  it('prefers catalog widthWithMirrorsMm when present', () => {
    const resolved = resolveCorridorCarWidthMm(asSpec(dolphinMini))
    expect(resolved.widthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(resolved.exact).toBe(true)
  })

  it('falls back to body width when mirrors span is missing', () => {
    const resolved = resolveCorridorCarWidthMm(
      asSpec(dolphinMini, { widthWithMirrorsMm: undefined }),
    )
    expect(resolved.widthMm).toBe(dolphinMini.dimensions.widthMm)
    expect(resolved.exact).toBe(false)
  })
})

describe('computeSweptPath', () => {
  it('derives outer swept radius and min 1-pass corridor from geometry', () => {
    const car = asSpec(kwid, { turningCircleM: 10.0 })
    const geometry = computeSweptPath(car)

    const kerbRadiusMm = (10.0 * 1000) / 2
    const halfTrackMm = car.widthMm * HALF_TRACK_WIDTH_FACTOR
    const rearAxleRadiusMm = Math.max(200, kerbRadiusMm - halfTrackMm)
    const halfWidthMm = car.widthMm / 2
    const frontOverhangMm =
      (car.lengthMm - car.wheelbaseMm) * FRONT_OVERHANG_SHARE
    const innerRadiusMm = rearAxleRadiusMm - halfWidthMm
    const outerSweptRadiusMm = Math.sqrt(
      (rearAxleRadiusMm + halfWidthMm) ** 2 +
        (car.wheelbaseMm + frontOverhangMm) ** 2,
    )

    expect(geometry.turningCircleExact).toBe(true)
    expect(geometry.turningCircleM).toBe(10)
    expect(geometry.rearAxleRadiusMm).toBe(Math.round(rearAxleRadiusMm))
    expect(geometry.innerRadiusMm).toBe(Math.round(innerRadiusMm))
    expect(geometry.outerSweptRadiusMm).toBe(Math.round(outerSweptRadiusMm))
    expect(geometry.minCorridorOnePassMm).toBe(
      Math.round(outerSweptRadiusMm - innerRadiusMm),
    )
    expect(geometry.frontOverhangMm).toBe(Math.round(frontOverhangMm))
  })

  it('needs a wider 1-pass corridor for a long pickup than for a city hatch', () => {
    const hatch = computeSweptPath(asSpec(kwid))
    const pickup = computeSweptPath(asSpec(hilux))
    expect(pickup.outerSweptRadiusMm).toBeGreaterThan(hatch.outerSweptRadiusMm)
    expect(pickup.minCorridorOnePassMm).toBeGreaterThan(
      hatch.minCorridorOnePassMm,
    )
  })
})

describe('classifyCorridorTurnStatus', () => {
  it('maps bottleneck spare into Portuguese status labels', () => {
    expect(
      classifyCorridorTurnStatus(CORRIDOR_TURN_THRESHOLDS.firstPassSpareMm, false),
    ).toBe('passa-primeira')
    expect(classifyCorridorTurnStatus(800, false)).toBe('passa-primeira')
    expect(
      classifyCorridorTurnStatus(
        CORRIDOR_TURN_THRESHOLDS.oneManeuverSpareMm,
        false,
      ),
    ).toBe('passa-manobra')
    expect(classifyCorridorTurnStatus(0, false)).toBe('passa-manobra')
    expect(
      classifyCorridorTurnStatus(
        CORRIDOR_TURN_THRESHOLDS.oneManeuverSpareMm - 1,
        false,
      ),
    ).toBe('risco-raspar')
    expect(classifyCorridorTurnStatus(500, true)).toBe('risco-raspar')

    expect(CORRIDOR_TURN_STATUS_LABELS['passa-primeira']).toBe(
      'Passa de primeira',
    )
    expect(CORRIDOR_TURN_STATUS_LABELS['passa-manobra']).toBe(
      'Passa com 1 manobra (ré)',
    )
    expect(CORRIDOR_TURN_STATUS_LABELS['risco-raspar']).toBe(
      'Risco alto de raspar / muito apertado',
    )
  })
})

describe('evaluateCorridorTurn', () => {
  it('reports outer swept radius, clearances, and status for a hatch in condomínio padrão', () => {
    const result = evaluateCorridorTurn(asSpec(kwid), 3800, 3800)
    const geometry = computeSweptPath(asSpec(kwid))

    expect(result.geometry.outerSweptRadiusMm).toBe(geometry.outerSweptRadiusMm)
    expect(result.geometry.minCorridorOnePassMm).toBe(
      geometry.minCorridorOnePassMm,
    )
    expect(result.bottleneckMm).toBe(3800)
    expect(result.bottleneckSpareMm).toBe(
      3800 - geometry.minCorridorOnePassMm,
    )
    expect(result.outerClearanceMm).toBe(result.bottleneckSpareMm)
    expect(result.innerClearanceMm).toBe(
      result.bottleneckSpareMm + geometry.innerRadiusMm,
    )
    expect(result.statusLabel).toBe(CORRIDOR_TURN_STATUS_LABELS[result.status])
    expect(result.tip.length).toBeGreaterThan(20)
    expect(result.widthDoesNotFit).toBe(false)
  })

  it('uses the narrower leg as the bottleneck on asymmetric corridors', () => {
    const result = evaluateCorridorTurn(asSpec(kwid), 4500, 3200)
    expect(result.bottleneckMm).toBe(3200)
    expect(result.bottleneckSpareMm).toBe(
      3200 - result.geometry.minCorridorOnePassMm,
    )
  })

  it('gives a city hatch first-pass room in a shopping / amplo corridor', () => {
    const result = evaluateCorridorTurn(asSpec(kwid), 4500, 4500)
    expect(result.bottleneckSpareMm).toBeGreaterThanOrEqual(
      CORRIDOR_TURN_THRESHOLDS.firstPassSpareMm,
    )
    expect(result.status).toBe('passa-primeira')
    expect(result.statusLabel).toBe('Passa de primeira')
  })

  it('is harder for a long pickup than for a hatch in the same corridor', () => {
    const hatch = evaluateCorridorTurn(asSpec(kwid), 3800, 3800)
    const pickup = evaluateCorridorTurn(asSpec(hilux), 3800, 3800)
    expect(pickup.geometry.minCorridorOnePassMm).toBeGreaterThan(
      hatch.geometry.minCorridorOnePassMm,
    )
    expect(pickup.bottleneckSpareMm).toBeLessThan(hatch.bottleneckSpareMm)
  })

  it('flags widthDoesNotFit when the car is wider than a corridor leg', () => {
    const wide: CorridorTurnCar = {
      lengthMm: 5000,
      widthMm: 2200,
      widthWithMirrorsMm: 2600,
      wheelbaseMm: 3000,
      turningCircleM: 12,
    }
    const result = evaluateCorridorTurn(wide, 2500, 2500)
    expect(result.effectiveWidthMm).toBe(2600)
    expect(result.widthDoesNotFit).toBe(true)
    expect(result.status).toBe('risco-raspar')
    expect(result.statusLabel).toBe('Risco alto de raspar / muito apertado')
  })

  it('returns Portuguese tips for each status band', () => {
    expect(corridorTurnTip('passa-primeira')).toMatch(/de uma vez|primeira/i)
    expect(corridorTurnTip('passa-manobra')).toMatch(/ré|3 pontos/i)
    expect(corridorTurnTip('risco-raspar')).toMatch(/raspar/i)
  })
})

describe('compareCorridorTurn / buildComparativeVerdict', () => {
  it('gives the more agile / compact car the spare advantage', () => {
    const comparison = compareCorridorTurn(
      asSpec(hilux),
      asSpec(kwid),
      3800,
      3800,
    )
    expect(comparison.spareDeltaMm).toBe(
      comparison.a.bottleneckSpareMm - comparison.b.bottleneckSpareMm,
    )
    expect(comparison.advantage).toBe('b')
    expect(comparison.comparativeVerdict).toMatch(/Carro B passa com \+/)
    expect(comparison.comparativeVerdict).toMatch(/folga na curva/)
  })

  it('ties when both cars share the same dimensions', () => {
    const twin: CorridorTurnCar = {
      lengthMm: 4000,
      widthMm: 1700,
      widthWithMirrorsMm: 1940,
      wheelbaseMm: 2500,
      turningCircleM: 10,
    }
    const comparison = compareCorridorTurn(twin, twin, 3800, 3800)
    expect(comparison.advantage).toBe('tie')
    expect(comparison.spareDeltaMm).toBe(0)
    expect(comparison.comparativeVerdict).toMatch(/praticamente iguais/)
  })

  it('builds the expected comparative strings', () => {
    expect(buildComparativeVerdict(380, 'a')).toBe(
      'Carro A passa com +38 cm a mais de folga na curva',
    )
    expect(buildComparativeVerdict(-250, 'b')).toBe(
      'Carro B passa com +25 cm a mais de folga na curva',
    )
    expect(buildComparativeVerdict(10, 'tie')).toBe(
      'Carro A e Carro B ficam praticamente iguais na curva em L',
    )
  })
})

describe('formatCorridorPairLabel', () => {
  it('formats approach → exit widths in pt-BR meters', () => {
    expect(formatCorridorPairLabel(3200, 3200)).toBe('3,20 → 3,20 m')
    expect(formatCorridorPairLabel(3800, 4500)).toBe('3,80 → 4,50 m')
  })
})

describe('carSpecFromModel', () => {
  it('maps catalog dimensions into corridor-turn inputs', () => {
    const spec = carSpecFromModel(dolphinMini)
    expect(spec.id).toBe(dolphinMini.id)
    expect(spec.lengthMm).toBe(dolphinMini.dimensions.lengthMm)
    expect(spec.widthMm).toBe(dolphinMini.dimensions.widthMm)
    expect(spec.widthWithMirrorsMm).toBe(
      dolphinMini.dimensions.widthWithMirrorsMm,
    )
    expect(spec.wheelbaseMm).toBe(dolphinMini.dimensions.wheelbaseMm)
    expect(spec.turningCircleM).toBe(dolphinMini.dimensions.turningCircleM)
  })
})
