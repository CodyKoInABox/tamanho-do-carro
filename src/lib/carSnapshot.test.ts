import { describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  SNAPSHOT_FIT_LABELS,
  SNAPSHOT_GARAGE_SPOTS,
  buildCarSnapshot,
  buildCatalogRanks,
  buildGarageFitBadges,
  evaluateGarageBadge,
  findClosestRival,
  rankInCatalog,
} from './carSnapshot'
import { classifyGarageFit, checkGarageFit } from './garageFit'
import { findSimilarCars } from './similarity'

function minimalCar(
  overrides: Partial<CarModel> &
    Pick<CarModel, 'id' | 'brand' | 'model' | 'dimensions'>,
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
      hoodRatio: 0.3,
      cabinRatio: 0.45,
      trunkRatio: 0.25,
      roofSlope: 0.3,
      defaultColor: '#334155',
    },
    ...overrides,
  }
}

const tiny = minimalCar({
  id: 'tiny',
  brand: 'Mini',
  model: 'Pequeno',
  dimensions: {
    lengthMm: 3600,
    widthMm: 1600,
    heightMm: 1450,
    wheelbaseMm: 2300,
    trunkLiters: 200,
    groundClearanceMm: 120,
  },
})

const mid = minimalCar({
  id: 'mid',
  brand: 'Médio',
  model: 'Sedã',
  bodyType: 'sedan',
  dimensions: {
    lengthMm: 4600,
    widthMm: 1800,
    heightMm: 1450,
    wheelbaseMm: 2700,
    trunkLiters: 480,
    groundClearanceMm: 150,
  },
})

const huge = minimalCar({
  id: 'huge',
  brand: 'Grande',
  model: 'Picape',
  bodyType: 'pickup',
  dimensions: {
    lengthMm: 5400,
    widthMm: 1950,
    heightMm: 1850,
    wheelbaseMm: 3200,
    trunkLiters: 1000,
    groundClearanceMm: 250,
  },
})

const noTrunk = minimalCar({
  id: 'no-trunk',
  brand: 'Sem',
  model: 'Caçamba',
  bodyType: 'pickup',
  dimensions: {
    lengthMm: 5000,
    widthMm: 1900,
    heightMm: 1800,
    wheelbaseMm: 3000,
    groundClearanceMm: 220,
  },
})

const noClearance = minimalCar({
  id: 'no-clearance',
  brand: 'Sem',
  model: 'Vão',
  dimensions: {
    lengthMm: 4200,
    widthMm: 1750,
    heightMm: 1500,
    wheelbaseMm: 2600,
    trunkLiters: 350,
  },
})

const SAMPLE = [tiny, mid, huge, noTrunk, noClearance]

const dolphinMini = getCarById('byd-dolphin-mini')!
const hilux = getCarById('toyota-hilux')!
const kwid = getCarById('renault-kwid')!

describe('SNAPSHOT_GARAGE_SPOTS', () => {
  it('defines the three Brazilian quick-fit bays with expected sizes', () => {
    expect(SNAPSHOT_GARAGE_SPOTS).toHaveLength(3)
    expect(SNAPSHOT_GARAGE_SPOTS.map((s) => s.id)).toEqual([
      'vaga-compacta',
      'vaga-padrao-br',
      'garagem-ampla',
    ])
    expect(SNAPSHOT_GARAGE_SPOTS[0]).toMatchObject({
      lengthMm: 4300,
      widthMm: 2000,
      sizeLabel: '4,30 × 2,00 m',
    })
    expect(SNAPSHOT_GARAGE_SPOTS[1]).toMatchObject({
      lengthMm: 4800,
      widthMm: 2200,
      sizeLabel: '4,80 × 2,20 m',
    })
    expect(SNAPSHOT_GARAGE_SPOTS[2]).toMatchObject({
      lengthMm: 5400,
      widthMm: 2500,
      sizeLabel: '5,40 × 2,50 m',
    })
  })

  it('maps garage statuses to Portuguese badge labels', () => {
    expect(SNAPSHOT_FIT_LABELS.folga).toBe('Cabe com folga')
    expect(SNAPSHOT_FIT_LABELS.apertado).toBe('Apertado')
    expect(SNAPSHOT_FIT_LABELS['nao-cabe']).toBe('Não cabe')
  })
})

describe('evaluateGarageBadge / buildGarageFitBadges', () => {
  it('classifies a city hatch as comfortable in the wide garage', () => {
    const ampla = SNAPSHOT_GARAGE_SPOTS.find((s) => s.id === 'garagem-ampla')!
    const badge = evaluateGarageBadge(tiny, ampla)
    expect(badge.status).toBe('folga')
    expect(badge.label).toBe('Cabe com folga')
    expect(badge.lengthClearanceMm).toBe(ampla.lengthMm - tiny.dimensions.lengthMm)
    expect(badge.widthClearanceMm).toBe(ampla.widthMm - tiny.dimensions.widthMm)
  })

  it('flags an oversized pickup as nao-cabe in the compact bay', () => {
    const compact = SNAPSHOT_GARAGE_SPOTS.find((s) => s.id === 'vaga-compacta')!
    const badge = evaluateGarageBadge(huge, compact)
    expect(badge.status).toBe('nao-cabe')
    expect(badge.label).toBe('Não cabe')
    expect(badge.lengthClearanceMm).toBeLessThan(0)
  })

  it('returns one badge per snapshot spot', () => {
    const badges = buildGarageFitBadges(mid)
    expect(badges).toHaveLength(SNAPSHOT_GARAGE_SPOTS.length)
    expect(badges.map((b) => b.spot.id)).toEqual(
      SNAPSHOT_GARAGE_SPOTS.map((s) => s.id),
    )
  })

  it('matches checkGarageFit + classifyGarageFit with mirrors folded', () => {
    const spot = SNAPSHOT_GARAGE_SPOTS[1]!
    const badge = evaluateGarageBadge(dolphinMini, spot)
    const fit = checkGarageFit(
      dolphinMini,
      { lengthMm: spot.lengthMm, widthMm: spot.widthMm },
      { useMirrors: false },
    )
    expect(badge.status).toBe(classifyGarageFit(fit))
    expect(badge.lengthClearanceMm).toBe(fit.lengthClearanceMm)
    expect(badge.widthClearancePerSideMm).toBe(fit.widthClearancePerSideMm)
  })

  it('gives real catalog cars sensible compact-bay verdicts', () => {
    const compact = SNAPSHOT_GARAGE_SPOTS[0]!
    expect(evaluateGarageBadge(kwid, compact).status).not.toBe('nao-cabe')
    expect(evaluateGarageBadge(hilux, compact).status).toBe('nao-cabe')
  })
})

describe('rankInCatalog / buildCatalogRanks', () => {
  it('ranks larger length as better (1-indexed)', () => {
    const rank = rankInCatalog(huge, SAMPLE, 'lengthMm')
    expect(rank).toMatchObject({
      metric: 'lengthMm',
      label: 'Comprimento',
      rank: 1,
      outOf: SAMPLE.length,
      value: huge.dimensions.lengthMm,
    })

    const tinyRank = rankInCatalog(tiny, SAMPLE, 'lengthMm')
    expect(tinyRank.rank).toBe(SAMPLE.length) // shortest among all positive lengths
    expect(tinyRank.outOf).toBe(SAMPLE.length)
  })

  it('ranks width and trunk the same way (desc)', () => {
    expect(rankInCatalog(huge, SAMPLE, 'widthMm').rank).toBe(1)
    expect(rankInCatalog(tiny, SAMPLE, 'widthMm').rank).toBe(SAMPLE.length)
    expect(rankInCatalog(huge, SAMPLE, 'trunkLiters').rank).toBe(1)
    expect(rankInCatalog(tiny, SAMPLE, 'trunkLiters').value).toBe(200)
  })

  it('returns null rank for missing optional metrics but keeps outOf', () => {
    const trunk = rankInCatalog(noTrunk, SAMPLE, 'trunkLiters')
    expect(trunk.rank).toBeNull()
    expect(trunk.value).toBeNull()
    expect(trunk.outOf).toBe(SAMPLE.length)

    const clearance = rankInCatalog(noClearance, SAMPLE, 'groundClearanceMm')
    expect(clearance.rank).toBeNull()
    expect(clearance.label).toBe('Vão livre')
    expect(clearance.outOf).toBe(SAMPLE.length)
  })

  it('still ranks cars that have clearance among those with values', () => {
    const rank = rankInCatalog(huge, SAMPLE, 'groundClearanceMm')
    expect(rank.rank).toBe(1)
    expect(rank.value).toBe(250)
    expect(rank.outOf).toBe(SAMPLE.length)
  })

  it('breaks ties deterministically by brand / model / generation / id', () => {
    const twinA = minimalCar({
      id: 'twin-a',
      brand: 'Echo',
      model: 'Empate',
      generation: 'A',
      dimensions: { ...mid.dimensions },
    })
    const twinB = minimalCar({
      id: 'twin-b',
      brand: 'Echo',
      model: 'Empate',
      generation: 'B',
      dimensions: { ...mid.dimensions },
    })
    const catalog = [twinB, twinA]
    const rankA = rankInCatalog(twinA, catalog, 'lengthMm')
    const rankB = rankInCatalog(twinB, catalog, 'lengthMm')
    expect(rankA.rank).toBe(1)
    expect(rankB.rank).toBe(2)
  })

  it('builds the four expected rank rows', () => {
    const ranks = buildCatalogRanks(mid, SAMPLE)
    expect(ranks.map((r) => r.metric)).toEqual([
      'lengthMm',
      'widthMm',
      'trunkLiters',
      'groundClearanceMm',
    ])
    expect(ranks.every((r) => r.outOf === SAMPLE.length)).toBe(true)
  })
})

describe('findClosestRival', () => {
  it('returns null when the catalog has only the target car', () => {
    expect(findClosestRival(tiny, [tiny])).toBeNull()
    expect(findClosestRival(tiny, [])).toBeNull()
  })

  it('matches findSimilarCars(limit: 1)', () => {
    const rival = findClosestRival(mid, SAMPLE)
    const expected = findSimilarCars(mid, SAMPLE, { limit: 1 })[0]?.car
    expect(rival?.id).toBe(expected?.id)
    expect(rival?.id).not.toBe(mid.id)
  })

  it('finds a close rival in the real catalog', () => {
    const rival = findClosestRival(dolphinMini, cars)
    expect(rival).not.toBeNull()
    expect(rival!.id).not.toBe(dolphinMini.id)
    expect(rival!.id).toBe(
      findSimilarCars(dolphinMini, cars, { limit: 1 })[0]!.car.id,
    )
  })
})

describe('buildCarSnapshot', () => {
  it('assembles badges, ranks, and closest rival', () => {
    const snapshot = buildCarSnapshot(mid, SAMPLE)
    expect(snapshot.garageBadges).toHaveLength(3)
    expect(snapshot.ranks).toHaveLength(4)
    expect(snapshot.closestRival?.id).toBe(
      findSimilarCars(mid, SAMPLE, { limit: 1 })[0]!.car.id,
    )
  })

  it('works against the full Brazilian catalog', () => {
    const snapshot = buildCarSnapshot(dolphinMini, cars)
    expect(snapshot.garageBadges.every((b) => b.label.length > 0)).toBe(true)
    expect(snapshot.ranks.every((r) => r.outOf === cars.length)).toBe(true)
    expect(snapshot.ranks.find((r) => r.metric === 'lengthMm')?.rank).toBeGreaterThan(
      0,
    )
    expect(snapshot.closestRival).not.toBeNull()
  })
})
