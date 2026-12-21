import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  buildSpecsVerdict,
  computeExternalVolumeM3,
  computeFootprintM2,
} from './specsSummary'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

function cloneCar(car: CarModel, dims: Partial<CarModel['dimensions']>): CarModel {
  return {
    ...car,
    dimensions: { ...car.dimensions, ...dims },
  }
}

describe('computeFootprintM2', () => {
  it('computes lengthMm × widthMm / 1_000_000', () => {
    expect(computeFootprintM2(dolphinMini)).toBeCloseTo(
      (4075 * 1775) / 1_000_000,
      10,
    )
    expect(computeFootprintM2(kwid)).toBeCloseTo((3731 * 1579) / 1_000_000, 10)
  })
})

describe('computeExternalVolumeM3', () => {
  it('computes lengthMm × widthMm × heightMm / 1_000_000_000', () => {
    expect(computeExternalVolumeM3(dolphinMini)).toBeCloseTo(
      (4075 * 1775 * 1570) / 1_000_000_000,
      10,
    )
  })
})

describe('buildSpecsVerdict', () => {
  it('summarizes when Carro A is larger (footprint + trunk highlights)', () => {
    const verdict = buildSpecsVerdict(dolphinMini, kwid)

    expect(verdict.summary).toMatch(/Carro A \(BYD Dolphin Mini\)/)
    expect(verdict.summary).toMatch(/Carro B \(Renault Kwid\)/)
    expect(verdict.summary).toMatch(/mais longo/)
    expect(verdict.summary).toMatch(/área na vaga/)
    expect(verdict.summary).toMatch(/porta-malas/i)

    const footprint = verdict.highlights.find((h) => h.label === 'Área na vaga')
    expect(footprint).toBeDefined()
    expect(footprint!.tone).toBe('positive')
    expect(footprint!.value).toMatch(/^\+/)

    const trunk = verdict.highlights.find((h) => h.label === 'Porta-malas')
    expect(trunk).toBeDefined()
    expect(trunk!.value).toBe('+40 L')
    expect(trunk!.tone).toBe('positive')
  })

  it('summarizes when Carro B is larger (negative A-relative deltas)', () => {
    const verdict = buildSpecsVerdict(kwid, dolphinMini)

    expect(verdict.summary).toMatch(/Carro A \(Renault Kwid\)/)
    expect(verdict.summary).toMatch(/mais curto|a menos de área/)
    expect(verdict.highlights.some((h) => h.tone === 'negative')).toBe(true)

    const footprint = verdict.highlights.find((h) => h.label === 'Área na vaga')
    expect(footprint!.value).toMatch(/^−/)
    expect(footprint!.tone).toBe('negative')
  })

  it('notes nearly identical cars', () => {
    const twin = cloneCar(dolphinMini, {})
    const verdict = buildSpecsVerdict(dolphinMini, twin)

    expect(verdict.summary).toMatch(/praticamente idêntico/)
    expect(verdict.highlights[0]?.label).toBe('Área na vaga')
    expect(verdict.highlights[0]?.value).toBe('0%')
    expect(verdict.highlights[0]?.tone).toBe('neutral')
  })

  it('omits trunk highlight and prose when optional trunk is missing', () => {
    const verdict = buildSpecsVerdict(hilux, shark)

    expect(verdict.summary).not.toMatch(/porta-malas/i)
    expect(verdict.highlights.every((h) => h.label !== 'Porta-malas')).toBe(
      true,
    )
    expect(verdict.highlights.some((h) => h.label === 'Área na vaga')).toBe(
      true,
    )
  })
})
