import type { CarModel } from '../types/car'

/** Fallback tire diameter when the catalog omits `tireDiameterMm`. */
export function defaultTireDiameterMm(car: CarModel): number {
  return (
    car.dimensions.tireDiameterMm ??
    Math.round(car.dimensions.heightMm * 0.42)
  )
}

/**
 * Resolve ground clearance in mm.
 * Prefers catalog `groundClearanceMm`; otherwise estimates ~10% of height.
 */
export function resolveGroundClearanceMm(car: CarModel): number {
  return (
    car.dimensions.groundClearanceMm ??
    Math.round(car.dimensions.heightMm * 0.1)
  )
}

/**
 * Approximate axle centers along the side-view length (x = 0 at front bumper).
 * Matches the proportional silhouette layout used by `CarGraphic`.
 */
export function axleLayout(car: CarModel): {
  frontX: number
  rearX: number
  tireR: number
} {
  const length = car.dimensions.lengthMm
  const wheelbase = car.dimensions.wheelbaseMm
  const tireR = defaultTireDiameterMm(car) / 2
  const overhang = Math.max(length - wheelbase, tireR * 2)
  const { hoodRatio, trunkRatio } = car.visual
  const ratioSum = hoodRatio + trunkRatio || 1
  const frontOverhang = overhang * (hoodRatio / ratioSum)
  const frontX = Math.min(
    Math.max(frontOverhang, tireR * 1.15),
    length - wheelbase - tireR,
  )
  const rearX = frontX + wheelbase
  return { frontX, rearX, tireR }
}
