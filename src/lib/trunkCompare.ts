import type { CarModel } from '../types/car'
import { diffPercent } from './dimensions'

/** Approximate carry-on suitcase volume used in Brazilian travel UX (~42 L). */
export const CARRY_ON_BAG_LITERS = 42

/** Approximate large checked suitcase volume (~90 L). */
export const LARGE_BAG_LITERS = 90

/** Approximate large supermarket bag volume (~25 L). */
export const GROCERY_BAG_LITERS = 25

export type LuggageKind = 'carry-on' | 'large'

export type CargoVolumeLabel = 'Porta-malas' | 'Caçamba'

/**
 * Estimated urban agility / parking ease tier derived from wheelbase + length.
 * Never claim this is an official turning-circle radius.
 */
export type UrbanAgilityTier =
  | 'Muito ágil'
  | 'Ágil'
  | 'Médio'
  | 'Longo / requer atenção em garagens'

export const URBAN_AGILITY_DISCLAIMER =
  'Estimativa a partir do entre-eixos e comprimento — não é o diâmetro de giro oficial.'

/**
 * Composite used for agility tiers: average of length and wheelbase (mm).
 * City hatches cluster ~2.9–3.2k; midsize ~3.5–3.8k; full-size pickups ~4.2k+.
 */
export function agilityCompositeMm(lengthMm: number, wheelbaseMm: number): number {
  return (lengthMm + wheelbaseMm) / 2
}

/**
 * Classify urban parking / maneuverability from length + wheelbase.
 * Thresholds tuned to the Brazilian catalog (city hatch → midsize → pickup).
 */
export function classifyUrbanAgility(
  lengthMm: number,
  wheelbaseMm: number,
): UrbanAgilityTier {
  const composite = agilityCompositeMm(lengthMm, wheelbaseMm)
  if (composite < 3200) return 'Muito ágil'
  if (composite < 3450) return 'Ágil'
  if (composite < 3900) return 'Médio'
  return 'Longo / requer atenção em garagens'
}

/** Prefer mirror-span width when available (more realistic for parking footprint). */
export function resolveCompareWidthMm(car: CarModel): number {
  return car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
}

/**
 * Occupied ground footprint in m² using length × (width with mirrors when known).
 */
export function compareFootprintM2(car: CarModel): number {
  const widthMm = resolveCompareWidthMm(car)
  return (car.dimensions.lengthMm * widthMm) / 1_000_000
}

/** Pickups show “Caçamba”; every other body uses “Porta-malas”. */
export function cargoVolumeLabel(car: CarModel): CargoVolumeLabel {
  return car.bodyType === 'pickup' ? 'Caçamba' : 'Porta-malas'
}

/** How many whole bags of a given kind fit in `liters`. */
export function luggageCount(liters: number, kind: LuggageKind): number {
  const unit = kind === 'carry-on' ? CARRY_ON_BAG_LITERS : LARGE_BAG_LITERS
  if (liters <= 0 || unit <= 0) return 0
  return Math.floor(liters / unit)
}

/** How many large supermarket bags (~25 L) fit. */
export function groceryBagCount(liters: number): number {
  if (liters <= 0) return 0
  return Math.floor(liters / GROCERY_BAG_LITERS)
}

/**
 * Bar fill ratios normalized to the larger recorded trunk (0–1).
 * When only one side has liters, that side is 1 and the other is 0.
 * When neither has liters, both are 0.
 */
export function trunkBarRatios(
  litersA: number | undefined,
  litersB: number | undefined,
): { ratioA: number; ratioB: number } {
  const a = litersA ?? null
  const b = litersB ?? null

  if (a === null && b === null) return { ratioA: 0, ratioB: 0 }
  if (a === null) return { ratioA: 0, ratioB: 1 }
  if (b === null) return { ratioA: 1, ratioB: 0 }

  const max = Math.max(a, b)
  if (max <= 0) return { ratioA: 0, ratioB: 0 }
  return { ratioA: a / max, ratioB: b / max }
}

export interface TrunkSideSummary {
  carId: string
  brand: string
  model: string
  volumeLabel: CargoVolumeLabel
  liters: number | undefined
  hasLiters: boolean
  carryOnBags: number | null
  largeBags: number | null
  groceryBags: number | null
  /** Proportional bar width 0–1. */
  ratio: number
  footprintM2: number
  agilityTier: UrbanAgilityTier
  lengthMm: number
  wheelbaseMm: number
  widthMm: number
}

export type TrunkAdvantage = 'a' | 'b' | 'tie'

export interface TrunkAndAgilityComparison {
  a: TrunkSideSummary
  b: TrunkSideSummary
  /** A − B liters when both have values; otherwise null. */
  deltaLiters: number | null
  /** ((A − B) / B) × 100 when both have values and B ≠ 0; otherwise null. */
  deltaPct: number | null
  /** Which side has more cargo volume, or tie; null if either lacks liters. */
  advantage: TrunkAdvantage | null
  /** A − B footprint in m². */
  deltaFootprintM2: number
}

function sideSummary(
  car: CarModel,
  ratio: number,
): TrunkSideSummary {
  const liters = car.dimensions.trunkLiters
  const hasLiters = liters !== undefined
  const lengthMm = car.dimensions.lengthMm
  const wheelbaseMm = car.dimensions.wheelbaseMm
  const widthMm = resolveCompareWidthMm(car)

  return {
    carId: car.id,
    brand: car.brand,
    model: car.model,
    volumeLabel: cargoVolumeLabel(car),
    liters,
    hasLiters,
    carryOnBags: hasLiters ? luggageCount(liters, 'carry-on') : null,
    largeBags: hasLiters ? luggageCount(liters, 'large') : null,
    groceryBags: hasLiters ? groceryBagCount(liters) : null,
    ratio,
    footprintM2: compareFootprintM2(car),
    agilityTier: classifyUrbanAgility(lengthMm, wheelbaseMm),
    lengthMm,
    wheelbaseMm,
    widthMm,
  }
}

/**
 * Structured porta-malas / caçamba + urban agility comparison for two cars.
 */
export function compareTrunkAndAgility(
  carA: CarModel,
  carB: CarModel,
): TrunkAndAgilityComparison {
  const { ratioA, ratioB } = trunkBarRatios(
    carA.dimensions.trunkLiters,
    carB.dimensions.trunkLiters,
  )

  const a = sideSummary(carA, ratioA)
  const b = sideSummary(carB, ratioB)

  const litersA = carA.dimensions.trunkLiters
  const litersB = carB.dimensions.trunkLiters

  let deltaLiters: number | null = null
  let deltaPct: number | null = null
  let advantage: TrunkAdvantage | null = null

  if (litersA !== undefined && litersB !== undefined) {
    deltaLiters = litersA - litersB
    deltaPct = diffPercent(litersA, litersB)
    if (deltaLiters > 0) advantage = 'a'
    else if (deltaLiters < 0) advantage = 'b'
    else advantage = 'tie'
  }

  return {
    a,
    b,
    deltaLiters,
    deltaPct,
    advantage,
    deltaFootprintM2: a.footprintM2 - b.footprintM2,
  }
}

/** Format `+120 L (+36,4%)` style trunk advantage badge (A relative to B). */
export function formatTrunkAdvantageBadge(
  deltaLiters: number,
  deltaPct: number | null,
): string {
  const absL = Math.abs(deltaLiters).toLocaleString('pt-BR')
  const sign = deltaLiters > 0 ? '+' : deltaLiters < 0 ? '−' : ''
  const litersPart =
    deltaLiters === 0 ? '0 L' : `${sign}${absL} L`

  if (deltaPct === null) return litersPart

  const pctAbs = Math.abs(deltaPct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const pctSign = deltaPct > 0 ? '+' : deltaPct < 0 ? '−' : ''
  return `${litersPart} (${pctSign}${pctAbs}%)`
}
