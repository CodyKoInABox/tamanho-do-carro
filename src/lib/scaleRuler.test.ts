import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AXIS_SNAP_DEG,
  formatScaleLengthCm,
  isScaleRulerView,
  measureScaleRuler,
  pxPerCmFromScale,
  resolveSnapAxis,
  snapEndPoint,
} from './scaleRuler'

describe('pxPerCmFromScale', () => {
  it('converts ComparisonCanvas px/mm scale into px/cm', () => {
    // 0.1 px/mm → 1 px/cm (10 mm = 1 cm)
    expect(pxPerCmFromScale(0.1)).toBeCloseTo(1)
    expect(pxPerCmFromScale(0.25)).toBeCloseTo(2.5)
  })

  it('returns 0 for non-positive or non-finite scales', () => {
    expect(pxPerCmFromScale(0)).toBe(0)
    expect(pxPerCmFromScale(-1)).toBe(0)
    expect(pxPerCmFromScale(Number.NaN)).toBe(0)
    expect(pxPerCmFromScale(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('isScaleRulerView', () => {
  it('allows Side, Front and Top only', () => {
    expect(isScaleRulerView('side')).toBe(true)
    expect(isScaleRulerView('front')).toBe(true)
    expect(isScaleRulerView('top')).toBe(true)
    expect(isScaleRulerView('rear')).toBe(false)
    expect(isScaleRulerView('unknown')).toBe(false)
  })
})

describe('formatScaleLengthCm', () => {
  it('formats short lengths in centimeters (pt-BR)', () => {
    expect(formatScaleLengthCm(42)).toBe('42 cm')
    expect(formatScaleLengthCm(0)).toBe('0 cm')
    expect(formatScaleLengthCm(12.5)).toBe('12,5 cm')
    expect(formatScaleLengthCm(-7)).toBe('7 cm')
  })

  it('switches to meters at 100 cm with two decimals', () => {
    expect(formatScaleLengthCm(100)).toBe('1,00 m')
    expect(formatScaleLengthCm(135)).toBe('1,35 m')
    expect(formatScaleLengthCm(407.5)).toBe('4,08 m')
  })

  it('treats non-finite input as zero', () => {
    expect(formatScaleLengthCm(Number.NaN)).toBe('0 cm')
  })
})

describe('resolveSnapAxis / snapEndPoint', () => {
  const origin = { x: 10, y: 20 }

  it('keeps free diagonals outside the snap cone', () => {
    expect(
      resolveSnapAxis(origin, { x: 60, y: 70 }, { snapThresholdDeg: 8 }),
    ).toBe('free')
  })

  it('near-axis snaps horizontal and vertical without Shift', () => {
    // ~4.6° from horizontal
    expect(
      resolveSnapAxis(origin, { x: 110, y: 28 }, { snapThresholdDeg: 8 }),
    ).toBe('horizontal')
    // ~4.6° from vertical
    expect(
      resolveSnapAxis(origin, { x: 18, y: 120 }, { snapThresholdDeg: 8 }),
    ).toBe('vertical')
  })

  it('Shift forces the dominant axis', () => {
    expect(
      resolveSnapAxis(origin, { x: 80, y: 50 }, { shiftKey: true }),
    ).toBe('horizontal')
    expect(
      resolveSnapAxis(origin, { x: 40, y: 90 }, { shiftKey: true }),
    ).toBe('vertical')
  })

  it('snapEndPoint projects onto the resolved axis', () => {
    expect(DEFAULT_AXIS_SNAP_DEG).toBe(8)

    const horizontal = snapEndPoint(
      origin,
      { x: 110, y: 28 },
      { snapThresholdDeg: 8 },
    )
    expect(horizontal.axis).toBe('horizontal')
    expect(horizontal.end).toEqual({ x: 110, y: 20 })

    const vertical = snapEndPoint(
      origin,
      { x: 18, y: 120 },
      { snapThresholdDeg: 8 },
    )
    expect(vertical.axis).toBe('vertical')
    expect(vertical.end).toEqual({ x: 10, y: 120 })

    const free = snapEndPoint(origin, { x: 60, y: 70 })
    expect(free.axis).toBe('free')
    expect(free.end).toEqual({ x: 60, y: 70 })
  })

  it('returns free for a zero-length segment', () => {
    expect(resolveSnapAxis(origin, origin)).toBe('free')
  })
})

describe('measureScaleRuler', () => {
  // 1 px = 1 cm → easy mental math (scale 0.1 px/mm)
  const pxPerCm = 1

  it('computes dx, dy, distance, midpoint and pt-BR labels', () => {
    const result = measureScaleRuler(
      { x: 0, y: 0 },
      { x: 30, y: 40 },
      pxPerCm,
    )

    expect(result.dxCm).toBeCloseTo(30)
    expect(result.dyCm).toBeCloseTo(40)
    expect(result.distanceCm).toBeCloseTo(50)
    expect(result.midpoint).toEqual({ x: 15, y: 20 })
    expect(result.label).toBe('50 cm')
    expect(result.deltaLabel).toBe('ΔX 30 cm · ΔY 40 cm')
    expect(result.axis).toBe('free')
  })

  it('formats long diagonals in meters and keeps ΔX / ΔY breakdown', () => {
    const result = measureScaleRuler(
      { x: 0, y: 0 },
      { x: 120, y: 90 },
      pxPerCm,
    )
    expect(result.distanceCm).toBeCloseTo(150)
    expect(result.label).toBe('1,50 m')
    expect(result.deltaLabel).toBe('ΔX 1,20 m · ΔY 90 cm')
  })

  it('omits ΔX / ΔY for axis-aligned measurements', () => {
    const horizontal = measureScaleRuler(
      { x: 0, y: 10 },
      { x: 42, y: 10 },
      pxPerCm,
    )
    expect(horizontal.axis).toBe('horizontal')
    expect(horizontal.label).toBe('42 cm')
    expect(horizontal.deltaLabel).toBeNull()
    expect(horizontal.dyCm).toBe(0)

    const vertical = measureScaleRuler(
      { x: 5, y: 0 },
      { x: 5, y: 80 },
      pxPerCm,
    )
    expect(vertical.axis).toBe('vertical')
    expect(vertical.deltaLabel).toBeNull()
    expect(vertical.dxCm).toBe(0)
  })

  it('applies Shift snap before converting to cm', () => {
    const result = measureScaleRuler(
      { x: 0, y: 0 },
      { x: 80, y: 12 },
      pxPerCm,
      { shiftKey: true },
    )
    expect(result.axis).toBe('horizontal')
    expect(result.end).toEqual({ x: 80, y: 0 })
    expect(result.distanceCm).toBeCloseTo(80)
    expect(result.deltaLabel).toBeNull()
  })

  it('maps canvas pixels through an arbitrary pxPerCm factor', () => {
    // 2 px per cm → 100 px horizontal = 50 cm
    const result = measureScaleRuler(
      { x: 10, y: 10 },
      { x: 110, y: 10 },
      2,
    )
    expect(result.dxCm).toBeCloseTo(50)
    expect(result.distanceCm).toBeCloseTo(50)
    expect(result.label).toBe('50 cm')
  })

  it('returns zeros when pxPerCm is invalid', () => {
    const result = measureScaleRuler({ x: 0, y: 0 }, { x: 40, y: 30 }, 0)
    expect(result.dxCm).toBe(0)
    expect(result.dyCm).toBe(0)
    expect(result.distanceCm).toBe(0)
    expect(result.label).toBe('0 cm')
  })

  it('round-trips through ComparisonCanvas scale (px/mm)', () => {
    const scale = 0.2 // px/mm → 2 px/cm
    const pxPerCmValue = pxPerCmFromScale(scale)
    // 4075 mm car length at this scale = 815 px
    const lengthPx = 4075 * scale
    const result = measureScaleRuler(
      { x: 0, y: 0 },
      { x: lengthPx, y: 0 },
      pxPerCmValue,
    )
    expect(result.distanceCm).toBeCloseTo(407.5, 5)
    expect(result.label).toBe('4,08 m')
  })
})
