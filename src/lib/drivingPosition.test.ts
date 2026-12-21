import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  DEFAULT_DRIVER_HEIGHT_CM,
  DRIVER_HEIGHT_CM_MAX,
  DRIVER_HEIGHT_CM_MIN,
  ENTRY_EASE_LABELS,
  ENTRY_EASE_THRESHOLDS,
  HOOD_CABIN_FRACTION,
  REFERENCE_SEATED_EYE_HEIGHT_MM,
  SEAT_RISE_MM,
  carSpecFromModel,
  classifyEntryEase,
  classifySeatCategory,
  clampDriverHeightCm,
  compareDrivingPosition,
  drivingPositionSummary,
  estimateDrivingPosition,
  estimateEyeToHoodMm,
  estimateFrontBlindZoneM,
  estimateHipPointMm,
  estimateHoodHeightMm,
  formatBlindZoneM,
  formatDeltaCmNumber,
  resolveClearanceMm,
  seatedEyeHeightMm,
  type DrivingPositionCar,
} from './drivingPosition'

const onix = getCarById('chevrolet-onix')!
const tCross = getCarById('vw-t-cross')!
const hilux = getCarById('toyota-hilux')!
const corolla = getCarById('toyota-corolla')!
const bmw320i = getCarById('bmw-320i')!
const dolphinMini = getCarById('byd-dolphin-mini')!

const sportCoupe: DrivingPositionCar = {
  id: 'test-coupe',
  brand: 'Test',
  model: 'Cupê',
  bodyType: 'coupe',
  segment: 'C',
  dimensions: {
    lengthMm: 4500,
    heightMm: 1320,
    groundClearanceMm: 110,
  },
  visual: { hoodRatio: 0.32 },
}

const offroadSuv: DrivingPositionCar = {
  id: 'test-offroad',
  brand: 'Test',
  model: 'Off-road',
  bodyType: 'suv',
  segment: 'Off-road',
  dimensions: {
    lengthMm: 4800,
    heightMm: 1900,
    groundClearanceMm: 220,
  },
  visual: { hoodRatio: 0.28, profileStyle: 'suv-offroad' },
}

describe('clampDriverHeightCm', () => {
  it('defaults non-finite values and clamps to 150–200', () => {
    expect(clampDriverHeightCm(Number.NaN)).toBe(DEFAULT_DRIVER_HEIGHT_CM)
    expect(clampDriverHeightCm(140)).toBe(DRIVER_HEIGHT_CM_MIN)
    expect(clampDriverHeightCm(210)).toBe(DRIVER_HEIGHT_CM_MAX)
    expect(clampDriverHeightCm(175.4)).toBe(175)
    expect(DEFAULT_DRIVER_HEIGHT_CM).toBe(175)
  })
})

describe('classifySeatCategory', () => {
  it('maps body styles and Brazilian segments to seat archetypes', () => {
    expect(classifySeatCategory(carSpecFromModel(onix))).toBe('low')
    expect(classifySeatCategory(carSpecFromModel(corolla))).toBe('low')
    expect(classifySeatCategory(carSpecFromModel(bmw320i))).toBe('low')
    expect(classifySeatCategory(carSpecFromModel(tCross))).toBe('compact-suv')
    expect(classifySeatCategory(carSpecFromModel(hilux))).toBe('tall')
    expect(classifySeatCategory(sportCoupe)).toBe('sport')
    expect(classifySeatCategory(offroadSuv)).toBe('tall')
  })

  it('treats mid/large SUVs as mid-suv', () => {
    const mid: DrivingPositionCar = {
      ...carSpecFromModel(tCross),
      segment: 'C-SUV',
    }
    expect(classifySeatCategory(mid)).toBe('mid-suv')
  })
})

describe('classifyEntryEase', () => {
  it('bands hip height into low / comfortable / tall entry labels', () => {
    expect(ENTRY_EASE_THRESHOLDS.lowMaxMm).toBe(520)
    expect(ENTRY_EASE_THRESHOLDS.tallMinMm).toBe(680)
    expect(classifyEntryEase(480)).toBe(ENTRY_EASE_LABELS.low)
    expect(classifyEntryEase(519)).toBe(ENTRY_EASE_LABELS.low)
    expect(classifyEntryEase(520)).toBe(ENTRY_EASE_LABELS.comfortable)
    expect(classifyEntryEase(650)).toBe(ENTRY_EASE_LABELS.comfortable)
    expect(classifyEntryEase(680)).toBe(ENTRY_EASE_LABELS.tall)
    expect(classifyEntryEase(800)).toBe(ENTRY_EASE_LABELS.tall)
  })
})

describe('seatedEyeHeightMm', () => {
  it('scales reference seated eye height with driver stature', () => {
    expect(seatedEyeHeightMm(175)).toBe(REFERENCE_SEATED_EYE_HEIGHT_MM)
    expect(seatedEyeHeightMm(150)).toBe(
      Math.round(REFERENCE_SEATED_EYE_HEIGHT_MM * (150 / 175)),
    )
    expect(seatedEyeHeightMm(200)).toBe(
      Math.round(REFERENCE_SEATED_EYE_HEIGHT_MM * (200 / 175)),
    )
  })
})

describe('resolveClearanceMm / hip / hood', () => {
  it('prefers catalog ground clearance and estimates when missing', () => {
    expect(resolveClearanceMm(carSpecFromModel(onix))).toBe(145)
    const missing: DrivingPositionCar = {
      ...carSpecFromModel(onix),
      dimensions: {
        lengthMm: 4167,
        heightMm: 1474,
      },
    }
    expect(resolveClearanceMm(missing)).toBe(Math.round(1474 * 0.1))
  })

  it('estimates higher hip points for SUVs and pickups than hatches', () => {
    const hatchHip = estimateHipPointMm(carSpecFromModel(onix))
    const suvHip = estimateHipPointMm(carSpecFromModel(tCross))
    const pickupHip = estimateHipPointMm(carSpecFromModel(hilux))

    expect(suvHip).toBeGreaterThan(hatchHip)
    expect(pickupHip).toBeGreaterThan(suvHip)
    expect(SEAT_RISE_MM.tall).toBeGreaterThan(SEAT_RISE_MM.low)
  })

  it('keeps hood height between clearance and roof', () => {
    for (const car of [onix, tCross, hilux, dolphinMini]) {
      const spec = carSpecFromModel(car)
      const hood = estimateHoodHeightMm(spec)
      const gc = resolveClearanceMm(spec)
      expect(hood).toBeGreaterThan(gc)
      expect(hood).toBeLessThan(car.dimensions.heightMm)
      expect(HOOD_CABIN_FRACTION[classifySeatCategory(spec)]).toBeGreaterThan(0.3)
    }
  })
})

describe('estimateFrontBlindZoneM', () => {
  it('uses similar triangles and returns 0 when eyes are not above the hood', () => {
    // L=1000, H=800, E=1300 → 1000*800/500/1000 = 1.6
    expect(estimateFrontBlindZoneM(1300, 800, 1000)).toBe(1.6)
    expect(estimateFrontBlindZoneM(800, 800, 1000)).toBe(0)
    expect(estimateFrontBlindZoneM(810, 800, 1000)).toBe(0)
  })

  it('clamps eye-to-hood distance to a realistic band', () => {
    expect(estimateEyeToHoodMm(carSpecFromModel(onix))).toBeGreaterThanOrEqual(
      550,
    )
    expect(estimateEyeToHoodMm(carSpecFromModel(hilux))).toBeLessThanOrEqual(
      1600,
    )
  })
})

describe('estimateDrivingPosition', () => {
  it('returns coherent heights for a hatch at the default driver height', () => {
    const result = estimateDrivingPosition(carSpecFromModel(onix))
    expect(result.driverHeightCm).toBe(175)
    expect(result.seatCategory).toBe('low')
    expect(result.hipPointMm).toBeGreaterThan(result.groundClearanceMm)
    expect(result.eyeHeightMm).toBeGreaterThan(result.hipPointMm)
    expect(result.eyeHeightMm).toBeLessThan(onix.dimensions.heightMm)
    expect(result.hoodHeightMm).toBeLessThan(result.eyeHeightMm)
    expect(result.frontBlindZoneM).toBeGreaterThan(0)
    expect(result.entryEase).toBe(ENTRY_EASE_LABELS.low)
  })

  it('raises eyes when the driver is taller', () => {
    const short = estimateDrivingPosition(carSpecFromModel(tCross), 155)
    const tall = estimateDrivingPosition(carSpecFromModel(tCross), 190)
    expect(tall.eyeHeightMm).toBeGreaterThan(short.eyeHeightMm)
    expect(tall.hipPointMm).toBe(short.hipPointMm)
  })

  it('marks pickup / off-road entry as tall step-in', () => {
    const pickup = estimateDrivingPosition(carSpecFromModel(hilux))
    expect(pickup.entryEase).toBe(ENTRY_EASE_LABELS.tall)
    expect(pickup.seatCategory).toBe('tall')
  })

  it('marks compact SUV entry as hip-height comfortable', () => {
    const suv = estimateDrivingPosition(carSpecFromModel(tCross))
    expect(suv.entryEase).toBe(ENTRY_EASE_LABELS.comfortable)
  })
})

describe('compareDrivingPosition', () => {
  it('reports ~11 cm higher eyes in T-Cross vs Onix with a pt-BR summary', () => {
    const comparison = compareDrivingPosition(
      carSpecFromModel(tCross),
      carSpecFromModel(onix),
      175,
    )

    expect(comparison.eyeDeltaCm).toBeGreaterThanOrEqual(9)
    expect(comparison.eyeDeltaCm).toBeLessThanOrEqual(14)
    expect(comparison.hipDeltaCm).toBeGreaterThan(0)
    expect(comparison.eyeAdvantage).toBe('a')
    expect(comparison.summary).toMatch(/T-Cross/)
    expect(comparison.summary).toMatch(/Onix/)
    expect(comparison.summary).toMatch(/mais altos/)
    expect(comparison.summary).toMatch(/visão por cima do trânsito/)
    expect(comparison.a.model).toBe('T-Cross')
    expect(comparison.b.model).toBe('Onix')
  })

  it('flips the summary when Car B sits higher', () => {
    const comparison = compareDrivingPosition(
      carSpecFromModel(onix),
      carSpecFromModel(tCross),
    )
    expect(comparison.eyeAdvantage).toBe('b')
    expect(comparison.eyeDeltaCm).toBeLessThan(0)
    expect(comparison.summary).toMatch(/T-Cross/)
    expect(comparison.summary).toMatch(/mais altos/)
  })

  it('describes a near-tie when eye heights match', () => {
    const twin = carSpecFromModel(onix)
    const comparison = compareDrivingPosition(twin, { ...twin, id: 'twin-b' })
    expect(comparison.eyeAdvantage).toBe('tie')
    expect(comparison.eyeDeltaCm).toBe(0)
    expect(comparison.summary).toMatch(/praticamente na mesma altura/)
  })
})

describe('formatting helpers', () => {
  it('formats cm and blind-zone meters in pt-BR', () => {
    expect(formatDeltaCmNumber(11)).toBe('11')
    expect(formatDeltaCmNumber(-11)).toBe('11')
    expect(formatBlindZoneM(1.6)).toBe('1,6')
  })

  it('builds the expected visibility summary wording', () => {
    const summary = drivingPositionSummary(
      {
        brand: 'Volkswagen',
        model: 'T-Cross',
        eyeHeightMm: 1400,
        frontBlindZoneM: 1.8,
      },
      {
        brand: 'Chevrolet',
        model: 'Onix',
        eyeHeightMm: 1290,
        frontBlindZoneM: 1.5,
      },
      11,
    )
    expect(summary).toBe(
      'No Volkswagen T-Cross seus olhos ficam ~11 cm mais altos que no Chevrolet Onix, melhorando a visão por cima do trânsito.',
    )
  })
})
