import type { CarDimensions, CarModel } from '../types/car'

/** Default Brazilian residential/commercial parking bay (vaga padrão). */
export const DEFAULT_BR_PARKING_SPOT = {
  lengthMm: 5000,
  widthMm: 2500,
  heightMm: 2200,
} as const

export type ParkingSpot = {
  lengthMm: number
  widthMm: number
  heightMm?: number
}

export type DimensionKey = keyof Pick<
  CarDimensions,
  'lengthMm' | 'widthMm' | 'heightMm' | 'wheelbaseMm' | 'trunkLiters'
>

/** Delta in millimeters (a − b). */
export function diffMm(aMm: number, bMm: number): number {
  return aMm - bMm
}

/** Delta in centimeters, rounded to 1 decimal place. */
export function diffCm(aMm: number, bMm: number): number {
  return Math.round(((aMm - bMm) / 10) * 10) / 10
}

/**
 * Percent difference of `a` relative to `b`: ((a − b) / b) × 100.
 * Returns `null` when `b` is 0.
 */
export function diffPercent(a: number, b: number): number | null {
  if (b === 0) return null
  return ((a - b) / b) * 100
}

export interface DimensionDelta {
  key: DimensionKey
  a: number | undefined
  b: number | undefined
  diffMm: number | null
  diffCm: number | null
  diffPercent: number | null
}

/** Compare selected dimensions between two cars (a relative to b). */
export function compareDimensions(
  a: CarModel,
  b: CarModel,
  keys: readonly DimensionKey[] = [
    'lengthMm',
    'widthMm',
    'heightMm',
    'wheelbaseMm',
    'trunkLiters',
  ],
): DimensionDelta[] {
  return keys.map((key) => {
    const aValue = a.dimensions[key]
    const bValue = b.dimensions[key]

    if (aValue === undefined || bValue === undefined) {
      return {
        key,
        a: aValue,
        b: bValue,
        diffMm: null,
        diffCm: null,
        diffPercent: null,
      }
    }

    // Trunk is liters; still report numeric deltas with the same helpers.
    const delta = diffMm(aValue, bValue)
    return {
      key,
      a: aValue,
      b: bValue,
      diffMm: delta,
      diffCm: key === 'trunkLiters' ? null : diffCm(aValue, bValue),
      diffPercent: diffPercent(aValue, bValue),
    }
  })
}

/**
 * Shared pixels-per-millimeter scale so multiple cars render true-to-scale
 * inside a viewport of `viewportWidthPx` (based on the longest car).
 */
export function pixelsPerMm(
  cars: readonly CarModel[],
  viewportWidthPx: number,
  paddingPx = 0,
): number {
  if (cars.length === 0 || viewportWidthPx <= 0) return 0

  const maxLengthMm = Math.max(
    ...cars.map((car) => car.dimensions.lengthMm),
  )

  if (maxLengthMm <= 0) return 0

  const usable = Math.max(viewportWidthPx - paddingPx * 2, 0)
  return usable / maxLengthMm
}

export interface GarageFitResult {
  fitsLength: boolean
  fitsWidth: boolean
  fitsHeight: boolean
  fits: boolean
  lengthClearanceMm: number
  widthClearanceMm: number
  heightClearanceMm: number | null
}

/**
 * Check whether a car fits a Brazilian garage / parking spot.
 * Defaults to a standard BR bay (5.0 m × 2.5 m × 2.2 m).
 * Width uses `widthWithMirrorsMm` when available (more realistic for garages).
 */
export function checkGarageFit(
  car: CarModel,
  spot: ParkingSpot = DEFAULT_BR_PARKING_SPOT,
): GarageFitResult {
  const lengthMm = car.dimensions.lengthMm
  const widthMm =
    car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
  const heightMm = car.dimensions.heightMm

  const lengthClearanceMm = spot.lengthMm - lengthMm
  const widthClearanceMm = spot.widthMm - widthMm
  const heightClearanceMm =
    spot.heightMm === undefined ? null : spot.heightMm - heightMm

  const fitsLength = lengthClearanceMm >= 0
  const fitsWidth = widthClearanceMm >= 0
  const fitsHeight =
    heightClearanceMm === null ? true : heightClearanceMm >= 0

  return {
    fitsLength,
    fitsWidth,
    fitsHeight,
    fits: fitsLength && fitsWidth && fitsHeight,
    lengthClearanceMm,
    widthClearanceMm,
    heightClearanceMm,
  }
}
