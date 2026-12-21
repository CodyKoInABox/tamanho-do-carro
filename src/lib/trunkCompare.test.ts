import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  CARRY_ON_BAG_LITERS,
  GROCERY_BAG_LITERS,
  LARGE_BAG_LITERS,
  URBAN_AGILITY_DISCLAIMER,
  agilityCompositeMm,
  cargoVolumeLabel,
  classifyUrbanAgility,
  compareFootprintM2,
  compareTrunkAndAgility,
  formatTrunkAdvantageBadge,
  groceryBagCount,
  luggageCount,
  resolveCompareWidthMm,
  trunkBarRatios,
} from './trunkCompare'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!
const corolla = getCarById('toyota-corolla')!
const mobi = getCarById('fiat-mobi')!

function withTrunk(car: CarModel, trunkLiters: number | undefined): CarModel {
  return {
    ...car,
    dimensions: { ...car.dimensions, trunkLiters },
  }
}

describe('luggageCount / groceryBagCount', () => {
  it('uses floor division for carry-on (~42 L) and large (~90 L) bags', () => {
    expect(CARRY_ON_BAG_LITERS).toBe(42)
    expect(LARGE_BAG_LITERS).toBe(90)
    expect(luggageCount(330, 'carry-on')).toBe(Math.floor(330 / 42))
    expect(luggageCount(330, 'large')).toBe(Math.floor(330 / 90))
    expect(luggageCount(290, 'carry-on')).toBe(6)
    expect(luggageCount(290, 'large')).toBe(3)
  })

  it('counts supermarket bags at ~25 L each', () => {
    expect(GROCERY_BAG_LITERS).toBe(25)
    expect(groceryBagCount(330)).toBe(13)
    expect(groceryBagCount(24)).toBe(0)
  })

  it('returns 0 for non-positive liters', () => {
    expect(luggageCount(0, 'large')).toBe(0)
    expect(luggageCount(-10, 'carry-on')).toBe(0)
    expect(groceryBagCount(0)).toBe(0)
  })
})

describe('cargoVolumeLabel', () => {
  it('labels pickups as Caçamba and others as Porta-malas', () => {
    expect(cargoVolumeLabel(hilux)).toBe('Caçamba')
    expect(cargoVolumeLabel(shark)).toBe('Caçamba')
    expect(cargoVolumeLabel(dolphinMini)).toBe('Porta-malas')
    expect(cargoVolumeLabel(corolla)).toBe('Porta-malas')
  })
})

describe('trunkBarRatios', () => {
  it('normalizes both sides to the larger trunk', () => {
    const { ratioA, ratioB } = trunkBarRatios(330, 165)
    expect(ratioA).toBeCloseTo(1, 10)
    expect(ratioB).toBeCloseTo(0.5, 10)
  })

  it('handles equal trunks', () => {
    expect(trunkBarRatios(400, 400)).toEqual({ ratioA: 1, ratioB: 1 })
  })

  it('gives full bar to the only side with liters', () => {
    expect(trunkBarRatios(330, undefined)).toEqual({ ratioA: 1, ratioB: 0 })
    expect(trunkBarRatios(undefined, 290)).toEqual({ ratioA: 0, ratioB: 1 })
  })

  it('returns zeros when both sides are missing', () => {
    expect(trunkBarRatios(undefined, undefined)).toEqual({
      ratioA: 0,
      ratioB: 0,
    })
  })
})

describe('classifyUrbanAgility / footprint', () => {
  it('keeps the estimate disclaimer available for UI copy', () => {
    expect(URBAN_AGILITY_DISCLAIMER).toMatch(/entre-eixos/i)
    expect(URBAN_AGILITY_DISCLAIMER).toMatch(/não é o diâmetro de giro oficial/i)
  })

  it('classifies city cars as Muito ágil and pickups as Longo', () => {
    expect(
      classifyUrbanAgility(mobi.dimensions.lengthMm, mobi.dimensions.wheelbaseMm),
    ).toBe('Muito ágil')
    expect(
      classifyUrbanAgility(kwid.dimensions.lengthMm, kwid.dimensions.wheelbaseMm),
    ).toBe('Muito ágil')
    expect(
      classifyUrbanAgility(
        dolphinMini.dimensions.lengthMm,
        dolphinMini.dimensions.wheelbaseMm,
      ),
    ).toBe('Ágil')
    expect(
      classifyUrbanAgility(
        corolla.dimensions.lengthMm,
        corolla.dimensions.wheelbaseMm,
      ),
    ).toBe('Médio')
    expect(
      classifyUrbanAgility(
        hilux.dimensions.lengthMm,
        hilux.dimensions.wheelbaseMm,
      ),
    ).toBe('Longo / requer atenção em garagens')
  })

  it('uses length × (width with mirrors ?? width) for footprint m²', () => {
    const width = resolveCompareWidthMm(dolphinMini)
    expect(width).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(compareFootprintM2(dolphinMini)).toBeCloseTo(
      (dolphinMini.dimensions.lengthMm * width) / 1_000_000,
      10,
    )

    const noMirrors = {
      ...kwid,
      dimensions: { ...kwid.dimensions, widthWithMirrorsMm: undefined },
    }
    expect(resolveCompareWidthMm(noMirrors)).toBe(kwid.dimensions.widthMm)
    expect(compareFootprintM2(noMirrors)).toBeCloseTo(
      (kwid.dimensions.lengthMm * kwid.dimensions.widthMm) / 1_000_000,
      10,
    )
  })

  it('computes the agility composite as the mean of length and wheelbase', () => {
    expect(agilityCompositeMm(4000, 2500)).toBe(3250)
  })
})

describe('compareTrunkAndAgility', () => {
  it('compares two hatches with liters, luggage counts, ratios, and deltas', () => {
    const result = compareTrunkAndAgility(dolphinMini, kwid)

    expect(result.a.volumeLabel).toBe('Porta-malas')
    expect(result.b.volumeLabel).toBe('Porta-malas')
    expect(result.a.hasLiters).toBe(true)
    expect(result.b.hasLiters).toBe(true)
    expect(result.a.liters).toBe(330)
    expect(result.b.liters).toBe(290)

    expect(result.a.largeBags).toBe(Math.floor(330 / 90))
    expect(result.a.carryOnBags).toBe(Math.floor(330 / 42))
    expect(result.a.groceryBags).toBe(Math.floor(330 / 25))

    expect(result.a.ratio).toBeCloseTo(1, 10)
    expect(result.b.ratio).toBeCloseTo(290 / 330, 10)

    expect(result.deltaLiters).toBe(40)
    expect(result.deltaPct).toBeCloseTo((40 / 290) * 100, 10)
    expect(result.advantage).toBe('a')

    expect(result.a.agilityTier).toBe('Ágil')
    expect(result.b.agilityTier).toBe('Muito ágil')
    expect(result.deltaFootprintM2).toBeCloseTo(
      result.a.footprintM2 - result.b.footprintM2,
      10,
    )
  })

  it('handles equal trunks as a tie with 0 L delta', () => {
    const twin = withTrunk(kwid, 330)
    const result = compareTrunkAndAgility(dolphinMini, twin)
    expect(result.deltaLiters).toBe(0)
    expect(result.deltaPct).toBe(0)
    expect(result.advantage).toBe('tie')
    expect(result.a.ratio).toBe(1)
    expect(result.b.ratio).toBe(1)
  })

  it('gracefully handles pickups / missing trunkLiters', () => {
    const result = compareTrunkAndAgility(dolphinMini, hilux)

    expect(result.a.hasLiters).toBe(true)
    expect(result.b.hasLiters).toBe(false)
    expect(result.b.volumeLabel).toBe('Caçamba')
    expect(result.b.liters).toBeUndefined()
    expect(result.b.largeBags).toBeNull()
    expect(result.b.carryOnBags).toBeNull()
    expect(result.b.groceryBags).toBeNull()
    expect(result.a.ratio).toBe(1)
    expect(result.b.ratio).toBe(0)
    expect(result.deltaLiters).toBeNull()
    expect(result.deltaPct).toBeNull()
    expect(result.advantage).toBeNull()
    expect(result.b.agilityTier).toBe(
      'Longo / requer atenção em garagens',
    )
  })

  it('handles both sides missing trunk liters (two pickups)', () => {
    const result = compareTrunkAndAgility(hilux, shark)
    expect(result.a.volumeLabel).toBe('Caçamba')
    expect(result.b.volumeLabel).toBe('Caçamba')
    expect(result.a.hasLiters).toBe(false)
    expect(result.b.hasLiters).toBe(false)
    expect(result.a.ratio).toBe(0)
    expect(result.b.ratio).toBe(0)
    expect(result.advantage).toBeNull()
    expect(result.deltaLiters).toBeNull()
  })

  it('reports advantage for B when B has the larger trunk', () => {
    const result = compareTrunkAndAgility(kwid, dolphinMini)
    expect(result.advantage).toBe('b')
    expect(result.deltaLiters).toBe(290 - 330)
  })
})

describe('formatTrunkAdvantageBadge', () => {
  it('formats signed liters and percentage in pt-BR', () => {
    expect(formatTrunkAdvantageBadge(40, (40 / 290) * 100)).toBe(
      '+40 L (+13,8%)',
    )
    expect(formatTrunkAdvantageBadge(-40, (-40 / 330) * 100)).toBe(
      '−40 L (−12,1%)',
    )
    expect(formatTrunkAdvantageBadge(0, 0)).toBe('0 L (0,0%)')
  })
})
