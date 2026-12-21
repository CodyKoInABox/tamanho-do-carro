/**
 * Pure helpers for driver eye-height, H-point / entry ease, hood height, and
 * front blind-zone estimates — Brazilian daily-driving UX (garagem, crianças, trânsito).
 *
 * Estimates only; not SAE SgRP lab measurements.
 */

import type { BodyType, CarModel, ProfileStyle } from '../types/car'

/** Minimal car inputs for driving-position estimates. */
export interface DrivingPositionCar {
  id?: string
  brand?: string
  model?: string
  bodyType: BodyType
  segment: string
  dimensions: {
    lengthMm: number
    heightMm: number
    groundClearanceMm?: number
  }
  visual: {
    hoodRatio: number
    profileStyle?: ProfileStyle
  }
}

/** Prefer catalog clearance; else ~10% of height (same heuristic as axle layout). */
export function resolveClearanceMm(car: DrivingPositionCar): number {
  return (
    car.dimensions.groundClearanceMm ??
    Math.round(car.dimensions.heightMm * 0.1)
  )
}

/** Default driver stature (cm) — Brazilian adult average used across the app. */
export const DEFAULT_DRIVER_HEIGHT_CM = 175

/** Slider / clamp bounds for driver height (cm). */
export const DRIVER_HEIGHT_CM_MIN = 150
export const DRIVER_HEIGHT_CM_MAX = 200

/**
 * Reference seated eye height above the H-point for a 175 cm driver (mm).
 * Tuned to typical automotive seating posture (not standing eye height).
 */
export const REFERENCE_SEATED_EYE_HEIGHT_MM = 790

/** Headliner / roof rail reserve so estimated eyes stay inside the cabin (mm). */
export const ROOF_HEADLINER_RESERVE_MM = 90

/**
 * Seat / entry archetype derived from body style + Brazilian segment labels.
 * Controls cushion rise above ground clearance (H-point model).
 */
export type SeatCategory =
  | 'sport'
  | 'low'
  | 'compact-suv'
  | 'mid-suv'
  | 'tall'

/** Approximate seat cushion rise above ground clearance by archetype (mm). */
export const SEAT_RISE_MM: Record<SeatCategory, number> = {
  sport: 270,
  low: 325,
  'compact-suv': 390,
  'mid-suv': 440,
  tall: 530,
}

/**
 * Fraction of cabin height (roof − ground clearance) used for hood leading-edge
 * height above the rocker / clearance plane.
 */
export const HOOD_CABIN_FRACTION: Record<SeatCategory, number> = {
  sport: 0.42,
  low: 0.48,
  'compact-suv': 0.52,
  'mid-suv': 0.54,
  tall: 0.58,
}

export type EntryEase =
  | 'Entrada na altura do quadril (confortável)'
  | 'Entrada mais baixa (esportiva/sedã)'
  | 'Entrada alta (degrau/picape)'

/** Hip-point bands (mm from ground) for entry-ease labels. */
export const ENTRY_EASE_THRESHOLDS = {
  /** Below this → low sports / sedan step-in. */
  lowMaxMm: 520,
  /** At or above this → tall pickup / off-road step-in. */
  tallMinMm: 680,
} as const

export const ENTRY_EASE_LABELS: Record<
  'comfortable' | 'low' | 'tall',
  EntryEase
> = {
  comfortable: 'Entrada na altura do quadril (confortável)',
  low: 'Entrada mais baixa (esportiva/sedã)',
  tall: 'Entrada alta (degrau/picape)',
}

export interface DrivingPositionEstimate {
  driverHeightCm: number
  seatCategory: SeatCategory
  groundClearanceMm: number
  /** Estimated H-point / seat hip height from ground (mm). */
  hipPointMm: number
  /** Driver eye height from ground (mm). */
  eyeHeightMm: number
  /** Estimated front hood leading-edge height from ground (mm). */
  hoodHeightMm: number
  /**
   * Immediate front blind zone ahead of the bumper (meters) — where the
   * sightline over the hood meets the ground.
   */
  frontBlindZoneM: number
  entryEase: EntryEase
  /** Longitudinal eye→hood tip distance used in the blind-zone triangle (mm). */
  eyeToHoodMm: number
}

export type DrivingAdvantage = 'a' | 'b' | 'tie'

export interface DrivingPositionComparison {
  a: DrivingPositionEstimate & {
    carId: string
    brand: string
    model: string
  }
  b: DrivingPositionEstimate & {
    carId: string
    brand: string
    model: string
  }
  /** A − B eye height in centimeters (rounded). */
  eyeDeltaCm: number
  /** A − B hip / H-point height in centimeters (rounded). */
  hipDeltaCm: number
  /** A − B front blind zone in meters. */
  blindZoneDeltaM: number
  /** Which side has higher eyes (better over-traffic visibility), or tie. */
  eyeAdvantage: DrivingAdvantage
  /** Plain pt-BR summary sentence for the card. */
  summary: string
}

/** Map a catalog car into driving-position inputs. */
export function carSpecFromModel(car: CarModel): DrivingPositionCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    bodyType: car.bodyType,
    segment: car.segment,
    dimensions: {
      lengthMm: car.dimensions.lengthMm,
      heightMm: car.dimensions.heightMm,
      groundClearanceMm: car.dimensions.groundClearanceMm,
    },
    visual: {
      hoodRatio: car.visual.hoodRatio,
      profileStyle: car.visual.profileStyle,
    },
  }
}

/** Clamp driver height into the supported centimeter range. */
export function clampDriverHeightCm(heightCm: number): number {
  if (!Number.isFinite(heightCm)) return DEFAULT_DRIVER_HEIGHT_CM
  return Math.min(
    DRIVER_HEIGHT_CM_MAX,
    Math.max(DRIVER_HEIGHT_CM_MIN, Math.round(heightCm)),
  )
}

/**
 * Classify seat / entry archetype from body style, segment, and optional
 * profile override (e.g. suv-offroad, coupe-like).
 */
export function classifySeatCategory(car: DrivingPositionCar): SeatCategory {
  const segment = car.segment.toLowerCase()
  const style = car.visual.profileStyle
  const body = car.bodyType

  if (style === 'suv-offroad') return 'tall'
  if (style === 'suv-coupe' && (body === 'suv' || body === 'coupe')) {
    return segment.includes('b-suv') || segment.startsWith('a-suv')
      ? 'compact-suv'
      : 'mid-suv'
  }

  if (body === 'coupe') return 'sport'
  if (body === 'pickup') return 'tall'

  if (body === 'suv') {
    if (
      segment.includes('off-road') ||
      segment.includes('offroad') ||
      segment.includes('pickup')
    ) {
      return 'tall'
    }
    if (
      segment.includes('b-suv') ||
      segment.includes('a-suv') ||
      segment === 'a' ||
      segment === 'b'
    ) {
      return 'compact-suv'
    }
    return 'mid-suv'
  }

  if (body === 'minivan') return 'compact-suv'
  // hatch, sedan, wagon — low step-in; sporty sedans stay “low”
  return 'low'
}

/** Classify entry ease from absolute hip-point height. */
export function classifyEntryEase(hipPointMm: number): EntryEase {
  if (hipPointMm < ENTRY_EASE_THRESHOLDS.lowMaxMm) {
    return ENTRY_EASE_LABELS.low
  }
  if (hipPointMm >= ENTRY_EASE_THRESHOLDS.tallMinMm) {
    return ENTRY_EASE_LABELS.tall
  }
  return ENTRY_EASE_LABELS.comfortable
}

/**
 * Seated eye height above the H-point, scaled linearly with driver stature.
 */
export function seatedEyeHeightMm(driverHeightCm: number): number {
  const height = clampDriverHeightCm(driverHeightCm)
  return Math.round(
    REFERENCE_SEATED_EYE_HEIGHT_MM * (height / DEFAULT_DRIVER_HEIGHT_CM),
  )
}

/**
 * Estimate H-point (hip) height from ground using clearance + category seat rise.
 * A tiny cabin-height nudge keeps unusually tall shells a bit higher without
 * pushing compact hatches into “SUV entry” territory.
 */
export function estimateHipPointMm(car: DrivingPositionCar): number {
  const groundClearanceMm = resolveClearanceMm(car)
  const category = classifySeatCategory(car)
  const baseRise = SEAT_RISE_MM[category]
  const cabinMm = Math.max(0, car.dimensions.heightMm - groundClearanceMm)
  // ~3% of cabin — small enough that B-hatch stays “low” and B-SUV stays hip-height.
  const blendedRise = Math.round(baseRise + cabinMm * 0.03)
  const raw = groundClearanceMm + blendedRise
  const minHip = groundClearanceMm + 220
  const maxHip = Math.round(car.dimensions.heightMm * 0.55)
  return Math.min(maxHip, Math.max(minHip, raw))
}

/** Estimate front hood leading-edge height from ground (mm). */
export function estimateHoodHeightMm(car: DrivingPositionCar): number {
  const groundClearanceMm = resolveClearanceMm(car)
  const category = classifySeatCategory(car)
  const cabinMm = Math.max(0, car.dimensions.heightMm - groundClearanceMm)
  const hood = groundClearanceMm + cabinMm * HOOD_CABIN_FRACTION[category]
  // Hood must stay below the roof and typically above the hip cushion a bit.
  const maxHood = car.dimensions.heightMm - 120
  const minHood = groundClearanceMm + 280
  return Math.round(Math.min(maxHood, Math.max(minHood, hood)))
}

/**
 * Longitudinal distance from the driver’s eyes to the hood tip / bumper plane.
 * Approximated from catalog hood ratio × length.
 */
export function estimateEyeToHoodMm(car: DrivingPositionCar): number {
  const hoodRatio = Math.min(0.45, Math.max(0.14, car.visual.hoodRatio))
  const raw = car.dimensions.lengthMm * hoodRatio
  return Math.round(Math.min(1600, Math.max(550, raw)))
}

/**
 * Front blind zone in meters: similar triangles from eye → hood tip → ground.
 * Returns 0 when eyes are at or below hood height (degenerate sightline).
 */
export function estimateFrontBlindZoneM(
  eyeHeightMm: number,
  hoodHeightMm: number,
  eyeToHoodMm: number,
): number {
  const clearance = eyeHeightMm - hoodHeightMm
  if (clearance <= 20 || eyeToHoodMm <= 0) return 0
  const meters = (eyeToHoodMm * hoodHeightMm) / clearance / 1000
  return Math.round(meters * 100) / 100
}

/**
 * Full driving-position estimate for one car and a driver stature.
 */
export function estimateDrivingPosition(
  car: DrivingPositionCar,
  driverHeightCm: number = DEFAULT_DRIVER_HEIGHT_CM,
): DrivingPositionEstimate {
  const heightCm = clampDriverHeightCm(driverHeightCm)
  const seatCategory = classifySeatCategory(car)
  const groundClearanceMm = resolveClearanceMm(car)
  const hipPointMm = estimateHipPointMm(car)
  const seatedEye = seatedEyeHeightMm(heightCm)
  const rawEye = hipPointMm + seatedEye
  const maxEye = car.dimensions.heightMm - ROOF_HEADLINER_RESERVE_MM
  const eyeHeightMm = Math.min(maxEye, Math.max(hipPointMm + 500, rawEye))
  const hoodHeightMm = estimateHoodHeightMm(car)
  const eyeToHoodMm = estimateEyeToHoodMm(car)
  const frontBlindZoneM = estimateFrontBlindZoneM(
    eyeHeightMm,
    hoodHeightMm,
    eyeToHoodMm,
  )

  return {
    driverHeightCm: heightCm,
    seatCategory,
    groundClearanceMm,
    hipPointMm,
    eyeHeightMm,
    hoodHeightMm,
    frontBlindZoneM,
    entryEase: classifyEntryEase(hipPointMm),
    eyeToHoodMm,
  }
}

/** Format centimeters for pt-BR summaries (e.g. `11`). */
export function formatDeltaCmNumber(cm: number): string {
  return Math.abs(Math.round(cm)).toLocaleString('pt-BR')
}

/** Format meters with one decimal in pt-BR (e.g. `1,6`). */
export function formatBlindZoneM(meters: number): string {
  return meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

function carLabel(brand: string, model: string): string {
  return `${brand} ${model}`.trim()
}

/**
 * Build a plain Brazilian Portuguese comparison sentence focused on eye height
 * and over-traffic visibility (or a tie / blind-zone note when eyes match).
 */
export function drivingPositionSummary(
  a: { brand: string; model: string; eyeHeightMm: number; frontBlindZoneM: number },
  b: { brand: string; model: string; eyeHeightMm: number; frontBlindZoneM: number },
  eyeDeltaCm: number,
): string {
  const labelA = carLabel(a.brand, a.model)
  const labelB = carLabel(b.brand, b.model)
  const absCm = formatDeltaCmNumber(eyeDeltaCm)

  if (Math.abs(eyeDeltaCm) < 2) {
    const blindDelta = a.frontBlindZoneM - b.frontBlindZoneM
    if (Math.abs(blindDelta) >= 0.25) {
      const better = blindDelta < 0 ? labelA : labelB
      const worse = blindDelta < 0 ? labelB : labelA
      return `Altura dos olhos quase igual no ${labelA} e no ${labelB}, mas o ${better} deixa uma zona cega frontal menor que o ${worse} — útil em garagens e com crianças/pets.`
    }
    return `No ${labelA} e no ${labelB} seus olhos ficam praticamente na mesma altura — a visão por cima do trânsito é parecida.`
  }

  if (eyeDeltaCm > 0) {
    return `No ${labelA} seus olhos ficam ~${absCm} cm mais altos que no ${labelB}, melhorando a visão por cima do trânsito.`
  }

  return `No ${labelB} seus olhos ficam ~${absCm} cm mais altos que no ${labelA}, melhorando a visão por cima do trânsito.`
}

/**
 * Side-by-side driving-position comparison with deltas and a pt-BR summary.
 */
export function compareDrivingPosition(
  carA: DrivingPositionCar,
  carB: DrivingPositionCar,
  driverHeightCm: number = DEFAULT_DRIVER_HEIGHT_CM,
): DrivingPositionComparison {
  const heightCm = clampDriverHeightCm(driverHeightCm)
  const estimateA = estimateDrivingPosition(carA, heightCm)
  const estimateB = estimateDrivingPosition(carB, heightCm)

  const eyeDeltaCm = Math.round(
    (estimateA.eyeHeightMm - estimateB.eyeHeightMm) / 10,
  )
  const hipDeltaCm = Math.round(
    (estimateA.hipPointMm - estimateB.hipPointMm) / 10,
  )
  const blindZoneDeltaM =
    Math.round((estimateA.frontBlindZoneM - estimateB.frontBlindZoneM) * 100) /
    100

  let eyeAdvantage: DrivingAdvantage = 'tie'
  if (eyeDeltaCm >= 2) eyeAdvantage = 'a'
  else if (eyeDeltaCm <= -2) eyeAdvantage = 'b'

  const a = {
    ...estimateA,
    carId: carA.id ?? '',
    brand: carA.brand ?? 'Carro A',
    model: carA.model ?? '',
  }
  const b = {
    ...estimateB,
    carId: carB.id ?? '',
    brand: carB.brand ?? 'Carro B',
    model: carB.model ?? '',
  }

  return {
    a,
    b,
    eyeDeltaCm,
    hipDeltaCm,
    blindZoneDeltaM,
    eyeAdvantage,
    summary: drivingPositionSummary(a, b, eyeDeltaCm),
  }
}
