import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  AISLE_REQUIREMENT,
  DEFAULT_MALL_AISLE_MM,
  DEFAULT_MALL_DEPTH_MM,
  DEFAULT_MALL_WIDTH_MM,
  DOOR_COMFORT_LABELS,
  DOOR_COMFORT_THRESHOLDS,
  ESTIMATED_MIRROR_OVERHANG_MM,
  FOLDED_MIRROR_ALLOWANCE_MM,
  MALL_AISLE_MAX_MM,
  MALL_AISLE_MIN_MM,
  MALL_DEPTH_MAX_MM,
  MALL_DEPTH_MIN_MM,
  MALL_DIM_STEP_MM,
  MALL_PARKING_PRESETS,
  MALL_PARKING_STATUS_LABELS,
  MALL_WIDTH_MAX_MM,
  MALL_WIDTH_MIN_MM,
  MANEUVER_LABELS,
  MANEUVER_THRESHOLDS,
  TURNING_CIRCLE_WHEELBASE_FACTOR,
  buildMallParkingVerdict,
  carSpecFromModel,
  classifyDoorComfort,
  classifyMallParkingStatus,
  classifyManeuver,
  clampMallAisleMm,
  clampMallDepthMm,
  clampMallWidthMm,
  compareMallParking,
  estimateRequiredAisleMm,
  estimateTurningCircleFromWheelbaseM,
  evaluateMallParking,
  matchMallParkingPreset,
  resolveMallWidthMm,
  resolveTurningCircleM,
  type MallParkingCar,
  type MallParkingSpot,
} from './mallParking'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

function asSpec(car: CarModel, overrides?: Partial<MallParkingCar>): MallParkingCar {
  return { ...carSpecFromModel(car), ...overrides }
}

const padraoAbnt: MallParkingSpot = {
  widthMm: 2400,
  depthMm: 4800,
  aisleWidthMm: 5500,
}

const shoppingApertado: MallParkingSpot = {
  widthMm: 2200,
  depthMm: 4500,
  aisleWidthMm: 5000,
}

describe('MALL_PARKING_PRESETS', () => {
  it('lists Brazilian shopping / condo 90° bay dimensions in mm', () => {
    expect(MALL_PARKING_PRESETS).toEqual([
      {
        id: 'shopping-apertado',
        label: 'Shopping apertado (2,20 × 4,50 m, corredor 5,0 m)',
        widthMm: 2200,
        depthMm: 4500,
        aisleWidthMm: 5000,
      },
      {
        id: 'padrao-abnt',
        label: 'Padrão ABNT / Shopping médio (2,40 × 4,80 m, corredor 5,5 m)',
        widthMm: 2400,
        depthMm: 4800,
        aisleWidthMm: 5500,
      },
      {
        id: 'entre-pilares',
        label: 'Vaga entre pilares (2,30 × 4,70 m, corredor 5,2 m)',
        widthMm: 2300,
        depthMm: 4700,
        aisleWidthMm: 5200,
      },
      {
        id: 'vaga-larga-suv',
        label: 'Vaga larga / SUV (2,60 × 5,20 m, corredor 6,0 m)',
        widthMm: 2600,
        depthMm: 5200,
        aisleWidthMm: 6000,
      },
    ])
    expect(DEFAULT_MALL_WIDTH_MM).toBe(2400)
    expect(DEFAULT_MALL_DEPTH_MM).toBe(4800)
    expect(DEFAULT_MALL_AISLE_MM).toBe(5500)
    expect(MALL_WIDTH_MIN_MM).toBe(2000)
    expect(MALL_WIDTH_MAX_MM).toBe(2800)
    expect(MALL_DEPTH_MIN_MM).toBe(4200)
    expect(MALL_DEPTH_MAX_MM).toBe(5500)
    expect(MALL_AISLE_MIN_MM).toBe(4500)
    expect(MALL_AISLE_MAX_MM).toBe(7000)
    expect(MALL_DIM_STEP_MM).toBe(50)
  })
})

describe('clampMall* helpers', () => {
  it('clamps and snaps width / depth / aisle to 50 mm steps', () => {
    expect(clampMallWidthMm(1900)).toBe(MALL_WIDTH_MIN_MM)
    expect(clampMallWidthMm(3000)).toBe(MALL_WIDTH_MAX_MM)
    expect(clampMallWidthMm(2420)).toBe(2400)
    expect(clampMallWidthMm(2425)).toBe(2450)
    expect(clampMallWidthMm(Number.NaN)).toBe(DEFAULT_MALL_WIDTH_MM)

    expect(clampMallDepthMm(4000)).toBe(MALL_DEPTH_MIN_MM)
    expect(clampMallDepthMm(6000)).toBe(MALL_DEPTH_MAX_MM)
    expect(clampMallDepthMm(4820)).toBe(4800)
    expect(clampMallDepthMm(Number.NaN)).toBe(DEFAULT_MALL_DEPTH_MM)

    expect(clampMallAisleMm(4000)).toBe(MALL_AISLE_MIN_MM)
    expect(clampMallAisleMm(8000)).toBe(MALL_AISLE_MAX_MM)
    expect(clampMallAisleMm(5520)).toBe(5500)
    expect(clampMallAisleMm(Number.NaN)).toBe(DEFAULT_MALL_AISLE_MM)
  })
})

describe('resolveMallWidthMm', () => {
  it('uses body width + 60 mm when mirrors are folded', () => {
    const resolved = resolveMallWidthMm(asSpec(dolphinMini), true)
    expect(resolved.widthMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(resolved.exact).toBe(false)
  })

  it('uses catalog widthWithMirrorsMm when mirrors are open', () => {
    const resolved = resolveMallWidthMm(asSpec(dolphinMini), false)
    expect(resolved.widthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(resolved.exact).toBe(true)
  })

  it('estimates mirror span when widthWithMirrorsMm is missing', () => {
    const resolved = resolveMallWidthMm(
      asSpec(dolphinMini, { widthWithMirrorsMm: undefined }),
      false,
    )
    expect(resolved.widthMm).toBe(
      dolphinMini.dimensions.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    )
    expect(resolved.exact).toBe(false)
  })
})

describe('classifyDoorComfort', () => {
  it('maps per-side clearance to Portuguese door ratings', () => {
    expect(classifyDoorComfort(DOOR_COMFORT_THRESHOLDS.folgadaMm)).toBe(
      'folgada',
    )
    expect(classifyDoorComfort(500)).toBe('folgada')
    expect(classifyDoorComfort(DOOR_COMFORT_THRESHOLDS.justaMm)).toBe('justa')
    expect(classifyDoorComfort(449)).toBe('justa')
    expect(classifyDoorComfort(249)).toBe('apertada')
    expect(classifyDoorComfort(1)).toBe('apertada')
    expect(classifyDoorComfort(0)).toBe('nao-cabe')
    expect(classifyDoorComfort(-20)).toBe('nao-cabe')
    expect(DOOR_COMFORT_LABELS.folgada).toBe('Folgada')
    expect(DOOR_COMFORT_LABELS['nao-cabe']).toBe('Não cabe')
  })
})

describe('turning circle + aisle requirement', () => {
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

  it('uses catalog turningCircleM when present', () => {
    const { diameterM, exact } = resolveTurningCircleM(
      asSpec(dolphinMini, { turningCircleM: 10.4 }),
    )
    expect(exact).toBe(true)
    expect(diameterM).toBe(10.4)
  })

  it('computes required aisle from radius, length, and width', () => {
    const car = asSpec(kwid)
    const { diameterM } = resolveTurningCircleM(car)
    const radiusMm = (diameterM * 1000) / 2
    const expected = Math.round(
      radiusMm * AISLE_REQUIREMENT.radiusFactor +
        car.lengthMm * AISLE_REQUIREMENT.lengthFactor +
        car.widthMm * AISLE_REQUIREMENT.widthFactor,
    )
    expect(estimateRequiredAisleMm(car)).toBe(expected)
  })
})

describe('classifyManeuver', () => {
  it('maps aisle spare to Portuguese maneuver scores', () => {
    expect(classifyManeuver(MANEUVER_THRESHOLDS.firstTrySpareMm)).toBe(
      'first-try',
    )
    expect(classifyManeuver(800)).toBe('first-try')
    expect(classifyManeuver(MANEUVER_THRESHOLDS.oneReverseSpareMm)).toBe(
      'one-reverse',
    )
    expect(classifyManeuver(0)).toBe('one-reverse')
    expect(classifyManeuver(MANEUVER_THRESHOLDS.oneReverseSpareMm - 1)).toBe(
      'multi',
    )
    expect(classifyManeuver(-500)).toBe('multi')
    expect(MANEUVER_LABELS['first-try']).toBe('Entra de primeira')
    expect(MANEUVER_LABELS['one-reverse']).toBe('1 manobra de ré')
    expect(MANEUVER_LABELS.multi).toBe('Várias manobras / entre de ré')
  })
})

describe('classifyMallParkingStatus', () => {
  it('lets width fit dominate overall status', () => {
    expect(
      classifyMallParkingStatus({
        doorComfort: 'nao-cabe',
        maneuver: 'first-try',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('nao-cabe')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'apertada',
        maneuver: 'first-try',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('apertada')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'folgada',
        maneuver: 'multi',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('apertada')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'justa',
        maneuver: 'first-try',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('justa')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'folgada',
        maneuver: 'one-reverse',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('justa')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'folgada',
        maneuver: 'first-try',
        overhangIntoAisleMm: 350,
      }),
    ).toBe('justa')

    expect(
      classifyMallParkingStatus({
        doorComfort: 'folgada',
        maneuver: 'first-try',
        overhangIntoAisleMm: 0,
      }),
    ).toBe('folgada')
  })
})

describe('evaluateMallParking', () => {
  it('reports open and folded side clearances plus door comfort for a hatch', () => {
    const result = evaluateMallParking(asSpec(kwid), padraoAbnt, false)
    const openW = kwid.dimensions.widthWithMirrorsMm!
    const foldedW = kwid.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM

    expect(result.openWidthMm).toBe(openW)
    expect(result.foldedWidthMm).toBe(foldedW)
    expect(result.effectiveWidthMm).toBe(openW)
    expect(result.sideClearanceOpenMm).toBe((2400 - openW) / 2)
    expect(result.sideClearanceFoldedMm).toBe((2400 - foldedW) / 2)
    expect(result.sideClearanceMm).toBe(result.sideClearanceOpenMm)
    expect(result.doorComfortOpen).toBe(
      classifyDoorComfort(result.sideClearanceOpenMm),
    )
    expect(result.doorComfortFolded).toBe(
      classifyDoorComfort(result.sideClearanceFoldedMm),
    )
    expect(result.doorComfort).toBe(result.doorComfortOpen)
    expect(result.maneuverLabel).toBe(MANEUVER_LABELS[result.maneuver])
    expect(result.statusLabel).toBe(MALL_PARKING_STATUS_LABELS[result.status])
    expect(result.verdict.length).toBeGreaterThan(20)
  })

  it('switches effective clearance when mirrors are folded', () => {
    const open = evaluateMallParking(asSpec(dolphinMini), shoppingApertado, false)
    const folded = evaluateMallParking(
      asSpec(dolphinMini),
      shoppingApertado,
      true,
    )

    expect(folded.mirrorsFolded).toBe(true)
    expect(folded.effectiveWidthMm).toBe(folded.foldedWidthMm)
    expect(folded.sideClearanceMm).toBe(folded.sideClearanceFoldedMm)
    expect(folded.sideClearanceMm).toBeGreaterThan(open.sideClearanceMm)
  })

  it('detects bumper overhang into the aisle for a long pickup', () => {
    const result = evaluateMallParking(asSpec(hilux), shoppingApertado, false)
    expect(result.depthClearanceMm).toBe(4500 - hilux.dimensions.lengthMm)
    expect(result.overhangIntoAisleMm).toBe(
      hilux.dimensions.lengthMm - 4500,
    )
    expect(result.overhangIntoAisleMm).toBeGreaterThan(0)
    expect(result.verdict).toMatch(/para-choque|corredor/i)
  })

  it('reports zero overhang when the car sits fully inside the bay depth', () => {
    const result = evaluateMallParking(asSpec(kwid), padraoAbnt, false)
    expect(result.depthClearanceMm).toBeGreaterThan(0)
    expect(result.overhangIntoAisleMm).toBe(0)
  })

  it('marks a wide pickup as nao-cabe in a shopping apertado bay with mirrors open', () => {
    const result = evaluateMallParking(asSpec(shark), shoppingApertado, false)
    expect(result.sideClearanceOpenMm).toBeLessThanOrEqual(0)
    expect(result.doorComfort).toBe('nao-cabe')
    expect(result.status).toBe('nao-cabe')
    expect(result.verdict).toMatch(/Não cabe/i)
  })

  it('gives a city hatch first-try maneuver in a padrão ABNT aisle', () => {
    const result = evaluateMallParking(asSpec(kwid), padraoAbnt, false)
    expect(result.aisleSpareMm).toBeGreaterThanOrEqual(
      MANEUVER_THRESHOLDS.firstTrySpareMm,
    )
    expect(result.maneuver).toBe('first-try')
    expect(result.maneuverLabel).toBe('Entra de primeira')
  })

  it('needs more corridor room for a long pickup than for a hatch', () => {
    const hatch = evaluateMallParking(asSpec(kwid), padraoAbnt, false)
    const pickup = evaluateMallParking(asSpec(hilux), padraoAbnt, false)
    expect(pickup.requiredAisleMm).toBeGreaterThan(hatch.requiredAisleMm)
    expect(pickup.aisleSpareMm).toBeLessThan(hatch.aisleSpareMm)
  })
})

describe('buildMallParkingVerdict', () => {
  it('mentions mirror state and corridor width in plain pt-BR', () => {
    const verdict = buildMallParkingVerdict({
      status: 'justa',
      doorComfort: 'justa',
      mirrorsFolded: true,
      sideClearanceMm: 280,
      overhangIntoAisleMm: 120,
      maneuver: 'one-reverse',
      aisleWidthMm: 5500,
    })
    expect(verdict).toMatch(/espelhos rebatidos/)
    expect(verdict).toMatch(/5,5 m/)
    expect(verdict).toMatch(/para-choque/)
    expect(verdict).toMatch(/ré/i)
  })
})

describe('compareMallParking', () => {
  it('gives the narrower/shorter car the advantage in a tight bay', () => {
    const comparison = compareMallParking(
      asSpec(shark),
      asSpec(kwid),
      shoppingApertado,
      false,
    )
    expect(comparison.sideClearanceDeltaMm).toBe(
      comparison.a.sideClearanceMm - comparison.b.sideClearanceMm,
    )
    expect(comparison.advantage).toBe('b')
    expect(comparison.a.status).toBe('nao-cabe')
    expect(comparison.b.status).not.toBe('nao-cabe')
  })

  it('ties when both cars share the same dimensions', () => {
    const twin: MallParkingCar = {
      lengthMm: 4000,
      widthMm: 1700,
      widthWithMirrorsMm: 1940,
      wheelbaseMm: 2500,
      turningCircleM: 10,
    }
    const comparison = compareMallParking(twin, twin, padraoAbnt, false)
    expect(comparison.advantage).toBe('tie')
    expect(comparison.sideClearanceDeltaMm).toBe(0)
    expect(comparison.aisleSpareDeltaMm).toBe(0)
  })
})

describe('matchMallParkingPreset', () => {
  it('matches known presets and returns custom otherwise', () => {
    expect(matchMallParkingPreset(padraoAbnt)).toBe('padrao-abnt')
    expect(matchMallParkingPreset(shoppingApertado)).toBe('shopping-apertado')
    expect(
      matchMallParkingPreset({
        widthMm: 2450,
        depthMm: 4800,
        aisleWidthMm: 5500,
      }),
    ).toBe('custom')
  })
})
