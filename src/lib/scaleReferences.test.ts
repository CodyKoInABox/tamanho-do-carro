import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HUMAN_HEIGHT_MM,
  formatHumanHeightLabel,
  HUMAN_HEIGHT_OPTIONS,
  humanSizePx,
} from './scaleReferences'

describe('scaleReferences', () => {
  it('defaults to 1,75 m and exposes the three height presets', () => {
    expect(DEFAULT_HUMAN_HEIGHT_MM).toBe(1750)
    expect(HUMAN_HEIGHT_OPTIONS.map((option) => option.label)).toEqual([
      '1,60 m',
      '1,75 m',
      '1,90 m',
    ])
  })

  it('formats Brazilian human height labels', () => {
    expect(formatHumanHeightLabel(1600)).toBe('1,60 m')
    expect(formatHumanHeightLabel(1750)).toBe('1,75 m')
    expect(formatHumanHeightLabel(1900)).toBe('1,90 m')
  })

  it('scales the human silhouette true-to-size', () => {
    const scale = 0.1
    const size = humanSizePx(1750, scale)
    expect(size.heightPx).toBeCloseTo(175)
    expect(size.widthPx).toBeGreaterThan(0)
    expect(size.widthPx).toBeLessThan(size.heightPx)
  })
})
