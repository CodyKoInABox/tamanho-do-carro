/**
 * Pure geometry helpers for Brazilian underground garage ramps and street
 * drainage dips ("valetas" / guia rebaixada).
 *
 * Estimates attack/approach, breakover ("raspar a barriga"), and departure
 * clearance for Car A / Car B — not a substitute for manufacturer angles.
 */

import {
  approachAngleDeg,
  breakoverAngleDeg,
  carSpecFromModel,
  effectiveClearanceMm,
  estimateGroundClearanceMm,
  frontOverhangMm,
  rampEquivalentCrestMm,
  type CarSpec,
  type LoadCondition,
} from './clearance'

export type { CarSpec, LoadCondition }
export { carSpecFromModel }

/** Scenario family inside the Rampa & Valeta simulator. */
export type GarageValetaKind = 'garage-ramp' | 'street-valeta'

/** Where the geometry predicts contact first. */
export type ScrapePoint = 'approach' | 'breakover' | 'departure' | 'none'

/**
 * Brazilian garage / valeta verdicts:
 * - safe → Passa reto
 * - caution → Passar na diagonal
 * - risk → Alto risco de raspar o para-choque/assoalho
 */
export type GarageValetaVerdict = 'safe' | 'caution' | 'risk'

export const GARAGE_VALETA_VERDICT_LABELS: Record<GarageValetaVerdict, string> =
  {
    safe: 'Passa reto',
    caution: 'Passar na diagonal',
    risk: 'Alto risco de raspar o para-choque/assoalho',
  }

/** Margin (mm) at or above this → Passa reto. */
export const GARAGE_SAFE_MARGIN_MM = 30
/** Margin (mm) at or above this (and below safe) → Passar na diagonal. */
export const GARAGE_CAUTION_MARGIN_MM = 0

/** Garage ramp inclination slider bounds (%). */
export const GARAGE_GRADE_MIN = 10
export const GARAGE_GRADE_MAX = 35

export type GarageRampPresetId =
  | 'condominio-novo-18'
  | 'predio-padrao-22'
  | 'subsolo-antigo-28'
  | 'rampa-critica-32'

export interface GarageRampPreset {
  id: GarageRampPresetId
  /** Short pill label. */
  label: string
  /** One-line description. */
  description: string
  /** Grade percent (rise / run × 100). */
  gradePercent: number
}

export const GARAGE_RAMP_PRESETS: readonly GarageRampPreset[] = [
  {
    id: 'condominio-novo-18',
    label: 'Condomínio novo 18%',
    description: 'Rampa de subsolo em condomínio novo (18% de inclinação)',
    gradePercent: 18,
  },
  {
    id: 'predio-padrao-22',
    label: 'Prédio padrão 22%',
    description: 'Rampa típica de prédio / garagem coletiva (22%)',
    gradePercent: 22,
  },
  {
    id: 'subsolo-antigo-28',
    label: 'Subsolo antigo íngreme 28%',
    description: 'Subsolo antigo com rampa íngreme (28%)',
    gradePercent: 28,
  },
  {
    id: 'rampa-critica-32',
    label: 'Rampa crítica 32%',
    description: 'Rampa crítica de acesso — extremo cuidado (32%)',
    gradePercent: 32,
  },
] as const

export const GARAGE_RAMP_PRESET_BY_ID: Record<
  GarageRampPresetId,
  GarageRampPreset
> = Object.fromEntries(
  GARAGE_RAMP_PRESETS.map((preset) => [preset.id, preset]),
) as Record<GarageRampPresetId, GarageRampPreset>

export type StreetValetaPresetId =
  | 'valeta-leve-8'
  | 'valeta-padrao-sp-12'
  | 'valeta-funda-16'

export interface StreetValetaPreset {
  id: StreetValetaPresetId
  /** Short pill label. */
  label: string
  /** One-line description. */
  description: string
  /** Dip depth in mm. */
  depthMm: number
  /**
   * Approximate longitudinal span of the dip (mm). Used for face-angle
   * approach/departure estimates when straddling a guia rebaixada.
   */
  spanMm: number
}

export const STREET_VALETA_PRESETS: readonly StreetValetaPreset[] = [
  {
    id: 'valeta-leve-8',
    label: 'Valeta leve 8 cm',
    description: 'Valeta / guia rebaixada leve (8 cm)',
    depthMm: 80,
    // Full dip profile including both lips — keeps face angles realistic.
    spanMm: 1200,
  },
  {
    id: 'valeta-padrao-sp-12',
    label: 'Valeta padrão SP 12 cm',
    description: 'Valeta de esquina padrão SP (12 cm)',
    depthMm: 120,
    spanMm: 1400,
  },
  {
    id: 'valeta-funda-16',
    label: 'Valeta funda de bairro 16 cm',
    description: 'Valeta funda de bairro / guia irregular (16 cm)',
    depthMm: 160,
    spanMm: 1500,
  },
] as const

export const STREET_VALETA_PRESET_BY_ID: Record<
  StreetValetaPresetId,
  StreetValetaPreset
> = Object.fromEntries(
  STREET_VALETA_PRESETS.map((preset) => [preset.id, preset]),
) as Record<StreetValetaPresetId, StreetValetaPreset>

export interface GarageRampInput {
  kind: 'garage-ramp'
  /** Inclination percent (clamped to 10–35 in estimators). */
  gradePercent: number
}

export interface StreetValetaInput {
  kind: 'street-valeta'
  /** Dip depth in mm. */
  depthMm: number
  /** Longitudinal span in mm (defaults applied when omitted). */
  spanMm?: number
}

export type GarageValetaObstacle = GarageRampInput | StreetValetaInput

export interface ClearanceCheck {
  /** Positive = clears; negative = scrapes. */
  marginMm: number
  verdict: GarageValetaVerdict
  /** True when this check is the worst (tightest) on the car. */
  isCritical: boolean
}

export interface GarageValetaEstimate {
  effectiveClearanceMm: number
  clearanceEstimated: boolean
  catalogClearanceMm: number
  load: LoadCondition
  frontOverhangMm: number
  rearOverhangMm: number
  approachAngleDeg: number
  departureAngleDeg: number
  breakoverAngleDeg: number
  /** Obstacle grade angle (ramp) or face angle (valeta), in degrees. */
  obstacleAngleDeg: number
  /** Equivalent crest / dip height the underside must clear (mm). */
  obstacleHeightMm: number
  approach: ClearanceCheck
  breakover: ClearanceCheck
  departure: ClearanceCheck
  /** Worst (minimum) margin among the three checks. */
  marginMm: number
  verdict: GarageValetaVerdict
  verdictLabel: string
  scrapePoint: ScrapePoint
}

export interface GarageValetaSideSummary extends GarageValetaEstimate {
  carId: string
  brand: string
  model: string
  wheelbaseMm: number
  lengthMm: number
}

export type GarageValetaAdvantage = 'a' | 'b' | 'tie'

export interface GarageValetaComparison {
  a: GarageValetaSideSummary
  b: GarageValetaSideSummary
  obstacle: GarageValetaObstacle
  load: LoadCondition
  deltaMarginMm: number
  advantage: GarageValetaAdvantage
  practicalTip: string | null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Rear overhang estimate — slightly more mass behind the rear axle. */
export function rearOverhangMm(lengthMm: number, wheelbaseMm: number): number {
  return Math.max(0, (lengthMm - wheelbaseMm) * 0.52)
}

/** Departure angle in degrees from clearance and rear overhang. */
export function departureAngleDeg(
  clearanceMm: number,
  overhangMm: number,
): number {
  if (overhangMm <= 0) return 90
  return (Math.atan(clearanceMm / overhangMm) * 180) / Math.PI
}

/** Convert grade percent into an inclination angle in degrees. */
export function gradeAngleDeg(gradePercent: number): number {
  return (Math.atan(gradePercent / 100) * 180) / Math.PI
}

export function classifyGarageValetaVerdict(
  marginMm: number,
): GarageValetaVerdict {
  if (marginMm >= GARAGE_SAFE_MARGIN_MM) return 'safe'
  if (marginMm >= GARAGE_CAUTION_MARGIN_MM) return 'caution'
  return 'risk'
}

/**
 * Convert spare angle (vehicle angle − obstacle angle) into an equivalent
 * vertical clearance margin at the given overhang length.
 */
export function angleSpareToMarginMm(
  vehicleAngleDeg: number,
  obstacleAngleDeg: number,
  overhangMm: number,
): number {
  if (overhangMm <= 0) {
    return vehicleAngleDeg >= obstacleAngleDeg
      ? Number.POSITIVE_INFINITY
      : Number.NEGATIVE_INFINITY
  }
  const spareRad = ((vehicleAngleDeg - obstacleAngleDeg) * Math.PI) / 180
  return overhangMm * Math.tan(spareRad)
}

/** Resolve a garage-ramp preset into an obstacle input. */
export function garageRampFromPreset(
  id: GarageRampPresetId,
): GarageRampInput {
  return {
    kind: 'garage-ramp',
    gradePercent: GARAGE_RAMP_PRESET_BY_ID[id].gradePercent,
  }
}

/** Resolve a street-valeta preset into an obstacle input. */
export function streetValetaFromPreset(
  id: StreetValetaPresetId,
): StreetValetaInput {
  const preset = STREET_VALETA_PRESET_BY_ID[id]
  return {
    kind: 'street-valeta',
    depthMm: preset.depthMm,
    spanMm: preset.spanMm,
  }
}

function makeCheck(marginMm: number): ClearanceCheck {
  return {
    marginMm,
    verdict: classifyGarageValetaVerdict(marginMm),
    isCritical: false,
  }
}

function pickScrapePoint(
  approach: ClearanceCheck,
  breakover: ClearanceCheck,
  departure: ClearanceCheck,
): { scrapePoint: ScrapePoint; worst: ClearanceCheck } {
  const checks: { point: Exclude<ScrapePoint, 'none'>; check: ClearanceCheck }[] =
    [
      { point: 'approach', check: approach },
      { point: 'breakover', check: breakover },
      { point: 'departure', check: departure },
    ]

  let worst = checks[0]!
  for (const entry of checks.slice(1)) {
    if (entry.check.marginMm < worst.check.marginMm) worst = entry
  }

  if (worst.check.verdict === 'safe') {
    return { scrapePoint: 'none', worst: worst.check }
  }
  return { scrapePoint: worst.point, worst: worst.check }
}

/**
 * Full garage-ramp / street-valeta estimate for one car.
 */
export function estimateGarageValeta(
  spec: CarSpec,
  obstacle: GarageValetaObstacle,
  load: LoadCondition = 'empty',
): GarageValetaEstimate {
  const { clearanceMm: catalogClearanceMm, estimated } =
    estimateGroundClearanceMm(spec)
  const effective = effectiveClearanceMm(catalogClearanceMm, load)
  const frontOh = frontOverhangMm(spec.lengthMm, spec.wheelbaseMm)
  const rearOh = rearOverhangMm(spec.lengthMm, spec.wheelbaseMm)
  const approach = approachAngleDeg(effective, frontOh)
  const departure = departureAngleDeg(effective, rearOh)
  const breakover = breakoverAngleDeg(effective, spec.wheelbaseMm)

  let obstacleAngleDeg: number
  let obstacleHeightMm: number
  let approachMarginMm: number
  let departureMarginMm: number
  let breakoverMarginMm: number

  if (obstacle.kind === 'garage-ramp') {
    const grade = clamp(
      obstacle.gradePercent,
      GARAGE_GRADE_MIN,
      GARAGE_GRADE_MAX,
    )
    obstacleAngleDeg = gradeAngleDeg(grade)
    obstacleHeightMm = rampEquivalentCrestMm(spec.wheelbaseMm, grade)
    approachMarginMm = angleSpareToMarginMm(approach, obstacleAngleDeg, frontOh)
    departureMarginMm = angleSpareToMarginMm(
      departure,
      obstacleAngleDeg,
      rearOh,
    )
    breakoverMarginMm = effective - obstacleHeightMm
  } else {
    const depth = Math.max(0, obstacle.depthMm)
    const span =
      obstacle.spanMm !== undefined && obstacle.spanMm > 0
        ? obstacle.spanMm
        : Math.max(depth * 5, 400)
    const halfSpan = span / 2
    obstacleAngleDeg = (Math.atan(depth / halfSpan) * 180) / Math.PI
    obstacleHeightMm = depth
    approachMarginMm = angleSpareToMarginMm(approach, obstacleAngleDeg, frontOh)
    departureMarginMm = angleSpareToMarginMm(
      departure,
      obstacleAngleDeg,
      rearOh,
    )
    // Ventral: full depth between the axles once both wheels sit on the lips.
    breakoverMarginMm = effective - depth
  }

  const approachCheck = makeCheck(approachMarginMm)
  const breakoverCheck = makeCheck(breakoverMarginMm)
  const departureCheck = makeCheck(departureMarginMm)
  const { scrapePoint, worst } = pickScrapePoint(
    approachCheck,
    breakoverCheck,
    departureCheck,
  )

  approachCheck.isCritical = scrapePoint === 'approach'
  breakoverCheck.isCritical = scrapePoint === 'breakover'
  departureCheck.isCritical = scrapePoint === 'departure'

  return {
    effectiveClearanceMm: effective,
    clearanceEstimated: estimated,
    catalogClearanceMm,
    load,
    frontOverhangMm: frontOh,
    rearOverhangMm: rearOh,
    approachAngleDeg: approach,
    departureAngleDeg: departure,
    breakoverAngleDeg: breakover,
    obstacleAngleDeg,
    obstacleHeightMm,
    approach: approachCheck,
    breakover: breakoverCheck,
    departure: departureCheck,
    marginMm: worst.marginMm,
    verdict: worst.verdict,
    verdictLabel: GARAGE_VALETA_VERDICT_LABELS[worst.verdict],
    scrapePoint,
  }
}

function sideSummary(
  spec: CarSpec,
  estimate: GarageValetaEstimate,
): GarageValetaSideSummary {
  return {
    ...estimate,
    carId: spec.id ?? '',
    brand: spec.brand ?? '',
    model: spec.model ?? '',
    wheelbaseMm: spec.wheelbaseMm,
    lengthMm: spec.lengthMm,
  }
}

/**
 * Practical tip when one car is clearly safer on this ramp / valeta.
 */
export function garageValetaPracticalTip(
  a: GarageValetaSideSummary,
  b: GarageValetaSideSummary,
): string | null {
  const delta = a.marginMm - b.marginMm
  const clearer: 'a' | 'b' | null =
    delta >= 20 ? 'a' : delta <= -20 ? 'b' : null

  if (!clearer) {
    if (a.verdict === b.verdict) return null
    if (a.verdict === 'safe' && b.verdict === 'risk') {
      return `${a.brand} ${a.model} passa com bem mais folga nesta rampa/valeta.`
    }
    if (b.verdict === 'safe' && a.verdict === 'risk') {
      return `${b.brand} ${b.model} passa com bem mais folga nesta rampa/valeta.`
    }
    return null
  }

  const winner = clearer === 'a' ? a : b
  const loser = clearer === 'a' ? b : a
  if (winner.verdict === 'risk' && loser.verdict === 'risk') {
    return `Os dois raspam fácil — o ${winner.brand} ${winner.model} só tem um pouco mais de folga.`
  }
  return `${winner.brand} ${winner.model} tem bem mais folga nesta rampa/valeta (${Math.abs(delta).toFixed(0)} mm).`
}

/** Side-by-side comparison for the Rampa & Valeta mode. */
export function compareGarageValeta(
  carA: CarSpec,
  carB: CarSpec,
  obstacle: GarageValetaObstacle,
  load: LoadCondition = 'empty',
): GarageValetaComparison {
  const estimateA = estimateGarageValeta(carA, obstacle, load)
  const estimateB = estimateGarageValeta(carB, obstacle, load)
  const a = sideSummary(carA, estimateA)
  const b = sideSummary(carB, estimateB)
  const deltaMarginMm = a.marginMm - b.marginMm

  let advantage: GarageValetaAdvantage = 'tie'
  if (deltaMarginMm > 0.5) advantage = 'a'
  else if (deltaMarginMm < -0.5) advantage = 'b'

  return {
    a,
    b,
    obstacle,
    load,
    deltaMarginMm,
    advantage,
    practicalTip: garageValetaPracticalTip(a, b),
  }
}

/** Human-readable scrape-point label (pt-BR). */
export function scrapePointLabel(point: ScrapePoint): string {
  switch (point) {
    case 'approach':
      return 'Para-choque dianteiro (ângulo de ataque)'
    case 'breakover':
      return 'Assoalho / barriga (rompimento)'
    case 'departure':
      return 'Para-choque traseiro (ângulo de saída)'
    case 'none':
      return 'Sem ponto crítico'
  }
}
