/**
 * Pure helpers for Brazilian rear-bench / child-seat (“banco traseiro & cadeirinhas”) UX.
 * Estimates usable rear width from external body width — never claim catalog interior figures.
 */

import type { BodyType, CarModel } from '../types/car'

/** Minimal car inputs for rear-seat fit checks. */
export interface RearSeatFitCar {
  id?: string
  brand?: string
  model?: string
  bodyType: BodyType
  widthMm: number
  lengthMm: number
  /**
   * Optional seat count when known (e.g. 2-seat coupes).
   * Catalog entries typically omit this.
   */
  seats?: number
}

export type RearSeatPresetId =
  | '3-adultos'
  | '2-cadeirinhas-adulto'
  | 'bebe-cadeirinha-adulto'
  | '3-cadeirinhas'
  | '2-adultos-booster'

/** Visual / semantic role of one rear-bench position. */
export type RearSeatRole = 'adulto' | 'cadeirinha' | 'bebe' | 'booster'

export interface RearSeatSlot {
  role: RearSeatRole
  /** Nominal width claimed by this occupant / seat (mm). */
  widthMm: number
  /** Short pt-BR label for SVG / legend. */
  label: string
}

export interface RearSeatPreset {
  id: RearSeatPresetId
  /** Pill label in pt-BR. */
  label: string
  /** Left → center → right bench allocation. */
  seats: readonly [RearSeatSlot, RearSeatSlot, RearSeatSlot]
  /**
   * Optional “tight adult” width used only for the 3-adultos educational copy.
   * Evaluation always uses the primary `seats[].widthMm` sum.
   */
  adultTightMm?: number
}

/**
 * Interior usable-width factor relative to external body width (sem retrovisores).
 * Wider body styles (minivan / pickup) keep a slightly higher share.
 */
export const REAR_BENCH_WIDTH_FACTOR: Record<BodyType, number> = {
  hatch: 0.77,
  sedan: 0.77,
  suv: 0.77,
  coupe: 0.77,
  wagon: 0.77,
  minivan: 0.79,
  pickup: 0.79,
}

/** Soft clamp for estimated usable rear-bench width (mm). */
export const REAR_BENCH_WIDTH_MIN_MM = 900
export const REAR_BENCH_WIDTH_MAX_MM = 1700

/** Length below which the car is treated as micro / limited rear access. */
export const MICRO_CAR_LENGTH_MM = 3400

export const REAR_SEAT_FIT_THRESHOLDS = {
  /** marginMm ≥ this → comfortable. */
  comfortableMm: 40,
  /** marginMm ≥ this (and < comfortable) → tight; below → no-fit. */
  tightMm: -30,
} as const

export type RearSeatFitStatus = 'comfortable' | 'tight' | 'no-fit'

export const REAR_SEAT_STATUS_LABELS: Record<RearSeatFitStatus, string> = {
  comfortable: 'Confortável',
  tight: 'Apertado',
  'no-fit': 'Não cabe',
}

export const REAR_SEAT_STATUS_VERDICTS: Record<RearSeatFitStatus, string> = {
  comfortable: 'Cabe com folga nesta configuração.',
  tight: 'Cabe justo — dá, mas sem folga confortável.',
  'no-fit': 'Não cabe nesta configuração com as larguras estimadas.',
}

export const REAR_SEAT_LIMITED_ACCESS_NOTE =
  'Atenção: carro curto ou de 2 lugares — acesso ao banco traseiro / cadeirinhas pode ser limitado (2 portas, cupê ou micro).'

export const REAR_SEAT_DISCLAIMER =
  'Estimativa baseada na largura externa sem retrovisores'

/** Brazilian family / child-seat rear-bench presets. */
export const REAR_SEAT_PRESETS: readonly RearSeatPreset[] = [
  {
    id: '3-adultos',
    label: '3 adultos',
    adultTightMm: 425,
    seats: [
      { role: 'adulto', widthMm: 460, label: 'Adulto' },
      { role: 'adulto', widthMm: 460, label: 'Adulto' },
      { role: 'adulto', widthMm: 460, label: 'Adulto' },
    ],
  },
  {
    id: '2-cadeirinhas-adulto',
    label: '2 cadeirinhas + 1 adulto',
    seats: [
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
      { role: 'adulto', widthMm: 430, label: 'Adulto' },
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
    ],
  },
  {
    id: 'bebe-cadeirinha-adulto',
    label: 'Bebê-conforto + cadeirinha + adulto',
    seats: [
      { role: 'bebe', widthMm: 440, label: 'Bebê-conforto' },
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
      { role: 'adulto', widthMm: 430, label: 'Adulto' },
    ],
  },
  {
    id: '3-cadeirinhas',
    label: '3 cadeirinhas infantis',
    seats: [
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
      { role: 'cadeirinha', widthMm: 450, label: 'Cadeirinha' },
    ],
  },
  {
    id: '2-adultos-booster',
    label: '2 adultos + assento (booster)',
    seats: [
      { role: 'adulto', widthMm: 450, label: 'Adulto' },
      { role: 'booster', widthMm: 390, label: 'Booster' },
      { role: 'adulto', widthMm: 450, label: 'Adulto' },
    ],
  },
] as const

export const REAR_SEAT_PRESET_BY_ID: Record<RearSeatPresetId, RearSeatPreset> =
  Object.fromEntries(
    REAR_SEAT_PRESETS.map((preset) => [preset.id, preset]),
  ) as Record<RearSeatPresetId, RearSeatPreset>

export const DEFAULT_REAR_SEAT_PRESET_ID: RearSeatPresetId = '3-adultos'

/** Map a catalog car into rear-seat fit inputs. */
export function carSpecFromModel(car: CarModel): RearSeatFitCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    bodyType: car.bodyType,
    widthMm: car.dimensions.widthMm,
    lengthMm: car.dimensions.lengthMm,
    seats:
      'seats' in car && typeof (car as { seats?: unknown }).seats === 'number'
        ? (car as { seats: number }).seats
        : undefined,
  }
}

/** Interior width factor for a body style (clamped to known BodyType keys). */
export function rearBenchWidthFactor(bodyType: BodyType): number {
  return REAR_BENCH_WIDTH_FACTOR[bodyType] ?? 0.77
}

/**
 * Estimate usable rear-bench width from external body width (sem retrovisores).
 * Always an estimate — UI must label it as such.
 */
export function estimateRearBenchWidthMm(car: RearSeatFitCar): number {
  const factor = rearBenchWidthFactor(car.bodyType)
  const raw = car.widthMm * factor
  const rounded = Math.round(raw)
  return Math.min(
    REAR_BENCH_WIDTH_MAX_MM,
    Math.max(REAR_BENCH_WIDTH_MIN_MM, rounded),
  )
}

/** Sum of the three seat allocations for a preset. */
export function requiredWidthForPreset(preset: RearSeatPreset): number {
  return preset.seats.reduce((sum, seat) => sum + seat.widthMm, 0)
}

/** Center-seat claimed width for a preset. */
export function centerSeatWidthMm(preset: RearSeatPreset): number {
  return preset.seats[1].widthMm
}

/** Classify bench margin into comfortable / tight / no-fit. */
export function classifyRearSeatFit(marginMm: number): RearSeatFitStatus {
  if (marginMm >= REAR_SEAT_FIT_THRESHOLDS.comfortableMm) return 'comfortable'
  if (marginMm >= REAR_SEAT_FIT_THRESHOLDS.tightMm) return 'tight'
  return 'no-fit'
}

/**
 * True for 2-seat cars (when `seats` is known) or micro cars shorter than 3,40 m.
 * Used to surface a limited rear-access note in the UI.
 */
export function hasLimitedRearAccess(car: RearSeatFitCar): boolean {
  if (car.seats === 2) return true
  return car.lengthMm < MICRO_CAR_LENGTH_MM
}

export interface RearSeatFitResult {
  presetId: RearSeatPresetId
  benchWidthMm: number
  requiredWidthMm: number
  marginMm: number
  centerSeatMm: number
  status: RearSeatFitStatus
  /** Clear Portuguese one-line verdict. */
  verdict: string
  /** True when the car is a 2-seater or micro (< 3,40 m). */
  limitedRearAccess: boolean
  /** Preset seat slots (for SVG). */
  seats: readonly [RearSeatSlot, RearSeatSlot, RearSeatSlot]
}

/**
 * Evaluate whether a rear-bench configuration fits the estimated interior width.
 * Pure — no DOM, no randomness.
 */
export function evaluateRearSeatFit(
  car: RearSeatFitCar,
  presetId: RearSeatPresetId,
): RearSeatFitResult {
  const preset = REAR_SEAT_PRESET_BY_ID[presetId]
  const benchWidthMm = estimateRearBenchWidthMm(car)
  const requiredWidthMm = requiredWidthForPreset(preset)
  const marginMm = benchWidthMm - requiredWidthMm
  const status = classifyRearSeatFit(marginMm)
  const limitedRearAccess = hasLimitedRearAccess(car)

  let verdict = REAR_SEAT_STATUS_VERDICTS[status]
  if (limitedRearAccess && status !== 'no-fit') {
    verdict = `${verdict} ${REAR_SEAT_LIMITED_ACCESS_NOTE}`
  } else if (limitedRearAccess && status === 'no-fit') {
    verdict = `${verdict} ${REAR_SEAT_LIMITED_ACCESS_NOTE}`
  }

  return {
    presetId,
    benchWidthMm,
    requiredWidthMm,
    marginMm,
    centerSeatMm: centerSeatWidthMm(preset),
    status,
    verdict,
    limitedRearAccess,
    seats: preset.seats,
  }
}

export type RearSeatFitAdvantage = 'a' | 'b' | 'tie'

export interface RearSeatFitComparison {
  a: RearSeatFitResult
  b: RearSeatFitResult
  /** marginA − marginB (positive ⇒ Carro A has more room). */
  marginDeltaMm: number
  advantage: RearSeatFitAdvantage
}

/** Compare two cars under the same rear-seat preset. */
export function compareRearSeatFit(
  carA: RearSeatFitCar,
  carB: RearSeatFitCar,
  presetId: RearSeatPresetId,
): RearSeatFitComparison {
  const a = evaluateRearSeatFit(carA, presetId)
  const b = evaluateRearSeatFit(carB, presetId)
  const marginDeltaMm = a.marginMm - b.marginMm

  let advantage: RearSeatFitAdvantage = 'tie'
  if (marginDeltaMm > 0) advantage = 'a'
  else if (marginDeltaMm < 0) advantage = 'b'

  return { a, b, marginDeltaMm, advantage }
}
