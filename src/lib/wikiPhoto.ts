import {
  getWikiPhotoRef,
  type WikiPhotoRef,
} from '../data/wikiPhotoMap'
import { isCustomCarId } from './customCars'

/** Resolved Wikimedia / Wikipedia reference photo for a catalog car. */
export interface CarReferencePhoto {
  imageUrl: string
  pageUrl: string
  description: string | null
}

const MEMORY_CACHE = new Map<string, CarReferencePhoto | null>()
const INFLIGHT = new Map<string, Promise<CarReferencePhoto | null>>()

const SESSION_PREFIX = 'tdc:wiki-photo:'

type WikiSummaryPayload = {
  thumbnail?: { source?: string }
  originalimage?: { source?: string }
  content_urls?: { desktop?: { page?: string } }
  description?: string
  extract?: string
  type?: string
}

function cacheKey(ref: WikiPhotoRef): string {
  return `${ref.lang}:${ref.title}`
}

function sessionKey(key: string): string {
  return `${SESSION_PREFIX}${key}`
}

function readSession(key: string): CarReferencePhoto | null | undefined {
  if (typeof sessionStorage === 'undefined') return undefined
  try {
    const raw = sessionStorage.getItem(sessionKey(key))
    if (raw === null) return undefined
    if (raw === 'null') return null
    const parsed = JSON.parse(raw) as CarReferencePhoto
    if (
      parsed &&
      typeof parsed.imageUrl === 'string' &&
      typeof parsed.pageUrl === 'string'
    ) {
      return parsed
    }
    return null
  } catch {
    return undefined
  }
}

function writeSession(key: string, value: CarReferencePhoto | null): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(
      sessionKey(key),
      value === null ? 'null' : JSON.stringify(value),
    )
  } catch {
    // Quota / private mode — ignore quietly.
  }
}

function summaryUrl(ref: WikiPhotoRef): string {
  return `https://${ref.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(ref.title)}`
}

function parseSummary(data: WikiSummaryPayload): CarReferencePhoto | null {
  const imageUrl = data.thumbnail?.source ?? data.originalimage?.source
  const pageUrl = data.content_urls?.desktop?.page
  if (!imageUrl || !pageUrl) return null
  const description =
    typeof data.description === 'string'
      ? data.description
      : typeof data.extract === 'string'
        ? data.extract.slice(0, 160)
        : null
  return { imageUrl, pageUrl, description }
}

/**
 * Fetch a car's Wikipedia summary thumbnail.
 * Uses in-memory + sessionStorage caches and deduplicates in-flight requests
 * so each model is fetched at most once per session.
 * Never throws — returns `null` on offline / rate-limit / missing data.
 */
export async function fetchCarReferencePhoto(
  carId: string,
): Promise<CarReferencePhoto | null> {
  // User-defined cars have no Wikipedia mapping — skip the network call.
  if (isCustomCarId(carId)) return null

  const ref = getWikiPhotoRef(carId)
  if (!ref) return null

  const key = cacheKey(ref)

  if (MEMORY_CACHE.has(key)) {
    return MEMORY_CACHE.get(key) ?? null
  }

  const fromSession = readSession(key)
  if (fromSession !== undefined) {
    MEMORY_CACHE.set(key, fromSession)
    return fromSession
  }

  const pending = INFLIGHT.get(key)
  if (pending) return pending

  const request = (async (): Promise<CarReferencePhoto | null> => {
    try {
      if (typeof fetch !== 'function') return null
      const response = await fetch(summaryUrl(ref), {
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) return null
      const data = (await response.json()) as WikiSummaryPayload
      return parseSummary(data)
    } catch {
      return null
    }
  })()
    .then((result) => {
      MEMORY_CACHE.set(key, result)
      writeSession(key, result)
      return result
    })
    .finally(() => {
      INFLIGHT.delete(key)
    })

  INFLIGHT.set(key, request)
  return request
}

/** Test helper: clear in-memory / in-flight caches (sessionStorage left intact). */
export function clearWikiPhotoMemoryCache(): void {
  MEMORY_CACHE.clear()
  INFLIGHT.clear()
}

/** Test helper: clear sessionStorage entries written by this module. */
export function clearWikiPhotoSessionCache(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    const keys: string[] = []
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i)
      if (key?.startsWith(SESSION_PREFIX)) keys.push(key)
    }
    for (const key of keys) sessionStorage.removeItem(key)
  } catch {
    // ignore
  }
}
