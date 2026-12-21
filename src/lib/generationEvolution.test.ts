import { describe, expect, it } from 'vitest'
import { cars } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  GENERATION_LINEAGES,
  computeLineageGrowth,
  formatDeltaCm,
  formatDeltaPct,
  formatGrowthHeadline,
  getLineageById,
  resolveLineageCars,
  type GenerationLineage,
} from './generationEvolution'

/** Catalog lookup used by lineage helpers (same shape as CuratedCollections). */
const carsById: ReadonlyMap<string, CarModel> = new Map(
  cars.map((car) => [car.id, car]),
)

describe('GENERATION_LINEAGES catalog integrity', () => {
  it('defines 6–8 iconic Brazilian lineages with unique ids', () => {
    expect(GENERATION_LINEAGES.length).toBeGreaterThanOrEqual(6)
    expect(GENERATION_LINEAGES.length).toBeLessThanOrEqual(8)
    const ids = GENERATION_LINEAGES.map((lineage) => lineage.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('requires title, subtitle, and at least two carIds on every lineage', () => {
    for (const lineage of GENERATION_LINEAGES) {
      expect(lineage.id.length).toBeGreaterThan(0)
      expect(lineage.title.length).toBeGreaterThan(0)
      expect(lineage.subtitle.length).toBeGreaterThan(0)
      expect(lineage.carIds.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('keeps every carId present in the CARS catalog', () => {
    const catalogIds = new Set(cars.map((car) => car.id))
    for (const lineage of GENERATION_LINEAGES) {
      for (const carId of lineage.carIds) {
        expect(catalogIds.has(carId)).toBe(true)
        expect(carsById.get(carId)).toBeDefined()
      }
    }
  })

  it('orders each lineage chronologically by yearStart (oldest → newest)', () => {
    for (const lineage of GENERATION_LINEAGES) {
      const years = lineage.carIds.map((id) => {
        const car = carsById.get(id)
        expect(car).toBeDefined()
        return car!.yearStart
      })
      const sorted = [...years].sort((a, b) => a - b)
      expect(years).toEqual(sorted)
    }
  })

  it('avoids duplicate carIds within a lineage', () => {
    for (const lineage of GENERATION_LINEAGES) {
      expect(new Set(lineage.carIds).size).toBe(lineage.carIds.length)
    }
  })

  it('looks up lineages by id', () => {
    const sample = GENERATION_LINEAGES[0]!
    expect(getLineageById(sample.id)).toEqual(sample)
    expect(getLineageById('nao-existe')).toBeUndefined()
  })
})

describe('computeLineageGrowth', () => {
  it('returns null when fewer than two cars resolve', () => {
    const emptyMap = new Map<string, CarModel>()
    expect(
      computeLineageGrowth(GENERATION_LINEAGES[0]!, emptyMap),
    ).toBeNull()
  })

  it('computes exact deltas from first to latest generation', () => {
    const civic = getLineageById('honda-civic')!
    const growth = computeLineageGrowth(civic, carsById)
    expect(growth).not.toBeNull()

    const oldest = carsById.get('honda-civic-gen6')!
    const newest = carsById.get('honda-civic-hibrido')!

    expect(growth!.oldestId).toBe('honda-civic-gen6')
    expect(growth!.newestId).toBe('honda-civic-hibrido')

    const lengthDelta =
      newest.dimensions.lengthMm - oldest.dimensions.lengthMm
    const widthDelta = newest.dimensions.widthMm - oldest.dimensions.widthMm
    const heightDelta =
      newest.dimensions.heightMm - oldest.dimensions.heightMm
    const oldFoot = oldest.dimensions.lengthMm * oldest.dimensions.widthMm
    const newFoot = newest.dimensions.lengthMm * newest.dimensions.widthMm

    expect(growth!.lengthDeltaMm).toBe(lengthDelta)
    expect(growth!.lengthDeltaPct).toBeCloseTo(
      (lengthDelta / oldest.dimensions.lengthMm) * 100,
      10,
    )
    expect(growth!.widthDeltaMm).toBe(widthDelta)
    expect(growth!.widthDeltaPct).toBeCloseTo(
      (widthDelta / oldest.dimensions.widthMm) * 100,
      10,
    )
    expect(growth!.heightDeltaMm).toBe(heightDelta)
    expect(growth!.footprintDeltaPct).toBeCloseTo(
      ((newFoot - oldFoot) / oldFoot) * 100,
      10,
    )
    expect(growth!.trunkDeltaL).toBe(
      (newest.dimensions.trunkLiters ?? 0) -
        (oldest.dimensions.trunkLiters ?? 0),
    )
  })

  it('returns proportional bar ratios capped at 1 for the largest generation', () => {
    const golPolo = getLineageById('vw-gol-polo')!
    const growth = computeLineageGrowth(golPolo, carsById)!
    expect(growth.bars).toHaveLength(golPolo.carIds.length)

    const maxLengthRatio = Math.max(...growth.bars.map((b) => b.lengthRatio))
    const maxWidthRatio = Math.max(...growth.bars.map((b) => b.widthRatio))
    const maxHeightRatio = Math.max(...growth.bars.map((b) => b.heightRatio))
    const maxFootRatio = Math.max(...growth.bars.map((b) => b.footprintRatio))

    expect(maxLengthRatio).toBeCloseTo(1, 10)
    expect(maxWidthRatio).toBeCloseTo(1, 10)
    expect(maxHeightRatio).toBeCloseTo(1, 10)
    expect(maxFootRatio).toBeCloseTo(1, 10)

    for (const bar of growth.bars) {
      expect(bar.lengthRatio).toBeGreaterThan(0)
      expect(bar.lengthRatio).toBeLessThanOrEqual(1)
      expect(bar.widthRatio).toBeGreaterThan(0)
      expect(bar.widthRatio).toBeLessThanOrEqual(1)
    }
  })

  it('sets trunkDeltaL to null when either generation lacks trunk liters', () => {
    const pickupish: GenerationLineage = {
      id: 'test-no-trunk',
      title: 'Teste',
      subtitle: 'Sem porta-malas',
      carIds: ['fiat-strada-cd', 'toyota-hilux'],
    }
    const growth = computeLineageGrowth(pickupish, carsById)
    expect(growth).not.toBeNull()
    expect(growth!.trunkDeltaL).toBeNull()
  })

  it('resolves lineage cars in declaration order', () => {
    const lineage = getLineageById('fiat-uno-mobi')!
    const resolved = resolveLineageCars(lineage, carsById)
    expect(resolved.map((car) => car.id)).toEqual([...lineage.carIds])
  })

  it('verifies growth math for every lineage against the live catalog', () => {
    for (const lineage of GENERATION_LINEAGES) {
      const growth = computeLineageGrowth(lineage, carsById)
      expect(growth).not.toBeNull()

      const gens = resolveLineageCars(lineage, carsById)
      const oldest = gens[0]!
      const newest = gens[gens.length - 1]!

      expect(growth!.lengthDeltaMm).toBe(
        newest.dimensions.lengthMm - oldest.dimensions.lengthMm,
      )
      expect(growth!.widthDeltaMm).toBe(
        newest.dimensions.widthMm - oldest.dimensions.widthMm,
      )
      expect(growth!.heightDeltaMm).toBe(
        newest.dimensions.heightMm - oldest.dimensions.heightMm,
      )
      expect(growth!.bars).toHaveLength(gens.length)
    }
  })
})

describe('growth headline formatters', () => {
  it('formats cm and percent deltas in pt-BR', () => {
    expect(formatDeltaCm(420)).toBe('+42 cm')
    expect(formatDeltaCm(-120)).toBe('−12 cm')
    expect(formatDeltaCm(4)).toBe('0 cm')
    expect(formatDeltaPct(10.4)).toBe('+10%')
    expect(formatDeltaPct(-3.2)).toBe('−3%')
  })

  it('builds a readable growth headline', () => {
    const civic = computeLineageGrowth(getLineageById('honda-civic')!, carsById)!
    const headline = formatGrowthHeadline(civic)
    expect(headline).toMatch(/mais comprido/)
    expect(headline).toMatch(/mais largo/)
    expect(headline).toMatch(/área na vaga/)
  })
})
