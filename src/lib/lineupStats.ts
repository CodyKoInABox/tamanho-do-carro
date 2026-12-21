import type { CarModel } from '../types/car'

/** Parking gap between consecutive cars in a tandem / convoy lineup (mm). */
export const LINEUP_CONVOY_GAP_MM = 600

/**
 * Specs needed by lineup group stats.
 * Full catalog `CarModel` values satisfy this shape.
 */
export type LineupStatsCar = Pick<
  CarModel,
  'id' | 'brand' | 'model' | 'dimensions'
>

export interface LineupGroupStats {
  /** Sum of body lengths (no gaps). */
  totalLengthMm: number
  /**
   * Sum of lengths plus {@link LINEUP_CONVOY_GAP_MM} between each consecutive
   * pair — the parked tandem / convoy footprint.
   */
  convoyLengthWithGapsMm: number
  averageLengthMm: number
  averageWidthMm: number
  /** Mean trunk volume across cars that publish `trunkLiters`; `null` if none. */
  averageTrunkLiters: number | null
  longest: LineupStatsCar
  shortest: LineupStatsCar
  widest: LineupStatsCar
  narrowest: LineupStatsCar
  /** Car with the largest published trunk; `null` when none list liters. */
  largestTrunk: LineupStatsCar | null
  /** Lightest curb weight; `null` when none list `curbWeightKg`. */
  lightest: LineupStatsCar | null
  /** `longest.lengthMm − shortest.lengthMm`. */
  lengthSpreadMm: number
}

function mean(values: readonly number[]): number {
  const sum = values.reduce((acc, value) => acc + value, 0)
  return sum / values.length
}

function extremeCar(
  cars: readonly LineupStatsCar[],
  getValue: (car: LineupStatsCar) => number | undefined,
  mode: 'max' | 'min',
): LineupStatsCar | null {
  let best: LineupStatsCar | null = null
  let bestValue: number | undefined

  for (const car of cars) {
    const value = getValue(car)
    if (value === undefined) continue
    if (
      best === null ||
      bestValue === undefined ||
      (mode === 'max' ? value > bestValue : value < bestValue)
    ) {
      best = car
      bestValue = value
    }
  }

  return best
}

/**
 * Aggregate group extremes and convoy length for a multi-car lineup (2+ cars).
 * Ties keep the first car in array order. Optional trunk/weight fields are
 * ignored when missing.
 *
 * @returns `null` when fewer than two cars are provided.
 */
export function computeLineupStats(
  cars: readonly LineupStatsCar[],
): LineupGroupStats | null {
  if (cars.length < 2) return null

  const lengths = cars.map((car) => car.dimensions.lengthMm)
  const widths = cars.map((car) => car.dimensions.widthMm)
  const trunks = cars
    .map((car) => car.dimensions.trunkLiters)
    .filter((value): value is number => value !== undefined)

  const totalLengthMm = lengths.reduce((sum, value) => sum + value, 0)
  const convoyLengthWithGapsMm =
    totalLengthMm + Math.max(0, cars.length - 1) * LINEUP_CONVOY_GAP_MM

  const longest = extremeCar(
    cars,
    (car) => car.dimensions.lengthMm,
    'max',
  )!
  const shortest = extremeCar(
    cars,
    (car) => car.dimensions.lengthMm,
    'min',
  )!
  const widest = extremeCar(cars, (car) => car.dimensions.widthMm, 'max')!
  const narrowest = extremeCar(cars, (car) => car.dimensions.widthMm, 'min')!
  const largestTrunk = extremeCar(
    cars,
    (car) => car.dimensions.trunkLiters,
    'max',
  )
  const lightest = extremeCar(
    cars,
    (car) => car.dimensions.curbWeightKg,
    'min',
  )

  return {
    totalLengthMm,
    convoyLengthWithGapsMm,
    averageLengthMm: mean(lengths),
    averageWidthMm: mean(widths),
    averageTrunkLiters: trunks.length > 0 ? mean(trunks) : null,
    longest,
    shortest,
    widest,
    narrowest,
    largestTrunk,
    lightest,
    lengthSpreadMm: longest.dimensions.lengthMm - shortest.dimensions.lengthMm,
  }
}

/** Short brand + model label for summary pills. */
export function lineupStatsCarLabel(car: Pick<LineupStatsCar, 'brand' | 'model'>): string {
  return `${car.brand} ${car.model}`
}

/**
 * Format convoy length for the “Fila total” pill, e.g. `18,45 m com folgas`.
 */
export function formatConvoyLengthLabel(convoyLengthWithGapsMm: number): string {
  const meters = convoyLengthWithGapsMm / 1000
  const formatted = meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${formatted} m com folgas`
}
