import { describe, expect, it } from 'vitest'
import type { CarModel } from '../types/car'
import {
  LINEUP_SORT_OPTIONS,
  sortLineupCars,
  type LineupSortMetric,
} from './lineupSort'

function stubCar(
  overrides: Partial<CarModel> &
    Pick<CarModel, 'id' | 'brand' | 'model'> & {
      dimensions: CarModel['dimensions']
    },
): CarModel {
  return {
    generation: '1ª geração',
    yearStart: 2024,
    yearEnd: null,
    bodyType: 'hatch',
    segment: 'B',
    powertrain: 'flex',
    popularInBrazil: true,
    missingOnCarsized: false,
    visual: {
      hoodRatio: 0.25,
      cabinRatio: 0.5,
      trunkRatio: 0.25,
      roofSlope: 0.3,
      defaultColor: '#0f766e',
    },
    ...overrides,
  }
}

const SAMPLE: CarModel[] = [
  stubCar({
    id: 'short',
    brand: 'Alpha',
    model: 'Curto',
    dimensions: {
      lengthMm: 3500,
      widthMm: 1600,
      heightMm: 1400,
      wheelbaseMm: 2300,
      trunkLiters: 200,
      groundClearanceMm: 120,
    },
  }),
  stubCar({
    id: 'tall',
    brand: 'Beta',
    model: 'Alto',
    bodyType: 'suv',
    dimensions: {
      lengthMm: 4500,
      widthMm: 1900,
      heightMm: 1800,
      wheelbaseMm: 2700,
      trunkLiters: 500,
      groundClearanceMm: 220,
    },
  }),
  stubCar({
    id: 'wide',
    brand: 'Gamma',
    model: 'Largo',
    dimensions: {
      lengthMm: 4200,
      widthMm: 2000,
      heightMm: 1550,
      wheelbaseMm: 2600,
      trunkLiters: 350,
      groundClearanceMm: 160,
    },
  }),
  stubCar({
    id: 'sparse',
    brand: 'Delta',
    model: 'Sem Opcionais',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1750,
      heightMm: 1500,
      wheelbaseMm: 2500,
      // trunkLiters / groundClearanceMm missing
    },
  }),
  stubCar({
    id: 'tie-a',
    brand: 'Echo',
    model: 'Empate',
    generation: 'A',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 300,
      groundClearanceMm: 150,
    },
  }),
  stubCar({
    id: 'tie-b',
    brand: 'Echo',
    model: 'Empate',
    generation: 'B',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 300,
      groundClearanceMm: 150,
    },
  }),
]

describe('LINEUP_SORT_OPTIONS', () => {
  it('exposes Portuguese labels for every metric', () => {
    expect(LINEUP_SORT_OPTIONS.map((option) => option.id)).toEqual([
      'lengthMm',
      'widthMm',
      'heightMm',
      'trunkLiters',
      'groundClearanceMm',
    ])
    expect(LINEUP_SORT_OPTIONS.map((option) => option.label)).toEqual([
      'Comprimento',
      'Largura',
      'Altura',
      'Porta-malas',
      'Vão livre',
    ])
  })
})

describe('sortLineupCars', () => {
  it('sorts by length ascending and descending', () => {
    const asc = sortLineupCars(SAMPLE, 'lengthMm', 'asc')
    expect(asc.map((car) => car.id)).toEqual([
      'short',
      'sparse',
      'tie-a',
      'tie-b',
      'wide',
      'tall',
    ])

    const desc = sortLineupCars(SAMPLE, 'lengthMm', 'desc')
    expect(desc.map((car) => car.id)).toEqual([
      'tall',
      'wide',
      'sparse',
      'tie-a',
      'tie-b',
      'short',
    ])
  })

  it('sorts by width, height, trunk and clearance', () => {
    const cases: { metric: LineupSortMetric; ascFirst: string; descFirst: string }[] =
      [
        { metric: 'widthMm', ascFirst: 'short', descFirst: 'wide' },
        { metric: 'heightMm', ascFirst: 'short', descFirst: 'tall' },
        { metric: 'trunkLiters', ascFirst: 'short', descFirst: 'tall' },
        {
          metric: 'groundClearanceMm',
          ascFirst: 'short',
          descFirst: 'tall',
        },
      ]

    for (const { metric, ascFirst, descFirst } of cases) {
      expect(sortLineupCars(SAMPLE, metric, 'asc')[0]?.id).toBe(ascFirst)
      expect(sortLineupCars(SAMPLE, metric, 'desc')[0]?.id).toBe(descFirst)
    }
  })

  it('places cars with missing optional metrics last in both directions', () => {
    const trunkAsc = sortLineupCars(SAMPLE, 'trunkLiters', 'asc')
    expect(trunkAsc.at(-1)?.id).toBe('sparse')
    expect(trunkAsc.map((car) => car.id).slice(0, -1)).toEqual([
      'short',
      'tie-a',
      'tie-b',
      'wide',
      'tall',
    ])

    const trunkDesc = sortLineupCars(SAMPLE, 'trunkLiters', 'desc')
    expect(trunkDesc.at(-1)?.id).toBe('sparse')
    expect(trunkDesc[0]?.id).toBe('tall')

    const clearanceAsc = sortLineupCars(SAMPLE, 'groundClearanceMm', 'asc')
    expect(clearanceAsc.at(-1)?.id).toBe('sparse')
    const clearanceDesc = sortLineupCars(SAMPLE, 'groundClearanceMm', 'desc')
    expect(clearanceDesc.at(-1)?.id).toBe('sparse')
  })

  it('breaks ties by brand → model → id without mutating input order of equals beyond that', () => {
    const sorted = sortLineupCars(SAMPLE, 'lengthMm', 'asc')
    const tieIds = sorted
      .filter((car) => car.dimensions.lengthMm === 4000)
      .map((car) => car.id)
    // sparse (Delta) before Echo ties; Echo Empate tie-a before tie-b by id
    expect(tieIds).toEqual(['sparse', 'tie-a', 'tie-b'])
  })

  it('does not mutate the input array or its elements', () => {
    const input = [...SAMPLE]
    const snapshot = input.map((car) => car.id)
    const sorted = sortLineupCars(input, 'widthMm', 'desc')

    expect(input.map((car) => car.id)).toEqual(snapshot)
    expect(sorted).not.toBe(input)
    expect(sorted.map((car) => car.id)).not.toEqual(snapshot)
    expect(sorted[0]).toBe(input.find((car) => car.id === 'wide'))
  })

  it('returns a new empty array for empty input', () => {
    const empty: CarModel[] = []
    const result = sortLineupCars(empty, 'heightMm', 'asc')
    expect(result).toEqual([])
    expect(result).not.toBe(empty)
  })
})
