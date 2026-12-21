/**
 * Pure helpers for “Eficiência de Espaço” — how well a car packages cabin
 * and cargo relative to the ground footprint it occupies.
 */

import type { CarModel } from '../types/car'
import { computeFootprintM2 } from './specsSummary'

/** Winner of the pairwise space-efficiency comparison. */
export type SpaceEfficiencyWinner = 'a' | 'b' | 'tie'

/**
 * Absolute score anchors (calibrated to the Brazilian catalog).
 * Wheelbase %: older long-overhang sedans ~52%, skateboard EVs ~65%.
 * Trunk density: tiny city cars ~20 L/m², large hatches/wagons ~80 L/m².
 * Weight density: light city cars ~120 kg/m², dense EVs/pickups ~280 kg/m².
 */
export const WHEELBASE_PCT_SCORE_MIN = 52
export const WHEELBASE_PCT_SCORE_MAX = 65
export const TRUNK_PER_M2_SCORE_MIN = 20
export const TRUNK_PER_M2_SCORE_MAX = 80
export const WEIGHT_PER_M2_SCORE_MIN = 120
export const WEIGHT_PER_M2_SCORE_MAX = 280

/** Absolute index gap below this → treat as a tie. */
export const EFFICIENCY_INDEX_TIE_EPSILON = 1.5

/** Relative wheelbase advantage (%) worth mentioning in the insight. */
const INSIGHT_WHEELBASE_PCT_MIN = 1

export interface SpaceEfficiencySide {
  carId: string
  brand: string
  model: string
  /** `Brand Model` label for copy. */
  label: string
  /** Ground footprint in m² (length × body width). */
  footprintM2: number
  trunkLiters: number | undefined
  /**
   * Trunk liters per m² of footprint.
   * `null` when trunk is missing or non-positive (pickups / incomplete data).
   */
  trunkPerM2: number | null
  /** `(wheelbaseMm / lengthMm) × 100` — higher = shorter overhangs. */
  wheelbasePct: number
  curbWeightKg: number | undefined
  /** Curb weight per m²; `null` when weight is missing. */
  weightPerM2: number | null
  /** Composite packaging score 0–100 (higher = better space efficiency). */
  efficiencyIndex: number
}

export interface SpaceEfficiencyComparison {
  a: SpaceEfficiencySide
  b: SpaceEfficiencySide
  winner: SpaceEfficiencyWinner
  /** One-line pt-BR takeaway naming the winner and key packaging strengths. */
  insight: string
}

/** Occupied ground area in m² from length × body width (not mirrors). */
export function footprintM2FromMm(lengthMm: number, widthMm: number): number {
  if (lengthMm <= 0 || widthMm <= 0) return 0
  return (lengthMm / 1000) * (widthMm / 1000)
}

/**
 * Trunk liters packed per m² of footprint.
 * Returns `null` when liters are missing, non-positive, or footprint is 0.
 */
export function trunkUtilizationLPerM2(
  trunkLiters: number | undefined,
  footprintM2: number,
): number | null {
  if (trunkLiters === undefined || trunkLiters <= 0 || footprintM2 <= 0) {
    return null
  }
  return trunkLiters / footprintM2
}

/**
 * Cabin / wheelbase packaging: share of length devoted to the wheelbase.
 * Higher % → shorter overhangs (modern EV platforms, compact hatches).
 */
export function wheelbasePackagingPct(
  wheelbaseMm: number,
  lengthMm: number,
): number {
  if (lengthMm <= 0) return 0
  return (wheelbaseMm / lengthMm) * 100
}

/** Curb weight per m² of footprint, or `null` when weight is missing. */
export function weightDensityKgPerM2(
  curbWeightKg: number | undefined,
  footprintM2: number,
): number | null {
  if (curbWeightKg === undefined || curbWeightKg <= 0 || footprintM2 <= 0) {
    return null
  }
  return curbWeightKg / footprintM2
}

/** Linear 0–100 map; clamps outside `[min, max]`. */
export function scoreAscending(
  value: number,
  min: number,
  max: number,
): number {
  if (max <= min) return 0
  const raw = ((value - min) / (max - min)) * 100
  return clampScore(raw)
}

/** Inverted 0–100 map (lower value → higher score). */
export function scoreDescending(
  value: number,
  min: number,
  max: number,
): number {
  if (max <= min) return 0
  const raw = ((max - value) / (max - min)) * 100
  return clampScore(raw)
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, value))
}

/**
 * Composite 0–100 space-efficiency index.
 * Weights redistribute cleanly when trunk and/or weight data are missing
 * (common for pickups without caçamba liters).
 */
export function computeEfficiencyIndex(input: {
  wheelbasePct: number
  trunkPerM2: number | null
  weightPerM2: number | null
}): number {
  const wheelbaseScore = scoreAscending(
    input.wheelbasePct,
    WHEELBASE_PCT_SCORE_MIN,
    WHEELBASE_PCT_SCORE_MAX,
  )
  const trunkScore =
    input.trunkPerM2 === null
      ? null
      : scoreAscending(
          input.trunkPerM2,
          TRUNK_PER_M2_SCORE_MIN,
          TRUNK_PER_M2_SCORE_MAX,
        )
  const weightScore =
    input.weightPerM2 === null
      ? null
      : scoreDescending(
          input.weightPerM2,
          WEIGHT_PER_M2_SCORE_MIN,
          WEIGHT_PER_M2_SCORE_MAX,
        )

  // Base weights: packaging 45%, cargo density 40%, mass density 15%.
  let wWheel = 0.45
  let wTrunk = trunkScore === null ? 0 : 0.4
  let wWeight = weightScore === null ? 0 : 0.15
  const available = wWheel + wTrunk + wWeight
  if (available <= 0) return 0
  wWheel /= available
  wTrunk /= available
  wWeight /= available

  const total =
    wheelbaseScore * wWheel +
    (trunkScore ?? 0) * wTrunk +
    (weightScore ?? 0) * wWeight

  return Math.round(clampScore(total) * 10) / 10
}

function carLabel(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

function sideSummary(car: CarModel): SpaceEfficiencySide {
  const { lengthMm, widthMm, wheelbaseMm, trunkLiters, curbWeightKg } =
    car.dimensions
  const footprintM2 =
    footprintM2FromMm(lengthMm, widthMm) || computeFootprintM2(car)
  const trunkPerM2 = trunkUtilizationLPerM2(trunkLiters, footprintM2)
  const wheelbasePct = wheelbasePackagingPct(wheelbaseMm, lengthMm)
  const weightPerM2 = weightDensityKgPerM2(curbWeightKg, footprintM2)
  const efficiencyIndex = computeEfficiencyIndex({
    wheelbasePct,
    trunkPerM2,
    weightPerM2,
  })

  return {
    carId: car.id,
    brand: car.brand,
    model: car.model,
    label: carLabel(car),
    footprintM2,
    trunkLiters,
    trunkPerM2,
    wheelbasePct,
    curbWeightKg,
    weightPerM2,
    efficiencyIndex,
  }
}

function formatPctInt(value: number): string {
  return Math.round(Math.abs(value)).toLocaleString('pt-BR')
}

function formatTrunkPerM2(value: number): string {
  return value.toLocaleString('pt-BR', {
    maximumFractionDigits: 0,
  })
}

/**
 * One-line pt-BR winner summary highlighting wheelbase packaging and trunk
 * density when available.
 */
export function buildSpaceEfficiencyInsight(
  a: SpaceEfficiencySide,
  b: SpaceEfficiencySide,
  winner: SpaceEfficiencyWinner,
): string {
  if (winner === 'tie') {
    return `${a.label} e ${b.label} empacotam o espaço de forma praticamente equivalente.`
  }

  const win = winner === 'a' ? a : b
  const lose = winner === 'a' ? b : a
  const parts: string[] = []

  if (lose.wheelbasePct > 0) {
    const wheelbaseRel =
      ((win.wheelbasePct - lose.wheelbasePct) / lose.wheelbasePct) * 100
    if (wheelbaseRel >= INSIGHT_WHEELBASE_PCT_MIN) {
      parts.push(
        `aproveita ${formatPctInt(wheelbaseRel)}% mais entre-eixos por metro de comprimento`,
      )
    } else if (wheelbaseRel > 0) {
      parts.push('aproveita um pouco mais o entre-eixos no comprimento total')
    }
  }

  if (win.trunkPerM2 !== null) {
    parts.push(
      `entrega ${formatTrunkPerM2(win.trunkPerM2)} L/m² de porta-malas`,
    )
  } else if (
    win.weightPerM2 !== null &&
    lose.weightPerM2 !== null &&
    win.weightPerM2 < lose.weightPerM2
  ) {
    parts.push('ocupa menos massa por metro quadrado de área no chão')
  }

  if (parts.length === 0) {
    const indexFmt = win.efficiencyIndex.toLocaleString('pt-BR', {
      maximumFractionDigits: 0,
    })
    return `O ${win.label} aproveita melhor cada m² (índice ${indexFmt}).`
  }

  if (parts.length === 1) {
    return `O ${win.label} ${parts[0]}.`
  }

  return `O ${win.label} ${parts[0]} e ${parts[1]}.`
}

function resolveWinner(
  a: SpaceEfficiencySide,
  b: SpaceEfficiencySide,
): SpaceEfficiencyWinner {
  const delta = a.efficiencyIndex - b.efficiencyIndex
  if (Math.abs(delta) < EFFICIENCY_INDEX_TIE_EPSILON) return 'tie'
  return delta > 0 ? 'a' : 'b'
}

/**
 * Side-by-side space-efficiency comparison for Car A vs Car B.
 */
export function compareSpaceEfficiency(
  carA: CarModel,
  carB: CarModel,
): SpaceEfficiencyComparison {
  const a = sideSummary(carA)
  const b = sideSummary(carB)
  const winner = resolveWinner(a, b)
  return {
    a,
    b,
    winner,
    insight: buildSpaceEfficiencyInsight(a, b, winner),
  }
}

/** Bar fill ratios (0–1) normalized to the larger value in the pair. */
export function efficiencyBarRatios(
  valueA: number | null,
  valueB: number | null,
): { ratioA: number; ratioB: number } {
  const a = valueA
  const b = valueB

  if (a === null && b === null) return { ratioA: 0, ratioB: 0 }
  if (a === null) return { ratioA: 0, ratioB: 1 }
  if (b === null) return { ratioA: 1, ratioB: 0 }

  const max = Math.max(a, b)
  if (max <= 0) return { ratioA: 0, ratioB: 0 }
  return { ratioA: a / max, ratioB: b / max }
}
