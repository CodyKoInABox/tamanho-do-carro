import type { CarModel } from '../types/car'
import { formatLinearMm, formatOptionalNumber } from './format'

/**
 * Ranking-facing car shape for fleet percentile math.
 * Full catalog `CarModel` values satisfy this.
 */
export type FleetCarSpec = Pick<CarModel, 'id' | 'brand' | 'model' | 'dimensions'>

export type FleetDimensionId =
  | 'length'
  | 'width'
  | 'height'
  | 'trunk'
  | 'clearance'
  | 'weight'

export interface FleetDimensionDef {
  id: FleetDimensionId
  /** Full Portuguese label. */
  label: string
  /** Compact track label. */
  shortLabel: string
  /** Field used for “Mais X que N%”. */
  moreAdjective: string
  /** Field used for “Entre os N% mais Y”. */
  lessAdjective: string
  /** Noun used in “Top N% em …”. */
  topNoun: string
  getValue: (car: FleetCarSpec) => number | undefined
  formatValue: (value: number) => string
}

export interface FleetDistribution {
  min: number
  median: number
  max: number
  /** Cars with a positive finite value for this dimension. */
  count: number
}

export interface FleetCarPercentile {
  carId: string
  value: number | undefined
  /**
   * Exact percentile rank 0–100: share of the catalog strictly below this value.
   * `undefined` when the car has no usable measurement.
   */
  percentile: number | undefined
  /**
   * Pin position on the min→max track (0–100).
   * `undefined` when value or span is missing.
   */
  trackPercent: number | undefined
  /** Crisp pt-BR summary badge, or `null` when no value. */
  badge: string | null
  formattedValue: string
}

export interface FleetDimensionRow {
  dimension: FleetDimensionDef
  distribution: FleetDistribution
  car1: FleetCarPercentile
  car2: FleetCarPercentile
}

export interface FleetPercentilesResult {
  catalogSize: number
  rows: FleetDimensionRow[]
}

function isPositiveNumber(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0
}

/** Median of a non-empty ascending sorted array. */
export function computeMedian(sortedAscending: readonly number[]): number {
  if (sortedAscending.length === 0) {
    throw new Error('computeMedian requires a non-empty array')
  }
  const mid = Math.floor(sortedAscending.length / 2)
  if (sortedAscending.length % 2 === 1) {
    return sortedAscending[mid]!
  }
  return (sortedAscending[mid - 1]! + sortedAscending[mid]!) / 2
}

/**
 * Exact percentile rank (0–100): percentage of values strictly below `value`.
 * Ties count as “not below”, matching “Mais X que N% dos carros”.
 */
export function computeExactPercentile(
  sortedAscending: readonly number[],
  value: number,
): number {
  const n = sortedAscending.length
  if (n === 0) return 0
  let below = 0
  for (const entry of sortedAscending) {
    if (entry < value) below += 1
    else break
  }
  return Math.round((below / n) * 100)
}

/** Map a value onto the min→max track as 0–100. */
export function computeTrackPercent(
  value: number,
  min: number,
  max: number,
): number {
  if (max <= min) return 50
  const raw = ((value - min) / (max - min)) * 100
  return Math.max(0, Math.min(100, Math.round(raw)))
}

/**
 * Crisp pt-BR badge summarizing where a car sits in the fleet for one dimension.
 *
 * Examples:
 * - `"Mais longo que 82% dos carros"`
 * - `"Top 12% em porta-malas"`
 * - `"Entre os 25% mais estreitos"`
 */
export function buildFleetPercentileBadge(
  def: Pick<
    FleetDimensionDef,
    'moreAdjective' | 'lessAdjective' | 'topNoun'
  >,
  percentile: number,
): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percentile)))
  const topShare = 100 - clamped

  if (clamped >= 85) {
    return `Top ${Math.max(topShare, 1)}% em ${def.topNoun}`
  }
  if (clamped <= 25) {
    return `Entre os 25% mais ${def.lessAdjective}`
  }
  return `Mais ${def.moreAdjective} que ${clamped}% dos carros`
}

export const FLEET_DIMENSIONS: readonly FleetDimensionDef[] = [
  {
    id: 'length',
    label: 'Comprimento',
    shortLabel: 'Comp.',
    moreAdjective: 'longo',
    lessAdjective: 'curtos',
    topNoun: 'comprimento',
    getValue: (car) => car.dimensions.lengthMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'width',
    label: 'Largura',
    shortLabel: 'Larg.',
    moreAdjective: 'largo',
    lessAdjective: 'estreitos',
    topNoun: 'largura',
    getValue: (car) => car.dimensions.widthMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'height',
    label: 'Altura',
    shortLabel: 'Alt.',
    moreAdjective: 'alto',
    lessAdjective: 'baixos',
    topNoun: 'altura',
    getValue: (car) => car.dimensions.heightMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'trunk',
    label: 'Porta-malas',
    shortLabel: 'Porta-malas',
    moreAdjective: 'espaçoso',
    lessAdjective: 'apertados',
    topNoun: 'porta-malas',
    getValue: (car) => car.dimensions.trunkLiters,
    formatValue: (value) => formatOptionalNumber(value, 'L'),
  },
  {
    id: 'clearance',
    label: 'Vão livre',
    shortLabel: 'Vão',
    moreAdjective: 'alto',
    lessAdjective: 'baixos',
    topNoun: 'vão livre',
    getValue: (car) => car.dimensions.groundClearanceMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'weight',
    label: 'Peso',
    shortLabel: 'Peso',
    moreAdjective: 'pesado',
    lessAdjective: 'leves',
    topNoun: 'peso',
    getValue: (car) => car.dimensions.curbWeightKg,
    formatValue: (value) => formatOptionalNumber(value, 'kg'),
  },
] as const

const DIMENSION_BY_ID: Record<FleetDimensionId, FleetDimensionDef> =
  Object.fromEntries(
    FLEET_DIMENSIONS.map((dimension) => [dimension.id, dimension]),
  ) as Record<FleetDimensionId, FleetDimensionDef>

/** Look up a fleet dimension definition by id. */
export function getFleetDimension(id: FleetDimensionId): FleetDimensionDef {
  return DIMENSION_BY_ID[id]
}

function collectSortedValues(
  cars: readonly FleetCarSpec[],
  getValue: (car: FleetCarSpec) => number | undefined,
): number[] {
  const values: number[] = []
  for (const car of cars) {
    const value = getValue(car)
    if (isPositiveNumber(value)) values.push(value)
  }
  values.sort((a, b) => a - b)
  return values
}

function buildDistribution(sorted: readonly number[]): FleetDistribution | null {
  if (sorted.length === 0) return null
  return {
    min: sorted[0]!,
    median: computeMedian(sorted),
    max: sorted[sorted.length - 1]!,
    count: sorted.length,
  }
}

function buildCarPercentile(
  car: FleetCarSpec,
  def: FleetDimensionDef,
  sorted: readonly number[],
  distribution: FleetDistribution | null,
): FleetCarPercentile {
  const value = def.getValue(car)
  if (!isPositiveNumber(value) || !distribution || sorted.length === 0) {
    return {
      carId: car.id,
      value: isPositiveNumber(value) ? value : undefined,
      percentile: undefined,
      trackPercent: undefined,
      badge: null,
      formattedValue: isPositiveNumber(value)
        ? def.formatValue(value)
        : '—',
    }
  }

  const percentile = computeExactPercentile(sorted, value)
  return {
    carId: car.id,
    value,
    percentile,
    trackPercent: computeTrackPercent(
      value,
      distribution.min,
      distribution.max,
    ),
    badge: buildFleetPercentileBadge(def, percentile),
    formattedValue: def.formatValue(value),
  }
}

/**
 * Compute min / median / max and exact percentile ranks for Car A and Car B
 * across the Brazilian fleet catalog for the six key exterior dimensions.
 */
export function computeFleetPercentiles(
  car1: FleetCarSpec,
  car2: FleetCarSpec,
  cars: readonly FleetCarSpec[],
): FleetPercentilesResult {
  const rows: FleetDimensionRow[] = []

  for (const dimension of FLEET_DIMENSIONS) {
    const sorted = collectSortedValues(cars, dimension.getValue)
    const distribution = buildDistribution(sorted)

    rows.push({
      dimension,
      distribution: distribution ?? {
        min: 0,
        median: 0,
        max: 0,
        count: 0,
      },
      car1: buildCarPercentile(car1, dimension, sorted, distribution),
      car2: buildCarPercentile(car2, dimension, sorted, distribution),
    })
  }

  return {
    catalogSize: cars.length,
    rows,
  }
}

/**
 * Pick a sensible default Car A / Car B pair from the catalog for the
 * percentile card when the parent does not pass an active comparison.
 */
export function pickDefaultFleetPairIds(
  cars: readonly FleetCarSpec[],
): [string, string] | null {
  if (cars.length < 2) return null

  const byId = new Map(cars.map((car) => [car.id, car]))
  const preferred: ReadonlyArray<readonly [string, string]> = [
    ['byd-dolphin-mini', 'renault-kwid'],
    ['vw-polo', 'chevrolet-onix'],
    ['toyota-corolla', 'honda-civic'],
  ]

  for (const [a, b] of preferred) {
    if (byId.has(a) && byId.has(b)) return [a, b]
  }

  return [cars[0]!.id, cars[1]!.id]
}
