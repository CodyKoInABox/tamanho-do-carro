import type { CarModel } from '../types/car'
import { BODY_TYPE_LABELS } from './labels'

/** Decade / era quick filter for the catalog explorer. */
export type EraFilter = 'all' | 'classics' | '2010s' | 'modern'

export interface BrandCount {
  brand: string
  count: number
}

/**
 * Brand nicknames Brazilians type in search (`vw`, `gm`, `mb`…).
 * Values are canonical brand fragments matched against normalized brand names.
 */
export const BRAND_ALIASES: Readonly<Record<string, string>> = {
  vw: 'volkswagen',
  gm: 'chevrolet',
  chevy: 'chevrolet',
  mb: 'mercedes',
  merc: 'mercedes',
  citroen: 'citroen',
  caoa: 'chery',
}

/**
 * Common PT-BR misspellings / informal model spellings.
 * Values are normalized model fragments to look for in the haystack.
 */
export const MODEL_ALIASES: Readonly<Record<string, string>> = {
  corola: 'corolla',
}

/**
 * Accent/diacritic-insensitive, case-insensitive text for PT-BR catalog search.
 * Also strips hyphens, spaces, and underscores so `tcross` matches `T-Cross`
 * and `hb20` matches spaced/`HB 20` style queries when tokens are joined.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s\-_]+/g, '')
    .trim()
}

/** Year used for era bucketing (generation start in Brazil). */
export function carCatalogYear(car: CarModel): number {
  return car.yearStart
}

/**
 * Whether a car belongs to the selected era pill.
 * - classics: year ≤ 2009
 * - 2010s: 2010–2019
 * - modern: ≥ 2020
 */
export function matchesEraFilter(car: CarModel, era: EraFilter): boolean {
  if (era === 'all') return true
  const year = carCatalogYear(car)
  if (era === 'classics') return year <= 2009
  if (era === '2010s') return year >= 2010 && year <= 2019
  return year >= 2020
}

/**
 * Sorted brand → count list (alphabetical, PT-BR / accent-insensitive).
 */
export function getBrandCounts(cars: readonly CarModel[]): BrandCount[] {
  const counts = new Map<string, number>()
  for (const car of cars) {
    counts.set(car.brand, (counts.get(car.brand) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) =>
      normalizeSearchText(a.brand).localeCompare(normalizeSearchText(b.brand)),
    )
}

function buildSearchHaystack(car: CarModel): string {
  const bodyLabel = BODY_TYPE_LABELS[car.bodyType] ?? car.bodyType
  return normalizeSearchText(
    [
      car.brand,
      car.model,
      car.generation,
      car.segment,
      car.bodyType,
      bodyLabel,
      car.powertrain,
      car.id,
      String(car.yearStart),
      car.yearEnd === null ? 'atual' : String(car.yearEnd),
    ].join(' '),
  )
}

function tokenMatchesCar(
  car: CarModel,
  token: string,
  haystack: string,
): boolean {
  const normalizedToken = normalizeSearchText(token)
  if (!normalizedToken) return true

  if (haystack.includes(normalizedToken)) return true

  const brandAlias = BRAND_ALIASES[normalizedToken]
  if (brandAlias) {
    const brandNorm = normalizeSearchText(car.brand)
    if (brandNorm.includes(brandAlias) || brandAlias.includes(brandNorm)) {
      return true
    }
    if (haystack.includes(brandAlias)) return true
  }

  const modelAlias = MODEL_ALIASES[normalizedToken]
  if (modelAlias && haystack.includes(normalizeSearchText(modelAlias))) {
    return true
  }

  return false
}

/**
 * Multi-token smart search across brand, model, generation/year, category,
 * and brand aliases. Every non-empty token must match.
 *
 * Examples: `"vw suv"`, `"fiat 1990"`, `"tcross"`, `"hb 20"`, `"corola"`.
 */
export function matchesSmartSearch(car: CarModel, query: string): boolean {
  const trimmed = query.trim()
  if (!trimmed) return true

  const tokens = trimmed.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true

  const haystack = buildSearchHaystack(car)
  return tokens.every((token) => tokenMatchesCar(car, token, haystack))
}
