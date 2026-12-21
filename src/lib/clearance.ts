/**
 * Pure geometry helpers for Brazilian lombada / rampa / valeta clearance.
 * Estimates only — not a substitute for manufacturer approach/breakover angles.
 */

/** Catalog-facing car inputs used by the clearance simulator. */
export interface CarSpec {
  id?: string
  brand?: string
  model?: string
  /** Catalog ground clearance when known. */
  groundClearanceMm?: number
  wheelbaseMm: number
  lengthMm: number
  /** Used only to estimate clearance when `groundClearanceMm` is missing (~10% of height). */
  heightMm?: number
}

export type LoadCondition = 'empty' | 'loaded'

/** Loaded cars sag ~20 mm of effective ground clearance in this model. */
export const LOADED_CLEARANCE_PENALTY_MM = 20

/** Fallback when both catalog clearance and height are missing. */
export const DEFAULT_ESTIMATED_CLEARANCE_MM = 150

export type ObstaclePresetId =
  | 'lombada-contran'
  | 'lombada-alta'
  | 'rampa-suave'
  | 'rampa-ingreme'
  | 'valeta'

export type ObstacleKind = 'bump' | 'ramp' | 'dip'

export interface ObstaclePreset {
  id: ObstaclePresetId
  kind: ObstacleKind
  /** Short pill label. */
  label: string
  /** One-line description for the card. */
  description: string
  /** Crest / depth height in mm when kind is bump or dip. */
  heightMm?: number
  /** Full base length in mm for lombadas (crest geometry). */
  baseMm?: number
  /** Grade percent when kind is ramp (rise / run × 100). */
  gradePercent?: number
}

export const CLEARANCE_PRESETS: readonly ObstaclePreset[] = [
  {
    id: 'lombada-contran',
    kind: 'bump',
    label: 'Lombada CONTRAN',
    description: 'Lombada padrão CONTRAN (8 cm × 1,50 m)',
    heightMm: 80,
    baseMm: 1500,
  },
  {
    id: 'lombada-alta',
    kind: 'bump',
    label: 'Lombada alta',
    description: 'Lombada alta / irregular (12 cm × 1,20 m)',
    heightMm: 120,
    baseMm: 1200,
  },
  {
    id: 'rampa-suave',
    kind: 'ramp',
    label: 'Rampa suave',
    description: 'Rampa de garagem suave (12% de inclinação)',
    gradePercent: 12,
  },
  {
    id: 'rampa-ingreme',
    kind: 'ramp',
    label: 'Rampa íngreme',
    description: 'Rampa de prédio íngreme (20% de inclinação)',
    gradePercent: 20,
  },
  {
    id: 'valeta',
    kind: 'dip',
    label: 'Valeta',
    description: 'Valeta funda de esquina (10 cm)',
    heightMm: 100,
  },
] as const

export const CLEARANCE_PRESET_BY_ID: Record<ObstaclePresetId, ObstaclePreset> =
  Object.fromEntries(
    CLEARANCE_PRESETS.map((preset) => [preset.id, preset]),
  ) as Record<ObstaclePresetId, ObstaclePreset>

/** Custom bump/dip height slider bounds (cm → mm helpers live in the UI). */
export const CUSTOM_HEIGHT_CM_MIN = 4
export const CUSTOM_HEIGHT_CM_MAX = 18
/** Custom ramp grade slider bounds (%). */
export const CUSTOM_GRADE_MIN = 5
export const CUSTOM_GRADE_MAX = 28

export type ClearanceVerdict = 'safe' | 'caution' | 'risk'

export const VERDICT_LABELS: Record<ClearanceVerdict, string> = {
  safe: 'Passa tranquilo',
  caution: 'Atenção — passe devagar/diagonal',
  risk: 'Alto risco de raspar',
}

/** Margin (mm) at or above this → safe. */
export const SAFE_MARGIN_MM = 30
/** Margin (mm) at or above this (and below safe) → caution; below → risk. */
export const CAUTION_MARGIN_MM = 0

export interface ObstacleInput {
  kind: ObstacleKind
  /** Crest height or dip depth (mm). Required for bump/dip; ignored for pure ramp. */
  heightMm?: number
  /** Lombada base length (mm); improves crest estimate when present. */
  baseMm?: number
  /** Ramp grade percent (5–28). Required for ramp. */
  gradePercent?: number
}

export interface ClearanceEstimate {
  /** Clearance used in geometry after load penalty. */
  effectiveClearanceMm: number
  /** True when catalog `groundClearanceMm` was missing. */
  clearanceEstimated: boolean
  /** Catalog or pre-penalty estimated clearance (before load). */
  catalogClearanceMm: number
  load: LoadCondition
  breakoverAngleDeg: number
  frontOverhangMm: number
  approachAngleDeg: number
  /**
   * Estimated vertical room at the front overhang vs the obstacle face /
   * ramp angle, expressed in mm of equivalent clearance margin.
   */
  approachClearanceMm: number
  /** Positive = underside clears the crest/dip/ramp transition. */
  marginMm: number
  /** Obstacle height (or ramp-equivalent crest height) used for the margin. */
  obstacleHeightMm: number
  verdict: ClearanceVerdict
  verdictLabel: string
}

export interface ClearanceSideSummary extends ClearanceEstimate {
  carId: string
  brand: string
  model: string
  wheelbaseMm: number
  lengthMm: number
}

export type ClearanceAdvantage = 'a' | 'b' | 'tie'

export interface ClearanceComparison {
  a: ClearanceSideSummary
  b: ClearanceSideSummary
  obstacle: ObstacleInput
  load: LoadCondition
  /** A − B margin in mm. */
  deltaMarginMm: number
  advantage: ClearanceAdvantage
  /** Short Brazilian tip when one side is clearly safer; otherwise null. */
  practicalTip: string | null
}

/** Resolve a preset into a concrete obstacle input. */
export function obstacleFromPreset(id: ObstaclePresetId): ObstacleInput {
  const preset = CLEARANCE_PRESET_BY_ID[id]
  return {
    kind: preset.kind,
    heightMm: preset.heightMm,
    baseMm: preset.baseMm,
    gradePercent: preset.gradePercent,
  }
}

/**
 * Estimate catalog ground clearance when missing.
 * Prefers ~10% of height (same heuristic as axle layout); else a neutral default.
 */
export function estimateGroundClearanceMm(spec: CarSpec): {
  clearanceMm: number
  estimated: boolean
} {
  if (spec.groundClearanceMm !== undefined) {
    return { clearanceMm: spec.groundClearanceMm, estimated: false }
  }
  if (spec.heightMm !== undefined && spec.heightMm > 0) {
    return {
      clearanceMm: Math.round(spec.heightMm * 0.1),
      estimated: true,
    }
  }
  return { clearanceMm: DEFAULT_ESTIMATED_CLEARANCE_MM, estimated: true }
}

/** Apply empty/loaded load condition to a catalog (or estimated) clearance. */
export function effectiveClearanceMm(
  catalogClearanceMm: number,
  load: LoadCondition,
): number {
  const penalty = load === 'loaded' ? LOADED_CLEARANCE_PENALTY_MM : 0
  return Math.max(0, catalogClearanceMm - penalty)
}

/** Breakover angle in degrees: `2 * atan((2 * clearance) / wheelbase)`. */
export function breakoverAngleDeg(
  clearanceMm: number,
  wheelbaseMm: number,
): number {
  if (wheelbaseMm <= 0) return 0
  const radians = 2 * Math.atan((2 * clearanceMm) / wheelbaseMm)
  return (radians * 180) / Math.PI
}

/** Front overhang estimate — slightly more mass ahead of the front axle. */
export function frontOverhangMm(lengthMm: number, wheelbaseMm: number): number {
  return Math.max(0, (lengthMm - wheelbaseMm) * 0.48)
}

/** Approach angle in degrees from clearance and front overhang. */
export function approachAngleDeg(
  clearanceMm: number,
  overhangMm: number,
): number {
  if (overhangMm <= 0) return 90
  return (Math.atan(clearanceMm / overhangMm) * 180) / Math.PI
}

/**
 * Equivalent crest height (mm) a car must clear when straddling a ramp
 * transition of the given grade: `(WB / 2) * tan(θ / 2)`, θ = atan(grade/100).
 */
export function rampEquivalentCrestMm(
  wheelbaseMm: number,
  gradePercent: number,
): number {
  if (wheelbaseMm <= 0) return 0
  const theta = Math.atan(gradePercent / 100)
  return (wheelbaseMm / 2) * Math.tan(theta / 2)
}

/**
 * For a triangular lombada, the crest height under mid-wheelbase when both
 * wheels sit on the flat approaches the full bump height if WB ≥ base;
 * otherwise scales by how much of the bump sits between the axles.
 */
export function bumpCrestUnderWheelbaseMm(
  bumpHeightMm: number,
  bumpBaseMm: number | undefined,
  wheelbaseMm: number,
): number {
  if (bumpHeightMm <= 0) return 0
  if (bumpBaseMm === undefined || bumpBaseMm <= 0) return bumpHeightMm
  if (wheelbaseMm >= bumpBaseMm) return bumpHeightMm
  // Partial span: wheels rest on the slopes — crest seen by the rocker is lower.
  return bumpHeightMm * (wheelbaseMm / bumpBaseMm)
}

export function classifyClearanceVerdict(marginMm: number): ClearanceVerdict {
  if (marginMm >= SAFE_MARGIN_MM) return 'safe'
  if (marginMm >= CAUTION_MARGIN_MM) return 'caution'
  return 'risk'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Obstacle height (or ramp-equivalent crest) the underside must clear, in mm.
 */
export function resolveObstacleHeightMm(
  obstacle: ObstacleInput,
  wheelbaseMm: number,
): number {
  if (obstacle.kind === 'ramp') {
    const grade = clamp(
      obstacle.gradePercent ?? 0,
      CUSTOM_GRADE_MIN,
      CUSTOM_GRADE_MAX,
    )
    return rampEquivalentCrestMm(wheelbaseMm, grade)
  }

  const height = obstacle.heightMm ?? 0
  if (obstacle.kind === 'bump') {
    return bumpCrestUnderWheelbaseMm(height, obstacle.baseMm, wheelbaseMm)
  }
  // Valeta / dip: full depth between the axles.
  return height
}

/**
 * Approach clearance vs obstacle face / ramp, as an equivalent mm margin.
 * Positive means the nose clears more comfortably than the breakover crest.
 */
export function approachClearanceMarginMm(
  clearanceMm: number,
  overhangMm: number,
  obstacle: ObstacleInput,
  obstacleHeightMm: number,
): number {
  const approach = approachAngleDeg(clearanceMm, overhangMm)

  if (obstacle.kind === 'ramp') {
    const grade = clamp(
      obstacle.gradePercent ?? 0,
      CUSTOM_GRADE_MIN,
      CUSTOM_GRADE_MAX,
    )
    const rampAngle = (Math.atan(grade / 100) * 180) / Math.PI
    // Convert spare approach angle into an equivalent height at the overhang.
    const spareRad = ((approach - rampAngle) * Math.PI) / 180
    return overhangMm * Math.tan(spareRad)
  }

  // Bump / dip face: half-base when known, else assume a moderately steep face.
  const halfBase =
    obstacle.baseMm !== undefined && obstacle.baseMm > 0
      ? obstacle.baseMm / 2
      : Math.max(obstacleHeightMm * 4, 200)
  const faceAngle = (Math.atan(obstacleHeightMm / halfBase) * 180) / Math.PI
  const spareRad = ((approach - faceAngle) * Math.PI) / 180
  return overhangMm * Math.tan(spareRad)
}

/**
 * Full clearance estimate for one car against one obstacle / load condition.
 */
export function estimateClearance(
  spec: CarSpec,
  obstacle: ObstacleInput,
  load: LoadCondition = 'empty',
): ClearanceEstimate {
  const { clearanceMm: catalogClearanceMm, estimated } =
    estimateGroundClearanceMm(spec)
  const effective = effectiveClearanceMm(catalogClearanceMm, load)
  const overhang = frontOverhangMm(spec.lengthMm, spec.wheelbaseMm)
  const obstacleHeightMm = resolveObstacleHeightMm(obstacle, spec.wheelbaseMm)
  const marginMm = effective - obstacleHeightMm
  const verdict = classifyClearanceVerdict(marginMm)

  return {
    effectiveClearanceMm: effective,
    clearanceEstimated: estimated,
    catalogClearanceMm,
    load,
    breakoverAngleDeg: breakoverAngleDeg(effective, spec.wheelbaseMm),
    frontOverhangMm: overhang,
    approachAngleDeg: approachAngleDeg(effective, overhang),
    approachClearanceMm: approachClearanceMarginMm(
      effective,
      overhang,
      obstacle,
      obstacleHeightMm,
    ),
    marginMm,
    obstacleHeightMm,
    verdict,
    verdictLabel: VERDICT_LABELS[verdict],
  }
}

function sideSummary(
  spec: CarSpec,
  estimate: ClearanceEstimate,
): ClearanceSideSummary {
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
 * Build a practical one-liner when one car is clearly safer on this obstacle.
 */
export function clearancePracticalTip(
  a: ClearanceSideSummary,
  b: ClearanceSideSummary,
): string | null {
  const delta = a.marginMm - b.marginMm
  const clearer: 'a' | 'b' | null =
    delta >= 20 ? 'a' : delta <= -20 ? 'b' : null

  if (!clearer) {
    // Still tip when verdict tiers differ sharply.
    if (a.verdict === b.verdict) return null
    if (a.verdict === 'safe' && b.verdict === 'risk') {
      return `${a.brand} ${a.model} passa com bem mais folga neste obstáculo.`
    }
    if (b.verdict === 'safe' && a.verdict === 'risk') {
      return `${b.brand} ${b.model} passa com bem mais folga neste obstáculo.`
    }
    return null
  }

  const winner = clearer === 'a' ? a : b
  const loser = clearer === 'a' ? b : a
  if (winner.verdict === 'risk' && loser.verdict === 'risk') {
    return `Os dois raspam fácil — o ${winner.brand} ${winner.model} só tem um pouco mais de folga.`
  }
  return `${winner.brand} ${winner.model} tem bem mais folga neste obstáculo (${Math.abs(delta).toFixed(0)} mm).`
}

/**
 * Side-by-side clearance comparison for the Comparar tab.
 */
export function compareClearance(
  carA: CarSpec,
  carB: CarSpec,
  obstacle: ObstacleInput,
  load: LoadCondition = 'empty',
): ClearanceComparison {
  const estimateA = estimateClearance(carA, obstacle, load)
  const estimateB = estimateClearance(carB, obstacle, load)
  const a = sideSummary(carA, estimateA)
  const b = sideSummary(carB, estimateB)
  const deltaMarginMm = a.marginMm - b.marginMm

  let advantage: ClearanceAdvantage = 'tie'
  if (deltaMarginMm > 0.5) advantage = 'a'
  else if (deltaMarginMm < -0.5) advantage = 'b'

  return {
    a,
    b,
    obstacle,
    load,
    deltaMarginMm,
    advantage,
    practicalTip: clearancePracticalTip(a, b),
  }
}

/** Map a catalog car model into a `CarSpec`. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    groundClearanceMm?: number
    wheelbaseMm: number
    lengthMm: number
    heightMm: number
  }
}): CarSpec {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    groundClearanceMm: car.dimensions.groundClearanceMm,
    wheelbaseMm: car.dimensions.wheelbaseMm,
    lengthMm: car.dimensions.lengthMm,
    heightMm: car.dimensions.heightMm,
  }
}
