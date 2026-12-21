import type { CarModel } from '../types/car'

/** Weights for dimensional distance (must sum to 1). */
export const SIMILARITY_WEIGHTS = {
  lengthMm: 0.45,
  widthMm: 0.3,
  heightMm: 0.15,
  wheelbaseMm: 0.1,
} as const

export interface SimilarCarMatch {
  car: CarModel
  /** 0–100, higher = closer in size. */
  similarityPct: number
  /** Candidate − target, in millimeters. */
  deltaLengthMm: number
  deltaWidthMm: number
  deltaHeightMm: number
}

export interface FindSimilarCarsOptions {
  /** Max results to return (default 6). */
  limit?: number
  /** Catalog ids to skip (in addition to the target itself). */
  excludeIds?: readonly string[]
  /** When true, only keep cars with the same `bodyType` as the target. */
  sameBodyType?: boolean
}

export interface MaxDimensionCaps {
  maxLengthMm?: number
  maxWidthMm?: number
  maxHeightMm?: number
  minGroundClearanceMm?: number
  minTrunkLiters?: number
}

/**
 * Absolute relative difference normalized by the larger of the two values.
 * Returns 0 when both sides are 0.
 */
export function normalizedDimDistance(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b), 1)
  return Math.abs(a - b) / denom
}

/**
 * Weighted sum of normalized dimensional distances across length / width /
 * height / wheelbase. Lower is closer.
 */
export function dimensionalDistance(a: CarModel, b: CarModel): number {
  const ad = a.dimensions
  const bd = b.dimensions
  return (
    SIMILARITY_WEIGHTS.lengthMm *
      normalizedDimDistance(ad.lengthMm, bd.lengthMm) +
    SIMILARITY_WEIGHTS.widthMm *
      normalizedDimDistance(ad.widthMm, bd.widthMm) +
    SIMILARITY_WEIGHTS.heightMm *
      normalizedDimDistance(ad.heightMm, bd.heightMm) +
    SIMILARITY_WEIGHTS.wheelbaseMm *
      normalizedDimDistance(ad.wheelbaseMm, bd.wheelbaseMm)
  )
}

/** Map a dimensional distance into a 0–100 similarity percentage. */
export function distanceToSimilarityPct(distance: number): number {
  const pct = Math.round((1 - distance) * 100)
  return Math.max(0, Math.min(100, pct))
}

/**
 * Rank catalog cars by how close they are in size to `target`.
 * Closest matches first; the target itself is always excluded.
 */
export function findSimilarCars(
  target: CarModel,
  catalog: readonly CarModel[],
  options: FindSimilarCarsOptions = {},
): SimilarCarMatch[] {
  const limit = options.limit ?? 6
  const exclude = new Set(options.excludeIds ?? [])
  exclude.add(target.id)

  const matches: SimilarCarMatch[] = []

  for (const car of catalog) {
    if (exclude.has(car.id)) continue
    if (options.sameBodyType && car.bodyType !== target.bodyType) continue

    const distance = dimensionalDistance(target, car)
    matches.push({
      car,
      similarityPct: distanceToSimilarityPct(distance),
      deltaLengthMm: car.dimensions.lengthMm - target.dimensions.lengthMm,
      deltaWidthMm: car.dimensions.widthMm - target.dimensions.widthMm,
      deltaHeightMm: car.dimensions.heightMm - target.dimensions.heightMm,
    })
  }

  matches.sort((a, b) => {
    if (b.similarityPct !== a.similarityPct) {
      return b.similarityPct - a.similarityPct
    }
    // Stable tie-break: smaller absolute length delta, then name.
    const lengthTie =
      Math.abs(a.deltaLengthMm) - Math.abs(b.deltaLengthMm)
    if (lengthTie !== 0) return lengthTie
    return `${a.car.brand} ${a.car.model}`.localeCompare(
      `${b.car.brand} ${b.car.model}`,
      'pt-BR',
    )
  })

  return limit > 0 ? matches.slice(0, limit) : matches
}

/**
 * Keep cars that fit under optional max exterior dimensions and/or meet
 * optional minimum ground clearance / trunk volume.
 *
 * Undefined caps are ignored. When a min filter is set and the car lacks
 * that optional measurement, the car is excluded.
 */
export function filterByMaxDimensions(
  cars: readonly CarModel[],
  caps: MaxDimensionCaps,
): CarModel[] {
  const {
    maxLengthMm,
    maxWidthMm,
    maxHeightMm,
    minGroundClearanceMm,
    minTrunkLiters,
  } = caps

  return cars.filter((car) => {
    const d = car.dimensions

    if (maxLengthMm !== undefined && d.lengthMm > maxLengthMm) return false
    if (maxWidthMm !== undefined && d.widthMm > maxWidthMm) return false
    if (maxHeightMm !== undefined && d.heightMm > maxHeightMm) return false

    if (minGroundClearanceMm !== undefined) {
      if (
        d.groundClearanceMm === undefined ||
        d.groundClearanceMm < minGroundClearanceMm
      ) {
        return false
      }
    }

    if (minTrunkLiters !== undefined) {
      if (d.trunkLiters === undefined || d.trunkLiters < minTrunkLiters) {
        return false
      }
    }

    return true
  })
}
