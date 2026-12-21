import type { CarModel } from '../types/car'
import {
  checkGarageFit as checkGarageFitBase,
  classifyGarageFit,
  resolveGarageWidthMm,
  widthClearancePerSideMm,
  type CheckGarageFitOptions,
  type GarageFitResult,
  type GarageFitStatus,
  type ParkingSpot,
  DEFAULT_BR_PARKING_SPOT,
  BR_PARKING_PRESETS,
  GARAGE_FOLGA_THRESHOLDS,
} from './dimensions'

/** Re-export core garage helpers so callers can import from one module. */
export {
  checkGarageFitBase as checkGarageFitLegacy,
  classifyGarageFit,
  resolveGarageWidthMm,
  widthClearancePerSideMm,
  DEFAULT_BR_PARKING_SPOT,
  BR_PARKING_PRESETS,
  GARAGE_FOLGA_THRESHOLDS,
}
export type {
  CheckGarageFitOptions,
  GarageFitResult,
  GarageFitStatus,
  ParkingSpot,
}

/**
 * Options for garage fit checks.
 * `foldMirrors` takes precedence when set:
 * - `true` → body width (`widthMm`)
 * - `false` → mirrors open (`widthWithMirrorsMm ?? widthMm`)
 * Otherwise falls back to legacy `useMirrors` (default true).
 */
export type GarageFitOptions = CheckGarageFitOptions & {
  foldMirrors?: boolean
}

/** Lateral door-opening comfort when exiting the car in a bay. */
export type DoorComfortTier = 'confortavel' | 'apertado' | 'dificil'

export const DOOR_COMFORT_THRESHOLDS = {
  confortavelMm: 600,
  apertadoMm: 400,
} as const

/** Offset from the passenger-side wall when parked “encostado” (15 cm). */
export const ONE_SIDE_PARK_OFFSET_MM = 150

export const DOOR_COMFORT_LABELS: Record<DoorComfortTier, string> = {
  confortavel: 'Confortável',
  apertado: 'Apertado',
  dificil: 'Difícil',
}

export interface DoorComfortAssessment {
  /** Clearance on each side when the car is centered. */
  sideClearanceMm: number
  /**
   * Clearance on the driver’s side when parked 15 cm from the passenger wall
   * (“encostado de um lado”).
   */
  oneSideDoorClearanceMm: number
  centered: DoorComfortTier
  oneSide: DoorComfortTier
}

export interface GarageFitComparison {
  carA: GarageFitResult
  carB: GarageFitResult
  /** Length clearance of A minus B (positive ⇒ A has more front/back room). */
  deltaFrontBackMm: number
  /** Per-side width clearance of A minus B. */
  deltaSideMm: number
  /** Height clearance of A minus B, or null when either spot omits height. */
  deltaHeightMm: number | null
}

/**
 * Resolve car width for a garage check, honoring mirror fold / open state.
 */
export function resolveGarageFitWidthMm(
  car: CarModel,
  options: GarageFitOptions = {},
): number {
  if (options.foldMirrors === true) {
    return car.dimensions.widthMm
  }
  if (options.foldMirrors === false) {
    return car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
  }
  return resolveGarageWidthMm(car, options.useMirrors ?? true)
}

/**
 * Millimeters gained by folding mirrors (0 when mirrors width is unknown).
 */
export function mirrorFoldGainMm(car: CarModel): number {
  const open = car.dimensions.widthWithMirrorsMm
  if (open === undefined) return 0
  return Math.max(0, open - car.dimensions.widthMm)
}

/**
 * Classify lateral clearance into Portuguese door-comfort tiers.
 * - confortável ≥ 600 mm
 * - apertado 400–599 mm
 * - difícil < 400 mm
 */
export function classifyDoorComfort(clearanceMm: number): DoorComfortTier {
  if (clearanceMm >= DOOR_COMFORT_THRESHOLDS.confortavelMm) {
    return 'confortavel'
  }
  if (clearanceMm >= DOOR_COMFORT_THRESHOLDS.apertadoMm) {
    return 'apertado'
  }
  return 'dificil'
}

/**
 * Assess door-opening comfort for a car width inside a garage width.
 * Reports centered clearance and the “encostado de um lado” driver’s side.
 */
export function assessDoorComfort(
  garageWidthMm: number,
  carWidthMm: number,
): DoorComfortAssessment {
  const totalClearanceMm = garageWidthMm - carWidthMm
  const sideClearanceMm = totalClearanceMm / 2
  const oneSideDoorClearanceMm = Math.max(
    0,
    garageWidthMm - carWidthMm - ONE_SIDE_PARK_OFFSET_MM,
  )

  return {
    sideClearanceMm,
    oneSideDoorClearanceMm,
    centered: classifyDoorComfort(sideClearanceMm),
    oneSide: classifyDoorComfort(oneSideDoorClearanceMm),
  }
}

/**
 * Check whether a car fits a parking spot.
 *
 * Backward compatible with `dimensions.checkGarageFit`: omitting `foldMirrors`
 * preserves the legacy `useMirrors` behavior.
 */
export function checkGarageFit(
  car: CarModel,
  spot: ParkingSpot = DEFAULT_BR_PARKING_SPOT,
  options: GarageFitOptions = {},
): GarageFitResult {
  if (options.foldMirrors === undefined) {
    return checkGarageFitBase(car, spot, options)
  }

  const widthMm = resolveGarageFitWidthMm(car, options)
  const lengthClearanceMm = spot.lengthMm - car.dimensions.lengthMm
  const widthClearanceMm = spot.widthMm - widthMm
  const heightClearanceMm =
    spot.heightMm === undefined ? null : spot.heightMm - car.dimensions.heightMm

  const fitsLength = lengthClearanceMm >= 0
  const fitsWidth = widthClearanceMm >= 0
  const fitsHeight =
    heightClearanceMm === null ? true : heightClearanceMm >= 0

  return {
    fitsLength,
    fitsWidth,
    fitsHeight,
    fits: fitsLength && fitsWidth && fitsHeight,
    lengthClearanceMm,
    widthClearanceMm,
    widthClearancePerSideMm: widthClearancePerSideMm(widthClearanceMm),
    heightClearanceMm,
  }
}

/**
 * Door-comfort assessment for a car in a garage, using the same width rules
 * as {@link checkGarageFit}.
 */
export function doorComfortForCar(
  car: CarModel,
  garage: ParkingSpot,
  options: GarageFitOptions = {},
): DoorComfortAssessment {
  const carWidthMm = resolveGarageFitWidthMm(car, options)
  return assessDoorComfort(garage.widthMm, carWidthMm)
}

/**
 * Compare how two cars fit the same garage / parking spot.
 * Deltas are A − B (positive means car A has more clearance).
 */
export function compareGarageFit(
  carA: CarModel,
  carB: CarModel,
  garage: ParkingSpot = DEFAULT_BR_PARKING_SPOT,
  options: GarageFitOptions = {},
): GarageFitComparison {
  const fitA = checkGarageFit(carA, garage, options)
  const fitB = checkGarageFit(carB, garage, options)

  const deltaHeightMm =
    fitA.heightClearanceMm === null || fitB.heightClearanceMm === null
      ? null
      : fitA.heightClearanceMm - fitB.heightClearanceMm

  return {
    carA: fitA,
    carB: fitB,
    deltaFrontBackMm: fitA.lengthClearanceMm - fitB.lengthClearanceMm,
    deltaSideMm: fitA.widthClearancePerSideMm - fitB.widthClearancePerSideMm,
    deltaHeightMm,
  }
}
