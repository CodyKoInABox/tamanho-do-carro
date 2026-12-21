import type { CarView } from './carGraphic'
import { pixelsPerMm } from './dimensions'
import type { CarModel } from '../types/car'

/** Soft cap for cars on the multi-car lineup stage. */
export const LINEUP_MAX_CARS = 4

/** Minimum cars required to keep a meaningful lineup comparison. */
export const LINEUP_MIN_CARS = 2

/**
 * Shared pixels-per-millimeter scale for a multi-car lineup.
 * Side / top use the longest car; front/rear use the widest (with mirrors).
 */
export function lineupPixelsPerMm(
  cars: readonly CarModel[],
  view: CarView,
  viewportWidthPx: number,
  paddingPx = 0,
): number {
  if (cars.length === 0 || viewportWidthPx <= 0) return 0

  if (view === 'side' || view === 'top') {
    return pixelsPerMm(cars, viewportWidthPx, paddingPx)
  }

  const maxWidthMm = Math.max(
    ...cars.map(
      (car) => car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm,
    ),
  )
  if (maxWidthMm <= 0) return 0

  const usable = Math.max(viewportWidthPx - paddingPx * 2, 0)
  return usable / maxWidthMm
}

/** Palette for up to four lineup slots (distinct from purple AI defaults). */
export const LINEUP_COLORS = [
  '#0f766e',
  '#c2410c',
  '#0369a1',
  '#a16207',
] as const

export function lineupColorAt(index: number): string {
  return LINEUP_COLORS[index % LINEUP_COLORS.length]!
}
