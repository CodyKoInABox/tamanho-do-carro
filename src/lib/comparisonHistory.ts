/** localStorage key for recent comparison pairs (order-insensitive). */
export const COMPARISON_HISTORY_STORAGE_KEY = 'tdc-comparison-history'

/** localStorage key for starred comparison pairs. */
export const COMPARISON_FAVORITES_STORAGE_KEY = 'tdc-comparison-favorites'

export const DEFAULT_MAX_HISTORY = 10
export const DEFAULT_MAX_FAVORITES = 12
export const HISTORY_BAR_RECENT_LIMIT = 8

export interface ComparisonPair {
  carAId: string
  carBId: string
  timestamp: number
}

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function readRaw(key: string): string | null {
  if (!isBrowser()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    // private mode / blocked storage
    return null
  }
}

function writeRaw(key: string, value: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // quota / privacy errors — ignore
  }
}

function removeRaw(key: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

/** Order-insensitive key so A|B and B|A match. */
export function pairKey(carAId: string, carBId: string): string {
  return carAId < carBId ? `${carAId}|${carBId}` : `${carBId}|${carAId}`
}

function toValidIdSet(
  validIds?: Iterable<string>,
): Set<string> | null {
  if (!validIds) return null
  return validIds instanceof Set ? validIds : new Set(validIds)
}

function isValidPairShape(
  value: unknown,
  validIds: Set<string> | null,
): value is ComparisonPair {
  if (!value || typeof value !== 'object') return false
  const pair = value as Record<string, unknown>
  if (typeof pair.carAId !== 'string' || typeof pair.carBId !== 'string') {
    return false
  }
  if (pair.carAId.length === 0 || pair.carBId.length === 0) return false
  if (pair.carAId === pair.carBId) return false
  if (typeof pair.timestamp !== 'number' || !Number.isFinite(pair.timestamp)) {
    return false
  }
  if (validIds && (!validIds.has(pair.carAId) || !validIds.has(pair.carBId))) {
    return false
  }
  return true
}

function filterPairs(
  items: unknown[],
  validIds: Set<string> | null,
  maxItems?: number,
): ComparisonPair[] {
  const seen = new Set<string>()
  const result: ComparisonPair[] = []
  for (const item of items) {
    if (!isValidPairShape(item, validIds)) continue
    const key = pairKey(item.carAId, item.carBId)
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      carAId: item.carAId,
      carBId: item.carBId,
      timestamp: item.timestamp,
    })
    if (maxItems !== undefined && result.length >= maxItems) break
  }
  return result
}

/**
 * Record a comparison at the front of history.
 * Ignores identical IDs; treats A/B and B/A as the same pair.
 */
export function recordComparison(
  history: ComparisonPair[],
  carAId: string,
  carBId: string,
  maxItems = DEFAULT_MAX_HISTORY,
  timestamp = Date.now(),
): ComparisonPair[] {
  if (carAId === carBId) return history.slice(0, maxItems)
  const key = pairKey(carAId, carBId)
  const rest = history.filter(
    (pair) => pairKey(pair.carAId, pair.carBId) !== key,
  )
  return [{ carAId, carBId, timestamp }, ...rest].slice(0, maxItems)
}

/** Whether the pair is currently starred (order-insensitive). */
export function isFavoritePair(
  favorites: ComparisonPair[],
  carAId: string,
  carBId: string,
): boolean {
  if (carAId === carBId) return false
  const key = pairKey(carAId, carBId)
  return favorites.some((pair) => pairKey(pair.carAId, pair.carBId) === key)
}

/**
 * Toggle starred status for a pair. Order-insensitive match.
 * Returns the updated favorites list.
 */
export function toggleFavoritePair(
  favorites: ComparisonPair[],
  carAId: string,
  carBId: string,
  maxFavorites = DEFAULT_MAX_FAVORITES,
  timestamp = Date.now(),
): ComparisonPair[] {
  if (carAId === carBId) return favorites.slice(0, maxFavorites)
  const key = pairKey(carAId, carBId)
  if (favorites.some((pair) => pairKey(pair.carAId, pair.carBId) === key)) {
    return favorites.filter((pair) => pairKey(pair.carAId, pair.carBId) !== key)
  }
  return [{ carAId, carBId, timestamp }, ...favorites].slice(0, maxFavorites)
}

function parseStoredPairs(
  raw: string | null,
  validIds?: Iterable<string>,
  maxItems?: number,
): ComparisonPair[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return filterPairs(parsed, toValidIdSet(validIds), maxItems)
  } catch {
    return []
  }
}

/** Load recent comparison history from localStorage. */
export function loadHistory(validIds?: Iterable<string>): ComparisonPair[] {
  return parseStoredPairs(
    readRaw(COMPARISON_HISTORY_STORAGE_KEY),
    validIds,
    DEFAULT_MAX_HISTORY,
  )
}

/** Persist recent comparison history. */
export function saveHistory(
  history: ComparisonPair[],
  validIds?: Iterable<string>,
): ComparisonPair[] {
  const cleaned = filterPairs(
    history,
    toValidIdSet(validIds),
    DEFAULT_MAX_HISTORY,
  )
  writeRaw(COMPARISON_HISTORY_STORAGE_KEY, JSON.stringify(cleaned))
  return cleaned
}

/** Load starred comparison favorites from localStorage. */
export function loadFavorites(validIds?: Iterable<string>): ComparisonPair[] {
  return parseStoredPairs(
    readRaw(COMPARISON_FAVORITES_STORAGE_KEY),
    validIds,
    DEFAULT_MAX_FAVORITES,
  )
}

/** Persist starred comparison favorites. */
export function saveFavorites(
  favorites: ComparisonPair[],
  validIds?: Iterable<string>,
): ComparisonPair[] {
  const cleaned = filterPairs(
    favorites,
    toValidIdSet(validIds),
    DEFAULT_MAX_FAVORITES,
  )
  writeRaw(COMPARISON_FAVORITES_STORAGE_KEY, JSON.stringify(cleaned))
  return cleaned
}

/** Clear recent comparison history (favorites are untouched). */
export function clearHistory(): ComparisonPair[] {
  removeRaw(COMPARISON_HISTORY_STORAGE_KEY)
  return []
}
