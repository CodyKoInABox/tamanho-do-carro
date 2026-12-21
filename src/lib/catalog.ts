import type { BodyType, CarModel, Powertrain } from '../types/car'

/** Accent-insensitive, case-insensitive string for PT-BR search. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

export interface CatalogFilters {
  brand?: string
  bodyType?: BodyType
  powertrain?: Powertrain
  missingOnCarsized?: boolean
}

export type CatalogSortKey =
  | 'name'
  | 'length'
  | 'width'
  | 'height'
  | 'wheelbase'
  | 'trunk'
  | 'weight'

export type CatalogSortDirection = 'asc' | 'desc'

export interface CatalogQuery {
  query?: string
  filters?: CatalogFilters
  sortBy?: CatalogSortKey
  sortDirection?: CatalogSortDirection
}

function displayName(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

function matchesQuery(car: CarModel, query: string): boolean {
  const normalized = normalizeSearchText(query)
  if (!normalized) return true

  const haystack = normalizeSearchText(
    [
      car.brand,
      car.model,
      car.generation,
      car.segment,
      car.bodyType,
      car.powertrain,
      car.id,
    ].join(' '),
  )

  return haystack.includes(normalized)
}

function matchesFilters(car: CarModel, filters: CatalogFilters = {}): boolean {
  if (filters.brand !== undefined) {
    if (normalizeSearchText(car.brand) !== normalizeSearchText(filters.brand)) {
      return false
    }
  }

  if (filters.bodyType !== undefined && car.bodyType !== filters.bodyType) {
    return false
  }

  if (
    filters.powertrain !== undefined &&
    car.powertrain !== filters.powertrain
  ) {
    return false
  }

  if (
    filters.missingOnCarsized !== undefined &&
    car.missingOnCarsized !== filters.missingOnCarsized
  ) {
    return false
  }

  return true
}

function sortValue(car: CarModel, sortBy: CatalogSortKey): number | string {
  switch (sortBy) {
    case 'name':
      return normalizeSearchText(displayName(car))
    case 'length':
      return car.dimensions.lengthMm
    case 'width':
      return car.dimensions.widthMm
    case 'height':
      return car.dimensions.heightMm
    case 'wheelbase':
      return car.dimensions.wheelbaseMm
    case 'trunk':
      return car.dimensions.trunkLiters ?? Number.NEGATIVE_INFINITY
    case 'weight':
      return car.dimensions.curbWeightKg ?? Number.NEGATIVE_INFINITY
  }
}

/**
 * Search, filter, and sort the catalog.
 * Search is accent-insensitive (e.g. "corolla" matches, "hãval" ≈ "haval").
 */
export function searchCars(
  cars: readonly CarModel[],
  options: CatalogQuery = {},
): CarModel[] {
  const {
    query = '',
    filters = {},
    sortBy = 'name',
    sortDirection = 'asc',
  } = options

  const filtered = cars.filter(
    (car) => matchesQuery(car, query) && matchesFilters(car, filters),
  )

  const direction = sortDirection === 'desc' ? -1 : 1

  return [...filtered].sort((a, b) => {
    const aValue = sortValue(a, sortBy)
    const bValue = sortValue(b, sortBy)

    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return aValue.localeCompare(bValue) * direction
    }

    return ((aValue as number) - (bValue as number)) * direction
  })
}

/** Unique brand names from the catalog, sorted alphabetically (PT-BR). */
export function listBrands(cars: readonly CarModel[]): string[] {
  const brands = new Set(cars.map((car) => car.brand))
  return [...brands].sort((a, b) =>
    normalizeSearchText(a).localeCompare(normalizeSearchText(b)),
  )
}

export interface BrandSpotlightStat {
  brand: string
  count: number
  avgLengthMm: number
  avgWidthMm: number
}

/** Top brands by model count, with average length/width for the spotlight strip. */
export function computeBrandSpotlight(
  catalog: readonly CarModel[],
  limit = 8,
): BrandSpotlightStat[] {
  const byBrand = new Map<
    string,
    { count: number; lengthSum: number; widthSum: number }
  >()
  for (const car of catalog) {
    const entry = byBrand.get(car.brand) ?? {
      count: 0,
      lengthSum: 0,
      widthSum: 0,
    }
    entry.count += 1
    entry.lengthSum += car.dimensions.lengthMm
    entry.widthSum += car.dimensions.widthMm
    byBrand.set(car.brand, entry)
  }

  return [...byBrand.entries()]
    .map(([brand, stats]) => ({
      brand,
      count: stats.count,
      avgLengthMm: Math.round(stats.lengthSum / stats.count),
      avgWidthMm: Math.round(stats.widthSum / stats.count),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return a.brand.localeCompare(b.brand, 'pt-BR')
    })
    .slice(0, limit)
}
