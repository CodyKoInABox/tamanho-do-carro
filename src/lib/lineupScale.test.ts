import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  LINEUP_COLORS,
  LINEUP_MAX_CARS,
  LINEUP_MIN_CARS,
  lineupColorAt,
  lineupPixelsPerMm,
} from './lineupScale'
import { pixelsPerMm } from './dimensions'

const dolphinMini = getCarById('byd-dolphin-mini')!
const yuanPro = getCarById('byd-yuan-pro')!
const haval = getCarById('gwm-haval-h6')!
const jetour = getCarById('jetour-t2')!

describe('lineupScale', () => {
  it('exposes min/max lineup bounds and a four-color palette', () => {
    expect(LINEUP_MIN_CARS).toBe(2)
    expect(LINEUP_MAX_CARS).toBe(4)
    expect(LINEUP_COLORS).toHaveLength(4)
    expect(lineupColorAt(0)).toBe(LINEUP_COLORS[0])
    expect(lineupColorAt(5)).toBe(LINEUP_COLORS[1])
  })

  it('shares the length-based pixelsPerMm scale for side and top views', () => {
    const cars = [dolphinMini, yuanPro, haval, jetour]
    const side = lineupPixelsPerMm(cars, 'side', 800, 48)
    const top = lineupPixelsPerMm(cars, 'top', 800, 48)
    expect(side).toBe(pixelsPerMm(cars, 800, 48))
    expect(top).toBe(side)
    expect(side).toBeGreaterThan(0)
  })

  it('scales front/rear by the widest car (with mirrors)', () => {
    const cars = [dolphinMini, yuanPro, haval]
    const maxWidthMm = Math.max(
      ...cars.map(
        (car) => car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm,
      ),
    )
    const scale = lineupPixelsPerMm(cars, 'front', 720, 40)
    expect(scale).toBeCloseTo((720 - 80) / maxWidthMm, 8)
  })
})
