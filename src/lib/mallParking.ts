/**
 * Pure helpers for Brazilian 90° shopping-mall / condo parking
 * (“Vaga de Shopping & Pilares”) UX.
 */

/** Catalog-facing car inputs for 90° mall-parking checks. */
export interface MallParkingCar {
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

export type MallParkingPresetId =
  | 'shopping-apertado'
  | 'padrao-abnt'
  | 'entre-pilares'
  | 'vaga-larga-suv'

export interface MallParkingPreset {
  id: MallParkingPresetId
  /** Full Portuguese label with dimensions. */
  label: string
  /** Clear stall width between lines / pillars (millimeters). */
  widthMm: number
  /** Clear stall depth from aisle line to curb/wall (millimeters). */
  depthMm: number
  /** Clear aisle / corridor width for the 90° turn-in (millimeters). */
  aisleWidthMm: number
}

/** Common Brazilian shopping / condo 90° parking presets. */
export const MALL_PARKING_PRESETS: readonly MallParkingPreset[] = [
  {
    id: 'shopping-apertado',
    label: 'Shopping apertado (2,20 × 4,50 m, corredor 5,0 m)',
    widthMm: 2200,
    depthMm: 4500,
    aisleWidthMm: 5000,
  },
  {
    id: 'padrao-abnt',
    label: 'Padrão ABNT / Shopping médio (2,40 × 4,80 m, corredor 5,5 m)',
    widthMm: 2400,
    depthMm: 4800,
    aisleWidthMm: 5500,
  },
  {
    id: 'entre-pilares',
    label: 'Vaga entre pilares (2,30 × 4,70 m, corredor 5,2 m)',
    widthMm: 2300,
    depthMm: 4700,
    aisleWidthMm: 5200,
  },
  {
    id: 'vaga-larga-suv',
    label: 'Vaga larga / SUV (2,60 × 5,20 m, corredor 6,0 m)',
    widthMm: 2600,
    depthMm: 5200,
    aisleWidthMm: 6000,
  },
] as const

export const MALL_PARKING_PRESET_BY_ID: Record<
  MallParkingPresetId,
  MallParkingPreset
> = Object.fromEntries(
  MALL_PARKING_PRESETS.map((item) => [item.id, item]),
) as Record<MallParkingPresetId, MallParkingPreset>

export const DEFAULT_MALL_WIDTH_MM = 2400
export const DEFAULT_MALL_DEPTH_MM = 4800
export const DEFAULT_MALL_AISLE_MM = 5500

/** Interactive slider ranges for custom 90° bay dimensions. */
export const MALL_WIDTH_MIN_MM = 2000
export const MALL_WIDTH_MAX_MM = 2800
export const MALL_DEPTH_MIN_MM = 4200
export const MALL_DEPTH_MAX_MM = 5500
export const MALL_AISLE_MIN_MM = 4500
export const MALL_AISLE_MAX_MM = 7000
export const MALL_DIM_STEP_MM = 50

/**
 * Extra width kept when mirrors are folded (housing / hinge still sticks out).
 */
export const FOLDED_MIRROR_ALLOWANCE_MM = 60

/**
 * Estimated total mirror overhang when `widthWithMirrorsMm` is missing
 * (~120 mm per side — typical Brazilian hatch/sedan span).
 */
export const ESTIMATED_MIRROR_OVERHANG_MM = 240

/**
 * Wheelbase → turning diameter factor (diameter ≈ 4 × wheelbase).
 * Matches street-maneuver urban estimates.
 */
export const TURNING_CIRCLE_WHEELBASE_FACTOR = 4

/**
 * Door-opening comfort bands from per-side clearance (mm):
 * - folgada ≥ 450
 * - justa ≥ 250 and < 450
 * - apertada > 0 and < 250
 * - nao-cabe ≤ 0
 */
export type DoorComfortRating = 'folgada' | 'justa' | 'apertada' | 'nao-cabe'

export const DOOR_COMFORT_THRESHOLDS = {
  folgadaMm: 450,
  justaMm: 250,
} as const

export const DOOR_COMFORT_LABELS: Record<DoorComfortRating, string> = {
  folgada: 'Folgada',
  justa: 'Justa',
  apertada: 'Apertada',
  'nao-cabe': 'Não cabe',
}

/**
 * 90° turn-in maneuverability against aisle width:
 * - first-try — “Entra de primeira”
 * - one-reverse — “1 manobra de ré”
 * - multi — “Várias manobras / entre de ré”
 */
export type ManeuverScore = 'first-try' | 'one-reverse' | 'multi'

export const MANEUVER_LABELS: Record<ManeuverScore, string> = {
  'first-try': 'Entra de primeira',
  'one-reverse': '1 manobra de ré',
  multi: 'Várias manobras / entre de ré',
}

/**
 * Aisle spare bands (aisle − required aisle) for maneuver classification:
 * - first-try ≥ 400 mm
 * - one-reverse ≥ −150 mm
 * - multi < −150 mm
 */
export const MANEUVER_THRESHOLDS = {
  firstTrySpareMm: 400,
  oneReverseSpareMm: -150,
} as const

/**
 * Heuristic coefficients for the aisle width a car needs to turn 90° into a bay.
 * Calibrated so compact hatches clear a 5,0 m corridor easily and long pickups
 * need a reverse in a 5,5 m shopping aisle.
 */
export const AISLE_REQUIREMENT = {
  radiusFactor: 0.55,
  lengthFactor: 0.28,
  widthFactor: 0.15,
} as const

/** Overall bay status combining width fit + maneuver + overhang. */
export type MallParkingStatus = 'folgada' | 'justa' | 'apertada' | 'nao-cabe'

export const MALL_PARKING_STATUS_LABELS: Record<MallParkingStatus, string> = {
  folgada: 'Folgada',
  justa: 'Justa',
  apertada: 'Apertada',
  'nao-cabe': 'Não cabe',
}

export interface MallParkingSpot {
  widthMm: number
  depthMm: number
  aisleWidthMm: number
}

export interface MallParkingResult {
  spot: MallParkingSpot
  carLengthMm: number
  bodyWidthMm: number
  /** Width used when mirrors are open (catalog or estimated). */
  openWidthMm: number
  /** Width used when mirrors are folded (body + allowance). */
  foldedWidthMm: number
  /** True when open-mirror width comes from catalog `widthWithMirrorsMm`. */
  mirrorWidthExact: boolean
  /** Effective width for the active mirror mode. */
  effectiveWidthMm: number
  mirrorsFolded: boolean
  /** Per-side clearance with mirrors open (mm). */
  sideClearanceOpenMm: number
  /** Per-side clearance with mirrors folded (mm). */
  sideClearanceFoldedMm: number
  /** Per-side clearance for the active mirror mode. */
  sideClearanceMm: number
  doorComfortOpen: DoorComfortRating
  doorComfortFolded: DoorComfortRating
  /** Door comfort for the active mirror mode. */
  doorComfort: DoorComfortRating
  /**
   * Depth clearance (spot depth − car length).
   * Positive ⇒ car sits fully inside; negative ⇒ bumper overhangs into the aisle.
   */
  depthClearanceMm: number
  /** How many mm the bumper sticks into the aisle (0 when fully inside). */
  overhangIntoAisleMm: number
  turningCircleM: number
  turningCircleExact: boolean
  /** Estimated minimum aisle width for a single 90° turn-in. */
  requiredAisleMm: number
  /** aisleWidth − requiredAisle (positive ⇒ easier turn-in). */
  aisleSpareMm: number
  maneuver: ManeuverScore
  maneuverLabel: string
  status: MallParkingStatus
  statusLabel: string
  /** One-sentence plain pt-BR verdict. */
  verdict: string
}

/** Map a catalog car into mall-parking inputs. */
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
}): MallParkingCar {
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

/** Clamp a stall width to the interactive slider range. */
export function clampMallWidthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_MALL_WIDTH_MM
  const stepped = Math.round(mm / MALL_DIM_STEP_MM) * MALL_DIM_STEP_MM
  return Math.min(MALL_WIDTH_MAX_MM, Math.max(MALL_WIDTH_MIN_MM, stepped))
}

/** Clamp a stall depth to the interactive slider range. */
export function clampMallDepthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_MALL_DEPTH_MM
  const stepped = Math.round(mm / MALL_DIM_STEP_MM) * MALL_DIM_STEP_MM
  return Math.min(MALL_DEPTH_MAX_MM, Math.max(MALL_DEPTH_MIN_MM, stepped))
}

/** Clamp an aisle width to the interactive slider range. */
export function clampMallAisleMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_MALL_AISLE_MM
  const stepped = Math.round(mm / MALL_DIM_STEP_MM) * MALL_DIM_STEP_MM
  return Math.min(MALL_AISLE_MAX_MM, Math.max(MALL_AISLE_MIN_MM, stepped))
}

/**
 * Effective car width for a bay check.
 * Folded: body width + 60 mm allowance.
 * Open: catalog mirror span, or body + estimated overhang.
 */
export function resolveMallWidthMm(
  car: MallParkingCar,
  mirrorsFolded: boolean,
): { widthMm: number; exact: boolean } {
  if (mirrorsFolded) {
    return {
      widthMm: car.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
      exact: false,
    }
  }

  if (car.widthWithMirrorsMm !== undefined) {
    return { widthMm: car.widthWithMirrorsMm, exact: true }
  }

  return {
    widthMm: car.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    exact: false,
  }
}

/** Classify per-side clearance into Portuguese door-comfort ratings. */
export function classifyDoorComfort(
  perSideClearanceMm: number,
): DoorComfortRating {
  if (perSideClearanceMm <= 0) return 'nao-cabe'
  if (perSideClearanceMm >= DOOR_COMFORT_THRESHOLDS.folgadaMm) return 'folgada'
  if (perSideClearanceMm >= DOOR_COMFORT_THRESHOLDS.justaMm) return 'justa'
  return 'apertada'
}

/** Estimate kerb-to-kerb turning diameter (m) from wheelbase. */
export function estimateTurningCircleFromWheelbaseM(
  wheelbaseMm: number,
): number {
  const diameter = (wheelbaseMm / 1000) * TURNING_CIRCLE_WHEELBASE_FACTOR
  return Math.round(diameter * 10) / 10
}

/** Resolve turning diameter: catalog value when present, else wheelbase estimate. */
export function resolveTurningCircleM(car: MallParkingCar): {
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
 * Estimated minimum aisle width (mm) for a single 90° turn into the bay.
 * Uses turning radius, length, and body width.
 */
export function estimateRequiredAisleMm(car: MallParkingCar): number {
  const { diameterM } = resolveTurningCircleM(car)
  const radiusMm = (diameterM * 1000) / 2
  const required =
    radiusMm * AISLE_REQUIREMENT.radiusFactor +
    car.lengthMm * AISLE_REQUIREMENT.lengthFactor +
    car.widthMm * AISLE_REQUIREMENT.widthFactor
  return Math.round(required)
}

/** Classify aisle spare into a 90° maneuver score. */
export function classifyManeuver(aisleSpareMm: number): ManeuverScore {
  if (aisleSpareMm >= MANEUVER_THRESHOLDS.firstTrySpareMm) return 'first-try'
  if (aisleSpareMm >= MANEUVER_THRESHOLDS.oneReverseSpareMm) {
    return 'one-reverse'
  }
  return 'multi'
}

/**
 * Overall status from door comfort, maneuver, and bumper overhang.
 * Width fit dominates: if the car does not fit, status is always `nao-cabe`.
 */
export function classifyMallParkingStatus(input: {
  doorComfort: DoorComfortRating
  maneuver: ManeuverScore
  overhangIntoAisleMm: number
}): MallParkingStatus {
  if (input.doorComfort === 'nao-cabe') return 'nao-cabe'
  if (input.doorComfort === 'apertada' || input.maneuver === 'multi') {
    return 'apertada'
  }
  if (
    input.doorComfort === 'justa' ||
    input.maneuver === 'one-reverse' ||
    input.overhangIntoAisleMm > 300
  ) {
    return 'justa'
  }
  return 'folgada'
}

function formatMetersPt(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

function formatCmWhole(mm: number): string {
  return Math.round(Math.abs(mm) / 10).toLocaleString('pt-BR')
}

/** Build a one-sentence plain pt-BR verdict for a mall-parking result. */
export function buildMallParkingVerdict(result: {
  status: MallParkingStatus
  doorComfort: DoorComfortRating
  mirrorsFolded: boolean
  sideClearanceMm: number
  overhangIntoAisleMm: number
  maneuver: ManeuverScore
  aisleWidthMm: number
}): string {
  const aisle = formatMetersPt(result.aisleWidthMm)
  const sideCm = formatCmWhole(result.sideClearanceMm)
  const overhangCm = formatCmWhole(result.overhangIntoAisleMm)
  const mirrorHint = result.mirrorsFolded
    ? 'com espelhos rebatidos'
    : 'com espelhos abertos'

  if (result.status === 'nao-cabe') {
    return `Não cabe na largura da vaga ${mirrorHint} — falta espaço nas laterais.`
  }

  const overhangNote =
    result.overhangIntoAisleMm > 0
      ? ` O para-choque sobra ${overhangCm} cm no corredor.`
      : ''

  if (result.status === 'folgada') {
    return `Cabe folgado (${sideCm} cm por lado) e ${MANEUVER_LABELS[result.maneuver].toLowerCase()} no corredor de ${aisle} m.${overhangNote}`
  }

  if (result.status === 'justa') {
    return `Cabe justo (${sideCm} cm por lado ${mirrorHint}); ${MANEUVER_LABELS[result.maneuver].toLowerCase()} no corredor de ${aisle} m.${overhangNote}`
  }

  // apertada
  return `Vaga apertada (${sideCm} cm por lado ${mirrorHint}) — ${MANEUVER_LABELS[result.maneuver].toLowerCase()} no corredor de ${aisle} m.${overhangNote}`
}

/**
 * Evaluate how a car fits a 90° shopping / condo bay with a given aisle.
 * Pure — no DOM, no randomness.
 */
export function evaluateMallParking(
  car: MallParkingCar,
  spot: MallParkingSpot,
  mirrorsFolded = false,
): MallParkingResult {
  const openResolved = resolveMallWidthMm(car, false)
  const foldedResolved = resolveMallWidthMm(car, true)
  const openWidthMm = openResolved.widthMm
  const foldedWidthMm = foldedResolved.widthMm
  const effectiveWidthMm = mirrorsFolded ? foldedWidthMm : openWidthMm

  const sideClearanceOpenMm = (spot.widthMm - openWidthMm) / 2
  const sideClearanceFoldedMm = (spot.widthMm - foldedWidthMm) / 2
  const sideClearanceMm = mirrorsFolded
    ? sideClearanceFoldedMm
    : sideClearanceOpenMm

  const doorComfortOpen = classifyDoorComfort(sideClearanceOpenMm)
  const doorComfortFolded = classifyDoorComfort(sideClearanceFoldedMm)
  const doorComfort = mirrorsFolded ? doorComfortFolded : doorComfortOpen

  const depthClearanceMm = spot.depthMm - car.lengthMm
  const overhangIntoAisleMm = Math.max(0, -depthClearanceMm)

  const turning = resolveTurningCircleM(car)
  const requiredAisleMm = estimateRequiredAisleMm(car)
  const aisleSpareMm = spot.aisleWidthMm - requiredAisleMm
  const maneuver = classifyManeuver(aisleSpareMm)

  const status = classifyMallParkingStatus({
    doorComfort,
    maneuver,
    overhangIntoAisleMm,
  })

  const resultBase = {
    status,
    doorComfort,
    mirrorsFolded,
    sideClearanceMm,
    overhangIntoAisleMm,
    maneuver,
    aisleWidthMm: spot.aisleWidthMm,
  }

  return {
    spot: {
      widthMm: spot.widthMm,
      depthMm: spot.depthMm,
      aisleWidthMm: spot.aisleWidthMm,
    },
    carLengthMm: car.lengthMm,
    bodyWidthMm: car.widthMm,
    openWidthMm,
    foldedWidthMm,
    mirrorWidthExact: openResolved.exact,
    effectiveWidthMm,
    mirrorsFolded,
    sideClearanceOpenMm,
    sideClearanceFoldedMm,
    sideClearanceMm,
    doorComfortOpen,
    doorComfortFolded,
    doorComfort,
    depthClearanceMm,
    overhangIntoAisleMm,
    turningCircleM: turning.diameterM,
    turningCircleExact: turning.exact,
    requiredAisleMm,
    aisleSpareMm,
    maneuver,
    maneuverLabel: MANEUVER_LABELS[maneuver],
    status,
    statusLabel: MALL_PARKING_STATUS_LABELS[status],
    verdict: buildMallParkingVerdict(resultBase),
  }
}

export type MallParkingAdvantage = 'a' | 'b' | 'tie'

const STATUS_RANK: Record<MallParkingStatus, number> = {
  folgada: 3,
  justa: 2,
  apertada: 1,
  'nao-cabe': 0,
}

const MANEUVER_RANK: Record<ManeuverScore, number> = {
  'first-try': 2,
  'one-reverse': 1,
  multi: 0,
}

export interface MallParkingComparison {
  a: MallParkingResult
  b: MallParkingResult
  /** sideClearanceA − sideClearanceB (active mirror mode). */
  sideClearanceDeltaMm: number
  /** aisleSpareA − aisleSpareB. */
  aisleSpareDeltaMm: number
  advantage: MallParkingAdvantage
}

/**
 * Compare two cars in the same 90° mall bay.
 * Advantage prefers better overall status, then more side clearance, then
 * easier maneuver (higher aisle spare).
 */
export function compareMallParking(
  carA: MallParkingCar,
  carB: MallParkingCar,
  spot: MallParkingSpot,
  mirrorsFolded = false,
): MallParkingComparison {
  const a = evaluateMallParking(carA, spot, mirrorsFolded)
  const b = evaluateMallParking(carB, spot, mirrorsFolded)
  const sideClearanceDeltaMm = a.sideClearanceMm - b.sideClearanceMm
  const aisleSpareDeltaMm = a.aisleSpareMm - b.aisleSpareMm

  const statusDelta = STATUS_RANK[a.status] - STATUS_RANK[b.status]
  const maneuverDelta = MANEUVER_RANK[a.maneuver] - MANEUVER_RANK[b.maneuver]

  let advantage: MallParkingAdvantage = 'tie'
  if (statusDelta > 0) advantage = 'a'
  else if (statusDelta < 0) advantage = 'b'
  else if (sideClearanceDeltaMm > 0) advantage = 'a'
  else if (sideClearanceDeltaMm < 0) advantage = 'b'
  else if (maneuverDelta > 0) advantage = 'a'
  else if (maneuverDelta < 0) advantage = 'b'
  else if (aisleSpareDeltaMm > 0) advantage = 'a'
  else if (aisleSpareDeltaMm < 0) advantage = 'b'

  return {
    a,
    b,
    sideClearanceDeltaMm,
    aisleSpareDeltaMm,
    advantage,
  }
}

/** Match a custom spot to a preset when all three dimensions align. */
export function matchMallParkingPreset(
  spot: MallParkingSpot,
): MallParkingPresetId | 'custom' {
  const match = MALL_PARKING_PRESETS.find(
    (preset) =>
      preset.widthMm === spot.widthMm &&
      preset.depthMm === spot.depthMm &&
      preset.aisleWidthMm === spot.aisleWidthMm,
  )
  return match?.id ?? 'custom'
}
