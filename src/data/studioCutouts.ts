/**
 * Pilot catalog of CarSized-style studio side-profile cutouts with transparent
 * backgrounds, tightly cropped to the vehicle bounding box (facing left:
 * x = 0 at the front bumper, x = lengthMm at the rear bumper, bottom on the
 * tire contact patch) and hosted under `public/cars/`.
 */
export const STUDIO_SIDE_CUTOUTS: Readonly<Record<string, string>> = {
  // Homepage default pair
  'byd-dolphin-mini': 'cars/byd-dolphin-mini-side.webp',
  'renault-kwid': 'cars/renault-kwid-side.webp',

  // Top popular Brazilian hatchbacks
  'chevrolet-onix': 'cars/chevrolet-onix-side.webp',
  'vw-polo': 'cars/vw-polo-side.webp',
  'hyundai-hb20': 'cars/hyundai-hb20-side.webp',
  'byd-dolphin': 'cars/byd-dolphin-side.webp',
  'fiat-mobi': 'cars/fiat-mobi-side.webp',

  // Top popular Brazilian pickups
  'fiat-strada-cd': 'cars/fiat-strada-cd-side.webp',
  'fiat-toro': 'cars/fiat-toro-side.webp',
  'toyota-hilux': 'cars/toyota-hilux-side.webp',

  // Top popular Brazilian SUVs & sedan
  'vw-t-cross': 'cars/vw-t-cross-side.webp',
  'chevrolet-tracker': 'cars/chevrolet-tracker-side.webp',
  'hyundai-creta': 'cars/hyundai-creta-side.webp',
  'jeep-compass': 'cars/jeep-compass-side.webp',
  'toyota-corolla': 'cars/toyota-corolla-side.webp',
  'toyota-corolla-cross': 'cars/toyota-corolla-cross-side.webp',
  'vw-nivus': 'cars/vw-nivus-side.webp',
  'fiat-pulse': 'cars/fiat-pulse-side.webp',
  'fiat-fastback': 'cars/fiat-fastback-side.webp',
  'nissan-kicks': 'cars/nissan-kicks-side.webp',
}

/** True when a catalog car has a bundled studio side-profile cutout. */
export function hasStudioSideCutout(carId: string): boolean {
  return Object.prototype.hasOwnProperty.call(STUDIO_SIDE_CUTOUTS, carId)
}
