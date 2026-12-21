/**
 * Pure “Encontre o Carro Ideal” recommender for Brazilian catalog buyers.
 * Three quick answers (garage size, primary use, body preference) → top matches
 * with 0–100 scores and short pt-BR reason chips.
 */

import type { BodyType, CarModel, Powertrain } from '../types/car'
import { classifyUrbanAgility } from './trunkCompare'

/** Garage length bucket chosen by the buyer. */
export type IdealGarageSize = 'compact' | 'medium' | 'large' | 'any'

/** What the buyer mostly needs the car for. */
export type IdealPrimaryUse = 'city' | 'family' | 'rough_roads' | 'cargo'

/** Preferred body / powertrain filter. */
export type IdealBodyPreference =
  | 'any'
  | 'hatch'
  | 'sedan'
  | 'suv'
  | 'pickup'
  | 'electrified'

export interface IdealCarFinderInput {
  garageSize: IdealGarageSize
  primaryUse: IdealPrimaryUse
  bodyPreference: IdealBodyPreference
  /** Prefer body width ≤ 182 cm (narrow condo / parallel spots). */
  narrowSpot?: boolean
}

export interface IdealCarMatch {
  car: CarModel
  /** Composite fit 0–100 (higher = better match). */
  score: number
  /** 2–3 short pt-BR chips explaining the match. */
  reasons: string[]
}

export interface FindIdealCarsOptions {
  /** Max results (default 6). */
  limit?: number
}

/** Max exterior length (mm) for each garage bucket. */
export const GARAGE_SIZE_MAX_LENGTH_MM: Record<
  Exclude<IdealGarageSize, 'any'>,
  number
> = {
  compact: 4250,
  medium: 4650,
  large: 5100,
}

/** Preferred max body width when `narrowSpot` is on (182 cm). */
export const NARROW_SPOT_MAX_WIDTH_MM = 1820

/** Comfortable length headroom inside a garage bucket (~12 cm). */
const GARAGE_COMFORT_MARGIN_MM = 120

const ELECTRIFIED_POWERTRAINS: ReadonlySet<Powertrain> = new Set([
  'eletrico',
  'hibrido',
  'hibrido-plug-in',
])

const BODY_PREF_TO_TYPE: Partial<Record<IdealBodyPreference, BodyType>> = {
  hatch: 'hatch',
  sedan: 'sedan',
  suv: 'suv',
  pickup: 'pickup',
}

export const GARAGE_SIZE_OPTIONS: {
  id: IdealGarageSize
  label: string
  hint: string
}[] = [
  { id: 'compact', label: 'Compacta', hint: 'até ~4,25 m' },
  { id: 'medium', label: 'Média', hint: 'até ~4,65 m' },
  { id: 'large', label: 'Grande', hint: 'até ~5,10 m' },
  { id: 'any', label: 'Qualquer', hint: 'sem limite' },
]

export const PRIMARY_USE_OPTIONS: {
  id: IdealPrimaryUse
  label: string
  hint: string
}[] = [
  { id: 'city', label: 'Cidade', hint: 'ágil e compacto' },
  { id: 'family', label: 'Família', hint: 'espaço e eixos' },
  { id: 'rough_roads', label: 'Estrada ruim', hint: 'vão livre' },
  { id: 'cargo', label: 'Carga', hint: 'mala / caçamba' },
]

export const BODY_PREFERENCE_OPTIONS: {
  id: IdealBodyPreference
  label: string
}[] = [
  { id: 'any', label: 'Tanto faz' },
  { id: 'hatch', label: 'Hatch' },
  { id: 'sedan', label: 'Sedã' },
  { id: 'suv', label: 'SUV' },
  { id: 'pickup', label: 'Picape' },
  { id: 'electrified', label: 'Elétrico / híbrido' },
]

export const DEFAULT_IDEAL_CAR_FINDER_INPUT: IdealCarFinderInput = {
  garageSize: 'medium',
  primaryUse: 'city',
  bodyPreference: 'any',
  narrowSpot: false,
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

function lerpScore(
  value: number,
  bad: number,
  good: number,
): number {
  if (good === bad) return value >= good ? 100 : 0
  const t = (value - bad) / (good - bad)
  return Math.max(0, Math.min(100, t * 100))
}

function invertLerpScore(
  value: number,
  good: number,
  bad: number,
): number {
  return lerpScore(value, bad, good)
}

/** Length in meters, pt-BR with 2 decimals (e.g. `4,16 m`). */
export function formatLengthMetersLabel(lengthMm: number): string {
  const meters = lengthMm / 1000
  return `${meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

/** Ground clearance in cm, pt-BR (e.g. `20,5 cm`). */
export function formatClearanceCmLabel(groundClearanceMm: number): string {
  const cm = Math.round(groundClearanceMm) / 10
  return `${cm.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(cm) ? 0 : 1,
    maximumFractionDigits: 1,
  })} cm`
}

export function isElectrifiedPowertrain(powertrain: Powertrain): boolean {
  return ELECTRIFIED_POWERTRAINS.has(powertrain)
}

export function matchesBodyPreference(
  car: CarModel,
  preference: IdealBodyPreference,
): boolean {
  if (preference === 'any') return true
  if (preference === 'electrified') {
    return isElectrifiedPowertrain(car.powertrain)
  }
  return car.bodyType === BODY_PREF_TO_TYPE[preference]
}

export function garageMaxLengthMm(
  garageSize: IdealGarageSize,
): number | null {
  if (garageSize === 'any') return null
  return GARAGE_SIZE_MAX_LENGTH_MM[garageSize]
}

/**
 * Soft garage-fit score 0–100.
 * Cars over the bucket max get a steep penalty; comfortable headroom scores highest.
 */
export function scoreGarageFit(
  car: CarModel,
  garageSize: IdealGarageSize,
): number {
  const maxLength = garageMaxLengthMm(garageSize)
  if (maxLength === null) return 72

  const length = car.dimensions.lengthMm
  if (length <= maxLength - GARAGE_COMFORT_MARGIN_MM) {
    // Shorter is slightly better inside a fixed bay, but not extreme.
    return invertLerpScore(length, maxLength - 700, maxLength - GARAGE_COMFORT_MARGIN_MM) * 0.25 + 75
  }
  if (length <= maxLength) {
    return lerpScore(length, maxLength, maxLength - GARAGE_COMFORT_MARGIN_MM) * 0.35 + 55
  }
  // Overshoot: lose points quickly (still rankable for “quase cabe”).
  const overshoot = length - maxLength
  return Math.max(0, 45 - overshoot / 12)
}

/** Prefer body width ≤ 182 cm when the spot is narrow. */
export function scoreNarrowSpot(car: CarModel, enabled: boolean): number {
  if (!enabled) return 70
  const width = car.dimensions.widthMm
  if (width <= NARROW_SPOT_MAX_WIDTH_MM - 40) return 100
  if (width <= NARROW_SPOT_MAX_WIDTH_MM) {
    return lerpScore(width, NARROW_SPOT_MAX_WIDTH_MM, NARROW_SPOT_MAX_WIDTH_MM - 40) * 0.35 + 65
  }
  const overshoot = width - NARROW_SPOT_MAX_WIDTH_MM
  return Math.max(0, 40 - overshoot / 8)
}

/**
 * Primary-use score 0–100.
 * - city → short + agile footprint
 * - family → trunk + long wheelbase
 * - rough_roads → ground clearance
 * - cargo → trunk / pickup bed volume (pickups get a body bonus)
 */
export function scorePrimaryUse(
  car: CarModel,
  primaryUse: IdealPrimaryUse,
): number {
  const { lengthMm, wheelbaseMm, trunkLiters, groundClearanceMm } =
    car.dimensions

  switch (primaryUse) {
    case 'city': {
      const lengthScore = invertLerpScore(lengthMm, 3800, 4800)
      const agility = classifyUrbanAgility(lengthMm, wheelbaseMm)
      const agilityScore =
        agility === 'Muito ágil'
          ? 100
          : agility === 'Ágil'
            ? 82
            : agility === 'Médio'
              ? 55
              : 25
      const hatchBonus = car.bodyType === 'hatch' ? 8 : 0
      return clampScore(lengthScore * 0.55 + agilityScore * 0.45 + hatchBonus)
    }
    case 'family': {
      const trunkScore =
        trunkLiters === undefined
          ? 35
          : lerpScore(trunkLiters, 280, 520)
      const wheelbaseScore = lerpScore(wheelbaseMm, 2450, 2850)
      const suvSedanBonus =
        car.bodyType === 'suv' ||
        car.bodyType === 'sedan' ||
        car.bodyType === 'minivan' ||
        car.bodyType === 'wagon'
          ? 8
          : 0
      return clampScore(trunkScore * 0.55 + wheelbaseScore * 0.45 + suvSedanBonus)
    }
    case 'rough_roads': {
      if (groundClearanceMm === undefined) return 28
      const clearanceScore = lerpScore(groundClearanceMm, 145, 220)
      const bodyBonus =
        car.bodyType === 'suv' || car.bodyType === 'pickup' ? 10 : 0
      return clampScore(clearanceScore + bodyBonus)
    }
    case 'cargo': {
      const trunkScore =
        trunkLiters === undefined
          ? car.bodyType === 'pickup'
            ? 70
            : 20
          : lerpScore(trunkLiters, 300, 650)
      const pickupBonus = car.bodyType === 'pickup' ? 18 : 0
      const lengthRoom = lerpScore(lengthMm, 4000, 5200) * 0.15
      return clampScore(trunkScore * 0.75 + lengthRoom + pickupBonus)
    }
  }
}

/** Body / electrified preference score 0–100. */
export function scoreBodyPreference(
  car: CarModel,
  preference: IdealBodyPreference,
): number {
  if (preference === 'any') return 70
  if (matchesBodyPreference(car, preference)) return 100
  // Soft miss: still allow near-miss electrified / body cousins a little room.
  if (preference === 'electrified') return 18
  if (preference === 'suv' && car.bodyType === 'pickup') return 35
  if (preference === 'pickup' && car.bodyType === 'suv') return 30
  if (preference === 'hatch' && car.bodyType === 'sedan') return 28
  if (preference === 'sedan' && car.bodyType === 'hatch') return 28
  return 12
}

function popularityBoost(car: CarModel): number {
  return car.popularInBrazil ? 4 : 0
}

interface ScoreBreakdown {
  garage: number
  use: number
  body: number
  narrow: number
  total: number
}

/**
 * Weighted composite. Garage + use dominate; body preference is a strong
 * soft filter; narrow spot is optional.
 */
export function scoreIdealCar(
  car: CarModel,
  input: IdealCarFinderInput,
): ScoreBreakdown {
  const garage = scoreGarageFit(car, input.garageSize)
  const use = scorePrimaryUse(car, input.primaryUse)
  const body = scoreBodyPreference(car, input.bodyPreference)
  const narrow = scoreNarrowSpot(car, Boolean(input.narrowSpot))

  const narrowWeight = input.narrowSpot ? 0.12 : 0
  const garageWeight = input.garageSize === 'any' ? 0.12 : 0.28
  const bodyWeight = input.bodyPreference === 'any' ? 0.08 : 0.22
  const useWeight = 1 - garageWeight - bodyWeight - narrowWeight

  const total = clampScore(
    garage * garageWeight +
      use * useWeight +
      body * bodyWeight +
      narrow * narrowWeight +
      popularityBoost(car),
  )

  return { garage, use, body, narrow, total }
}

function cargoLabel(car: CarModel): string {
  return car.bodyType === 'pickup' ? 'Caçamba' : 'Porta-malas'
}

/**
 * Build 2–3 short pt-BR reason chips highlighting why this car matched.
 */
export function buildIdealCarReasons(
  car: CarModel,
  input: IdealCarFinderInput,
  breakdown: ScoreBreakdown,
): string[] {
  const reasons: string[] = []
  const lengthLabel = formatLengthMetersLabel(car.dimensions.lengthMm)
  const maxLength = garageMaxLengthMm(input.garageSize)

  if (maxLength !== null) {
    if (car.dimensions.lengthMm <= maxLength - GARAGE_COMFORT_MARGIN_MM) {
      reasons.push(`Cabe com folga (${lengthLabel})`)
    } else if (car.dimensions.lengthMm <= maxLength) {
      reasons.push(`Cabe na vaga (${lengthLabel})`)
    } else {
      reasons.push(`Comprido p/ vaga (${lengthLabel})`)
    }
  } else if (breakdown.use >= 70 && input.primaryUse === 'city') {
    reasons.push(`Compacto (${lengthLabel})`)
  }

  if (input.narrowSpot && car.dimensions.widthMm <= NARROW_SPOT_MAX_WIDTH_MM) {
    const widthCm = (car.dimensions.widthMm / 10).toLocaleString('pt-BR', {
      maximumFractionDigits: 0,
    })
    reasons.push(`Estreito (${widthCm} cm)`)
  }

  switch (input.primaryUse) {
    case 'city': {
      const agility = classifyUrbanAgility(
        car.dimensions.lengthMm,
        car.dimensions.wheelbaseMm,
      )
      if (agility === 'Muito ágil' || agility === 'Ágil') {
        reasons.push(`${agility} na cidade`)
      }
      break
    }
    case 'family': {
      if (car.dimensions.trunkLiters !== undefined) {
        reasons.push(
          `${cargoLabel(car)} ${car.dimensions.trunkLiters.toLocaleString('pt-BR')} L`,
        )
      }
      const wbM = (car.dimensions.wheelbaseMm / 1000).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      reasons.push(`Entre-eixos ${wbM} m`)
      break
    }
    case 'rough_roads': {
      if (car.dimensions.groundClearanceMm !== undefined) {
        reasons.push(
          `Vão livre ${formatClearanceCmLabel(car.dimensions.groundClearanceMm)}`,
        )
      }
      break
    }
    case 'cargo': {
      if (car.dimensions.trunkLiters !== undefined) {
        reasons.push(
          `${cargoLabel(car)} ${car.dimensions.trunkLiters.toLocaleString('pt-BR')} L`,
        )
      } else if (car.bodyType === 'pickup') {
        reasons.push('Picape para carga')
      }
      break
    }
  }

  if (input.bodyPreference === 'electrified' && isElectrifiedPowertrain(car.powertrain)) {
    const label =
      car.powertrain === 'eletrico'
        ? '100% elétrico'
        : car.powertrain === 'hibrido-plug-in'
          ? 'Híbrido plug-in'
          : 'Híbrido'
    reasons.push(label)
  } else if (
    input.bodyPreference !== 'any' &&
    input.bodyPreference !== 'electrified' &&
    car.bodyType === BODY_PREF_TO_TYPE[input.bodyPreference]
  ) {
    const labels: Record<string, string> = {
      hatch: 'Hatch prático',
      sedan: 'Sedã espaçoso',
      suv: 'SUV versátil',
      pickup: 'Picape robusta',
    }
    reasons.push(labels[input.bodyPreference] ?? 'Tipo combinando')
  }

  // Deduplicate while preserving order, then keep 2–3 chips.
  const unique: string[] = []
  for (const reason of reasons) {
    if (!unique.includes(reason)) unique.push(reason)
  }

  if (unique.length < 2) {
    unique.push(`Comp. ${lengthLabel}`)
  }
  if (unique.length < 2 && car.dimensions.trunkLiters !== undefined) {
    unique.push(
      `${cargoLabel(car)} ${car.dimensions.trunkLiters.toLocaleString('pt-BR')} L`,
    )
  }

  return unique.slice(0, 3)
}

function compareMatches(a: IdealCarMatch, b: IdealCarMatch): number {
  if (b.score !== a.score) return b.score - a.score
  const lengthTie = a.car.dimensions.lengthMm - b.car.dimensions.lengthMm
  if (lengthTie !== 0) return lengthTie
  return `${a.car.brand} ${a.car.model}`.localeCompare(
    `${b.car.brand} ${b.car.model}`,
    'pt-BR',
  )
}

/**
 * Rank the full catalog for the buyer’s answers and return the top matches.
 */
export function findIdealCars(
  catalog: readonly CarModel[],
  input: IdealCarFinderInput,
  options: FindIdealCarsOptions = {},
): IdealCarMatch[] {
  const limit = options.limit ?? 6
  const matches: IdealCarMatch[] = []

  for (const car of catalog) {
    const breakdown = scoreIdealCar(car, input)
    matches.push({
      car,
      score: breakdown.total,
      reasons: buildIdealCarReasons(car, input, breakdown),
    })
  }

  matches.sort(compareMatches)
  return limit > 0 ? matches.slice(0, limit) : matches
}
