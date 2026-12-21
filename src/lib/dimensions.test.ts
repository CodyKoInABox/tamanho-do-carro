import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  BR_PARKING_PRESETS,
  checkGarageFit,
  classifyGarageFit,
  compareDimensions,
  DEFAULT_BR_PARKING_SPOT,
  diffCm,
  diffMm,
  diffPercent,
  pixelsPerMm,
  resolveGarageWidthMm,
} from './dimensions'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const shark = getCarById('byd-shark')!
const hilux = getCarById('toyota-hilux')!

describe('dimension deltas', () => {
  it('computes mm, cm, and percent differences', () => {
    expect(diffMm(4075, 3731)).toBe(344)
    expect(diffCm(4075, 3731)).toBe(34.4)
    expect(diffPercent(4075, 3731)).toBeCloseTo((344 / 3731) * 100, 5)
    expect(diffPercent(10, 0)).toBeNull()
  })

  it('compares two cars across length/width/height/wheelbase/trunk', () => {
    const deltas = compareDimensions(dolphinMini, kwid)

    const length = deltas.find((d) => d.key === 'lengthMm')!
    expect(length.diffMm).toBe(
      dolphinMini.dimensions.lengthMm - kwid.dimensions.lengthMm,
    )
    expect(length.diffCm).toBe(
      diffCm(dolphinMini.dimensions.lengthMm, kwid.dimensions.lengthMm),
    )
    expect(length.diffPercent).toBeCloseTo(
      diffPercent(
        dolphinMini.dimensions.lengthMm,
        kwid.dimensions.lengthMm,
      )!,
      5,
    )

    const trunk = deltas.find((d) => d.key === 'trunkLiters')!
    expect(trunk.diffMm).toBe(
      dolphinMini.dimensions.trunkLiters! - kwid.dimensions.trunkLiters!,
    )
    expect(trunk.diffCm).toBeNull()
  })

  it('returns null diffs when a dimension is missing on either car', () => {
    const deltas = compareDimensions(shark, hilux)
    const trunk = deltas.find((d) => d.key === 'trunkLiters')!
    expect(trunk.a).toBeUndefined()
    expect(trunk.b).toBeUndefined()
    expect(trunk.diffMm).toBeNull()
    expect(trunk.diffPercent).toBeNull()
  })
})

describe('pixelsPerMm', () => {
  it('scales so the longest car fills the usable viewport width', () => {
    const scale = pixelsPerMm([dolphinMini, kwid], 1000, 0)
    const longest = Math.max(
      dolphinMini.dimensions.lengthMm,
      kwid.dimensions.lengthMm,
    )
    expect(scale).toBeCloseTo(1000 / longest, 10)
    expect(longest * scale).toBeCloseTo(1000, 5)
  })

  it('accounts for horizontal padding', () => {
    const scale = pixelsPerMm([hilux], 1200, 100)
    expect(scale).toBeCloseTo(1000 / hilux.dimensions.lengthMm, 10)
  })

  it('returns 0 for empty input or non-positive viewport', () => {
    expect(pixelsPerMm([], 800)).toBe(0)
    expect(pixelsPerMm([kwid], 0)).toBe(0)
  })
})

describe('checkGarageFit', () => {
  it('uses the default Brazilian parking spot constants', () => {
    expect(DEFAULT_BR_PARKING_SPOT).toEqual({
      lengthMm: 5000,
      widthMm: 2500,
      heightMm: 2200,
    })
  })

  it('reports that a compact hatch fits a standard BR bay', () => {
    const fit = checkGarageFit(kwid)
    expect(fit.fits).toBe(true)
    expect(fit.fitsLength).toBe(true)
    expect(fit.fitsWidth).toBe(true)
    expect(fit.fitsHeight).toBe(true)
    expect(fit.lengthClearanceMm).toBe(
      DEFAULT_BR_PARKING_SPOT.lengthMm - kwid.dimensions.lengthMm,
    )
    expect(fit.widthClearanceMm).toBe(
      DEFAULT_BR_PARKING_SPOT.widthMm -
        (kwid.dimensions.widthWithMirrorsMm ?? kwid.dimensions.widthMm),
    )
    expect(fit.widthClearancePerSideMm).toBe(fit.widthClearanceMm / 2)
  })

  it('detects when a large pickup exceeds a tight custom garage', () => {
    const fit = checkGarageFit(shark, {
      lengthMm: 5000,
      widthMm: 2100,
      heightMm: 1900,
    })

    expect(fit.fitsLength).toBe(false)
    expect(fit.fitsWidth).toBe(false)
    expect(fit.fitsHeight).toBe(false)
    expect(fit.fits).toBe(false)
    expect(fit.lengthClearanceMm).toBeLessThan(0)
    expect(fit.widthClearanceMm).toBeLessThan(0)
    expect(fit.heightClearanceMm).toBeLessThan(0)
  })

  it('ignores height when the spot has no height limit', () => {
    const fit = checkGarageFit(hilux, {
      lengthMm: 6000,
      widthMm: 2500,
    })
    expect(fit.heightClearanceMm).toBeNull()
    expect(fit.fitsHeight).toBe(true)
    expect(fit.fits).toBe(true)
  })

  it('can measure width without mirrors when requested', () => {
    const withMirrors = checkGarageFit(dolphinMini, DEFAULT_BR_PARKING_SPOT, {
      useMirrors: true,
    })
    const withoutMirrors = checkGarageFit(
      dolphinMini,
      DEFAULT_BR_PARKING_SPOT,
      { useMirrors: false },
    )
    expect(resolveGarageWidthMm(dolphinMini, true)).toBe(
      dolphinMini.dimensions.widthWithMirrorsMm,
    )
    expect(resolveGarageWidthMm(dolphinMini, false)).toBe(
      dolphinMini.dimensions.widthMm,
    )
    expect(withoutMirrors.widthClearanceMm).toBeGreaterThan(
      withMirrors.widthClearanceMm,
    )
  })

  it('classifies compact pickups as nao-cabe and hatches as folga', () => {
    const compact = BR_PARKING_PRESETS.find((p) => p.id === 'vaga-compacta')!
    const pickup = checkGarageFit(hilux, compact)
    const hatch = checkGarageFit(kwid, compact)

    expect(classifyGarageFit(pickup)).toBe('nao-cabe')
    expect(classifyGarageFit(hatch)).toBe('folga')
  })
})
