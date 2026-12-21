import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { axleLayout, resolveGroundClearanceMm } from './axleLayout'

const dolphinMini = getCarById('byd-dolphin-mini')!

describe('axleLayout', () => {
  it('places axles a wheelbase apart within the car length', () => {
    const { frontX, rearX, tireR } = axleLayout(dolphinMini)
    expect(rearX - frontX).toBe(dolphinMini.dimensions.wheelbaseMm)
    expect(frontX).toBeGreaterThan(tireR)
    expect(rearX).toBeLessThan(dolphinMini.dimensions.lengthMm - tireR)
  })

  it('resolves catalog ground clearance when present', () => {
    expect(resolveGroundClearanceMm(dolphinMini)).toBe(
      dolphinMini.dimensions.groundClearanceMm,
    )
  })
})
