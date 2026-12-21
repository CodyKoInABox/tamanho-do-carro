/**
 * Pure helpers for Brazilian apartment-garage 90° L-corridor turn checks
 * (“Curva em L (90°) em Corredor de Condomínio”).
 *
 * Swept-path geometry uses length, width, wheelbase, and turning circle
 * (with a safe wheelbase fallback) to estimate whether Carro A / Carro B
 * clear a tight right-angle corridor in one pass, need a 3-point reverse,
 * or risk scraping the inner corner / outer wall.
 */

/** Catalog-facing car inputs for corridor-turn checks. */
export interface CorridorTurnCar {
  id?: string
  brand?: string
  model?: string
  lengthMm: number
  widthMm: number
  widthWithMirrorsMm?: number
  wheelbaseMm: number
  /** Official kerb-to-kerb turning circle diameter in meters, when known. */
  turningCircleM?: number
}

export type CorridorPresetId =
  | 'predio-antigo'
  | 'condominio-padrao'
  | 'shopping-amplo'

export interface CorridorPreset {
  id: CorridorPresetId
  label: string
  /** Short chip label (meters, pt-BR). */
  chipLabel: string
  corridorAMm: number
  corridorBMm: number
}

/**
 * Common Brazilian apartment / condo garage corridor L-turns
 * (approach width → exit width).
 */
export const CORRIDOR_PRESETS: readonly CorridorPreset[] = [
  {
    id: 'predio-antigo',
    label: 'Prédio antigo / estreito',
    chipLabel: '3,20 → 3,20 m',
    corridorAMm: 3200,
    corridorBMm: 3200,
  },
  {
    id: 'condominio-padrao',
    label: 'Condomínio padrão',
    chipLabel: '3,80 → 3,80 m',
    corridorAMm: 3800,
    corridorBMm: 3800,
  },
  {
    id: 'shopping-amplo',
    label: 'Shopping / amplo',
    chipLabel: '4,50 → 4,50 m',
    corridorAMm: 4500,
    corridorBMm: 4500,
  },
] as const

export const CORRIDOR_PRESET_BY_ID: Record<CorridorPresetId, CorridorPreset> =
  Object.fromEntries(
    CORRIDOR_PRESETS.map((item) => [item.id, item]),
  ) as Record<CorridorPresetId, CorridorPreset>

/** Slider range for each corridor leg (2,50 m → 6,00 m). */
export const CORRIDOR_WIDTH_MIN_MM = 2500
export const CORRIDOR_WIDTH_MAX_MM = 6000
export const CORRIDOR_WIDTH_STEP_MM = 50
export const DEFAULT_CORRIDOR_A_MM = 3800
export const DEFAULT_CORRIDOR_B_MM = 3800

/**
 * Wheelbase → turning diameter factor (diameter ≈ 4 × wheelbase).
 * Matches street-maneuver / mall-parking urban estimates.
 */
export const TURNING_CIRCLE_WHEELBASE_FACTOR = 4

/**
 * Half-track as a share of body width (tires sit inset from the body sides).
 * Used to convert kerb-to-kerb outer tire radius into rear-axle centerline R0.
 */
export const HALF_TRACK_WIDTH_FACTOR = 0.42

/** Front overhang share of (length − wheelbase) — matches clearance.ts. */
export const FRONT_OVERHANG_SHARE = 0.48

/**
 * Status bands from bottleneck spare vs the 1-pass minimum corridor width:
 * - passa-primeira ≥ +30 cm
 * - passa-manobra ≥ −20 cm
 * - risco-raspar < −20 cm
 */
export type CorridorTurnStatus =
  | 'passa-primeira'
  | 'passa-manobra'
  | 'risco-raspar'

export const CORRIDOR_TURN_THRESHOLDS = {
  firstPassSpareMm: 300,
  oneManeuverSpareMm: -200,
} as const

export const CORRIDOR_TURN_STATUS_LABELS: Record<CorridorTurnStatus, string> = {
  'passa-primeira': 'Passa de primeira',
  'passa-manobra': 'Passa com 1 manobra (ré)',
  'risco-raspar': 'Risco alto de raspar / muito apertado',
}

export interface SweptPathGeometry {
  /** Kerb-to-kerb turning diameter in meters. */
  turningCircleM: number
  /** True when taken from catalog `turningCircleM`. */
  turningCircleExact: boolean
  /** Rear-axle centerline radius (mm). */
  rearAxleRadiusMm: number
  /** Inner rear body-corner path radius (mm); negative ⇒ cuts the corner. */
  innerRadiusMm: number
  /** Outer front body-corner swept radius (mm). */
  outerSweptRadiusMm: number
  /** Minimum equal-leg corridor width for a single-pass 90° L-turn (mm). */
  minCorridorOnePassMm: number
  frontOverhangMm: number
}

export interface CorridorTurnResult {
  corridorAMm: number
  corridorBMm: number
  carLengthMm: number
  carWidthMm: number
  wheelbaseMm: number
  /** Effective body (+ mirrors when known) width used for fit checks. */
  effectiveWidthMm: number
  /** True when effective width comes from catalog `widthWithMirrorsMm`. */
  mirrorWidthExact: boolean
  geometry: SweptPathGeometry
  /** Tightest of the two corridor legs. */
  bottleneckMm: number
  /**
   * Bottleneck − minCorridorOnePass (positive ⇒ easier 1-pass turn).
   * Dominates status when the car also fits width-wise.
   */
  bottleneckSpareMm: number
  /**
   * Clearance of the inner rear corner to the pillar on the tightest viable
   * line (mm). Negative ⇒ path cuts the corner / pillar.
   */
  innerClearanceMm: number
  /**
   * Clearance of the outer front corner to the outer wall on the bottleneck
   * leg (mm). Equals bottleneck spare by construction of the 1-pass envelope.
   */
  outerClearanceMm: number
  /** True when the car body (+ mirrors) is wider than either corridor. */
  widthDoesNotFit: boolean
  status: CorridorTurnStatus
  statusLabel: string
  /** One-sentence plain pt-BR tip. */
  tip: string
}

export type CorridorTurnAdvantage = 'a' | 'b' | 'tie'

export interface CorridorTurnComparison {
  a: CorridorTurnResult
  b: CorridorTurnResult
  /** bottleneckSpareA − bottleneckSpareB (positive ⇒ A has more turn room). */
  spareDeltaMm: number
  advantage: CorridorTurnAdvantage
  /** Comparative pt-BR verdict between Carro A and Carro B. */
  comparativeVerdict: string
}

/** Map a catalog car into corridor-turn inputs. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    lengthMm: number
    widthMm: number
    widthWithMirrorsMm?: number
    wheelbaseMm: number
    turningCircleM?: number
  }
}): CorridorTurnCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
    wheelbaseMm: car.dimensions.wheelbaseMm,
    turningCircleM: car.dimensions.turningCircleM,
  }
}

/** Clamp a corridor-leg width to the interactive slider range. */
export function clampCorridorWidthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_CORRIDOR_A_MM
  const stepped =
    Math.round(mm / CORRIDOR_WIDTH_STEP_MM) * CORRIDOR_WIDTH_STEP_MM
  return Math.min(
    CORRIDOR_WIDTH_MAX_MM,
    Math.max(CORRIDOR_WIDTH_MIN_MM, stepped),
  )
}

/** Match known presets; otherwise `'custom'`. */
export function matchCorridorPreset(
  corridorAMm: number,
  corridorBMm: number,
): CorridorPresetId | 'custom' {
  const match = CORRIDOR_PRESETS.find(
    (preset) =>
      preset.corridorAMm === corridorAMm &&
      preset.corridorBMm === corridorBMm,
  )
  return match?.id ?? 'custom'
}

/** Estimate kerb-to-kerb turning diameter (m) from wheelbase. */
export function estimateTurningCircleFromWheelbaseM(
  wheelbaseMm: number,
): number {
  const diameter = (wheelbaseMm / 1000) * TURNING_CIRCLE_WHEELBASE_FACTOR
  return Math.round(diameter * 10) / 10
}

/** Resolve turning diameter: catalog value when present, else wheelbase estimate. */
export function resolveTurningCircleM(car: CorridorTurnCar): {
  diameterM: number
  exact: boolean
} {
  if (
    car.turningCircleM !== undefined &&
    Number.isFinite(car.turningCircleM) &&
    car.turningCircleM > 0
  ) {
    return {
      diameterM: Math.round(car.turningCircleM * 10) / 10,
      exact: true,
    }
  }

  return {
    diameterM: estimateTurningCircleFromWheelbaseM(car.wheelbaseMm),
    exact: false,
  }
}

/**
 * Effective width for corridor fit: prefer mirror span when known, else body.
 * (L-corridor checks assume mirrors open — folding rarely helps mid-turn.)
 */
export function resolveCorridorCarWidthMm(car: CorridorTurnCar): {
  widthMm: number
  exact: boolean
} {
  if (car.widthWithMirrorsMm !== undefined) {
    return { widthMm: car.widthWithMirrorsMm, exact: true }
  }
  return { widthMm: car.widthMm, exact: false }
}

/**
 * Swept-path radii for a lock-to-lock 90° turn.
 *
 * - R0 ≈ kerb radius − half-track (rear-axle centerline)
 * - R_inner = R0 − half body width
 * - R_outer = √((R0 + half width)² + (wheelbase + front overhang)²)
 * - min equal-corridor width for 1-pass = R_outer − R_inner
 */
export function computeSweptPath(car: CorridorTurnCar): SweptPathGeometry {
  const turning = resolveTurningCircleM(car)
  const kerbRadiusMm = (turning.diameterM * 1000) / 2
  const halfTrackMm = car.widthMm * HALF_TRACK_WIDTH_FACTOR
  const rearAxleRadiusMm = Math.max(200, kerbRadiusMm - halfTrackMm)

  const halfWidthMm = car.widthMm / 2
  const frontOverhangMm = Math.max(
    0,
    (car.lengthMm - car.wheelbaseMm) * FRONT_OVERHANG_SHARE,
  )
  const innerRadiusMm = rearAxleRadiusMm - halfWidthMm
  const outerSweptRadiusMm = Math.sqrt(
    (rearAxleRadiusMm + halfWidthMm) ** 2 +
      (car.wheelbaseMm + frontOverhangMm) ** 2,
  )
  const minCorridorOnePassMm = Math.round(outerSweptRadiusMm - innerRadiusMm)

  return {
    turningCircleM: turning.diameterM,
    turningCircleExact: turning.exact,
    rearAxleRadiusMm: Math.round(rearAxleRadiusMm),
    innerRadiusMm: Math.round(innerRadiusMm),
    outerSweptRadiusMm: Math.round(outerSweptRadiusMm),
    minCorridorOnePassMm,
    frontOverhangMm: Math.round(frontOverhangMm),
  }
}

/** Classify bottleneck spare into Portuguese corridor-turn statuses. */
export function classifyCorridorTurnStatus(
  bottleneckSpareMm: number,
  widthDoesNotFit: boolean,
): CorridorTurnStatus {
  if (widthDoesNotFit) return 'risco-raspar'
  if (bottleneckSpareMm >= CORRIDOR_TURN_THRESHOLDS.firstPassSpareMm) {
    return 'passa-primeira'
  }
  if (bottleneckSpareMm >= CORRIDOR_TURN_THRESHOLDS.oneManeuverSpareMm) {
    return 'passa-manobra'
  }
  return 'risco-raspar'
}

function formatMetersPt(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatCmWhole(mm: number): string {
  return Math.round(Math.abs(mm) / 10).toLocaleString('pt-BR')
}

/** Practical tip matching the corridor-turn status. */
export function corridorTurnTip(status: CorridorTurnStatus): string {
  switch (status) {
    case 'passa-primeira':
      return 'Dá para fazer a curva em L de uma vez — mantenha o volante no fim de curso e acompanhe o pilar interno.'
    case 'passa-manobra':
      return 'Provavelmente vai precisar de uma ré (manobra em 3 pontos). Avance até ver o corredor de saída, recue alinhando, e complete a curva.'
    case 'risco-raspar':
      return 'Corredor muito justo para o envelope de giro — risco alto de raspar o pilar interno ou a parede externa. Prefira entrar de ré ou escolher outra rota.'
  }
}

/** Build a short comparative pt-BR verdict between two results. */
export function buildComparativeVerdict(
  spareDeltaMm: number,
  advantage: CorridorTurnAdvantage,
): string {
  if (advantage === 'tie') {
    return 'Carro A e Carro B ficam praticamente iguais na curva em L'
  }

  const cm = formatCmWhole(spareDeltaMm)
  if (advantage === 'a') {
    return `Carro A passa com +${cm} cm a mais de folga na curva`
  }
  return `Carro B passa com +${cm} cm a mais de folga na curva`
}

/**
 * Evaluate a car against an L-shaped corridor (approach A → exit B).
 * Pure — no DOM, no randomness.
 */
export function evaluateCorridorTurn(
  car: CorridorTurnCar,
  corridorAMm: number,
  corridorBMm: number,
): CorridorTurnResult {
  const geometry = computeSweptPath(car)
  const { widthMm: effectiveWidthMm, exact: mirrorWidthExact } =
    resolveCorridorCarWidthMm(car)

  const bottleneckMm = Math.min(corridorAMm, corridorBMm)
  const bottleneckSpareMm = bottleneckMm - geometry.minCorridorOnePassMm
  const outerClearanceMm = bottleneckSpareMm
  const innerClearanceMm = bottleneckSpareMm + geometry.innerRadiusMm

  const widthDoesNotFit =
    effectiveWidthMm > corridorAMm || effectiveWidthMm > corridorBMm

  const status = classifyCorridorTurnStatus(
    bottleneckSpareMm,
    widthDoesNotFit,
  )

  return {
    corridorAMm,
    corridorBMm,
    carLengthMm: car.lengthMm,
    carWidthMm: car.widthMm,
    wheelbaseMm: car.wheelbaseMm,
    effectiveWidthMm,
    mirrorWidthExact,
    geometry,
    bottleneckMm,
    bottleneckSpareMm,
    innerClearanceMm,
    outerClearanceMm,
    widthDoesNotFit,
    status,
    statusLabel: CORRIDOR_TURN_STATUS_LABELS[status],
    tip: corridorTurnTip(status),
  }
}

/**
 * Compare two cars in the same L-corridor.
 * Advantage prefers more bottleneck spare (easier turn).
 */
export function compareCorridorTurn(
  carA: CorridorTurnCar,
  carB: CorridorTurnCar,
  corridorAMm: number,
  corridorBMm: number,
): CorridorTurnComparison {
  const a = evaluateCorridorTurn(carA, corridorAMm, corridorBMm)
  const b = evaluateCorridorTurn(carB, corridorAMm, corridorBMm)
  const spareDeltaMm = a.bottleneckSpareMm - b.bottleneckSpareMm

  let advantage: CorridorTurnAdvantage = 'tie'
  // Ignore sub-centimeter noise for “tie”.
  if (spareDeltaMm >= 50) advantage = 'a'
  else if (spareDeltaMm <= -50) advantage = 'b'

  return {
    a,
    b,
    spareDeltaMm,
    advantage,
    comparativeVerdict: buildComparativeVerdict(spareDeltaMm, advantage),
  }
}

/** Format corridor widths for labels / aria text. */
export function formatCorridorPairLabel(
  corridorAMm: number,
  corridorBMm: number,
): string {
  return `${formatMetersPt(corridorAMm)} → ${formatMetersPt(corridorBMm)} m`
}
