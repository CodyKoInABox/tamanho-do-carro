import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COMPARISON_FAVORITES_STORAGE_KEY,
  COMPARISON_HISTORY_STORAGE_KEY,
  DEFAULT_MAX_FAVORITES,
  DEFAULT_MAX_HISTORY,
  clearHistory,
  isFavoritePair,
  loadFavorites,
  loadHistory,
  pairKey,
  recordComparison,
  saveFavorites,
  saveHistory,
  toggleFavoritePair,
  type ComparisonPair,
} from './comparisonHistory'

const A = 'chevrolet-onix'
const B = 'vw-polo'
const C = 'toyota-corolla'
const D = 'byd-dolphin-mini'
const INVALID = 'not-a-real-car'

function pair(
  carAId: string,
  carBId: string,
  timestamp = 1_000,
): ComparisonPair {
  return { carAId, carBId, timestamp }
}

beforeEach(() => {
  window.localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-06-15T12:00:00.000Z'))
})

afterEach(() => {
  window.localStorage.clear()
  vi.useRealTimers()
})

describe('pairKey', () => {
  it('is order-insensitive', () => {
    expect(pairKey(A, B)).toBe(pairKey(B, A))
    expect(pairKey(A, B)).not.toBe(pairKey(A, C))
  })
})

describe('recordComparison', () => {
  it('ignores identical pairs', () => {
    const history = [pair(A, B)]
    expect(recordComparison(history, A, A)).toEqual(history)
  })

  it('prepends newest and keeps caller order of carA/carB', () => {
    const next = recordComparison([], B, A, DEFAULT_MAX_HISTORY, 50)
    expect(next).toEqual([pair(B, A, 50)])
  })

  it('deduplicates A/B and B/A, keeping the newest order at the front', () => {
    const history = [pair(A, B, 10), pair(C, D, 5)]
    const next = recordComparison(history, B, A, DEFAULT_MAX_HISTORY, 99)
    expect(next).toEqual([pair(B, A, 99), pair(C, D, 5)])
  })

  it('caps at maxItems', () => {
    let history: ComparisonPair[] = []
    const ids = [A, B, C, D, 'gwm-haval-h6', 'toyota-hilux']
    for (let i = 0; i < ids.length - 1; i += 1) {
      history = recordComparison(history, ids[0], ids[i + 1], 3, i + 1)
    }
    expect(history).toHaveLength(3)
    expect(history[0]).toEqual(pair(ids[0], ids[ids.length - 1], 5))
  })

  it('defaults timestamp to Date.now()', () => {
    const next = recordComparison([], A, B)
    expect(next[0]?.timestamp).toBe(Date.now())
  })
})

describe('toggleFavoritePair / isFavoritePair', () => {
  it('starts unfavorited and toggles on then off (order-insensitive)', () => {
    expect(isFavoritePair([], A, B)).toBe(false)

    const starred = toggleFavoritePair([], A, B, DEFAULT_MAX_FAVORITES, 7)
    expect(starred).toEqual([pair(A, B, 7)])
    expect(isFavoritePair(starred, B, A)).toBe(true)

    const cleared = toggleFavoritePair(starred, B, A)
    expect(cleared).toEqual([])
    expect(isFavoritePair(cleared, A, B)).toBe(false)
  })

  it('ignores identical IDs', () => {
    expect(toggleFavoritePair([], A, A)).toEqual([])
    expect(isFavoritePair([pair(A, B)], A, A)).toBe(false)
  })

  it('caps favorites at maxFavorites', () => {
    let favorites: ComparisonPair[] = []
    const partners = [B, C, D, 'gwm-haval-h6', 'toyota-hilux']
    for (let i = 0; i < partners.length; i += 1) {
      favorites = toggleFavoritePair(favorites, A, partners[i], 3, i + 1)
    }
    expect(favorites).toHaveLength(3)
    expect(favorites[0]).toEqual(pair(A, partners[partners.length - 1], 5))
    expect(isFavoritePair(favorites, A, B)).toBe(false)
  })
})

describe('loadHistory / saveHistory', () => {
  it('round-trips valid pairs and filters invalid / same-id / bad shapes', () => {
    const validIds = new Set([A, B, C])
    saveHistory(
      [
        pair(A, B, 3),
        pair(A, INVALID, 2),
        pair(A, A, 1),
        { carAId: A, carBId: C } as ComparisonPair,
        pair(C, B, 4),
      ],
      validIds,
    )

    expect(loadHistory(validIds)).toEqual([pair(A, B, 3), pair(C, B, 4)])
  })

  it('deduplicates order-insensitive pairs on save/load', () => {
    saveHistory([pair(A, B, 1), pair(B, A, 2)])
    expect(loadHistory()).toEqual([pair(A, B, 1)])
  })

  it('survives corrupted JSON and non-array payloads', () => {
    window.localStorage.setItem(COMPARISON_HISTORY_STORAGE_KEY, '{not-json')
    expect(loadHistory()).toEqual([])

    window.localStorage.setItem(COMPARISON_HISTORY_STORAGE_KEY, '"oops"')
    expect(loadHistory()).toEqual([])

    window.localStorage.setItem(
      COMPARISON_HISTORY_STORAGE_KEY,
      JSON.stringify({ pairs: [pair(A, B)] }),
    )
    expect(loadHistory()).toEqual([])
  })

  it('accepts any string IDs when validIds is omitted', () => {
    saveHistory([pair(A, INVALID, 1)])
    expect(loadHistory()).toEqual([pair(A, INVALID, 1)])
  })

  it('clears history without touching favorites', () => {
    saveHistory([pair(A, B, 1)])
    saveFavorites([pair(C, D, 2)])
    expect(clearHistory()).toEqual([])
    expect(loadHistory()).toEqual([])
    expect(loadFavorites()).toEqual([pair(C, D, 2)])
    expect(
      window.localStorage.getItem(COMPARISON_HISTORY_STORAGE_KEY),
    ).toBeNull()
  })
})

describe('loadFavorites / saveFavorites', () => {
  it('round-trips and validates against provided IDs', () => {
    const validIds = [A, B, C]
    saveFavorites([pair(A, B, 9), pair(A, INVALID, 8)], validIds)
    expect(loadFavorites(validIds)).toEqual([pair(A, B, 9)])
    expect(
      JSON.parse(
        window.localStorage.getItem(COMPARISON_FAVORITES_STORAGE_KEY)!,
      ),
    ).toEqual([pair(A, B, 9)])
  })

  it('survives storage write failures', () => {
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota')
      })
    expect(() => saveFavorites([pair(A, B)])).not.toThrow()
    spy.mockRestore()
  })

  it('survives storage read failures', () => {
    const spy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })
    expect(loadFavorites()).toEqual([])
    spy.mockRestore()
  })
})

describe('DEFAULT_MAX_HISTORY capacity via storage', () => {
  it('caps persisted history at DEFAULT_MAX_HISTORY', () => {
    const many = Array.from({ length: DEFAULT_MAX_HISTORY + 5 }, (_, i) =>
      pair(A, `${B}-${i}`, i + 1),
    )
    const saved = saveHistory(many)
    expect(saved).toHaveLength(DEFAULT_MAX_HISTORY)
    expect(loadHistory()).toHaveLength(DEFAULT_MAX_HISTORY)
  })
})
