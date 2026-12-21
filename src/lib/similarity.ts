import type { CarModel } from '../types/car'
import {
  carSpecFromModel,
  evaluateTurningCircle,
} from './streetManeuver'

/** Weights for dimensional distance (must sum to 1). */
export const SIMILARITY_WEIGHTS = {
  lengthMm: 0.45,
  widthMm: 0.3,
  heightMm: 0.15,
  wheelbaseMm: 0.1,
} as const

/** 1-click “Substituto Inteligente” goal modes. */
export type SmartGoalId =
  | 'similar-size'
  | 'more-trunk'
  | 'smaller-garage'
  | 'higher-clearance'
  | 'narrower-spot'
  | 'city-agile'

export interface SmartGoalOption {
  id: SmartGoalId
  /** Short chip label shown in the UI. */
  label: string
  /** One-line helper for screen readers / tooltips. */
  description: string
}

/** Ordered goal chips for the Substituto Inteligente finder. */
export const SMART_GOAL_OPTIONS: readonly SmartGoalOption[] = [
  {
    id: 'similar-size',
    label: 'Tamanho parecido',
    description: 'Modelos mais próximos em comprimento, largura, altura e entre-eixos.',
  },
  {
    id: 'more-trunk',
    label: 'Mais porta-malas, mesmo porte',
    description:
      'Mesmo porte (até +10 cm de comprimento) com o maior ganho de porta-malas.',
  },
  {
    id: 'smaller-garage',
    label: 'Menor na garagem',
    description:
      'Mais curto e estreito, mantendo proporção razoável de cabine/entre-eixos.',
  },
  {
    id: 'higher-clearance',
    label: 'Mais alto p/ lombadas',
    description:
      'Pegada parecida (±15 cm de comprimento) com mais vão livre do solo.',
  },
  {
    id: 'narrower-spot',
    label: 'Mais estreito p/ vaga apertada',
    description:
      'Mais estreito (carroceria/espelhos) com comprimento e categoria comparáveis.',
  },
  {
    id: 'city-agile',
    label: 'Mais ágil na cidade',
    description:
      'Diâmetro de giro menor e comprimento mais compacto para o dia a dia.',
  },
] as const

/** Max length growth allowed for “mais porta-malas, mesmo porte” (+10 cm). */
export const MORE_TRUNK_MAX_LENGTH_DELTA_MM = 100
/** Length window for “mais alto p/ lombadas” (±15 cm). */
export const HIGHER_CLEARANCE_LENGTH_TOLERANCE_MM = 150
/** Length window for “mais estreito p/ vaga” (±20 cm). */
export const NARROWER_SPOT_LENGTH_TOLERANCE_MM = 200
/**
 * Max absolute difference in wheelbase/length ratio for “menor na garagem”
 * so cabin proportion stays reasonable when downsizing.
 */
export const SMALLER_GARAGE_WHEELBASE_RATIO_TOLERANCE = 0.06
/** Length may grow at most this much for “mais ágil” (+5 cm). */
export const CITY_AGILE_MAX_LENGTH_DELTA_MM = 50

export type GoalChipTone = 'positive' | 'neutral' | 'caution'

/** Compact pt-BR delta chip shown on each suggested car card. */
export interface GoalDeltaChip {
  /** Stable key for React lists / tests (e.g. `trunk`, `length`). */
  key: string
  /** Display text, e.g. `+85 L mala`, `−14 cm comp.`. */
  label: string
  tone: GoalChipTone
}

export interface SimilarCarMatch {
  car: CarModel
  /** 0–100, higher = closer in size. */
  similarityPct: number
  /** Candidate − target, in millimeters. */
  deltaLengthMm: number
  deltaWidthMm: number
  deltaHeightMm: number
}

export interface SmartReplacementMatch extends SimilarCarMatch {
  goalId: SmartGoalId
  /** Goal-relevant chips for the card UI. */
  goalChips: GoalDeltaChip[]
  /**
   * Primary ranking score for the active goal.
   * Higher is better for goal modes; for `similar-size` equals `similarityPct`.
   */
  goalScore: number
  deltaTrunkLiters: number | null
  deltaGroundClearanceMm: number | null
  deltaTurningCircleM: number | null
  deltaWidthWithMirrorsMm: number | null
}

export interface FindSimilarCarsOptions {
  /** Max results to return (default 6). */
  limit?: number
  /** Catalog ids to skip (in addition to the target itself). */
  excludeIds?: readonly string[]
  /** When true, only keep cars with the same `bodyType` as the target. */
  sameBodyType?: boolean
}

export interface FindSmartReplacementsOptions extends FindSimilarCarsOptions {
  /** Active 1-click goal (default `similar-size`). */
  goal?: SmartGoalId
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

/** Prefer catalog mirror span; fall back to body width. */
export function resolveBodyOrMirrorWidthMm(car: CarModel): number {
  return car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
}

/** Turning diameter in meters (catalog value or wheelbase estimate). */
export function resolveTurningCircleM(car: CarModel): number {
  return evaluateTurningCircle(carSpecFromModel(car)).diameterM
}

function signedPtBr(
  value: number,
  options: Intl.NumberFormatOptions,
): string {
  const abs = Math.abs(value).toLocaleString('pt-BR', options)
  if (value > 0) return `+${abs}`
  if (value < 0) return `−${abs}`
  return abs
}

/** Integer-cm delta chip label, e.g. `+12 cm comp.` / `−8 cm larg.`. */
export function formatGoalCmChip(deltaMm: number, suffix: string): string {
  const cm = Math.round(deltaMm / 10)
  return `${signedPtBr(cm, { maximumFractionDigits: 0 })} cm ${suffix}`
}

/** One-decimal cm delta (mm → cm/10), e.g. `+3,2 cm vão livre`. */
export function formatGoalClearanceChip(deltaMm: number): string {
  const cm = Math.round(deltaMm) / 10
  return `${signedPtBr(cm, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} cm vão livre`
}

/** Trunk liters delta, e.g. `+85 L mala`. */
export function formatGoalTrunkChip(deltaLiters: number): string {
  return `${signedPtBr(deltaLiters, { maximumFractionDigits: 0 })} L mala`
}

/** Turning-circle delta in meters, e.g. `−0,4 m giro`. */
export function formatGoalTurningChip(deltaM: number): string {
  return `${signedPtBr(deltaM, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} m giro`
}

function toneForSmaller(delta: number): GoalChipTone {
  if (delta < 0) return 'positive'
  if (delta > 0) return 'caution'
  return 'neutral'
}

function toneForLarger(delta: number): GoalChipTone {
  if (delta > 0) return 'positive'
  if (delta < 0) return 'caution'
  return 'neutral'
}

function nameTie(a: CarModel, b: CarModel): number {
  return `${a.brand} ${a.model}`.localeCompare(
    `${b.brand} ${b.model}`,
    'pt-BR',
  )
}

function baseDeltas(target: CarModel, car: CarModel) {
  const distance = dimensionalDistance(target, car)
  const targetTrunk = target.dimensions.trunkLiters
  const carTrunk = car.dimensions.trunkLiters
  const targetClearance = target.dimensions.groundClearanceMm
  const carClearance = car.dimensions.groundClearanceMm
  const targetTurn = resolveTurningCircleM(target)
  const carTurn = resolveTurningCircleM(car)
  const targetWidth = resolveBodyOrMirrorWidthMm(target)
  const carWidth = resolveBodyOrMirrorWidthMm(car)

  return {
    similarityPct: distanceToSimilarityPct(distance),
    deltaLengthMm: car.dimensions.lengthMm - target.dimensions.lengthMm,
    deltaWidthMm: car.dimensions.widthMm - target.dimensions.widthMm,
    deltaHeightMm: car.dimensions.heightMm - target.dimensions.heightMm,
    deltaTrunkLiters:
      targetTrunk !== undefined && carTrunk !== undefined
        ? carTrunk - targetTrunk
        : null,
    deltaGroundClearanceMm:
      targetClearance !== undefined && carClearance !== undefined
        ? carClearance - targetClearance
        : null,
    deltaTurningCircleM: Math.round((carTurn - targetTurn) * 10) / 10,
    deltaWidthWithMirrorsMm: carWidth - targetWidth,
  }
}

function similarSizeChips(match: {
  deltaLengthMm: number
  deltaWidthMm: number
  deltaHeightMm: number
}): GoalDeltaChip[] {
  return [
    {
      key: 'length',
      label: formatGoalCmChip(match.deltaLengthMm, 'comp.'),
      tone: 'neutral',
    },
    {
      key: 'width',
      label: formatGoalCmChip(match.deltaWidthMm, 'larg.'),
      tone: 'neutral',
    },
    {
      key: 'height',
      label: formatGoalCmChip(match.deltaHeightMm, 'alt.'),
      tone: 'neutral',
    },
  ]
}

function buildCandidatePool(
  target: CarModel,
  catalog: readonly CarModel[],
  options: FindSimilarCarsOptions,
): CarModel[] {
  const exclude = new Set(options.excludeIds ?? [])
  exclude.add(target.id)

  return catalog.filter((car) => {
    if (exclude.has(car.id)) return false
    if (options.sameBodyType && car.bodyType !== target.bodyType) return false
    return true
  })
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
  const matches: SimilarCarMatch[] = []

  for (const car of buildCandidatePool(target, catalog, options)) {
    const deltas = baseDeltas(target, car)
    matches.push({
      car,
      similarityPct: deltas.similarityPct,
      deltaLengthMm: deltas.deltaLengthMm,
      deltaWidthMm: deltas.deltaWidthMm,
      deltaHeightMm: deltas.deltaHeightMm,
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
    return nameTie(a.car, b.car)
  })

  return limit > 0 ? matches.slice(0, limit) : matches
}

function passesMoreTrunk(target: CarModel, car: CarModel): boolean {
  if (car.dimensions.trunkLiters === undefined) return false
  if (target.dimensions.trunkLiters === undefined) return false
  if (car.dimensions.trunkLiters <= target.dimensions.trunkLiters) return false
  return (
    car.dimensions.lengthMm <=
    target.dimensions.lengthMm + MORE_TRUNK_MAX_LENGTH_DELTA_MM
  )
}

function passesSmallerGarage(target: CarModel, car: CarModel): boolean {
  if (car.dimensions.lengthMm >= target.dimensions.lengthMm) return false
  if (car.dimensions.widthMm >= target.dimensions.widthMm) return false

  const targetRatio =
    target.dimensions.wheelbaseMm / Math.max(target.dimensions.lengthMm, 1)
  const carRatio =
    car.dimensions.wheelbaseMm / Math.max(car.dimensions.lengthMm, 1)
  return (
    Math.abs(carRatio - targetRatio) <=
    SMALLER_GARAGE_WHEELBASE_RATIO_TOLERANCE
  )
}

function passesHigherClearance(target: CarModel, car: CarModel): boolean {
  if (car.dimensions.groundClearanceMm === undefined) return false
  if (target.dimensions.groundClearanceMm === undefined) return false
  if (
    car.dimensions.groundClearanceMm <= target.dimensions.groundClearanceMm
  ) {
    return false
  }
  return (
    Math.abs(car.dimensions.lengthMm - target.dimensions.lengthMm) <=
    HIGHER_CLEARANCE_LENGTH_TOLERANCE_MM
  )
}

function passesNarrowerSpot(target: CarModel, car: CarModel): boolean {
  const targetWidth = resolveBodyOrMirrorWidthMm(target)
  const carWidth = resolveBodyOrMirrorWidthMm(car)
  if (carWidth >= targetWidth) return false

  const lengthOk =
    Math.abs(car.dimensions.lengthMm - target.dimensions.lengthMm) <=
    NARROWER_SPOT_LENGTH_TOLERANCE_MM
  const categoryOk =
    car.bodyType === target.bodyType || car.segment === target.segment
  return lengthOk || categoryOk
}

function passesCityAgile(target: CarModel, car: CarModel): boolean {
  const targetTurn = resolveTurningCircleM(target)
  const carTurn = resolveTurningCircleM(car)
  if (carTurn >= targetTurn) return false
  return (
    car.dimensions.lengthMm <=
    target.dimensions.lengthMm + CITY_AGILE_MAX_LENGTH_DELTA_MM
  )
}

function toSmartMatch(
  goalId: SmartGoalId,
  target: CarModel,
  car: CarModel,
  goalScore: number,
  goalChips: GoalDeltaChip[],
): SmartReplacementMatch {
  const deltas = baseDeltas(target, car)
  return {
    car,
    goalId,
    goalScore,
    goalChips,
    similarityPct: deltas.similarityPct,
    deltaLengthMm: deltas.deltaLengthMm,
    deltaWidthMm: deltas.deltaWidthMm,
    deltaHeightMm: deltas.deltaHeightMm,
    deltaTrunkLiters: deltas.deltaTrunkLiters,
    deltaGroundClearanceMm: deltas.deltaGroundClearanceMm,
    deltaTurningCircleM: deltas.deltaTurningCircleM,
    deltaWidthWithMirrorsMm: deltas.deltaWidthWithMirrorsMm,
  }
}

function findMoreTrunk(
  target: CarModel,
  pool: readonly CarModel[],
): SmartReplacementMatch[] {
  const matches: SmartReplacementMatch[] = []
  for (const car of pool) {
    if (!passesMoreTrunk(target, car)) continue
    const deltas = baseDeltas(target, car)
    const gain = deltas.deltaTrunkLiters ?? 0
    matches.push(
      toSmartMatch('more-trunk', target, car, gain, [
        {
          key: 'trunk',
          label: formatGoalTrunkChip(gain),
          tone: toneForLarger(gain),
        },
        {
          key: 'length',
          label: formatGoalCmChip(deltas.deltaLengthMm, 'comp.'),
          tone: toneForSmaller(deltas.deltaLengthMm),
        },
      ]),
    )
  }

  matches.sort((a, b) => {
    if (b.goalScore !== a.goalScore) return b.goalScore - a.goalScore
    const lengthTie = a.deltaLengthMm - b.deltaLengthMm
    if (lengthTie !== 0) return lengthTie
    return nameTie(a.car, b.car)
  })
  return matches
}

function findSmallerGarage(
  target: CarModel,
  pool: readonly CarModel[],
): SmartReplacementMatch[] {
  const matches: SmartReplacementMatch[] = []
  for (const car of pool) {
    if (!passesSmallerGarage(target, car)) continue
    const deltas = baseDeltas(target, car)
    // Prefer the biggest combined shrink in length + width.
    const score = -(deltas.deltaLengthMm + deltas.deltaWidthMm)
    matches.push(
      toSmartMatch('smaller-garage', target, car, score, [
        {
          key: 'length',
          label: formatGoalCmChip(deltas.deltaLengthMm, 'comp.'),
          tone: toneForSmaller(deltas.deltaLengthMm),
        },
        {
          key: 'width',
          label: formatGoalCmChip(deltas.deltaWidthMm, 'larg.'),
          tone: toneForSmaller(deltas.deltaWidthMm),
        },
      ]),
    )
  }

  matches.sort((a, b) => {
    if (b.goalScore !== a.goalScore) return b.goalScore - a.goalScore
    if (b.similarityPct !== a.similarityPct) {
      return b.similarityPct - a.similarityPct
    }
    return nameTie(a.car, b.car)
  })
  return matches
}

function findHigherClearance(
  target: CarModel,
  pool: readonly CarModel[],
): SmartReplacementMatch[] {
  const matches: SmartReplacementMatch[] = []
  for (const car of pool) {
    if (!passesHigherClearance(target, car)) continue
    const deltas = baseDeltas(target, car)
    const gain = deltas.deltaGroundClearanceMm ?? 0
    matches.push(
      toSmartMatch('higher-clearance', target, car, gain, [
        {
          key: 'clearance',
          label: formatGoalClearanceChip(gain),
          tone: toneForLarger(gain),
        },
        {
          key: 'length',
          label: formatGoalCmChip(deltas.deltaLengthMm, 'comp.'),
          tone: 'neutral',
        },
      ]),
    )
  }

  matches.sort((a, b) => {
    if (b.goalScore !== a.goalScore) return b.goalScore - a.goalScore
    const lengthTie =
      Math.abs(a.deltaLengthMm) - Math.abs(b.deltaLengthMm)
    if (lengthTie !== 0) return lengthTie
    return nameTie(a.car, b.car)
  })
  return matches
}

function findNarrowerSpot(
  target: CarModel,
  pool: readonly CarModel[],
): SmartReplacementMatch[] {
  const matches: SmartReplacementMatch[] = []
  for (const car of pool) {
    if (!passesNarrowerSpot(target, car)) continue
    const deltas = baseDeltas(target, car)
    const widthDelta = deltas.deltaWidthWithMirrorsMm ?? deltas.deltaWidthMm
    const score = -widthDelta
    matches.push(
      toSmartMatch('narrower-spot', target, car, score, [
        {
          key: 'width',
          label: formatGoalCmChip(widthDelta, 'larg.'),
          tone: toneForSmaller(widthDelta),
        },
        {
          key: 'length',
          label: formatGoalCmChip(deltas.deltaLengthMm, 'comp.'),
          tone: 'neutral',
        },
      ]),
    )
  }

  matches.sort((a, b) => {
    if (b.goalScore !== a.goalScore) return b.goalScore - a.goalScore
    const lengthTie =
      Math.abs(a.deltaLengthMm) - Math.abs(b.deltaLengthMm)
    if (lengthTie !== 0) return lengthTie
    return nameTie(a.car, b.car)
  })
  return matches
}

function findCityAgile(
  target: CarModel,
  pool: readonly CarModel[],
): SmartReplacementMatch[] {
  const matches: SmartReplacementMatch[] = []
  for (const car of pool) {
    if (!passesCityAgile(target, car)) continue
    const deltas = baseDeltas(target, car)
    const turnDelta = deltas.deltaTurningCircleM ?? 0
    // Higher score = tighter turning circle (more negative delta).
    const score = -turnDelta
    matches.push(
      toSmartMatch('city-agile', target, car, score, [
        {
          key: 'turning',
          label: formatGoalTurningChip(turnDelta),
          tone: toneForSmaller(turnDelta),
        },
        {
          key: 'length',
          label: formatGoalCmChip(deltas.deltaLengthMm, 'comp.'),
          tone: toneForSmaller(deltas.deltaLengthMm),
        },
      ]),
    )
  }

  matches.sort((a, b) => {
    if (b.goalScore !== a.goalScore) return b.goalScore - a.goalScore
    if (a.deltaLengthMm !== b.deltaLengthMm) {
      return a.deltaLengthMm - b.deltaLengthMm
    }
    return nameTie(a.car, b.car)
  })
  return matches
}

function findSimilarSizeSmart(
  target: CarModel,
  catalog: readonly CarModel[],
  options: FindSimilarCarsOptions,
): SmartReplacementMatch[] {
  return findSimilarCars(target, catalog, {
    ...options,
    limit: 0,
  }).map((match) =>
    toSmartMatch(
      'similar-size',
      target,
      match.car,
      match.similarityPct,
      similarSizeChips(match),
    ),
  )
}

/**
 * Rank catalog cars for the active Substituto Inteligente goal.
 * `similar-size` preserves the classic similarity ranking; other goals
 * filter and maximize the real-world improvement relative to `target`.
 */
export function findSmartReplacements(
  target: CarModel,
  catalog: readonly CarModel[],
  options: FindSmartReplacementsOptions = {},
): SmartReplacementMatch[] {
  const goal = options.goal ?? 'similar-size'
  const limit = options.limit ?? 6
  const pool = buildCandidatePool(target, catalog, options)

  let matches: SmartReplacementMatch[]
  switch (goal) {
    case 'more-trunk':
      matches = findMoreTrunk(target, pool)
      break
    case 'smaller-garage':
      matches = findSmallerGarage(target, pool)
      break
    case 'higher-clearance':
      matches = findHigherClearance(target, pool)
      break
    case 'narrower-spot':
      matches = findNarrowerSpot(target, pool)
      break
    case 'city-agile':
      matches = findCityAgile(target, pool)
      break
    case 'similar-size':
    default:
      matches = findSimilarSizeSmart(target, catalog, options)
      break
  }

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
