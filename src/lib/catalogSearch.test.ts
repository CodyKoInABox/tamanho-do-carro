import { describe, expect, it } from 'vitest'
import { cars } from '../data/cars'
import {
  BRAND_ALIASES,
  getBrandCounts,
  matchesEraFilter,
  matchesSmartSearch,
  normalizeSearchText,
} from './catalogSearch'

function findById(id: string) {
  const car = cars.find((item) => item.id === id)
  if (!car) throw new Error(`Missing car ${id}`)
  return car
}

describe('normalizeSearchText', () => {
  it('strips accents, lowercases, and collapses hyphens/spaces', () => {
    expect(normalizeSearchText('Hával')).toBe('haval')
    expect(normalizeSearchText('Citroën')).toBe('citroen')
    expect(normalizeSearchText('T-Cross')).toBe('tcross')
    expect(normalizeSearchText('HB 20')).toBe('hb20')
    expect(normalizeSearchText('  Mercedes-Benz  ')).toBe('mercedesbenz')
  })
})

describe('matchesSmartSearch', () => {
  it('matches hyphenated and spaced model names', () => {
    const tCross = findById('vw-t-cross')
    expect(matchesSmartSearch(tCross, 'tcross')).toBe(true)
    expect(matchesSmartSearch(tCross, 't-cross')).toBe(true)
    expect(matchesSmartSearch(tCross, 'T Cross')).toBe(true)

    const hb20 = findById('hyundai-hb20')
    expect(matchesSmartSearch(hb20, 'hb20')).toBe(true)
    expect(matchesSmartSearch(hb20, 'hb 20')).toBe(true)

    const c3 = findById('citroen-c3')
    expect(matchesSmartSearch(c3, 'c3')).toBe(true)
    expect(matchesSmartSearch(c3, 'C3')).toBe(true)
  })

  it('matches brand aliases (vw, gm, chevy, mb, merc, citroen, caoa)', () => {
    const tera = findById('vw-tera')
    expect(matchesSmartSearch(tera, 'vw')).toBe(true)
    expect(matchesSmartSearch(tera, 'VW tera')).toBe(true)

    const onix = cars.find((car) => car.brand === 'Chevrolet')!
    expect(matchesSmartSearch(onix, 'gm')).toBe(true)
    expect(matchesSmartSearch(onix, 'chevy')).toBe(true)

    const mercedes = cars.find((car) => car.brand === 'Mercedes-Benz')!
    expect(matchesSmartSearch(mercedes, 'mb')).toBe(true)
    expect(matchesSmartSearch(mercedes, 'merc')).toBe(true)

    const c3 = findById('citroen-c3')
    expect(matchesSmartSearch(c3, 'citroen')).toBe(true)

    const chery = cars.find((car) => /chery/i.test(car.brand))!
    expect(matchesSmartSearch(chery, 'caoa')).toBe(true)
    expect(matchesSmartSearch(chery, 'chery')).toBe(true)
  })

  it('matches informal / misspelled model names (corola, fusca, kombi)', () => {
    const corolla = findById('toyota-corolla')
    expect(matchesSmartSearch(corolla, 'corola')).toBe(true)
    expect(matchesSmartSearch(corolla, 'corolla')).toBe(true)

    const fusca = findById('vw-fusca')
    expect(matchesSmartSearch(fusca, 'fusca')).toBe(true)

    const kombi = findById('vw-kombi')
    expect(matchesSmartSearch(kombi, 'kombi')).toBe(true)
  })

  it('requires every token to match (multi-token queries)', () => {
    const tCross = findById('vw-t-cross')
    expect(matchesSmartSearch(tCross, 'vw suv')).toBe(true)
    expect(matchesSmartSearch(tCross, 'vw sedan')).toBe(false)

    const fiatClassic = cars.find(
      (car) => car.brand === 'Fiat' && car.yearStart <= 1999,
    )
    if (fiatClassic) {
      expect(
        matchesSmartSearch(fiatClassic, `fiat ${fiatClassic.yearStart}`),
      ).toBe(true)
    }

    const gol = cars.find((car) => car.model === 'Gol' && car.yearStart <= 1990)
    if (gol) {
      expect(matchesSmartSearch(gol, 'volkswagen 1980')).toBe(true)
    }
  })

  it('matches category / body type and generation year fragments', () => {
    const hilux = findById('toyota-hilux')
    expect(matchesSmartSearch(hilux, 'pickup')).toBe(true)
    expect(matchesSmartSearch(hilux, 'picape')).toBe(true)

    const haval = findById('gwm-haval-h6')
    expect(matchesSmartSearch(haval, 'hãval')).toBe(true)
    expect(matchesSmartSearch(haval, 'suv')).toBe(true)
  })

  it('returns true for empty queries', () => {
    expect(matchesSmartSearch(findById('vw-tera'), '')).toBe(true)
    expect(matchesSmartSearch(findById('vw-tera'), '   ')).toBe(true)
  })

  it('exposes the documented brand alias keys', () => {
    expect(BRAND_ALIASES.vw).toBe('volkswagen')
    expect(BRAND_ALIASES.gm).toBe('chevrolet')
    expect(BRAND_ALIASES.chevy).toBe('chevrolet')
    expect(BRAND_ALIASES.mb).toBe('mercedes')
    expect(BRAND_ALIASES.merc).toBe('mercedes')
    expect(BRAND_ALIASES.citroen).toBe('citroen')
    expect(BRAND_ALIASES.caoa).toBe('chery')
  })
})

describe('matchesEraFilter', () => {
  it('buckets cars into classics / 2010s / modern by yearStart', () => {
    const fusca = findById('vw-fusca')
    const tCross = findById('vw-t-cross')
    const tera = findById('vw-tera')

    expect(matchesEraFilter(fusca, 'all')).toBe(true)
    expect(matchesEraFilter(fusca, 'classics')).toBe(true)
    expect(matchesEraFilter(fusca, '2010s')).toBe(false)
    expect(matchesEraFilter(fusca, 'modern')).toBe(false)

    expect(tCross.yearStart).toBeGreaterThanOrEqual(2010)
    expect(tCross.yearStart).toBeLessThanOrEqual(2019)
    expect(matchesEraFilter(tCross, '2010s')).toBe(true)
    expect(matchesEraFilter(tCross, 'classics')).toBe(false)
    expect(matchesEraFilter(tCross, 'modern')).toBe(false)

    expect(tera.yearStart).toBeGreaterThanOrEqual(2020)
    expect(matchesEraFilter(tera, 'modern')).toBe(true)
    expect(matchesEraFilter(tera, '2010s')).toBe(false)
  })
})

describe('getBrandCounts', () => {
  it('returns alphabetical brand counts covering the full catalog', () => {
    const counts = getBrandCounts(cars)
    const total = counts.reduce((sum, item) => sum + item.count, 0)
    expect(total).toBe(cars.length)
    expect(counts.map((item) => item.brand)).toEqual(
      [...counts.map((item) => item.brand)].sort((a, b) =>
        normalizeSearchText(a).localeCompare(normalizeSearchText(b)),
      ),
    )

    const vw = counts.find((item) => item.brand === 'Volkswagen')
    expect(vw?.count).toBe(
      cars.filter((car) => car.brand === 'Volkswagen').length,
    )
  })
})
