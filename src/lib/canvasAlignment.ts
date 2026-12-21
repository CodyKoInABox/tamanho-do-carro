import type { CarModel } from '../types/car'
import { axleLayout } from './axleLayout'
import { formatDeltaBadge } from './format'

/**
 * Horizontal overlay alignment modes for side / top comparison.
 * - `rear` — rear bumpers line up (default, Carsized-style)
 * - `front` — front bumpers line up
 * - `center` — geometric centers line up
 * - `front-axle` — front wheel centers line up (compare overhangs / wheelbase)
 */
export type OverlayAlignMode = 'rear' | 'front' | 'center' | 'front-axle'

/** Manual slide range for Carro B relative to the chosen alignment (mm). */
export const MANUAL_OFFSET_MIN_MM = -1500
export const MANUAL_OFFSET_MAX_MM = 1500
export const MANUAL_OFFSET_STEP_MM = 10

export interface OverlayOffsetResult {
  /**
   * Horizontal offset of Carro B’s front bumper relative to Carro A’s
   * (positive = B shifted toward the rear / right on the side-view stage).
   */
  offsetMm: number
  /**
   * How much further forward Carro B’s front bumper sits vs Carro A
   * (positive = B protrudes further forward).
   */
  frontDeltaMm: number
  /**
   * How much further forward Carro B’s rear bumper sits vs Carro A
   * (positive = B’s rear is further forward / less overhang aft).
   */
  rearDeltaMm: number
}

export interface OverlayPlacementMm {
  /** Stage X of Carro A’s front bumper (mm), shifted so the span starts at 0. */
  leftAMm: number
  /** Stage X of Carro B’s front bumper (mm). */
  leftBMm: number
  /** Total horizontal span needed to draw both cars (mm). */
  spanMm: number
}

/**
 * Compute Carro B’s horizontal offset (and bumper deltas) for an overlay mode.
 *
 * Coordinate convention matches side silhouettes / `axleLayout`: x = 0 at the
 * front bumper, increasing toward the rear. `front-axle` uses the same front
 * wheel center as `CarGraphic` / `WheelbaseClearanceOverlay`.
 */
export function computeOverlayOffsetMm(
  carA: CarModel,
  carB: CarModel,
  mode: OverlayAlignMode,
  manualOffsetMm = 0,
): OverlayOffsetResult {
  const lengthA = carA.dimensions.lengthMm
  const lengthB = carB.dimensions.lengthMm

  let baseOffsetMm: number
  switch (mode) {
    case 'front':
      baseOffsetMm = 0
      break
    case 'rear':
      baseOffsetMm = lengthA - lengthB
      break
    case 'center':
      baseOffsetMm = (lengthA - lengthB) / 2
      break
    case 'front-axle': {
      // Align the visual front-wheel centers from axleLayout (not a naive
      // length−wheelbase overhang split — hood/trunk ratios clamp the axle).
      const frontAxleA = axleLayout(carA).frontX
      const frontAxleB = axleLayout(carB).frontX
      baseOffsetMm = frontAxleA - frontAxleB
      break
    }
  }

  const offsetMm = baseOffsetMm + manualOffsetMm
  // Avoid signed zero (`-0`) so tests and UI comparisons stay stable.
  const frontDeltaMm = offsetMm === 0 ? 0 : -offsetMm
  const rearDeltaMm = lengthA - lengthB - offsetMm

  return {
    offsetMm: offsetMm === 0 ? 0 : offsetMm,
    frontDeltaMm,
    rearDeltaMm: rearDeltaMm === 0 ? 0 : rearDeltaMm,
  }
}

/**
 * Place both cars on a non-negative stage given Carro B’s offset relative to A.
 */
export function overlayPlacementMm(
  lengthAMm: number,
  lengthBMm: number,
  offsetMm: number,
): OverlayPlacementMm {
  const minLeft = Math.min(0, offsetMm)
  const maxRight = Math.max(lengthAMm, offsetMm + lengthBMm)
  const leftAMm = -minLeft
  const leftBMm = offsetMm - minLeft
  return {
    leftAMm: leftAMm === 0 ? 0 : leftAMm,
    leftBMm: leftBMm === 0 ? 0 : leftBMm,
    spanMm: maxRight - minLeft,
  }
}

/** Compact live readout, e.g. `Frente: +14,0 cm · Traseira: −6,0 cm`. */
export function formatOverlayDeltaReadout(
  frontDeltaMm: number,
  rearDeltaMm: number,
): string {
  return `Frente: ${formatDeltaBadge(frontDeltaMm, 0)} · Traseira: ${formatDeltaBadge(rearDeltaMm, 0)}`
}
