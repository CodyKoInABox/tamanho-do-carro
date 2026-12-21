import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  assessDoorComfort,
  checkGarageFit,
  classifyDoorComfort,
  compareGarageFit,
  doorComfortForCar,
  DOOR_COMFORT_THRESHOLDS,
  mirrorFoldGainMm,
  ONE_SIDE_PARK_OFFSET_MM,
  resolveGarageFitWidthMm,
  type ParkingSpot,
} from './garageFit'
import { DEFAULT_BR_PARKING_SPOT } from './dimensions'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

const compactSpot: ParkingSpot = {
  lengthMm: 4500,
  widthMm: 2200,
  heightMm: 2100,
}

describe('resolveGarageFitWidthMm / foldMirrors', () => {
  it('uses body width when mirrors are folded', () => {
    expect(
      resolveGarageFitWidthMm(dolphinMini, { foldMirrors: true }),
    ).toBe(dolphinMini.dimensions.widthMm)
  })

  it('uses widthWithMirrorsMm when mirrors are open', () => {
    expect(
      resolveGarageFitWidthMm(dolphinMini, { foldMirrors: false }),
    ).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
  })

  it('falls back to body width when mirrors open but widthWithMirrorsMm is missing', () => {
    const noMirrors = {
      ...kwid,
      dimensions: { ...kwid.dimensions, widthWithMirrorsMm: undefined },
    }
    expect(resolveGarageFitWidthMm(noMirrors, { foldMirrors: false })).toBe(
      kwid.dimensions.widthMm,
    )
  })

  it('falls back to legacy useMirrors when foldMirrors is omitted', () => {
    expect(resolveGarageFitWidthMm(dolphinMini, { useMirrors: true })).toBe(
      dolphinMini.dimensions.widthWithMirrorsMm,
    )
    expect(resolveGarageFitWidthMm(dolphinMini, { useMirrors: false })).toBe(
      dolphinMini.dimensions.widthMm,
    )
  })

  it('reports mirror fold gain in millimeters', () => {
    expect(mirrorFoldGainMm(dolphinMini)).toBe(
      (dolphinMini.dimensions.widthWithMirrorsMm ?? 0) -
        dolphinMini.dimensions.widthMm,
    )
    expect(mirrorFoldGainMm(dolphinMini)).toBeGreaterThan(0)
  })
})

describe('checkGarageFit with foldMirrors', () => {
  it('gains lateral clearance when folding mirrors', () => {
    const open = checkGarageFit(dolphinMini, DEFAULT_BR_PARKING_SPOT, {
      foldMirrors: false,
    })
    const folded = checkGarageFit(dolphinMini, DEFAULT_BR_PARKING_SPOT, {
      foldMirrors: true,
    })

    expect(folded.widthClearanceMm).toBeGreaterThan(open.widthClearanceMm)
    expect(folded.widthClearanceMm - open.widthClearanceMm).toBe(
      mirrorFoldGainMm(dolphinMini),
    )
  })

  it('stays backward compatible with useMirrors when foldMirrors is omitted', () => {
    const legacy = checkGarageFit(dolphinMini, DEFAULT_BR_PARKING_SPOT, {
      useMirrors: false,
    })
    const folded = checkGarageFit(dolphinMini, DEFAULT_BR_PARKING_SPOT, {
      foldMirrors: true,
    })
    expect(legacy.widthClearanceMm).toBe(folded.widthClearanceMm)
  })
})

describe('classifyDoorComfort / assessDoorComfort', () => {
  it('classifies confortavel / apertado / dificil tiers', () => {
    expect(classifyDoorComfort(600)).toBe('confortavel')
    expect(classifyDoorComfort(750)).toBe('confortavel')
    expect(classifyDoorComfort(DOOR_COMFORT_THRESHOLDS.apertadoMm)).toBe(
      'apertado',
    )
    expect(classifyDoorComfort(599)).toBe('apertado')
    expect(classifyDoorComfort(399)).toBe('dificil')
    expect(classifyDoorComfort(0)).toBe('dificil')
  })

  it('computes centered side clearance and encostado one-side clearance', () => {
    const garageWidthMm = 2500
    const carWidthMm = 1800
    const assessment = assessDoorComfort(garageWidthMm, carWidthMm)

    expect(assessment.sideClearanceMm).toBe((garageWidthMm - carWidthMm) / 2)
    expect(assessment.oneSideDoorClearanceMm).toBe(
      Math.max(0, garageWidthMm - carWidthMm - ONE_SIDE_PARK_OFFSET_MM),
    )
    expect(assessment.oneSideDoorClearanceMm).toBe(550)
    expect(assessment.centered).toBe('dificil') // 350 mm
    expect(assessment.oneSide).toBe('apertado') // 550 mm
  })

  it('reports zero one-side clearance when the car barely fits', () => {
    const assessment = assessDoorComfort(2000, 1950)
    expect(assessment.sideClearanceMm).toBe(25)
    expect(assessment.oneSideDoorClearanceMm).toBe(0)
    expect(assessment.centered).toBe('dificil')
    expect(assessment.oneSide).toBe('dificil')
  })

  it('assesses door comfort for a catalog car in a garage', () => {
    const comfort = doorComfortForCar(kwid, compactSpot, { foldMirrors: true })
    const carWidth = resolveGarageFitWidthMm(kwid, { foldMirrors: true })
    expect(comfort.sideClearanceMm).toBe((compactSpot.widthMm - carWidth) / 2)
    expect(comfort.centered).toBe(
      classifyDoorComfort(comfort.sideClearanceMm),
    )
  })
})

describe('compareGarageFit', () => {
  it('returns fit results for both cars plus clearance deltas (A − B)', () => {
    const comparison = compareGarageFit(
      dolphinMini,
      hilux,
      DEFAULT_BR_PARKING_SPOT,
      { foldMirrors: false },
    )

    expect(comparison.carA.fits).toBe(true)
    expect(comparison.carB.lengthClearanceMm).toBeLessThan(
      comparison.carA.lengthClearanceMm,
    )
    expect(comparison.deltaFrontBackMm).toBe(
      comparison.carA.lengthClearanceMm - comparison.carB.lengthClearanceMm,
    )
    expect(comparison.deltaSideMm).toBe(
      comparison.carA.widthClearancePerSideMm -
        comparison.carB.widthClearancePerSideMm,
    )
    expect(comparison.deltaHeightMm).toBe(
      (comparison.carA.heightClearanceMm ?? 0) -
        (comparison.carB.heightClearanceMm ?? 0),
    )
  })

  it('returns null height delta when the garage has no height limit', () => {
    const comparison = compareGarageFit(kwid, shark, {
      lengthMm: 6000,
      widthMm: 2800,
    })
    expect(comparison.carA.heightClearanceMm).toBeNull()
    expect(comparison.carB.heightClearanceMm).toBeNull()
    expect(comparison.deltaHeightMm).toBeNull()
  })

  it('shows a compact hatch beating a pickup on every clearance axis', () => {
    const comparison = compareGarageFit(kwid, hilux, compactSpot, {
      foldMirrors: true,
    })
    expect(comparison.deltaFrontBackMm).toBeGreaterThan(0)
    expect(comparison.deltaSideMm).toBeGreaterThan(0)
    expect(comparison.deltaHeightMm).not.toBeNull()
    expect(comparison.deltaHeightMm!).toBeGreaterThan(0)
  })
})
