import { resolveCarById } from './customCars'

/** localStorage key for saved / favorite car IDs ("Minha Garagem"). */
export const SAVED_CARS_STORAGE_KEY = 'tdc-garage-saved'

/** localStorage key for recent comparison pairs. */
export const RECENT_COMPARISONS_STORAGE_KEY = 'tdc-garage-recent'

export const MAX_SAVED_CARS = 12
export const MAX_RECENT_COMPARISONS = 8

export interface RecentComparison {
  car1Id: string
  car2Id: string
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

function isValidCarId(id: unknown): id is string {
  return typeof id === 'string' && Boolean(resolveCarById(id))
}

function filterValidCarIds(ids: unknown[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const id of ids) {
    if (!isValidCarId(id) || seen.has(id)) continue
    seen.add(id)
    result.push(id)
    if (result.length >= MAX_SAVED_CARS) break
  }
  return result
}

function isRecentPair(value: unknown): value is RecentComparison {
  if (!value || typeof value !== 'object') return false
  const pair = value as Record<string, unknown>
  if (!isValidCarId(pair.car1Id) || !isValidCarId(pair.car2Id)) return false
  if (pair.car1Id === pair.car2Id) return false
  return true
}

function pairKey(pair: RecentComparison): string {
  return `${pair.car1Id}|${pair.car2Id}`
}

function filterValidRecent(pairs: unknown[]): RecentComparison[] {
  const seen = new Set<string>()
  const result: RecentComparison[] = []
  for (const item of pairs) {
    if (!isRecentPair(item)) continue
    const key = pairKey(item)
    if (seen.has(key)) continue
    seen.add(key)
    result.push({ car1Id: item.car1Id, car2Id: item.car2Id })
    if (result.length >= MAX_RECENT_COMPARISONS) break
  }
  return result
}

/** Load saved car IDs, filtering unknowns and capping at MAX_SAVED_CARS. */
export function loadSavedCarIds(): string[] {
  const raw = readRaw(SAVED_CARS_STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return filterValidCarIds(parsed)
  } catch {
    return []
  }
}

/** Persist a cleaned list of saved car IDs. */
export function writeSavedCarIds(ids: string[]): string[] {
  const cleaned = filterValidCarIds(ids)
  writeRaw(SAVED_CARS_STORAGE_KEY, JSON.stringify(cleaned))
  return cleaned
}

/** Whether a car ID is currently saved. */
export function isSavedCarId(id: string, savedIds?: string[]): boolean {
  const list = savedIds ?? loadSavedCarIds()
  return list.includes(id)
}

/**
 * Add a car to Minha Garagem (newest first). No-op for invalid IDs.
 * Enforces MAX_SAVED_CARS by dropping the oldest entries.
 */
export function saveCarId(id: string): string[] {
  if (!isValidCarId(id)) return loadSavedCarIds()
  const current = loadSavedCarIds().filter((existing) => existing !== id)
  return writeSavedCarIds([id, ...current])
}

/** Remove a car from Minha Garagem. */
export function removeSavedCarId(id: string): string[] {
  const next = loadSavedCarIds().filter((existing) => existing !== id)
  return writeSavedCarIds(next)
}

/** Toggle saved state; returns whether the car is saved after the toggle. */
export function toggleSavedCarId(id: string): { saved: boolean; ids: string[] } {
  if (isSavedCarId(id)) {
    return { saved: false, ids: removeSavedCarId(id) }
  }
  return { saved: true, ids: saveCarId(id) }
}

/** Load recent comparison pairs (newest first), validating catalog IDs. */
export function loadRecentComparisons(): RecentComparison[] {
  const raw = readRaw(RECENT_COMPARISONS_STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return filterValidRecent(parsed)
  } catch {
    return []
  }
}

function writeRecentComparisons(pairs: RecentComparison[]): RecentComparison[] {
  const cleaned = filterValidRecent(pairs)
  writeRaw(RECENT_COMPARISONS_STORAGE_KEY, JSON.stringify(cleaned))
  return cleaned
}

/**
 * Record a comparison pair as most recent. Deduplicates exact (car1, car2)
 * matches (moves to front). Skips invalid IDs and same-car pairs.
 */
export function recordRecentComparison(
  car1Id: string,
  car2Id: string,
): RecentComparison[] {
  if (!isValidCarId(car1Id) || !isValidCarId(car2Id) || car1Id === car2Id) {
    return loadRecentComparisons()
  }
  const next: RecentComparison = { car1Id, car2Id }
  const rest = loadRecentComparisons().filter(
    (pair) => pairKey(pair) !== pairKey(next),
  )
  return writeRecentComparisons([next, ...rest])
}

/** Clear the recent comparisons history. */
export function clearRecentComparisons(): RecentComparison[] {
  removeRaw(RECENT_COMPARISONS_STORAGE_KEY)
  return []
}
