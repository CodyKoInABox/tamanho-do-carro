import { describe, expect, it } from 'vitest'
import { cars, getCarById } from './cars'
import {
  curatedCollections,
  getCollectionById,
  type ComparisonCollection,
} from './collections'

const catalogIds = new Set(cars.map((car) => car.id))

function assertValidCarId(id: string, context: string) {
  expect(catalogIds.has(id), `${context}: unknown car id "${id}"`).toBe(true)
  expect(getCarById(id)?.id).toBe(id)
}

describe('curated Brazilian comparison collections', () => {
  it('defines 6–8 collections with unique ids', () => {
    expect(curatedCollections.length).toBeGreaterThanOrEqual(6)
    expect(curatedCollections.length).toBeLessThanOrEqual(8)
    const ids = curatedCollections.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('requires title, subtitle, badge, carIds, and featuredPair on every collection', () => {
    for (const collection of curatedCollections) {
      expect(collection.id.length).toBeGreaterThan(0)
      expect(collection.title.length).toBeGreaterThan(0)
      expect(collection.subtitle.length).toBeGreaterThan(0)
      expect(collection.badge).toMatch(/\d+\s+carros?/i)
      expect(collection.carIds.length).toBeGreaterThanOrEqual(3)
      expect(collection.carIds.length).toBeLessThanOrEqual(4)
      expect(collection.featuredPair).toHaveLength(2)
    }
  })

  it('references only real catalog car IDs in carIds and featuredPair', () => {
    for (const collection of curatedCollections) {
      for (const carId of collection.carIds) {
        assertValidCarId(carId, `${collection.id}.carIds`)
      }
      for (const carId of collection.featuredPair) {
        assertValidCarId(carId, `${collection.id}.featuredPair`)
      }
    }
  })

  it('keeps featuredPair IDs inside the same collection carIds', () => {
    for (const collection of curatedCollections) {
      const set = new Set(collection.carIds)
      expect(set.has(collection.featuredPair[0])).toBe(true)
      expect(set.has(collection.featuredPair[1])).toBe(true)
      expect(collection.featuredPair[0]).not.toBe(collection.featuredPair[1])
    }
  })

  it('avoids duplicate carIds within a collection', () => {
    for (const collection of curatedCollections) {
      expect(new Set(collection.carIds).size).toBe(collection.carIds.length)
    }
  })

  it('looks up collections by id', () => {
    const first = curatedCollections[0] as ComparisonCollection
    expect(getCollectionById(first.id)?.title).toBe(first.title)
    expect(getCollectionById('does-not-exist')).toBeUndefined()
  })

  it('includes the expected Brazilian themes', () => {
    const titles = curatedCollections.map((c) => c.title.toLowerCase())
    expect(titles.some((t) => t.includes('elétric'))).toBe(true)
    expect(titles.some((t) => t.includes('suv'))).toBe(true)
    expect(titles.some((t) => t.includes('picape'))).toBe(true)
    expect(titles.some((t) => t.includes('vaga'))).toBe(true)
  })
})
