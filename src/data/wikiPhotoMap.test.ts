import { describe, expect, it } from 'vitest'
import { cars } from './cars'
import { WIKI_PHOTO_MAP, getWikiPhotoRef } from './wikiPhotoMap'

describe('WIKI_PHOTO_MAP coverage', () => {
  it('maps every catalog car id (100% coverage)', () => {
    expect(cars.length).toBeGreaterThanOrEqual(175)
    expect(cars.length).toBe(Object.keys(WIKI_PHOTO_MAP).length)

    for (const car of cars) {
      const ref = WIKI_PHOTO_MAP[car.id]
      expect(ref, `missing wiki photo map for ${car.id}`).toBeDefined()
      expect(ref.lang === 'en' || ref.lang === 'pt').toBe(true)
      expect(ref.title.length).toBeGreaterThan(0)
      expect(ref.title.includes(' ')).toBe(false)
      expect(ref.title.includes('/')).toBe(false)
    }
  })

  it('covers every newly added high-demand BR catalog id', () => {
    const newDemandIds = [
      'hyundai-hb20s',
      'renault-oroch',
      'citroen-c3-aircross',
      'fiat-fastback-abarth',
      'fiat-pulse-abarth',
      'caoa-chery-tiggo-7-sport',
      'caoa-chery-tiggo-8-pro',
      'byd-seal-u',
      'honda-city-hatchback',
      'vw-polo-track',
      'renault-captur',
      'chevrolet-equinox',
      'geely-ex2',
      'gac-gs4',
      'kia-carnival',
    ]

    for (const id of newDemandIds) {
      expect(WIKI_PHOTO_MAP[id], `missing wiki photo map for ${id}`).toBeDefined()
    }
  })

  it('has no orphan map keys outside the catalog', () => {
    const catalogIds = new Set(cars.map((car) => car.id))
    for (const key of Object.keys(WIKI_PHOTO_MAP)) {
      expect(catalogIds.has(key), `orphan wiki map key: ${key}`).toBe(true)
    }
  })

  it('exposes getWikiPhotoRef for known Brazilian market aliases', () => {
    expect(getWikiPhotoRef('byd-dolphin-mini')).toEqual({
      lang: 'en',
      title: 'BYD_Seagull',
    })
    expect(getWikiPhotoRef('gwm-ora-03')).toEqual({
      lang: 'en',
      title: 'ORA_Good_Cat',
    })
    expect(getWikiPhotoRef('jetour-t2')).toEqual({
      lang: 'en',
      title: 'Jetour_Traveller',
    })
    expect(getWikiPhotoRef('vw-gol-g6')?.lang).toBe('pt')
    expect(getWikiPhotoRef('fiat-uno-vivace')?.title).toBe('Fiat_Uno')
    expect(getWikiPhotoRef('does-not-exist')).toBeUndefined()
  })
})
