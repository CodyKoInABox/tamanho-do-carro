import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_RECENT_COMPARISONS,
  MAX_SAVED_CARS,
  RECENT_COMPARISONS_STORAGE_KEY,
  SAVED_CARS_STORAGE_KEY,
  clearRecentComparisons,
  isSavedCarId,
  loadRecentComparisons,
  loadSavedCarIds,
  recordRecentComparison,
  removeSavedCarId,
  saveCarId,
  toggleSavedCarId,
  writeSavedCarIds,
} from './garageStorage'

const VALID_A = 'byd-dolphin-mini'
const VALID_B = 'renault-kwid'
const VALID_C = 'toyota-hilux'
const VALID_D = 'byd-shark'
const INVALID = 'not-a-real-car'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('garageStorage — saved cars', () => {
  it('starts empty and saves / removes car IDs (newest first)', () => {
    expect(loadSavedCarIds()).toEqual([])

    expect(saveCarId(VALID_A)).toEqual([VALID_A])
    expect(saveCarId(VALID_B)).toEqual([VALID_B, VALID_A])
    expect(isSavedCarId(VALID_A)).toBe(true)
    expect(isSavedCarId(VALID_C)).toBe(false)

    expect(removeSavedCarId(VALID_A)).toEqual([VALID_B])
    expect(isSavedCarId(VALID_A)).toBe(false)
  })

  it('toggling save / unsave updates storage', () => {
    expect(toggleSavedCarId(VALID_A)).toEqual({
      saved: true,
      ids: [VALID_A],
    })
    expect(toggleSavedCarId(VALID_A)).toEqual({
      saved: false,
      ids: [],
    })
  })

  it('re-saving an existing ID moves it to the front without duplicating', () => {
    writeSavedCarIds([VALID_A, VALID_B, VALID_C])
    expect(saveCarId(VALID_C)).toEqual([VALID_C, VALID_A, VALID_B])
  })

  it('enforces the saved-cars cap', () => {
    const catalogIds = [
      'byd-dolphin-mini',
      'byd-dolphin',
      'byd-yuan-pro',
      'byd-yuan-plus',
      'byd-song-pro',
      'byd-song-plus',
      'byd-king',
      'byd-seal',
      'byd-shark',
      'gwm-ora-03',
      'gwm-haval-h6',
      'gwm-haval-h6-gt',
      'gwm-tank-300',
      'jetour-t2',
    ]
    expect(catalogIds.length).toBeGreaterThan(MAX_SAVED_CARS)

    let last: string[] = []
    for (const id of catalogIds) {
      last = saveCarId(id)
    }

    expect(last).toHaveLength(MAX_SAVED_CARS)
    expect(last[0]).toBe('jetour-t2')
    expect(last).not.toContain('byd-dolphin-mini')
    expect(last).not.toContain('byd-dolphin')
  })

  it('ignores invalid catalog IDs when saving or loading', () => {
    expect(saveCarId(INVALID)).toEqual([])
    window.localStorage.setItem(
      SAVED_CARS_STORAGE_KEY,
      JSON.stringify([VALID_A, INVALID, VALID_B, 42, null]),
    )
    expect(loadSavedCarIds()).toEqual([VALID_A, VALID_B])
  })

  it('survives corrupted JSON and non-array payloads', () => {
    window.localStorage.setItem(SAVED_CARS_STORAGE_KEY, '{not-json')
    expect(loadSavedCarIds()).toEqual([])

    window.localStorage.setItem(SAVED_CARS_STORAGE_KEY, '"oops"')
    expect(loadSavedCarIds()).toEqual([])

    window.localStorage.setItem(
      SAVED_CARS_STORAGE_KEY,
      JSON.stringify({ ids: [VALID_A] }),
    )
    expect(loadSavedCarIds()).toEqual([])
  })
})

describe('garageStorage — recent comparisons', () => {
  it('records pairs newest-first and deduplicates exact matches', () => {
    expect(loadRecentComparisons()).toEqual([])

    expect(recordRecentComparison(VALID_A, VALID_B)).toEqual([
      { car1Id: VALID_A, car2Id: VALID_B },
    ])
    expect(recordRecentComparison(VALID_C, VALID_D)).toEqual([
      { car1Id: VALID_C, car2Id: VALID_D },
      { car1Id: VALID_A, car2Id: VALID_B },
    ])

    // Same ordered pair moves to the front without duplicating.
    expect(recordRecentComparison(VALID_A, VALID_B)).toEqual([
      { car1Id: VALID_A, car2Id: VALID_B },
      { car1Id: VALID_C, car2Id: VALID_D },
    ])

    // Reversed order is a distinct entry.
    expect(recordRecentComparison(VALID_B, VALID_A)).toEqual([
      { car1Id: VALID_B, car2Id: VALID_A },
      { car1Id: VALID_A, car2Id: VALID_B },
      { car1Id: VALID_C, car2Id: VALID_D },
    ])
  })

  it('skips same-car and invalid pairs', () => {
    expect(recordRecentComparison(VALID_A, VALID_A)).toEqual([])
    expect(recordRecentComparison(INVALID, VALID_B)).toEqual([])
    expect(recordRecentComparison(VALID_A, INVALID)).toEqual([])
  })

  it('enforces the recent-comparisons cap', () => {
    const pairs: Array<[string, string]> = [
      [VALID_A, VALID_B],
      [VALID_A, VALID_C],
      [VALID_A, VALID_D],
      [VALID_B, VALID_C],
      [VALID_B, VALID_D],
      [VALID_C, VALID_D],
      [VALID_C, VALID_A],
      [VALID_D, VALID_A],
      [VALID_D, VALID_B],
      [VALID_B, VALID_A],
    ]
    let last = loadRecentComparisons()
    for (const [a, b] of pairs) {
      last = recordRecentComparison(a, b)
    }
    expect(last).toHaveLength(MAX_RECENT_COMPARISONS)
    expect(last[0]).toEqual({ car1Id: VALID_B, car2Id: VALID_A })
  })

  it('filters invalid IDs and corrupted JSON on load', () => {
    window.localStorage.setItem(
      RECENT_COMPARISONS_STORAGE_KEY,
      JSON.stringify([
        { car1Id: VALID_A, car2Id: VALID_B },
        { car1Id: INVALID, car2Id: VALID_B },
        { car1Id: VALID_A, car2Id: VALID_A },
        { car1Id: VALID_C },
        'nope',
        null,
      ]),
    )
    expect(loadRecentComparisons()).toEqual([
      { car1Id: VALID_A, car2Id: VALID_B },
    ])

    window.localStorage.setItem(RECENT_COMPARISONS_STORAGE_KEY, 'not-json{{{')
    expect(loadRecentComparisons()).toEqual([])
  })

  it('clears the recent history', () => {
    recordRecentComparison(VALID_A, VALID_B)
    expect(clearRecentComparisons()).toEqual([])
    expect(loadRecentComparisons()).toEqual([])
    expect(
      window.localStorage.getItem(RECENT_COMPARISONS_STORAGE_KEY),
    ).toBeNull()
  })
})
