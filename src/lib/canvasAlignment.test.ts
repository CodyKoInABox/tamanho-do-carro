import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { axleLayout } from './axleLayout'
import {
  computeOverlayOffsetMm,
  formatOverlayDeltaReadout,
  overlayPlacementMm,
  type OverlayAlignMode,
} from './canvasAlignment'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const compass = getCarById('jeep-compass')!

const MODES: OverlayAlignMode[] = ['rear', 'front', 'center', 'front-axle']

describe('computeOverlayOffsetMm', () => {
  it('aligns rear bumpers in rear mode (default Carsized behavior)', () => {
    const { offsetMm, frontDeltaMm, rearDeltaMm } = computeOverlayOffsetMm(
      dolphinMini,
      kwid,
      'rear',
    )
    const lengthA = dolphinMini.dimensions.lengthMm
    const lengthB = kwid.dimensions.lengthMm

    expect(offsetMm).toBe(lengthA - lengthB)
    expect(rearDeltaMm).toBe(0)
    expect(frontDeltaMm).toBe(lengthB - lengthA)
  })

  it('aligns front bumpers in front mode', () => {
    const { offsetMm, frontDeltaMm, rearDeltaMm } = computeOverlayOffsetMm(
      dolphinMini,
      kwid,
      'front',
    )
    const lengthA = dolphinMini.dimensions.lengthMm
    const lengthB = kwid.dimensions.lengthMm

    expect(offsetMm).toBe(0)
    expect(frontDeltaMm).toBe(0)
    expect(rearDeltaMm).toBe(lengthA - lengthB)
  })

  it('centers both cars in center mode', () => {
    const { offsetMm, frontDeltaMm, rearDeltaMm } = computeOverlayOffsetMm(
      dolphinMini,
      kwid,
      'center',
    )
    const lengthA = dolphinMini.dimensions.lengthMm
    const lengthB = kwid.dimensions.lengthMm
    const expected = (lengthA - lengthB) / 2

    expect(offsetMm).toBe(expected)
    expect(frontDeltaMm).toBe(-expected)
    expect(rearDeltaMm).toBe(expected)
  })

  it('lines up front wheel centers in front-axle mode', () => {
    const { offsetMm } = computeOverlayOffsetMm(
      dolphinMini,
      kwid,
      'front-axle',
    )
    const frontA = axleLayout(dolphinMini).frontX
    const frontB = axleLayout(kwid).frontX

    expect(offsetMm).toBe(frontA - frontB)

    // With carA at 0 and carB at offsetMm, front axles share the same X.
    expect(0 + frontA).toBe(offsetMm + frontB)
  })

  it('adds manualOffsetMm on top of every alignment mode', () => {
    const manual = 120
    for (const mode of MODES) {
      const base = computeOverlayOffsetMm(dolphinMini, kwid, mode, 0)
      const nudged = computeOverlayOffsetMm(dolphinMini, kwid, mode, manual)
      expect(nudged.offsetMm).toBe(base.offsetMm + manual)
      expect(nudged.frontDeltaMm).toBe(base.frontDeltaMm - manual)
      expect(nudged.rearDeltaMm).toBe(base.rearDeltaMm - manual)
    }
  })

  it('supports negative manual offsets (slide Carro B forward)', () => {
    const base = computeOverlayOffsetMm(dolphinMini, kwid, 'rear', 0)
    const nudged = computeOverlayOffsetMm(dolphinMini, kwid, 'rear', -250)
    expect(nudged.offsetMm).toBe(base.offsetMm - 250)
  })

  it('keeps frontDeltaMm − rearDeltaMm === lengthB − lengthA for all modes', () => {
    const pairs = [
      [dolphinMini, kwid],
      [kwid, dolphinMini],
      [dolphinMini, compass],
      [compass, kwid],
    ] as const

    for (const [carA, carB] of pairs) {
      const lengthDelta =
        carB.dimensions.lengthMm - carA.dimensions.lengthMm
      for (const mode of MODES) {
        for (const manual of [0, 10, -10, 1500, -1500]) {
          const { frontDeltaMm, rearDeltaMm } = computeOverlayOffsetMm(
            carA,
            carB,
            mode,
            manual,
          )
          expect(frontDeltaMm - rearDeltaMm).toBe(lengthDelta)
        }
      }
    }
  })

  it('reports positive frontDeltaMm when the longer car is B and rears align', () => {
    // Kwid (shorter) as A, Dolphin Mini (longer) as B — B sticks out forward.
    const { frontDeltaMm, rearDeltaMm } = computeOverlayOffsetMm(
      kwid,
      dolphinMini,
      'rear',
    )
    expect(rearDeltaMm).toBe(0)
    expect(frontDeltaMm).toBeGreaterThan(0)
    expect(frontDeltaMm).toBe(
      dolphinMini.dimensions.lengthMm - kwid.dimensions.lengthMm,
    )
  })
})

describe('overlayPlacementMm', () => {
  it('keeps both cars non-negative when B is shifted rearward', () => {
    const lengthA = 4000
    const lengthB = 3500
    const offsetMm = 500
    const placement = overlayPlacementMm(lengthA, lengthB, offsetMm)

    expect(placement.leftAMm).toBe(0)
    expect(placement.leftBMm).toBe(500)
    expect(placement.spanMm).toBe(4000)
  })

  it('shifts the stage origin when B overhangs forward of A', () => {
    const lengthA = 3500
    const lengthB = 4000
    const offsetMm = -500
    const placement = overlayPlacementMm(lengthA, lengthB, offsetMm)

    expect(placement.leftAMm).toBe(500)
    expect(placement.leftBMm).toBe(0)
    expect(placement.spanMm).toBe(4000)
  })

  it('expands span when manual slide pushes B past A’s envelope', () => {
    const placement = overlayPlacementMm(4000, 4000, 800)
    expect(placement.leftAMm).toBe(0)
    expect(placement.leftBMm).toBe(800)
    expect(placement.spanMm).toBe(4800)
  })
})

describe('formatOverlayDeltaReadout', () => {
  it('formats a compact Portuguese cm readout', () => {
    expect(formatOverlayDeltaReadout(140, -60)).toBe(
      'Frente: +14,0 cm · Traseira: −6,0 cm',
    )
  })
})
